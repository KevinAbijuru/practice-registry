// Session 1.2: sign a message, verify it, then tamper with it.
import assert from "node:assert";
import { ethers } from "ethers";

const wallet = ethers.Wallet.createRandom(); // throw-away test key; the private key is never printed
const message = "Batch 042: 1,200 kg Grade A";
const signature = await wallet.signMessage(message);
const recovered = ethers.verifyMessage(message, signature);

console.log("Signer address    :", wallet.address);
console.log("Message           :", message);
console.log("Message hash      :", ethers.hashMessage(message));
console.log("Signature         :", signature);
console.log("Recovered address :", recovered);
console.log("Match             :", recovered === wallet.address);
assert.equal(recovered, wallet.address);

const tampered = "Batch 042: 1,300 kg Grade A"; // one digit changed: 1,200 -> 1,300
const recovered2 = ethers.verifyMessage(tampered, signature);
console.log("\nTampered message  :", tampered);
console.log("Message hash      :", ethers.hashMessage(tampered));
console.log("Recovered address :", recovered2);
console.log("Match             :", recovered2 === wallet.address);
assert.notEqual(recovered2, wallet.address);
