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

    function setUp() public virtual {
        cngn = new MockCNGN();
        claims = new DoziClaims(cngn, owner, agent);
    }
}
