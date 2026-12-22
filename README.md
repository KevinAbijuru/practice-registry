# practice-registry

Lab work for ITLBT801 Blockchain Technology by Kevin Abijuru. The main contract is a **pharmacy batch registry**:
approved manufacturers register medicine batches, and anyone can check whether a batch certificate is genuine.
Only the hash of the certificate is stored on-chain. The code was written with the help of an AI assistant (Claude).

| Folder | Content | Lab |
| --- | --- | --- |
| `crypto-labs/` | Sign and verify, Merkle tree | 1.2, 1.3 |
| `mini-blockchain/` | Small blockchain with proof of work | 1.7 |
| `contracts/PharmaBatchRegistry.sol` | The registry | 2.5, 3.5, 4.3 |
| `contracts/ThreeContracts.sol` | Savings group, produce log, ticket sale | 2.3 |
| `contracts/Tokens.sol` | ERC-20 voucher and non-transferable ERC-721 badge | 2.4 |
| `contracts/lab/` | Teaching contracts from the facilitator (local network only) and `SafeBank`, the fixed bank | 2.1, 3.2 |
| `scripts/` | Deployment, Counter lab, bank attack, IPFS, tokens, gas and finality measurements | 2.1, 2.4, 2.6, 2.8, 3.2 |
| `docs/` | The web page (dApp) | 2.7 |
| `monitor/` | Event listener, dashboard and alert | 4.1 |

## Install and test

You need Node.js 22 or newer.

```sh
npm ci
npx hardhat test              # 41 tests
npx hardhat test --coverage
npx hardhat test --gas-stats
```

## Run everything locally

```sh
npx hardhat node                                              # terminal 1
npx hardhat run scripts/deploy.ts --network localhost         # terminal 2, writes docs/config.js
node monitor/listener.mjs                                     # dashboard on http://127.0.0.1:8090
npx hardhat run scripts/demo-traffic.ts --network localhost   # sample events and one alert
npx http-server docs                                          # the dApp (any static server works)
```

The IPFS scripts need a local IPFS node with the API on port 5001: `npx ipfs init`, then `npx ipfs daemon`.
If npm did not download the IPFS program, run `node node_modules/kubo/src/post-install.js` first.

## Deploy to Sepolia

| Live | |
| --- | --- |
| Contract (source verified) | [`0xAffF4bf46A0D45000E65D3db0ecAa50577adCBB8`](https://eth-sepolia.blockscout.com/address/0xAffF4bf46A0D45000E65D3db0ecAa50577adCBB8) |
| Web page | https://kevinabijuru.github.io/practice-registry/ |

Use a **test-only** wallet that holds a little test ETH from a faucet. There are two ways:

- **With MetaMask (used for the live contract).** The private key never leaves the wallet.
  1. `npx hardhat build`, then `node scripts/deploy-wallet.mjs`
  2. Open http://localhost:5174, connect the wallet and confirm two transactions: the deployment and `addIssuer`.
- **With a script.** Copy `.env.example` to `.env` and fill in the private key. Git ignores `.env`. Never commit it.
  Then run `npx hardhat run scripts/deploy.ts --network sepolia`.

Both ways write the new address to `docs/config.js`. Then:

1. `npx hardhat verify blockscout --network sepolia <address>` (needs no account or API key)
2. Commit `docs/config.js`, so that the web page uses the new address.

## The registry

| Function | Who | What it does |
| --- | --- | --- |
| `addIssuer`, `removeIssuer` | owner | Approve or remove a manufacturer |
| `issue(id, docHash, cid, productCode, expiryDate)` | issuer | Register a batch |
| `revoke(id, reason)` | issuer of the batch, or owner | Recall a batch |
| `verify(id, docHash)` | anyone | `true` only for a known, unchanged, unexpired and not recalled batch |
| `getBatch(id)` | anyone | Read the full record |
| `pause`, `unpause` | owner | Stop new batches in an incident; `verify` and `revoke` keep working |

`id` is the keccak-256 hash of the printed batch number, `docHash` the SHA-256 of the certificate file. The domain
fields are `productCode` and `expiryDate`.

### Versions

| Git tag | Change | Gas for `issue()` |
| --- | --- | --- |
| `registry-v1` | First version | 209,008 |
| `registry-v2-audited` | Audit fixes: revoke rights, expiry in `verify`, two-step ownership, pause | 211,153 |
| `registry-v3-gas` | Four fields packed into one storage slot | 167,228 |

### Known limits

- The owner is one account. For real use it must be a multisig.
- Batches of a removed issuer stay valid until somebody recalls them.
- The contract proves that a certificate was not changed. It cannot prove that the medicine in the box is real.
