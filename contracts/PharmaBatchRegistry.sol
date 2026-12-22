// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Ownable, Ownable2Step} from "@openzeppelin/contracts/access/Ownable2Step.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";

/// @title Practice registry: pharmacy batch authenticity
/// @notice Approved manufacturers register medicine batches; anyone can verify one.
contract PharmaBatchRegistry is Ownable2Step, Pausable {
    struct Batch {
        bytes32 docHash; // hash of the batch certificate, never the certificate itself
        string cid; // IPFS content identifier of the certificate
        string productCode; // domain field
        // The next four fields share one 32-byte slot (20 + 5 + 5 + 1 bytes).
        address issuer;
        uint40 expiryDate; // domain field, unix seconds
        uint40 issuedAt;
        bool revoked;
    }

    mapping(address => bool) public isIssuer;
    mapping(bytes32 => Batch) private batches;

    event IssuerAdded(address indexed issuer);
    event IssuerRemoved(address indexed issuer);
    event BatchIssued(bytes32 indexed id, address indexed issuer, bytes32 docHash, string cid, uint256 expiryDate);
    event BatchRevoked(bytes32 indexed id, address indexed by, string reason);

    error NotIssuer();
    error ZeroAddress();
    error AlreadyIssuer();
    error UnknownIssuer();
    error EmptyHash();
    error InvalidExpiry();
    error BatchExists();
    error BatchNotFound();
    error AlreadyRevoked();
    error NotBatchIssuer();

    modifier onlyIssuer() {
        if (!isIssuer[msg.sender]) revert NotIssuer();
        _;
    }

    constructor() Ownable(msg.sender) {}

    /// @notice Stops new batches during an incident; revoke and verify keep working.
    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function addIssuer(address issuer) external onlyOwner {
        if (issuer == address(0)) revert ZeroAddress();
        if (isIssuer[issuer]) revert AlreadyIssuer();
        isIssuer[issuer] = true;
        emit IssuerAdded(issuer);
    }

    function removeIssuer(address issuer) external onlyOwner {
        if (!isIssuer[issuer]) revert UnknownIssuer();
        isIssuer[issuer] = false;
        emit IssuerRemoved(issuer);
    }

    function issue(
        bytes32 id,
        bytes32 docHash,
        string calldata cid,
        string calldata productCode,
        uint256 expiryDate
    ) external onlyIssuer whenNotPaused {
        if (docHash == bytes32(0)) revert EmptyHash();
        if (expiryDate <= block.timestamp || expiryDate > type(uint40).max) revert InvalidExpiry();
        if (batches[id].issuedAt != 0) revert BatchExists();
        batches[id] = Batch(docHash, cid, productCode, msg.sender, uint40(expiryDate), uint40(block.timestamp), false);
        emit BatchIssued(id, msg.sender, docHash, cid, expiryDate);
    }

    /// @notice Recall a batch: the active issuer that registered it, or the owner.
    function revoke(bytes32 id, string calldata reason) external {
        Batch storage b = batches[id];
        if (b.issuedAt == 0) revert BatchNotFound();
        if (msg.sender != owner() && (msg.sender != b.issuer || !isIssuer[msg.sender])) revert NotBatchIssuer();
        if (b.revoked) revert AlreadyRevoked();
        b.revoked = true;
        emit BatchRevoked(id, msg.sender, reason);
    }

    /// @return true only if the batch exists, the hash matches, it is not revoked and not expired
    function verify(bytes32 id, bytes32 docHash) external view returns (bool) {
        Batch storage b = batches[id];
        return b.issuedAt != 0 && b.docHash == docHash && !b.revoked && block.timestamp < b.expiryDate;
    }

    function getBatch(bytes32 id) external view returns (Batch memory) {
        if (batches[id].issuedAt == 0) revert BatchNotFound();
        return batches[id];
    }
}
