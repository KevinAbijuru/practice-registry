// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {ERC721URIStorage} from "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @notice Farm-input voucher; only the owner can mint.
contract InputVoucher is ERC20, Ownable {
    constructor() ERC20("Farm Input Voucher", "FIV") Ownable(msg.sender) {}

    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }
}

/// @notice Skill badge that stays with the person who earned it.
contract SkillBadge is ERC721URIStorage, Ownable {
    uint256 public nextId;

    error NonTransferable();

    constructor() ERC721("Skill Badge", "SKILL") Ownable(msg.sender) {}

    function mint(address to, string calldata uri) external onlyOwner returns (uint256 id) {
        id = nextId++;
        _mint(to, id);
        _setTokenURI(id, uri);
    }

    /// @dev Every mint, transfer and burn goes through _update; only mint and burn are allowed.
    function _update(address to, uint256 id, address auth) internal override returns (address from) {
        from = super._update(to, id, auth);
        if (from != address(0) && to != address(0)) revert NonTransferable();
    }
}
