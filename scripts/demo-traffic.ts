// Creates sample activity for the monitor: 4 batches, 1 recall and 3 failed transactions (local node only).
import { network } from "hardhat";
import config from "../docs/config.js";

const { ethers } = await network.create();
const [owner, stranger] = await ethers.getSigners();
const reg = await ethers.getContractAt("PharmaBatchRegistry", config.address);
const expiry = (await ethers.provider.getBlock("latest"))!.timestamp + 365 * 86_400;
const run = Date.now();
for (const lot of ["042", "043", "044", "045"])
  await (await reg.issue(ethers.id(`AMOX-500/LOT-${lot}/${run}`), ethers.id(`certificate ${lot}`), "", "AMOX-500", expiry)).wait();
await (await reg.revoke(ethers.id(`AMOX-500/LOT-043/${run}`), "failed stability test")).wait();

// A stranger tries to register batches. A fixed gas limit skips the estimate, so the failure reaches the chain.
for (let i = 0; i < 3; i++) {
  const data = reg.interface.encodeFunctionData("issue", [ethers.id(`forged ${i}`), ethers.id("x"), "", "FAKE", expiry]);
  const hash = await ethers.provider.send("eth_sendTransaction", [{ from: stranger.address, to: config.address, data, gas: "0x30d40" }]).catch((e) => e.message.slice(0, 90));
  console.log("forged attempt", i + 1, hash);
}
console.log("owner", owner.address, "block", await ethers.provider.getBlockNumber());
