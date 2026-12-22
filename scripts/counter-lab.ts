// Session 2.1: calls Counter.increment() five times, then past its maximum to record the revert.
// npx hardhat run scripts/counter-lab.ts --network localhost
import { network } from "hardhat";

const { ethers } = await network.create();
const counter = await ethers.deployContract("Counter");
const deployed = (await counter.deploymentTransaction()!.wait())!;
console.log("Contract:", await counter.getAddress());

type Row = { step: string; block: number; gas: string; time: number; count: string };
const rows: Row[] = [];
async function record(step: string, receipt: typeof deployed) {
  const { timestamp } = (await ethers.provider.getBlock(receipt.blockNumber))!;
  rows.push({ step, block: receipt.blockNumber, gas: receipt.gasUsed.toString(), time: timestamp, count: (await counter.count()).toString() });
}
await record("deploy", deployed);
for (let i = 1; i <= 5; i++) await record(`increment ${i}`, (await (await counter.increment()).wait())!);
console.log("step        | block |    gas | block time (s) | count");
for (const r of rows)
  console.log(`${r.step.padEnd(11)} | ${String(r.block).padStart(5)} | ${r.gas.padStart(6)} | ${String(r.time).padStart(14)} | ${r.count.padStart(5)}`);

const max = Number(await counter.MAX());
for (let i = 5; i < max; i++) await (await counter.increment()).wait();
console.log(`\ncount is now ${await counter.count()}, MAX is ${max}`);
try {
  await counter.increment();
  throw new Error("expected a revert");
} catch (e) {
  if ((e as Error).message === "expected a revert") throw e;
  console.log(`increment ${max + 1}: ${(e as Error).message.split("\n")[0]}`);
}
// A fixed gas limit skips the wallet's estimate. The node reports the error, but the failed transaction is mined.
await counter.increment({ gasLimit: 100_000 }).catch(() => {});
const [failed] = (await ethers.provider.getBlock("latest"))!.transactions;
const receipt = (await ethers.provider.getTransactionReceipt(failed))!;
if (receipt.status !== 0) throw new Error("expected a failed transaction");
console.log(`Mined in block ${receipt.blockNumber}: status ${receipt.status}, gas used ${receipt.gasUsed} (still paid)`);
console.log("count after the failed call:", (await counter.count()).toString());
