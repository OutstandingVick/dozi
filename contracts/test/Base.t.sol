// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {DoziClaims} from "../src/DoziClaims.sol";
import {MockCNGN} from "./mocks/MockCNGN.sol";

abstract contract BaseTest is Test {
    MockCNGN internal cngn;
    DoziClaims internal claims;

    address internal owner = makeAddr("owner");
    address internal agent = makeAddr("agent");
    address internal tailor = makeAddr("tailor");
    address internal rider = makeAddr("rider");
    address internal stranger = makeAddr("stranger");
    uint256 internal constant RECLAIM_DELAY = 30 days;

    function setUp() public virtual {
        cngn = new MockCNGN();
        claims = new DoziClaims(cngn, owner, agent, RECLAIM_DELAY);
        vm.startPrank(owner);
        claims.addPayee(tailor);
        claims.addPayee(rider);
        vm.stopPrank();
        cngn.mint(agent, 1_000_000e6);
        vm.prank(agent);
        cngn.approve(address(claims), type(uint256).max);
    }

    function _order(uint256 tailorAmt, uint256 riderAmt)
        internal
        view
        returns (address[] memory payees, uint256[] memory amounts)
    {
        payees = new address[](2);
        payees[0] = tailor;
        payees[1] = rider;
        amounts = new uint256[](2);
        amounts[0] = tailorAmt;
        amounts[1] = riderAmt;
    }

    function _pay(bytes32 orderId) internal returns (uint256 firstId) {
        (address[] memory p, uint256[] memory a) = _order(30_000e6, 5_000e6);
        vm.prank(agent);
        firstId = claims.createClaims(orderId, p, a);
    }
}
