// Deploys PharmaBatchRegistry with MetaMask, so the private key never leaves the wallet.
// npx hardhat build && node scripts/deploy-wallet.mjs, then open http://localhost:5174
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { JsonRpcProvider } from "ethers";

if (existsSync(".env")) process.loadEnvFile(".env");
const rpc = new JsonRpcProvider(process.env.SEPOLIA_RPC_URL);
const chainId = Number((await rpc.getNetwork()).chainId);
const { abi, bytecode } = JSON.parse(readFileSync("artifacts/contracts/PharmaBatchRegistry.sol/PharmaBatchRegistry.json", "utf8"));
const ORIGIN = "http://localhost:5174";

const page = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Deploy PharmaBatchRegistry</title>
<style>body{font:16px/1.6 system-ui;max-width:44rem;margin:2rem auto;padding:0 1rem}button{font:inherit;padding:.5rem 1rem;margin-right:.5rem}</style>
<h1>Deploy PharmaBatchRegistry</h1><p>Chain ${chainId}</p>
<button id="connect">1. Connect wallet</button><button id="deploy" disabled>2. Deploy contract</button>
<p>Account: <span id="account">not connected</span><br>Balance: <span id="balance">–</span></p><pre id="log" role="status"></pre>
<script type="module">
import { BrowserProvider, ContractFactory, formatEther } from "/ethers.js";
const $ = (id) => document.getElementById(id);
const log = (t) => ($("log").textContent += t + "\\n");
let signer;
const guard = (button, action) => button.addEventListener("click", async () => {
  button.disabled = true;
  try { await action(); } catch (e) { log("Error: " + (e.shortMessage ?? e.message)); button.disabled = false; }
});
guard($("connect"), async () => {
  await ethereum.request({ method: "eth_requestAccounts" });
  if (Number(await ethereum.request({ method: "eth_chainId" })) !== ${chainId})
    await ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x${chainId.toString(16)}" }] });
  const provider = new BrowserProvider(ethereum);
  signer = await provider.getSigner();
  $("account").textContent = signer.address;
  const balance = await provider.getBalance(signer.address);
  $("balance").textContent = formatEther(balance) + " ETH";
  $("deploy").disabled = balance === 0n;
  $("connect").disabled = false; // click again to refresh the balance
});
guard($("deploy"), async () => {
  log("Confirm the deployment in your wallet.");
  const registry = await new ContractFactory(${JSON.stringify(abi)}, "${bytecode}", signer).deploy();
  const hash = registry.deploymentTransaction().hash;
  log("Transaction: " + hash);
  await registry.waitForDeployment();
  log("Contract: " + (await registry.getAddress()));
  const saved = await fetch("/deployed", { method: "POST", body: hash });
  if (!saved.ok) throw new Error(await saved.text());
  log("Confirm the second transaction: it approves your account as a manufacturer.");
  await (await registry.addIssuer(signer.address)).wait();
  log("Finished. Issuer added: " + signer.address);
});
</script></html>`;

createServer(async (req, res) => {
  if (req.method === "POST" && req.url === "/deployed" && req.headers.origin === ORIGIN) {
    let hash = "";
    for await (const chunk of req) if ((hash += chunk).length > 66) break;
    try {
      // Trust the network, not the page: the address and block come from the receipt.
      const receipt = await rpc.waitForTransaction(hash, 1, 60_000);
      if (receipt?.status !== 1 || !receipt.contractAddress) throw new Error("not a successful deployment");
      const config = { chainId, address: receipt.contractAddress, deployBlock: receipt.blockNumber };
      writeFileSync("docs/config.js", `export default ${JSON.stringify(config, null, 2)};\n`);
      console.log(`Deployed by ${receipt.from}\n`, { ...config, transaction: hash, gasUsed: receipt.gasUsed.toString() });
      res.end("saved");
    } catch (e) {
      res.writeHead(400).end(e.message);
    }
  } else if (req.url === "/ethers.js") {
    res.writeHead(200, { "content-type": "text/javascript" }).end(readFileSync("node_modules/ethers/dist/ethers.min.js"));
  } else if (req.url === "/") {
    res.writeHead(200, { "content-type": "text/html" }).end(page);
  } else res.writeHead(404).end();
}).listen(5174, "localhost", () => console.log(`Open ${ORIGIN} (chain ${chainId})`));
