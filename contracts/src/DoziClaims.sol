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

    error NotOwner();
    error NotAgent();
    error ZeroAddress();

    event AgentSet(address indexed agent);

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
}
