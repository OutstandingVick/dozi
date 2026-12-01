// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

interface IClaimTarget {
    function claim(uint256 claimId) external;
}

/// @dev Token that calls back into the claims contract on every transfer out of it.
contract ReentrantToken is ERC20 {
    IClaimTarget public target;
    uint256 public reenterClaimId;
    bool public reentered;
    bytes public lastError;

    constructor() ERC20("Evil", "EVIL") {}

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function arm(IClaimTarget target_, uint256 claimId) external {
        target = target_;
        reenterClaimId = claimId;
    }

    function _update(address from, address to, uint256 value) internal override {
        super._update(from, to, value);
        if (address(target) != address(0) && from == address(target) && !reentered) {
            reentered = true;
            try target.claim(reenterClaimId) {} catch (bytes memory err) {
                lastError = err;
                assembly { revert(add(err, 32), mload(err)) }
            }
        }
    }
}
