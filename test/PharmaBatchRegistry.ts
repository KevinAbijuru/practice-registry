import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create();

const ID = ethers.id("AMOX-500/LOT-042");
const HASH = ethers.sha256(ethers.toUtf8Bytes("certificate of analysis, lot 042"));
const CID = "bafkreigh2akiscaildcqabsyg3dfr6chu3fgpregiymsck7e7aqa4s52zy";
const CODE = "AMOX-500";
const DAY = 86_400;

describe("PharmaBatchRegistry", () => {
  async function deploy() {
    const [owner, maker, other, pharmacy] = await ethers.getSigners();
    const reg = await ethers.deployContract("PharmaBatchRegistry");
    await reg.addIssuer(maker.address);
    const expiry = (await networkHelpers.time.latest()) + 365 * DAY;
    return { reg, owner, maker, other, pharmacy, expiry };
  }

  async function issued() {
    const f = await deploy();
    await f.reg.connect(f.maker).issue(ID, HASH, CID, CODE, f.expiry);
    return f;
  }

  const load = networkHelpers.loadFixture;

  describe("issuers", () => {
    it("sets the deployer as owner", async () => {
      const { reg, owner } = await load(deploy);
      expect(await reg.owner()).to.equal(owner.address);
    });

    it("owner adds an issuer and the event is emitted", async () => {
      const { reg, other } = await load(deploy);
      await expect(reg.addIssuer(other.address)).to.emit(reg, "IssuerAdded").withArgs(other.address);
      expect(await reg.isIssuer(other.address)).to.equal(true);
    });

    it("rejects addIssuer from a non-owner", async () => {
      const { reg, maker, other } = await load(deploy);
      await expect(reg.connect(maker).addIssuer(other.address)).to.be.revertedWithCustomError(reg, "OwnableUnauthorizedAccount");
    });

    it("rejects the zero address and duplicates", async () => {
      const { reg, maker } = await load(deploy);
      await expect(reg.addIssuer(ethers.ZeroAddress)).to.be.revertedWithCustomError(reg, "ZeroAddress");
      await expect(reg.addIssuer(maker.address)).to.be.revertedWithCustomError(reg, "AlreadyIssuer");
    });

    it("removed issuer can no longer issue", async () => {
      const { reg, maker, expiry } = await load(deploy);
      await expect(reg.removeIssuer(maker.address)).to.emit(reg, "IssuerRemoved").withArgs(maker.address);
      await expect(reg.connect(maker).issue(ID, HASH, CID, CODE, expiry)).to.be.revertedWithCustomError(reg, "NotIssuer");
    });

    it("rejects removeIssuer from a non-owner or for an unknown issuer", async () => {
      const { reg, maker, other } = await load(deploy);
      await expect(reg.connect(other).removeIssuer(maker.address)).to.be.revertedWithCustomError(reg, "OwnableUnauthorizedAccount");
      await expect(reg.removeIssuer(other.address)).to.be.revertedWithCustomError(reg, "UnknownIssuer");
    });
  });

  describe("issue", () => {
    it("stores every field and emits BatchIssued", async () => {
      const { reg, maker, expiry } = await load(deploy);
      await expect(reg.connect(maker).issue(ID, HASH, CID, CODE, expiry))
        .to.emit(reg, "BatchIssued")
        .withArgs(ID, maker.address, HASH, CID, expiry);
      const b = await reg.getBatch(ID);
      expect(b.docHash).to.equal(HASH);
      expect(b.cid).to.equal(CID);
      expect(b.productCode).to.equal(CODE);
      expect(b.expiryDate).to.equal(expiry);
      expect(b.issuedAt).to.equal(await networkHelpers.time.latest());
      expect(b.issuer).to.equal(maker.address);
      expect(b.revoked).to.equal(false);
    });

    it("rejects a caller who is not an issuer", async () => {
      const { reg, other, expiry } = await load(deploy);
      await expect(reg.connect(other).issue(ID, HASH, CID, CODE, expiry)).to.be.revertedWithCustomError(reg, "NotIssuer");
    });

    it("rejects a duplicate id", async () => {
      const { reg, maker, expiry } = await load(issued);
      await expect(reg.connect(maker).issue(ID, HASH, CID, CODE, expiry)).to.be.revertedWithCustomError(reg, "BatchExists");
    });

    it("rejects an empty hash", async () => {
      const { reg, maker, expiry } = await load(deploy);
      await expect(reg.connect(maker).issue(ID, ethers.ZeroHash, CID, CODE, expiry)).to.be.revertedWithCustomError(reg, "EmptyHash");
    });

    it("rejects an expiry date that does not fit in the packed field", async () => {
      const { reg, maker } = await load(deploy);
      await expect(reg.connect(maker).issue(ID, HASH, CID, CODE, 2n ** 40n)).to.be.revertedWithCustomError(reg, "InvalidExpiry");
    });

    it("rejects an expiry date that is not in the future", async () => {
      const { reg, maker } = await load(deploy);
      const now = await networkHelpers.time.latest();
      await expect(reg.connect(maker).issue(ID, HASH, CID, CODE, now)).to.be.revertedWithCustomError(reg, "InvalidExpiry");
    });
  });

  describe("verify", () => {
    it("is true for the right hash, false for a wrong hash or unknown id", async () => {
      const { reg, pharmacy } = await load(issued);
      const asPharmacy = reg.connect(pharmacy);
      expect(await asPharmacy.verify(ID, HASH)).to.equal(true);
      expect(await asPharmacy.verify(ID, ethers.id("forged"))).to.equal(false);
      expect(await asPharmacy.verify(ethers.id("unknown"), HASH)).to.equal(false);
    });

    it("getBatch reverts for an unknown id", async () => {
      const { reg } = await load(deploy);
      await expect(reg.getBatch(ID)).to.be.revertedWithCustomError(reg, "BatchNotFound");
    });
  });

  describe("revoke", () => {
    it("marks the batch, keeps the record and makes verify false", async () => {
      const { reg, maker } = await load(issued);
      await expect(reg.connect(maker).revoke(ID, "failed stability test"))
        .to.emit(reg, "BatchRevoked")
        .withArgs(ID, maker.address, "failed stability test");
      expect(await reg.verify(ID, HASH)).to.equal(false);
      expect((await reg.getBatch(ID)).revoked).to.equal(true);
    });

    it("rejects a stranger, an unknown id and a second revoke", async () => {
      const { reg, maker, other } = await load(issued);
      await expect(reg.connect(other).revoke(ID, "x")).to.be.revertedWithCustomError(reg, "NotBatchIssuer");
      await expect(reg.connect(maker).revoke(ethers.id("unknown"), "x")).to.be.revertedWithCustomError(reg, "BatchNotFound");
      await reg.connect(maker).revoke(ID, "x");
      await expect(reg.connect(maker).revoke(ID, "x")).to.be.revertedWithCustomError(reg, "AlreadyRevoked");
    });
  });

  describe("audit fixes", () => {
    it("H-01: an issuer cannot revoke another issuer's batch", async () => {
      const { reg, other } = await load(issued);
      await reg.addIssuer(other.address);
      await expect(reg.connect(other).revoke(ID, "sabotage")).to.be.revertedWithCustomError(reg, "NotBatchIssuer");
      expect(await reg.verify(ID, HASH)).to.equal(true);
    });

    it("H-01: a removed issuer cannot revoke, the owner still can", async () => {
      const { reg, maker, owner } = await load(issued);
      await reg.removeIssuer(maker.address);
      await expect(reg.connect(maker).revoke(ID, "x")).to.be.revertedWithCustomError(reg, "NotBatchIssuer");
      await expect(reg.revoke(ID, "recall")).to.emit(reg, "BatchRevoked").withArgs(ID, owner.address, "recall");
    });

    it("M-01: verify is false once the batch has expired", async () => {
      const { reg, expiry } = await load(issued);
      await networkHelpers.time.increaseTo(expiry - 1);
      expect(await reg.verify(ID, HASH)).to.equal(true);
      await networkHelpers.time.increaseTo(expiry);
      expect(await reg.verify(ID, HASH)).to.equal(false);
    });

    it("M-02: ownership moves only after the new owner accepts", async () => {
      const { reg, owner, other } = await load(deploy);
      await expect(reg.connect(other).transferOwnership(other.address)).to.be.revertedWithCustomError(reg, "OwnableUnauthorizedAccount");
      await reg.transferOwnership(other.address);
      expect(await reg.owner()).to.equal(owner.address);
      await expect(reg.acceptOwnership()).to.be.revertedWithCustomError(reg, "OwnableUnauthorizedAccount");
      await expect(reg.connect(other).acceptOwnership()).to.emit(reg, "OwnershipTransferred").withArgs(owner.address, other.address);
      expect(await reg.owner()).to.equal(other.address);
    });

    it("L-01: pause blocks issue but not revoke or verify", async () => {
      const { reg, maker, expiry } = await load(issued);
      await expect(reg.connect(maker).pause()).to.be.revertedWithCustomError(reg, "OwnableUnauthorizedAccount");
      await reg.pause();
      await expect(reg.connect(maker).issue(ethers.id("new"), HASH, CID, CODE, expiry)).to.be.revertedWithCustomError(reg, "EnforcedPause");
      expect(await reg.verify(ID, HASH)).to.equal(true);
      await reg.connect(maker).revoke(ID, "recall during incident");
      await expect(reg.connect(maker).unpause()).to.be.revertedWithCustomError(reg, "OwnableUnauthorizedAccount");
      await reg.unpause();
      await reg.connect(maker).issue(ethers.id("new"), HASH, CID, CODE, expiry);
    });
  });
});
