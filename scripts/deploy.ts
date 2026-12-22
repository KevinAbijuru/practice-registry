// Deploys PharmaBatchRegistry. Secrets come from .env through hardhat.config.ts.
// Local:   npx hardhat run scripts/deploy.ts --network localhost
// Testnet: npx hardhat run scripts/deploy.ts --network sepolia
import { writeFileSync } from "node:fs";
import { network } from "hardhat";

const { ethers } = await network.create();
const [deployer] = await ethers.getSigners();
const { chainId } = await ethers.provider.getNetwork();
console.log("Network chain id :", chainId.toString());
console.log("Deployer         :", deployer.address);
console.log("Balance (ETH)    :", ethers.formatEther(await ethers.provider.getBalance(deployer.address)));

const registry = await ethers.deployContract("PharmaBatchRegistry");
const receipt = (await registry.deploymentTransaction()!.wait())!;
const address = await registry.getAddress();
console.log("Contract         :", address);
console.log("Transaction      :", receipt.hash);
console.log("Block            :", receipt.blockNumber);
console.log("Gas used         :", receipt.gasUsed.toString());

await (await registry.addIssuer(deployer.address)).wait();
console.log("Issuer added     :", deployer.address);

writeFileSync(
  "docs/config.js",
  `export default ${JSON.stringify({ chainId: Number(chainId), address, deployBlock: receipt.blockNumber }, null, 2)};\n`,
);
if (chainId === 11155111n) {
  console.log(`Explorer         : https://eth-sepolia.blockscout.com/address/${address}`);
  console.log(`Verify with      : npx hardhat verify blockscout --network sepolia ${address}`);
}
