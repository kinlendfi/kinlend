// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity 0.8.19;

contract ConstOracle {
    function price() external pure returns (uint256) {
        return 6e25;
    }
}
