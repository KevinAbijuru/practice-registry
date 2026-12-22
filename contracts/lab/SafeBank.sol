// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title SafeBank - Session 3.2 lab: VulnerableBank with its three bugs fixed
contract SafeBank is ReentrancyGuard {
    address public owner;
    address public feeCollector;
    uint256 public collectedFees;
    mapping(address => uint256) public balances;

    event Deposited(address indexed user, uint256 amount);
    event Withdrawn(address indexed user, uint256 amount);

    constructor() {
        owner = msg.sender;
        feeCollector = msg.sender;
    }

    function deposit() external payable {
        require(msg.value > 0, "Zero deposit");
        uint256 fee = msg.value / 100; // 1% fee
        collectedFees += fee;
        balances[msg.sender] += msg.value - fee;
        emit Deposited(msg.sender, msg.value);
    }

    function withdraw() external nonReentrant {
        uint256 amount = balances[msg.sender];
        require(amount > 0, "Nothing to withdraw");
        balances[msg.sender] = 0; // effect before the interaction
        (bool ok, ) = msg.sender.call{value: amount}("");
        require(ok, "Transfer failed");
        emit Withdrawn(msg.sender, amount);
    }

    function setFeeCollector(address newCollector) external {
        require(msg.sender == owner, "Only owner");
        feeCollector = newCollector;
    }

    function collectFees() external {
        uint256 amount = collectedFees;
        collectedFees = 0;
        (bool ok, ) = feeCollector.call{value: amount}("");
        require(ok, "Fee transfer failed");
    }

    function bankBalance() external view returns (uint256) {
        return address(this).balance;
    }
}
