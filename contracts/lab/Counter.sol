// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title Counter - Session 2.1 consensus simulation lab (local network only)
contract Counter {
    uint256 public count;
    uint256 public constant MAX = 10;
    event Incremented(uint256 newCount, address by);

    function increment() external {
        require(count < MAX, "Counter: maximum reached"); // call 11 times to see a revert
        count += 1;
        emit Incremented(count, msg.sender);
    }

    function reset() external {
        count = 0;
    }
}
