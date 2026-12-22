// Session 4.1: polls the registry, stores events in events.json and serves a small dashboard.
// Usage: node monitor/listener.mjs   (RPC_URL defaults to the local Hardhat node)
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { Contract, JsonRpcProvider } from "ethers";
import config from "../docs/config.js";

const STORE = new URL("./events.json", import.meta.url);
const PAGE = readFileSync(new URL("./dashboard.html", import.meta.url));
const ALERT = { failures: 3, windowSeconds: 600 }; // 3 failed transactions within 10 minutes

const provider = new JsonRpcProvider(process.env.RPC_URL ?? "http://127.0.0.1:8545");
const registry = new Contract(
  config.address,
  [
    "event BatchIssued(bytes32 indexed id, address indexed issuer, bytes32 docHash, string cid, uint256 expiryDate)",
    "event BatchRevoked(bytes32 indexed id, address indexed by, string reason)",
    "event IssuerAdded(address indexed issuer)",
    "event IssuerRemoved(address indexed issuer)",
    "event OwnershipTransferred(address indexed previousOwner, address indexed newOwner)",
    "event Paused(address account)",
    "event Unpaused(address account)",
  ],
  provider,
);

const saved = existsSync(STORE) ? JSON.parse(readFileSync(STORE, "utf8")) : null;
const db = saved?.address === config.address ? saved : { address: config.address, nextBlock: config.deployBlock, events: [], failed: [], alerts: [] };

async function scan(number) {
  const block = await provider.getBlock(number, true);
  for (const log of await registry.queryFilter("*", number, number))
    if (log.fragment) db.events.push({ block: number, time: block.timestamp, name: log.fragment.name, subject: log.args[0], tx: log.transactionHash });
  for (const tx of block.prefetchedTransactions) {
    if (tx.to?.toLowerCase() !== config.address.toLowerCase()) continue;
    const receipt = await provider.getTransactionReceipt(tx.hash);
    if (receipt.status !== 0) continue;
    db.failed.push({ block: number, time: block.timestamp, from: tx.from, tx: tx.hash });
    const recent = db.failed.filter((f) => f.time > block.timestamp - ALERT.windowSeconds).length;
    if (recent >= ALERT.failures) {
      const text = `${recent} failed transactions within ${ALERT.windowSeconds / 60} minutes (block ${number})`;
      db.alerts.push({ time: block.timestamp, text });
      console.log("ALERT:", text);
    }
  }
}

async function poll() {
  try {
    for (const head = await provider.getBlockNumber(); db.nextBlock <= head; db.nextBlock++) await scan(db.nextBlock);
    writeFileSync(STORE, JSON.stringify(db, null, 1));
  } catch (e) {
    console.error("RPC error, retrying:", e.shortMessage ?? e.message);
  }
  setTimeout(poll, 2000);
}

createServer((req, res) => {
  if (req.url === "/data") {
    const count = (name) => db.events.filter((e) => e.name === name).length;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ address: db.address, scannedTo: db.nextBlock - 1, issued: count("BatchIssued"), revoked: count("BatchRevoked"), failed: db.failed.slice(-10).reverse(), failedTotal: db.failed.length, events: db.events.slice(-10).reverse(), alerts: db.alerts.slice(-3).reverse() }));
  } else {
    res.setHeader("content-type", "text/html; charset=utf-8");
    res.end(PAGE);
  }
}).listen(8090, "127.0.0.1", () => console.log("Dashboard: http://127.0.0.1:8090  contract:", config.address));
poll();
