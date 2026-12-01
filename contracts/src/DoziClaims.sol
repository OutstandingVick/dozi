// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/// @title DoziClaims
/// @notice Holds cNGN for makers until they claim it. Only the Dozi agent can lock funds,
///         and only to payees the owner has allowlisted.
contract DoziClaims {
    /// @notice The token claims are paid in (cNGN).
    IERC20 public immutable token;
    /// @notice The brand owner. Manages payees and the agent.
    address public immutable owner;
    /// @notice The Dozi agent (session key or EOA) allowed to create claims.
    address public agent;
    /// @notice Addresses the agent may pay. Managed by the owner only.
    mapping(address => bool) public isPayee;

    error NotOwner();
    error NotAgent();
    error ZeroAddress();
    error AlreadyPayee(address payee);
    error NotPayee(address payee);

    event AgentSet(address indexed agent);
    event PayeeAdded(address indexed payee);
    event PayeeRemoved(address indexed payee);

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    modifier onlyAgent() {
        if (msg.sender != agent) revert NotAgent();
        _;
    }

    constructor(IERC20 token_, address owner_, address agent_) {
        if (address(token_) == address(0) || owner_ == address(0) || agent_ == address(0)) revert ZeroAddress();
        token = token_;
        owner = owner_;
        agent = agent_;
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
}
