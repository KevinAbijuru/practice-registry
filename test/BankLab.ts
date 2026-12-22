import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();
const eth = ethers.parseEther;

async function deploy(name: string) {
  const [owner, alice, mallory] = await ethers.getSigners();
  const bank = await ethers.deployContract(name);
  await bank.connect(alice).deposit({ value: eth("9") });
  const attacker = await ethers.deployContract("Attacker", [await bank.getAddress()], mallory);
  const noReceive = await (await ethers.deployContract("Counter")).getAddress(); // has no receive()
  return { bank, owner, alice, mallory, attacker, noReceive };
}

describe("VulnerableBank (the three bugs)", () => {
  it("reentrancy: 1 ETH drains the deposits of another user", async () => {
    const { bank, alice, attacker } = await deploy("VulnerableBank");
    await attacker.attack({ value: eth("1") });
    expect(await bank.bankBalance()).to.equal(eth("0.1"));
    expect(await ethers.provider.getBalance(attacker)).to.equal(eth("9.9"));
    await expect(bank.connect(alice).withdraw()).to.be.revertedWith("Transfer failed");
  });

  it("access control: a stranger takes the fees", async () => {
    const { bank, mallory } = await deploy("VulnerableBank");
    await bank.connect(mallory).setFeeCollector(mallory.address);
    await expect(bank.collectFees()).to.changeEtherBalance(ethers, mallory, eth("0.09"));
  });

  it("unchecked call: a failed payment erases the recorded fees", async () => {
    const { bank, noReceive } = await deploy("VulnerableBank");
    await bank.setFeeCollector(noReceive);
    await bank.collectFees();
    expect(await bank.collectedFees()).to.equal(0n);
    expect(await bank.bankBalance()).to.equal(eth("9")); // the money never left
  });
});

describe("SafeBank (the three fixes)", () => {
  it("reentrancy: the attack reverts and users can still withdraw", async () => {
    const { bank, alice, attacker } = await deploy("SafeBank");
    await expect(attacker.attack({ value: eth("1") })).to.be.revertedWith("Transfer failed");
    expect(await bank.bankBalance()).to.equal(eth("9"));
    await expect(bank.connect(alice).withdraw()).to.changeEtherBalance(ethers, alice, eth("8.91"));
    await expect(bank.connect(alice).withdraw()).to.be.revertedWith("Nothing to withdraw");
  });

  it("access control: only the owner changes the fee collector", async () => {
    const { bank, alice, mallory } = await deploy("SafeBank");
    await expect(bank.connect(mallory).setFeeCollector(mallory.address)).to.be.revertedWith("Only owner");
    await bank.setFeeCollector(alice.address);
    await expect(bank.collectFees()).to.changeEtherBalance(ethers, alice, eth("0.09"));
  });

  it("checked call: a failed payment reverts and keeps the recorded fees", async () => {
    const { bank, noReceive } = await deploy("SafeBank");
    await bank.setFeeCollector(noReceive);
    await expect(bank.collectFees()).to.be.revertedWith("Fee transfer failed");
    expect(await bank.collectedFees()).to.equal(eth("0.09"));
  });

  it("still rejects a zero deposit", async () => {
    const { bank } = await deploy("SafeBank");
    await expect(bank.deposit()).to.be.revertedWith("Zero deposit");
  });
});
