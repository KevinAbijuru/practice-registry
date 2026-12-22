// Session 1.3: Merkle tree of four milk deliveries (SHA-256, parent = H(left hex + right hex)).
import assert from "node:assert";
import { createHash } from "node:crypto";

const h = (s) => createHash("sha256").update(s, "utf8").digest("hex");
const records = [
  "Uwase,18 litres,2026-12-14",
  "Habimana,25 litres,2026-12-14",
  "Mukamana,12 litres,2026-12-14",
  "Nshuti,30 litres,2026-12-14",
];

function tree(recs) {
  const [H1, H2, H3, H4] = recs.map(h);
  const H12 = h(H1 + H2);
  const H34 = h(H3 + H4);
  return { H1, H2, H3, H4, H12, H34, Root: h(H12 + H34) };
}

const t = tree(records);
records.forEach((r, i) => console.log(`Record ${i + 1}: "${r}"`));
for (const [k, v] of Object.entries(t)) console.log(k.padEnd(5), v);

console.log("\nProof for record 3: [ H4 (right), H12 (left) ]");
const step1 = h(h(records[2]) + t.H4);
const step2 = h(t.H12 + step1);
console.log("H(H3 + H4)   =", step1);
console.log("H(H12 + H34) =", step2);
console.log("Equals root  :", step2 === t.Root);
assert.equal(step2, t.Root);

const bad = [...records];
bad[1] = "Habimana,52 litres,2026-12-14"; // 25 -> 52
const t2 = tree(bad);
console.log(`\nRecord 2 changed to: "${bad[1]}"`);
for (const k of Object.keys(t)) console.log(k.padEnd(5), t[k] === t2[k] ? "same   " : "CHANGED", t2[k]);
assert.deepEqual(Object.keys(t).filter((k) => t[k] !== t2[k]), ["H2", "H12", "Root"]);
