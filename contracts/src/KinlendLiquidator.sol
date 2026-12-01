// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity 0.8.19;

import {IMorpho, MarketParams} from "morpho-blue/interfaces/IMorpho.sol";
import {IMorphoLiquidateCallback} from "morpho-blue/interfaces/IMorphoCallbacks.sol";

interface IERC20 {
    function balanceOf(address) external view returns (uint256);
    function transfer(address, uint256) external returns (bool);
    function approve(address, uint256) external returns (bool);
}

interface ISwapPool {
    function token0() external view returns (address);
    function token1() external view returns (address);
    function swap(address recipient, bool zeroForOne, int256 amountSpecified, uint160 sqrtPriceLimitX96, bytes calldata data)
        external
        returns (int256 amount0, int256 amount1);
}

/// @notice Flash liquidator for Kinlend markets: seizes collateral, swaps it to the loan token through
/// v3-style pools inside the Morpho callback, repays, and sends the profit to the owner.
contract KinlendLiquidator is IMorphoLiquidateCallback {
    uint160 internal constant MIN_SQRT_RATIO_PLUS_ONE = 4295128740;
    uint160 internal constant MAX_SQRT_RATIO_MINUS_ONE = 1461446703485210103287273052203988822378723970341;

    IMorpho public immutable MORPHO;
    address public immutable OWNER;
    address internal activePool;

    error NotOwner();
    error NotMorpho();
    error NotPool();
    error Unprofitable(uint256 out, uint256 needed);

    constructor(address morpho, address owner) {
        MORPHO = IMorpho(morpho);
        OWNER = owner;
    }

    /// @param seizedAssets Collateral to seize (pass 0 to use `repaidShares`).
    /// @param repaidShares Borrow shares to repay (pass 0 to use `seizedAssets`).
    /// @param path Pools to route the seized collateral through, ending in the loan token.
    /// @param minProfit Minimum loan-token profit, reverts otherwise.
    function liquidate(
        MarketParams calldata mp,
        address borrower,
        uint256 seizedAssets,
        uint256 repaidShares,
        address[] calldata path,
        uint256 minProfit
    ) external returns (uint256 profit) {
        if (msg.sender != OWNER) revert NotOwner();
        MORPHO.liquidate(mp, borrower, seizedAssets, repaidShares, abi.encode(mp, path, minProfit));
        profit = IERC20(mp.loanToken).balanceOf(address(this));
        if (profit > 0) _safeTransfer(mp.loanToken, OWNER, profit);
    }

    function onMorphoLiquidate(uint256 repaidAssets, bytes calldata data) external {
        if (msg.sender != address(MORPHO)) revert NotMorpho();
        (MarketParams memory mp, address[] memory path, uint256 minProfit) =
            abi.decode(data, (MarketParams, address[], uint256));
        address tokenIn = mp.collateralToken;
        uint256 amount = IERC20(tokenIn).balanceOf(address(this));
        for (uint256 i; i < path.length; ++i) {
            (tokenIn, amount) = _swap(path[i], tokenIn, amount);
        }
        uint256 out = IERC20(mp.loanToken).balanceOf(address(this));
        if (tokenIn != mp.loanToken || out < repaidAssets + minProfit) revert Unprofitable(out, repaidAssets + minProfit);
        _safeApprove(mp.loanToken, address(MORPHO), repaidAssets);
    }

    /// @notice Recovers stray tokens.
    function sweep(address token) external {
        if (msg.sender != OWNER) revert NotOwner();
        _safeTransfer(token, OWNER, IERC20(token).balanceOf(address(this)));
    }

    function _swap(address pool, address tokenIn, uint256 amountIn) internal returns (address tokenOut, uint256 amountOut) {
        address t0 = ISwapPool(pool).token0();
        bool zeroForOne = tokenIn == t0;
        tokenOut = zeroForOne ? ISwapPool(pool).token1() : t0;
        activePool = pool;
        (int256 a0, int256 a1) = ISwapPool(pool).swap(
            address(this),
            zeroForOne,
            int256(amountIn),
            zeroForOne ? MIN_SQRT_RATIO_PLUS_ONE : MAX_SQRT_RATIO_MINUS_ONE,
            abi.encode(tokenIn)
        );
        activePool = address(0);
        amountOut = uint256(-(zeroForOne ? a1 : a0));
    }

    /// @dev Handles the swap callback of any v3-style pool (uniswapV3SwapCallback, ramsesV2SwapCallback, ...).
    fallback() external {
        if (msg.sender != activePool || activePool == address(0)) revert NotPool();
        (int256 d0, int256 d1, bytes memory data) = abi.decode(msg.data[4:], (int256, int256, bytes));
        address tokenIn = abi.decode(data, (address));
        uint256 owed = uint256(d0 > 0 ? d0 : d1);
        _safeTransfer(tokenIn, msg.sender, owed);
    }

    function _safeTransfer(address token, address to, uint256 value) internal {
        (bool ok, bytes memory ret) = token.call(abi.encodeWithSelector(IERC20.transfer.selector, to, value));
        require(ok && (ret.length == 0 || abi.decode(ret, (bool))), "transfer");
    }

    function _safeApprove(address token, address spender, uint256 value) internal {
        (bool ok, bytes memory ret) = token.call(abi.encodeWithSelector(IERC20.approve.selector, spender, value));
        require(ok && (ret.length == 0 || abi.decode(ret, (bool))), "approve");
    }
}
