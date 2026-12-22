// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @notice Members save Ether together; every deposit is public.
contract SavingsGroup {
    address public immutable owner;
    mapping(address => bool) public isMember;
    mapping(address => uint256) private balances;

    event MemberAdded(address indexed member);
    event Deposited(address indexed member, uint256 amount, uint256 newBalance);

    error NotOwner();
    error NotMember();
    error AlreadyMember();
    error ZeroDeposit();

    constructor() {
        owner = msg.sender;
    }

    function addMember(address member) external {
        if (msg.sender != owner) revert NotOwner();
        if (isMember[member]) revert AlreadyMember();
        isMember[member] = true;
        emit MemberAdded(member);
    }

    // shortcut: the brief asks for no withdrawal, so deposits stay locked; add one before any real use
    function deposit() external payable {
        if (!isMember[msg.sender]) revert NotMember();
        if (msg.value == 0) revert ZeroDeposit();
        balances[msg.sender] += msg.value;
        emit Deposited(msg.sender, msg.value, balances[msg.sender]);
    }

    function balanceOf(address member) external view returns (uint256) {
        return balances[member];
    }
}

/// @notice Approved collectors log farm deliveries.
contract ProduceLog {
    enum Grade { A, B, C }

    struct Delivery {
        address farmer;
        uint32 kg;
        Grade grade;
        uint64 timestamp;
    }

    address public immutable owner;
    mapping(address => bool) public isCollector;
    Delivery[] public deliveries;

    event CollectorApproved(address indexed collector);
    event DeliveryLogged(uint256 indexed index, address indexed farmer, uint32 kg, Grade grade);

    error NotOwner();
    error NotCollector();
    error ZeroWeight();

    constructor() {
        owner = msg.sender;
    }

    function approveCollector(address collector) external {
        if (msg.sender != owner) revert NotOwner();
        isCollector[collector] = true;
        emit CollectorApproved(collector);
    }

    function logDelivery(address farmer, uint32 kg, Grade grade) external {
        if (!isCollector[msg.sender]) revert NotCollector();
        if (kg == 0) revert ZeroWeight();
        deliveries.push(Delivery(farmer, kg, grade, uint64(block.timestamp)));
        emit DeliveryLogged(deliveries.length - 1, farmer, kg, grade);
    }

    function count() external view returns (uint256) {
        return deliveries.length;
    }
}

/// @notice Fixed price, limited number of tickets.
contract TicketSale {
    address public immutable owner;
    uint256 public immutable price;
    uint256 public immutable maxTickets;
    uint256 public sold;
    mapping(address => uint256) public ticketsOf;

    event TicketBought(address indexed buyer, uint256 indexed ticketNumber);
    event Withdrawn(address indexed to, uint256 amount);

    error SoldOut();
    error WrongAmount(uint256 sent, uint256 required);
    error NotOwner();
    error WithdrawFailed();

    constructor(uint256 price_, uint256 maxTickets_) {
        owner = msg.sender;
        price = price_;
        maxTickets = maxTickets_;
    }

    function buy() external payable {
        if (sold == maxTickets) revert SoldOut();
        if (msg.value != price) revert WrongAmount(msg.value, price);
        sold++;
        ticketsOf[msg.sender]++;
        emit TicketBought(msg.sender, sold);
    }

    function withdraw() external {
        if (msg.sender != owner) revert NotOwner();
        uint256 amount = address(this).balance;
        emit Withdrawn(owner, amount);
        (bool ok, ) = owner.call{value: amount}("");
        if (!ok) revert WithdrawFailed();
    }
}
