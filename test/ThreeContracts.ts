import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();
const PRICE = ethers.parseEther("0.01");

describe("SavingsGroup", () => {
  async function deploy() {
    const [owner, alice, bob] = await ethers.getSigners();
    const c = await ethers.deployContract("SavingsGroup");
    await c.addMember(alice.address);
    return { c, owner, alice, bob };
  }

  it("member deposits, balance grows and event is emitted", async () => {
    const { c, alice } = await deploy();
    await expect(c.connect(alice).deposit({ value: 100n })).to.emit(c, "Deposited").withArgs(alice.address, 100n, 100n);
    await c.connect(alice).deposit({ value: 50n });
    expect(await c.balanceOf(alice.address)).to.equal(150n);
  });

  it("only the owner adds members, once each", async () => {
    const { c, alice, bob } = await deploy();
    await expect(c.connect(alice).addMember(bob.address)).to.be.revertedWithCustomError(c, "NotOwner");
    await expect(c.addMember(alice.address)).to.be.revertedWithCustomError(c, "AlreadyMember");
    await expect(c.addMember(bob.address)).to.emit(c, "MemberAdded").withArgs(bob.address);
  });

  it("rejects non-members and zero deposits", async () => {
    const { c, alice, bob } = await deploy();
    await expect(c.connect(bob).deposit({ value: 1n })).to.be.revertedWithCustomError(c, "NotMember");
    await expect(c.connect(alice).deposit()).to.be.revertedWithCustomError(c, "ZeroDeposit");
  });
});

describe("ProduceLog", () => {
  async function deploy() {
    const [owner, collector, farmer] = await ethers.getSigners();
    const c = await ethers.deployContract("ProduceLog");
    await c.approveCollector(collector.address);
    return { c, owner, collector, farmer };
  }

  it("approved collector logs a delivery", async () => {
    const { c, collector, farmer } = await deploy();
    await expect(c.connect(collector).logDelivery(farmer.address, 1200, 0)).to.emit(c, "DeliveryLogged").withArgs(0, farmer.address, 1200, 0);
    const d = await c.deliveries(0);
    expect(d.farmer).to.equal(farmer.address);
    expect(d.kg).to.equal(1200);
    expect(await c.count()).to.equal(1);
  });

  it("rejects an unapproved caller, zero weight and a non-owner approving", async () => {
    const { c, collector, farmer } = await deploy();
    await expect(c.connect(farmer).logDelivery(farmer.address, 5, 0)).to.be.revertedWithCustomError(c, "NotCollector");
    await expect(c.connect(collector).logDelivery(farmer.address, 0, 0)).to.be.revertedWithCustomError(c, "ZeroWeight");
    await expect(c.connect(farmer).approveCollector(farmer.address)).to.be.revertedWithCustomError(c, "NotOwner");
  });
});

describe("TicketSale", () => {
  async function deploy() {
    const [owner, a, b, d] = await ethers.getSigners();
    const c = await ethers.deployContract("TicketSale", [PRICE, 2]);
    return { c, owner, a, b, d };
  }

  it("sells tickets at the fixed price", async () => {
    const { c, a } = await deploy();
    await expect(c.connect(a).buy({ value: PRICE })).to.emit(c, "TicketBought").withArgs(a.address, 1);
    expect(await c.ticketsOf(a.address)).to.equal(1);
  });

  it("rejects the wrong amount and a sold-out sale", async () => {
    const { c, a, b, d } = await deploy();
    await expect(c.connect(a).buy({ value: 1n })).to.be.revertedWithCustomError(c, "WrongAmount").withArgs(1n, PRICE);
    await c.connect(a).buy({ value: PRICE });
    await c.connect(b).buy({ value: PRICE });
    await expect(c.connect(d).buy({ value: PRICE })).to.be.revertedWithCustomError(c, "SoldOut");
  });

  it("only the owner withdraws the takings", async () => {
    const { c, owner, a } = await deploy();
    await c.connect(a).buy({ value: PRICE });
    await expect(c.connect(a).withdraw()).to.be.revertedWithCustomError(c, "NotOwner");
    await expect(c.withdraw()).to.changeEtherBalances(ethers, [owner, c], [PRICE, -PRICE]);
  });

  it("reverts when the owner cannot receive Ether", async () => {
    const [, a] = await ethers.getSigners();
    const f = await ethers.deployContract("RejectingOwner");
    await f.deploySale(PRICE, 1);
    const sale = await ethers.getContractAt("TicketSale", await f.sale());
    await sale.connect(a).buy({ value: PRICE });
    await expect(f.withdraw()).to.be.revertedWithCustomError(sale, "WithdrawFailed");
  });
});
