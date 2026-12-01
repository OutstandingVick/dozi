// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {DoziClaims} from "../src/DoziClaims.sol";

/// @notice Deploys DoziClaims.
///
/// Env:
///   OWNER_ADDRESS        brand owner (required)
///   AGENT_ADDRESS        Dozi agent address (required)
///   CNGN_ADDRESS         token; defaults to cNGN on Celo mainnet, required elsewhere
///   RECLAIM_DELAY_DAYS   defaults to 30
///
/// Mainnet:
///   forge script script/DeployDoziClaims.s.sol --rpc-url celo --broadcast --private-key $DEPLOYER_PRIVATE_KEY
/// Celo Sepolia:
///   CNGN_ADDRESS=0x... forge script script/DeployDoziClaims.s.sol --rpc-url celo_sepolia --broadcast --private-key $DEPLOYER_PRIVATE_KEY
contract DeployDoziClaims is Script {
    uint256 internal constant CELO_MAINNET = 42220;
    address internal constant CNGN_MAINNET = 0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f;

    error MissingToken(uint256 chainId);

    function run() external returns (DoziClaims claims) {
        address owner = vm.envAddress("OWNER_ADDRESS");
        address agent = vm.envAddress("AGENT_ADDRESS");
        uint256 delayDays = vm.envOr("RECLAIM_DELAY_DAYS", uint256(30));
        address token = vm.envOr("CNGN_ADDRESS", block.chainid == CELO_MAINNET ? CNGN_MAINNET : address(0));
        if (token == address(0)) revert MissingToken(block.chainid);

        vm.startBroadcast();
        claims = new DoziClaims(IERC20(token), owner, agent, delayDays * 1 days);
        vm.stopBroadcast();

        console2.log("chainId", block.chainid);
        console2.log("DoziClaims", address(claims));
        console2.log("token", token);
        console2.log("owner", owner);
        console2.log("agent", agent);
        console2.log("reclaimDelay (s)", delayDays * 1 days);
    }
}
