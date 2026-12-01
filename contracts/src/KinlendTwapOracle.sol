// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity 0.8.19;

import {IOracle} from "morpho-blue/interfaces/IOracle.sol";
import {TickMath} from "./libraries/TickMath.sol";
import {FullMath} from "./libraries/FullMath.sol";

interface IV3Pool {
    function token0() external view returns (address);
    function token1() external view returns (address);
    function observe(uint32[] calldata secondsAgos)
        external
        view
        returns (int56[] memory tickCumulatives, uint160[] memory secondsPerLiquidityCumulativeX128s);
}

interface IERC20Decimals {
    function decimals() external view returns (uint8);
}

/// @notice Immutable Morpho Blue oracle built from up to two chained Uniswap-v3-style TWAPs.
/// @dev Leg 1 prices collateral in an intermediate token (or directly in the loan token); leg 2 prices the
/// intermediate token in the loan token. Returns the price of 1 collateral unit in loan units scaled by 1e36,
/// as required by Morpho Blue.
contract KinlendTwapOracle is IOracle {
    uint256 internal constant SCALE = 1e36;

    address public immutable POOL_1;
    address public immutable BASE_1;
    address public immutable QUOTE_1;
    address public immutable POOL_2;
    address public immutable QUOTE_2;
    uint32 public immutable WINDOW;

    constructor(address pool1, address collateral, address pool2, address loan, uint32 window) {
        require(window >= 300, "window");
        POOL_1 = pool1;
        BASE_1 = collateral;
        QUOTE_1 = _other(pool1, collateral);
        POOL_2 = pool2;
        if (pool2 == address(0)) require(QUOTE_1 == loan, "leg1 quote");
        else require(_other(pool2, QUOTE_1) == loan, "leg2 quote");
        QUOTE_2 = pool2 == address(0) ? address(0) : loan;
        WINDOW = window;
        price();
    }

    function price() public view returns (uint256) {
        uint256 p = _legPrice(POOL_1, BASE_1, QUOTE_1);
        if (POOL_2 != address(0)) p = FullMath.mulDiv(p, _legPrice(POOL_2, QUOTE_1, QUOTE_2), SCALE);
        require(p > 0, "zero price");
        return p;
    }

    /// @dev Price of 1 raw unit of `base` in raw units of `quote`, scaled by 1e36.
    function _legPrice(address pool, address base, address quote) internal view returns (uint256) {
        int24 tick = _twapTick(pool);
        uint160 sqrtP = TickMath.getSqrtPriceAtTick(tick);
        bool baseIs0 = IV3Pool(pool).token0() == base;
        require(baseIs0 || IV3Pool(pool).token1() == base, "base");
        require(_other(pool, base) == quote, "quote");
        uint256 ratioX128 = FullMath.mulDiv(uint256(sqrtP), uint256(sqrtP), 1 << 64);
        return baseIs0 ? FullMath.mulDiv(ratioX128, SCALE, 1 << 128) : FullMath.mulDiv(1 << 128, SCALE, ratioX128);
    }

    function _twapTick(address pool) internal view returns (int24 tick) {
        uint32[] memory ago = new uint32[](2);
        ago[0] = WINDOW;
        (int56[] memory cum,) = IV3Pool(pool).observe(ago);
        int56 delta = cum[1] - cum[0];
        int56 w = int56(uint56(WINDOW));
        tick = int24(delta / w);
        if (delta < 0 && (delta % w != 0)) tick--;
    }

    function _other(address pool, address token) internal view returns (address) {
        address t0 = IV3Pool(pool).token0();
        address t1 = IV3Pool(pool).token1();
        if (t0 == token) return t1;
        require(t1 == token, "token not in pool");
        return t0;
    }
}
