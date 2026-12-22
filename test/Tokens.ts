import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();
const URI = "ipfs://bafkreigh2akiscaildcqabsyg3dfr6chu3fgpregiymsck7e7aqa4s52zy";

describe("InputVoucher (ERC-20)", () => {
  it("only the owner mints; holders can transfer", async () => {
    const [, farmer, dealer] = await ethers.getSigners();
    const v = await ethers.deployContract("InputVoucher");
    await v.mint(farmer.address, 100n);
    expect(await v.balanceOf(farmer.address)).to.equal(100n);
    await v.connect(farmer).transfer(dealer.address, 40n);
    expect(await v.balanceOf(dealer.address)).to.equal(40n);
    await expect(v.connect(farmer).mint(farmer.address, 1n)).to.be.revertedWithCustomError(v, "OwnableUnauthorizedAccount");
  });
});

describe("SkillBadge (non-transferable ERC-721)", () => {
  async function deploy() {
    const [owner, student, friend] = await ethers.getSigners();
    const b = await ethers.deployContract("SkillBadge");
    await b.mint(student.address, URI);
    return { b, owner, student, friend };
  }

  it("mints with IPFS metadata", async () => {
    const { b, student } = await deploy();
    expect(await b.balanceOf(student.address)).to.equal(1n);
    expect(await b.ownerOf(0)).to.equal(student.address);
    expect(await b.tokenURI(0)).to.equal(URI);
  });

  it("cannot be transferred, even by an approved address", async () => {
    const { b, student, friend } = await deploy();
    await expect(b.connect(student).transferFrom(student.address, friend.address, 0)).to.be.revertedWithCustomError(b, "NonTransferable");
    await b.connect(student).approve(friend.address, 0);
    await expect(b.connect(friend).transferFrom(student.address, friend.address, 0)).to.be.revertedWithCustomError(b, "NonTransferable");
    expect(await b.ownerOf(0)).to.equal(student.address);
  });

  it("only the owner mints", async () => {
    const { b, student } = await deploy();
    await expect(b.connect(student).mint(student.address, URI)).to.be.revertedWithCustomError(b, "OwnableUnauthorizedAccount");
  });
});
