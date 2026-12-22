// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @notice Session 2.8 B: cost of anchoring a hash versus storing the text itself.
contract GasLab {
    mapping(uint256 => bytes32) public hashes;
    mapping(uint256 => string) public texts;

    function issueHash(uint256 id, bytes32 docHash) external {
        hashes[id] = docHash;
    }

    function issueText(uint256 id, string calldata text) external {
        texts[id] = text;
    }
}
