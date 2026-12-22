// Session 2.6: store a file on IPFS, anchor CID + hash in the registry, then download and verify it.
// Needs a local IPFS node (npx ipfs daemon) and: npx hardhat run scripts/ipfs-anchor.ts --network localhost
import assert from "node:assert";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { network } from "hardhat";
import config from "../docs/config.js";

const API = process.env.IPFS_API ?? "http://127.0.0.1:5001";
const GATEWAY = process.env.IPFS_GATEWAY ?? "http://127.0.0.1:8080";
const { ethers } = await network.create();
const registry = await ethers.getContractAt("PharmaBatchRegistry", config.address);

async function upload(bytes: Uint8Array): Promise<string> {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(bytes)]));
  const res = await fetch(`${API}/api/v0/add?cid-version=1&pin=true`, { method: "POST", body: form });
  if (!res.ok) throw new Error(`IPFS add failed: ${res.status}`);
  return (await res.json()).Hash;
}

async function anchor(name: string, bytes: Uint8Array) {
  const id = ethers.id(`${name}/${Date.now()}`);
  const cid = await upload(bytes);
  const hash = ethers.sha256(bytes);
  const expiry = (await ethers.provider.getBlock("latest"))!.timestamp + 365 * 86_400;
  const tx = await registry.issue(id, hash, cid, "AMOX-500", expiry);
  await tx.wait();
  console.log(`\n[${name}]\nCID        : ${cid}\nSHA-256    : ${hash}\nAnchor tx  : ${tx.hash}`);
  return id;
}

/** Reads the CID from the chain, downloads the file, hashes it again and asks the contract. */
async function downloadAndVerify(id: string) {
  const { cid } = await registry.getBatch(id);
  const res = await fetch(`${GATEWAY}/ipfs/${cid}`);
  if (!res.ok) throw new Error(`Gateway returned ${res.status}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  const hash = ethers.sha256(bytes);
  const ok = await registry.verify(id, hash);
  console.log(`Downloaded : ${bytes.length} bytes, SHA-256 ${hash}\nverify()   : ${ok}`);
  return { bytes, ok };
}

const document = new TextEncoder().encode("Certificate of analysis\nProduct: AMOX-500  Lot: 042\nAssay: 99.2 %  Result: PASS\n");

const plainId = await anchor("plain", document);
const plain = await downloadAndVerify(plainId);
console.log("Anyone reads:", JSON.stringify(new TextDecoder().decode(plain.bytes).slice(0, 40)));
assert.ok(plain.ok);

const forged = plain.bytes.slice();
forged[60] ^= 1;
const forgedOk = await registry.verify(plainId, ethers.sha256(forged));
console.log("One bit changed, verify():", forgedOk);
assert.equal(forgedOk, false);

// Encrypted copy: AES-256-GCM, file layout = iv (12) | tag (16) | ciphertext. The key never leaves this process.
const key = randomBytes(32);
const iv = randomBytes(12);
const cipher = createCipheriv("aes-256-gcm", key, iv);
const body = Buffer.concat([cipher.update(document), cipher.final()]);
const secretId = await anchor("encrypted", Buffer.concat([iv, cipher.getAuthTag(), body]));
const secret = await downloadAndVerify(secretId);
console.log("Without key :", Buffer.from(secret.bytes.slice(0, 20)).toString("hex"), "…");
assert.ok(secret.ok);

const decipher = createDecipheriv("aes-256-gcm", key, secret.bytes.slice(0, 12));
decipher.setAuthTag(secret.bytes.slice(12, 28));
const opened = Buffer.concat([decipher.update(secret.bytes.slice(28)), decipher.final()]);
console.log("With key    :", JSON.stringify(opened.toString().slice(0, 40)));
assert.deepEqual(new Uint8Array(opened), document);
