// Session 1.7: a tiny blockchain with validation, tampering and proof of work.
import assert from "node:assert";
import { createHash } from "node:crypto";

const sha256 = (s) => createHash("sha256").update(s).digest("hex");

function merkleRoot(items) {
  let level = items.map((i) => sha256(JSON.stringify(i)));
  while (level.length > 1) {
    const next = [];
    for (let i = 0; i < level.length; i += 2) next.push(sha256(level[i] + (level[i + 1] ?? level[i])));
    level = next;
  }
  return level[0];
}

class Block {
  constructor(index, data, previousHash = "0".repeat(64)) {
    this.index = index;
    this.timestamp = Date.now();
    this.data = data; // array of transactions
    this.previousHash = previousHash;
    this.nonce = 0;
    this.hash = this.calculateHash();
  }

  calculateHash() {
    return sha256([this.index, this.previousHash, this.timestamp, merkleRoot(this.data), this.nonce].join("|"));
  }

  mine(difficulty) {
    const target = "0".repeat(difficulty);
    while (!this.hash.startsWith(target)) {
      this.nonce++;
      this.hash = this.calculateHash();
    }
  }
}

function isChainValid(chain, difficulty = 0) {
  return chain.every(
    (b, i) =>
      b.hash === b.calculateHash() &&
      b.hash.startsWith("0".repeat(difficulty)) &&
      (i === 0 || b.previousHash === chain[i - 1].hash),
  );
}

const D = 3;
const chain = [new Block(0, ["genesis"])];
chain[0].mine(D);
const deliveries = [
  [{ farmer: "Uwase", kg: 120, grade: "A" }, { farmer: "Habimana", kg: 80, grade: "B" }],
  [{ farmer: "Mukamana", kg: 200, grade: "A" }],
  [{ farmer: "Nshuti", kg: 95, grade: "C" }],
];
for (const d of deliveries) {
  const b = new Block(chain.length, d, chain.at(-1).hash);
  b.mine(D);
  chain.push(b);
}

for (const b of chain) console.log(`Block ${b.index}  nonce ${String(b.nonce).padStart(5)}  prev ${b.previousHash.slice(0, 16)}…  hash ${b.hash.slice(0, 16)}…`);
console.log("isChainValid:", isChainValid(chain, D));
assert.equal(isChainValid(chain, D), true);

console.log("\nTamper: block 2, 200 kg -> 900 kg");
chain[2].data[0].kg = 900;
console.log("isChainValid:", isChainValid(chain, D));
assert.equal(isChainValid(chain, D), false);

chain[2].hash = chain[2].calculateHash();
console.log("Attacker recalculates block 2 hash:", chain[2].hash.slice(0, 16) + "…");
console.log("Block 3 still points to           :", chain[3].previousHash.slice(0, 16) + "…");
console.log("isChainValid:", isChainValid(chain));
assert.equal(isChainValid(chain), false);

console.log("\nProof of work, 10 blocks per difficulty");
console.log("difficulty | avg hashes | avg ms | min ms | max ms");
for (const d of [3, 4, 5]) {
  const ms = [];
  let hashes = 0;
  for (let i = 0; i < 10; i++) {
    const b = new Block(i, [{ run: i, d }]);
    const t = performance.now();
    b.mine(d);
    ms.push(performance.now() - t);
    hashes += b.nonce + 1;
  }
  const avg = ms.reduce((a, x) => a + x) / 10;
  console.log([String(d).padStart(10), String(Math.round(hashes / 10)).padStart(10), avg.toFixed(0).padStart(6), Math.min(...ms).toFixed(0).padStart(6), Math.max(...ms).toFixed(0).padStart(6)].join(" | "));
}
