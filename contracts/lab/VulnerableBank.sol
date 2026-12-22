// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title VulnerableBank - Session 3.2 attack-and-fix lab
/// @notice TEACHING CONTRACT. Contains THREE deliberate bugs. Deploy on a LOCAL network only.
contract VulnerableBank {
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

    function withdraw() external {
        uint256 amount = balances[msg.sender];
        require(amount > 0, "Nothing to withdraw");
        (bool ok, ) = msg.sender.call{value: amount}("");
        require(ok, "Transfer failed");
        balances[msg.sender] = 0;
        emit Withdrawn(msg.sender, amount);
    }

    function setFeeCollector(address newCollector) external {
        feeCollector = newCollector;
    }

    function collectFees() external {
        uint256 amount = collectedFees;
        collectedFees = 0;
        feeCollector.call{value: amount}("");
    }

    function bankBalance() external view returns (uint256) {
        return address(this).balance;
    }
}
