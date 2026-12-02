// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @title DoziClaims
/// @notice Holds cNGN for makers until they claim it. Only the Dozi agent can lock funds,
///         and only to payees the owner has allowlisted.
contract DoziClaims is ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    struct Claim {
        address payee;
        uint64 createdAt;
        bool settled;
        bytes32 orderId;
        uint256 amount;
    }

    /// @notice The token claims are paid in (cNGN).
    IERC20 public immutable token;
    /// @notice The brand owner. Manages payees and the agent.
    address public immutable owner;
    /// @notice The Dozi agent (session key or EOA) allowed to create claims.
    address public agent;
    /// @notice Seconds after creation before the owner may reclaim an unclaimed claim.
    uint256 public immutable reclaimDelay;
    /// @notice Addresses the agent may pay. Managed by the owner only.
    mapping(address => bool) public isPayee;
    /// @notice True once an order has been paid. An order can be paid only once.
    mapping(bytes32 => bool) public orderPaid;
    /// @notice Claims by id. Ids start at 1.
    mapping(uint256 => Claim) public claims;
    /// @notice Number of claims created so far (also the latest claim id).
    uint256 public claimCount;

    error NotOwner();
    error NotAgent();
    error ZeroAddress();
    error AlreadyPayee(address payee);
    error NotPayee(address payee);
    error OrderAlreadyPaid(bytes32 orderId);
    error LengthMismatch();
    error EmptyOrder();
    error ZeroAmount();
    error UnknownClaim(uint256 claimId);
    error NotClaimPayee();
    error AlreadySettled(uint256 claimId);
    error ReclaimTooEarly(uint256 claimId, uint256 availableAt);

    event AgentSet(address indexed agent);
    event PayeeAdded(address indexed payee);
    event PayeeRemoved(address indexed payee);
    event Claimed(uint256 indexed claimId, address indexed payee, uint256 amount);
    event Reclaimed(uint256 indexed claimId, address indexed to, uint256 amount);
    event ClaimCreated(uint256 indexed claimId, bytes32 indexed orderId, address indexed payee, uint256 amount);

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier onlyAgent() {
        if (msg.sender != agent) revert NotAgent();
        _;
    }

    constructor(IERC20 token_, address owner_, address agent_, uint256 reclaimDelay_) {
        if (address(token_) == address(0) || owner_ == address(0) || agent_ == address(0)) revert ZeroAddress();
        token = token_;
        owner = owner_;
        agent = agent_;
        reclaimDelay = reclaimDelay_;
        emit AgentSet(agent_);
    }

    /// @notice Replace the agent, e.g. after rotating or revoking a session key.
    function setAgent(address agent_) external onlyOwner {
        if (agent_ == address(0)) revert ZeroAddress();
        agent = agent_;
        emit AgentSet(agent_);
    }

    /// @notice Allow the agent to pay `payee`.
    function addPayee(address payee) external onlyOwner {
        if (payee == address(0)) revert ZeroAddress();
        if (isPayee[payee]) revert AlreadyPayee(payee);
        isPayee[payee] = true;
        emit PayeeAdded(payee);
    }

    /// @notice Stop the agent paying `payee`. Existing claims stay claimable.
    function removePayee(address payee) external onlyOwner {
        if (!isPayee[payee]) revert NotPayee(payee);
        isPayee[payee] = false;
        emit PayeeRemoved(payee);
    }

    /// @notice Lock each payee's share of an order. Pulls the total from the agent.
    /// @dev Reverts if the order was already paid, so a retried run cannot double-pay.
    function createClaims(bytes32 orderId, address[] calldata payees, uint256[] calldata amounts)
        external
        onlyAgent
        whenNotPaused
        nonReentrant
        returns (uint256 firstClaimId)
    {
        if (orderPaid[orderId]) revert OrderAlreadyPaid(orderId);
        uint256 n = payees.length;
        if (n == 0) revert EmptyOrder();
        if (n != amounts.length) revert LengthMismatch();

        orderPaid[orderId] = true;
        firstClaimId = claimCount + 1;
        uint256 total;
        for (uint256 i; i < n; ++i) {
            address payee = payees[i];
            uint256 amount = amounts[i];
            if (!isPayee[payee]) revert NotPayee(payee);
            if (amount == 0) revert ZeroAmount();
            total += amount;
            uint256 id = ++claimCount;
            claims[id] = Claim({
                payee: payee,
                createdAt: uint64(block.timestamp),
                settled: false,
                orderId: orderId,
                amount: amount
            });
            emit ClaimCreated(id, orderId, payee, amount);
        }
        token.safeTransferFrom(msg.sender, address(this), total);
    }

    /// @notice Withdraw a claim. Only that claim's payee can call this.
    function claim(uint256 claimId) external whenNotPaused nonReentrant {
        Claim storage c = _openClaim(claimId);
        if (msg.sender != c.payee) revert NotClaimPayee();
        c.settled = true;
        emit Claimed(claimId, c.payee, c.amount);
        token.safeTransfer(c.payee, c.amount);
    }

    /// @notice Return an unclaimed claim to the owner once `reclaimDelay` has passed.
    /// @dev Works while paused, so funds can always be recovered.
    function reclaim(uint256 claimId) external onlyOwner nonReentrant {
        Claim storage c = _openClaim(claimId);
        uint256 availableAt = uint256(c.createdAt) + reclaimDelay;
        if (block.timestamp < availableAt) revert ReclaimTooEarly(claimId, availableAt);
        c.settled = true;
        emit Reclaimed(claimId, owner, c.amount);
        token.safeTransfer(owner, c.amount);
    }

    /// @notice Kill switch: stops new claims and withdrawals.
    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function _openClaim(uint256 claimId) internal view returns (Claim storage c) {
        c = claims[claimId];
        if (c.payee == address(0)) revert UnknownClaim(claimId);
        if (c.settled) revert AlreadySettled(claimId);
    }
}
