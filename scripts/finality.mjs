// Session 2.8 B: watches 5 pending Sepolia transactions and times 1 and 12 confirmations. Read-only.
import { WebSocketProvider } from "ethers";

const provider = new WebSocketProvider(process.env.WS_URL ?? "wss://ethereum-sepolia-rpc.publicnode.com");
const seen = new Map(); // hash -> first seen (ms)
const rows = [];
const blocks = [];
await provider.on("pending", (hash) => {
  if (seen.size < 400 && rows.length < 5) seen.set(hash, Date.now());
});
await new Promise((done) => {
  provider.on("block", async (number) => {
    const now = Date.now();
    blocks.push(now);
    const block = await provider.getBlock(number);
    for (const hash of block?.transactions ?? []) {
      if (rows.length === 5) break;
      if (seen.has(hash)) rows.push({ hash, block: number, t1: (now - seen.get(hash)) / 1000, first: seen.get(hash) });
    }
    for (const r of rows) if (!r.t12 && number >= r.block + 11) r.t12 = (now - r.first) / 1000;
    if (rows.length === 5 && rows.every((r) => r.t12)) done();
  });
});
console.log("transaction                                                          | block    | 1 conf (s) | 12 conf (s)");
for (const r of rows) console.log(r.hash, "|", r.block, "|", r.t1.toFixed(1).padStart(10), "|", r.t12.toFixed(1).padStart(11));
const avg = (k) => (rows.reduce((s, r) => s + r[k], 0) / rows.length).toFixed(1);
console.log("average 1 conf:", avg("t1"), "s; average 12 conf:", avg("t12"), "s");
console.log("average block interval:", ((blocks.at(-1) - blocks[0]) / 1000 / (blocks.length - 1)).toFixed(1), "s over", blocks.length - 1, "blocks");
const [latest, finalized] = await Promise.all([provider.getBlock("latest"), provider.getBlock("finalized")]);
console.log("finalized block is", latest.number - finalized.number, "blocks behind latest =", latest.timestamp - finalized.timestamp, "s");
process.exit(0);
