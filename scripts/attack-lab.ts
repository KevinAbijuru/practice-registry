// Session 3.2: runs the same three attacks against VulnerableBank and SafeBank. Local network only.
// npx hardhat run scripts/attack-lab.ts --network localhost
import { network } from "hardhat";

const { ethers } = await network.create();
const { chainId } = await ethers.provider.getNetwork();
if (chainId !== 31337n) throw new Error("local network only");
const eth = ethers.parseEther;
const [, alice, bob, mallory] = await ethers.getSigners();

async function attempt(what: string, tx: Promise<{ wait(): Promise<unknown> }>) {
  try {
    await (await tx).wait();
    console.log(`  ${what}: succeeded`);
  } catch (e) {
    console.log(`  ${what}: ${(e as Error).message.split("\n")[0]}`);
  }
}

for (const name of ["VulnerableBank", "SafeBank"]) {
  console.log(`\n=== ${name} ===`);
  const bank = await ethers.deployContract(name);
  const show = async (when: string) => console.log(`  ${when}: bank holds ${ethers.formatEther(await bank.bankBalance())} ETH`);
  await (await bank.connect(alice).deposit({ value: eth("5") })).wait();
  await (await bank.connect(bob).deposit({ value: eth("4") })).wait();

  console.log("1. Reentrancy: Mallory attacks with 1 ETH");
  await show("before");
  const attacker = await ethers.deployContract("Attacker", [await bank.getAddress()], mallory);
  await attempt("attack()", attacker.attack({ value: eth("1") }));
  await show("after ");
  console.log(`  attacker contract holds ${ethers.formatEther(await ethers.provider.getBalance(attacker))} ETH, re-entered ${await attacker.reentryCount()} times`);
  await attempt("Alice withdraws", bank.connect(alice).withdraw());

  console.log("2. Access control: a stranger (Mallory) changes the fee collector");
  await attempt("setFeeCollector()", bank.connect(mallory).setFeeCollector(mallory.address));
  console.log(`  fee collector is ${(await bank.feeCollector()) === mallory.address ? "Mallory" : "still the owner"}`);

  console.log("3. Unchecked call: the owner's fee collector is a contract that cannot receive ETH");
  await (await bank.setFeeCollector(await (await ethers.deployContract("Counter")).getAddress())).wait();
  console.log(`  before: ${ethers.formatEther(await bank.collectedFees())} ETH of fees recorded`);
  await attempt("collectFees()", bank.collectFees());
  console.log(`  after : ${ethers.formatEther(await bank.collectedFees())} ETH of fees recorded`);
  await show("after ");
}
