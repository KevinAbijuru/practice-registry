import { BrowserProvider, Contract, id as hashText, sha256 } from "https://cdn.jsdelivr.net/npm/ethers@6.18.0/dist/ethers.min.js";
import config from "./config.js";

const ABI = [
  "function issue(bytes32 id, bytes32 docHash, string cid, string productCode, uint256 expiryDate)",
  "function verify(bytes32 id, bytes32 docHash) view returns (bool)",
  "function isIssuer(address) view returns (bool)",
  "event BatchIssued(bytes32 indexed id, address indexed issuer, bytes32 docHash, string cid, uint256 expiryDate)",
  "event BatchRevoked(bytes32 indexed id, address indexed by, string reason)",
  "event IssuerAdded(address indexed issuer)",
  "event IssuerRemoved(address indexed issuer)",
  "error NotIssuer()",
  "error EmptyHash()",
  "error InvalidExpiry()",
  "error BatchExists()",
  "error EnforcedPause()",
];
const REASONS = {
  NotIssuer: "This account is not an approved manufacturer.",
  EmptyHash: "The certificate hash is empty.",
  InvalidExpiry: "The expiry date must be in the future.",
  BatchExists: "This batch ID is already registered.",
  EnforcedPause: "The registry is paused.",
};
const EXPLORER = config.chainId === 11155111 ? "https://eth-sepolia.blockscout.com" : "";
const $ = (s) => document.querySelector(s);
let provider, registry;

function say(text, cls = "") {
  $("#status").textContent = text;
  $("#status").className = cls;
}

function explain(e) {
  if (e.code === "ACTION_REJECTED" || e.code === 4001) return "You rejected the request in your wallet.";
  if (e.code === "INSUFFICIENT_FUNDS") return "This account has no test ETH to pay the fee.";
  const name = e.revert?.name;
  return REASONS[name] ?? name ?? e.shortMessage ?? e.message;
}

const fileHash = async (file) => sha256(new Uint8Array(await file.arrayBuffer()));

async function connect() {
  if (!window.ethereum) return say("No wallet found. Install MetaMask, then reload this page.", "bad");
  provider = new BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();
  $("#account").textContent = signer.address;
  const { chainId } = await provider.getNetwork();
  const right = Number(chainId) === config.chainId;
  $("#net").textContent = `chain ${chainId}${right ? "" : ` – wrong network, need chain ${config.chainId}`}`;
  $("#switch").hidden = right;
  if (!right) {
    registry = undefined;
    return say("Wrong network.", "bad");
  }
  registry = new Contract(config.address, ABI, signer);
  say((await registry.isIssuer(signer.address)) ? "Connected as an approved manufacturer." : "Connected. This account can verify only.");
  await showEvents();
}

async function showEvents() {
  const head = await provider.getBlockNumber();
  // shortcut: reads at most 40,000 blocks, the usual public RPC limit; use an indexer for longer history
  const logs = await registry.queryFilter("*", Math.max(config.deployBlock, head - 40_000), head);
  const rows = logs.filter((l) => l.fragment).slice(-10).reverse().map((l) => {
    const tr = document.createElement("tr");
    for (const text of [l.blockNumber, l.fragment.name, l.args[0]]) tr.insertCell().textContent = text;
    const tx = tr.insertCell();
    if (EXPLORER) {
      const a = tx.appendChild(document.createElement("a"));
      a.href = `${EXPLORER}/tx/${l.transactionHash}`;
      a.textContent = l.transactionHash.slice(0, 12) + "…";
    } else tx.textContent = l.transactionHash.slice(0, 12) + "…";
    return tr;
  });
  $("#events").replaceChildren(...rows);
}

function onSubmit(form, action) {
  $(form).addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (!registry) return say("Connect your wallet on the correct network first.", "bad");
    const button = ev.target.querySelector("button");
    button.disabled = true;
    try {
      await action(new FormData(ev.target));
    } catch (e) {
      say(explain(e), "bad");
    } finally {
      button.disabled = false;
    }
  });
}

onSubmit("#verify", async (f) => {
  const ok = await registry.verify(hashText(f.get("id").trim()), await fileHash(f.get("file")));
  say(ok ? "✔ Authentic: this file matches a valid, unexpired batch." : "✘ Not valid: unknown batch, changed file, recalled or expired.", ok ? "ok" : "bad");
});

onSubmit("#issue", async (f) => {
  const args = [hashText(f.get("id").trim()), await fileHash(f.get("file")), f.get("cid").trim(), f.get("code").trim(), Date.parse(f.get("expiry")) / 1000];
  await registry.issue.staticCall(...args); // explain failures before the user signs
  say("Waiting for your signature in the wallet…");
  const tx = await registry.issue(...args);
  say(`Pending: ${tx.hash}`);
  const receipt = await tx.wait();
  say(`✔ Registered in block ${receipt.blockNumber}. Transaction ${tx.hash}`, "ok");
  await showEvents();
});

$("#contract").textContent = config.address;
const run = () => connect().catch((e) => say(explain(e), "bad"));
$("#connect").addEventListener("click", run);
$("#switch").addEventListener("click", () =>
  window.ethereum
    .request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x" + config.chainId.toString(16) }] })
    .then(run, (e) => say(explain(e), "bad")),
);
window.ethereum?.on?.("chainChanged", run);
window.ethereum?.on?.("accountsChanged", run);
