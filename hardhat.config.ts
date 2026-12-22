import { existsSync } from "node:fs";
import hardhatToolboxMochaEthers from "@nomicfoundation/hardhat-toolbox-mocha-ethers";
import { configVariable, defineConfig } from "hardhat/config";

// Secrets live only in .env, which is listed in .gitignore.
if (existsSync(".env")) process.loadEnvFile(".env");

export default defineConfig({
  plugins: [hardhatToolboxMochaEthers],
  solidity: {
    version: "0.8.28",
    settings: { optimizer: { enabled: true, runs: 200 } },
  },
  networks: {
    localhost: { type: "http", chainType: "l1", url: "http://127.0.0.1:8545" },
    sepolia: {
      type: "http",
      chainType: "l1",
      url: configVariable("SEPOLIA_RPC_URL"),
      // The key is needed only by scripts/deploy.ts, not to verify a contract.
      accounts: process.env.SEPOLIA_PRIVATE_KEY ? [configVariable("SEPOLIA_PRIVATE_KEY")] : "remote",
    },
  },
});
