// Session 2.8 B: gas for storing a hash versus a 200-character text.
import { network } from "hardhat";

const { ethers } = await network.create();
const lab = await ethers.deployContract("GasLab");
const text = "Batch 042 of AMOX-500, 1,200 packs, manufactured in Kigali, assay 99.2 percent, released by quality control. ".repeat(3).slice(0, 200);
const gas = async (tx: Promise<{ wait(): Promise<{ gasUsed: bigint } | null> }>) => (await (await tx).wait())!.gasUsed;

const a = await gas(lab.issueHash(1, ethers.id(text)));
const b = await gas(lab.issueText(1, text));
console.log("text length", text.length);
console.log("case               |     gas | fee at 2 gwei (ETH) | fee at 20 gwei (ETH)");
for (const [name, g] of [["(a) bytes32 hash", a], ["(b) 200-char string", b]] as const)
  console.log(name.padEnd(18), "|", String(g).padStart(7), "|", ethers.formatUnits(g * 2n, "gwei").padStart(19), "|", ethers.formatUnits(g * 20n, "gwei").padStart(19));
console.log("ratio b / a:", (Number(b) / Number(a)).toFixed(2));
