// Session 2.1: block time and confirmations after two minutes, from a Sepolia block explorer and from a node.
import { ethers } from "ethers";

const API = "https://eth-sepolia.blockscout.com/api/v2";
const node = new ethers.JsonRpcProvider(process.env.SEPOLIA_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com");
const get = async (path) => {
  const res = await fetch(API + path);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
};

const stats = await get("/stats");
console.log("Explorer                  : https://eth-sepolia.blockscout.com");
console.log("Average block time        :", (stats.average_block_time / 1000).toFixed(1), "s");

const { items } = await get("/transactions?filter=validated");
const { hash } = items[0];
const tx = await get(`/transactions/${hash}`);
const block = tx.block_number ?? tx.block;
const age = () => (Date.now() - Date.parse(tx.timestamp)) / 1000;
console.log("Transaction (not mine)    :", hash);
console.log("Block                     :", block, "at", tx.timestamp);

await new Promise((r) => setTimeout(r, Math.max(0, 120 - age()) * 1000));
const [later, head] = await Promise.all([get(`/transactions/${hash}`), node.getBlockNumber()]);
console.log("Seconds since the block   :", age().toFixed(0));
console.log("Confirmations, explorer   :", later.confirmations);
console.log("Confirmations, node       :", head - block + 1, `(newest block ${head})`);
console.log("Fee                       :", ethers.formatEther(later.fee.value), "test ETH for", later.gas_used, "gas");
node.destroy();
