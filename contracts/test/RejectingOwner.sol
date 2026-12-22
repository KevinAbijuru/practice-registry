// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {TicketSale} from "../ThreeContracts.sol";

/// @dev Test helper: owns a TicketSale but has no receive(), so withdraw must revert.
contract RejectingOwner {
    TicketSale public sale;

    function deploySale(uint256 price, uint256 max) external {
        sale = new TicketSale(price, max);
    }

    function withdraw() external {
        sale.withdraw();
    }
}
