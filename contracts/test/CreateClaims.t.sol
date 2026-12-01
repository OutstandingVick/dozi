// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {DoziClaims} from "../src/DoziClaims.sol";
import {BaseTest} from "./Base.t.sol";

contract CreateClaimsTest is BaseTest {
    bytes32 internal constant ORDER = keccak256("order-001");

    event ClaimCreated(uint256 indexed claimId, bytes32 indexed orderId, address indexed payee, uint256 amount);

    function test_locksEachShare() public {
        uint256 agentBefore = cngn.balanceOf(agent);
        vm.expectEmit(address(claims));
        emit ClaimCreated(1, ORDER, tailor, 30_000e6);
        vm.expectEmit(address(claims));
        emit ClaimCreated(2, ORDER, rider, 5_000e6);
        uint256 first = _pay(ORDER);

        assertEq(first, 1);
        assertEq(claims.claimCount(), 2);
        assertTrue(claims.orderPaid(ORDER));
        assertEq(cngn.balanceOf(address(claims)), 35_000e6);
        assertEq(cngn.balanceOf(agent), agentBefore - 35_000e6);

        (address payee,, bool settled, bytes32 orderId, uint256 amount) = claims.claims(2);
        assertEq(payee, rider);
        assertFalse(settled);
        assertEq(orderId, ORDER);
        assertEq(amount, 5_000e6);
    }

    function test_duplicateOrderReverts() public {
        _pay(ORDER);
        (address[] memory p, uint256[] memory a) = _order(1e6, 1e6);
        vm.prank(agent);
        vm.expectRevert(abi.encodeWithSelector(DoziClaims.OrderAlreadyPaid.selector, ORDER));
        claims.createClaims(ORDER, p, a);
        assertEq(cngn.balanceOf(address(claims)), 35_000e6);
    }

    function test_onlyAgent() public {
        (address[] memory p, uint256[] memory a) = _order(1e6, 1e6);
        vm.prank(owner);
        vm.expectRevert(DoziClaims.NotAgent.selector);
        claims.createClaims(ORDER, p, a);
    }

    function test_unknownPayeeReverts() public {
        (address[] memory p, uint256[] memory a) = _order(1e6, 1e6);
        p[1] = stranger;
        vm.prank(agent);
        vm.expectRevert(abi.encodeWithSelector(DoziClaims.NotPayee.selector, stranger));
        claims.createClaims(ORDER, p, a);
        assertFalse(claims.orderPaid(ORDER));
    }

    function test_rejectsBadShapes() public {
        address[] memory p = new address[](1);
        p[0] = tailor;
        uint256[] memory a = new uint256[](2);
        vm.startPrank(agent);
        vm.expectRevert(DoziClaims.LengthMismatch.selector);
        claims.createClaims(ORDER, p, a);

        vm.expectRevert(DoziClaims.EmptyOrder.selector);
        claims.createClaims(ORDER, new address[](0), new uint256[](0));

        uint256[] memory zero = new uint256[](1);
        vm.expectRevert(DoziClaims.ZeroAmount.selector);
        claims.createClaims(ORDER, p, zero);
        vm.stopPrank();
    }
}
