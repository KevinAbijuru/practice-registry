// Session 2.4: mint both tokens and show that the badge cannot be transferred.
// Needs a local IPFS node (API on port 5001) for the badge metadata.
import { readFileSync } from "node:fs";
import { network } from "hardhat";

const form = new FormData();
form.append("file", new Blob([readFileSync("metadata/skill-badge.json")]), "skill-badge.json");
const added = await fetch("http://127.0.0.1:5001/api/v0/add?cid-version=1", { method: "POST", body: form });
if (!added.ok) throw new Error(`IPFS add failed: ${added.status}`);
const uri = `ipfs://${(await added.json()).Hash}`;

const { ethers } = await network.create();
const [owner, student, friend] = await ethers.getSigners();
const voucher = await ethers.deployContract("InputVoucher");
await (await voucher.mint(student.address, 100n)).wait();
console.log("ERC-20  ", await voucher.symbol(), "at", await voucher.getAddress());
console.log("Owner minted 100, balance of student:", (await voucher.balanceOf(student.address)).toString());
await voucher.connect(student).mint.staticCall(student.address, 1n).catch((e) => console.log("Student mints   :", e.message.slice(0, 110)));

const badge = await ethers.deployContract("SkillBadge");
await (await badge.mint(student.address, uri)).wait();
console.log("\nERC-721 ", await badge.symbol(), "at", await badge.getAddress());
console.log("Badge 0 owner   :", await badge.ownerOf(0));
console.log("Balance         :", (await badge.balanceOf(student.address)).toString());
console.log("tokenURI        :", await badge.tokenURI(0));
await badge.connect(student).transferFrom.staticCall(student.address, friend.address, 0).catch((e) => console.log("Student transfers:", e.message.slice(0, 110)));
console.log("Badge 0 owner   :", await badge.ownerOf(0), "(unchanged)");
console.log("Deployer        :", owner.address);
