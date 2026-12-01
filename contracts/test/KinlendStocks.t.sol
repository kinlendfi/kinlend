// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity 0.8.19;

import {Test, console2} from "forge-std/Test.sol";
import {IMorpho, MarketParams, Id, Position} from "morpho-blue/interfaces/IMorpho.sol";
import {MarketParamsLib} from "morpho-blue/libraries/MarketParamsLib.sol";
import {KinlendPriceHub, KinlendPushOracle} from "../src/KinlendPushOracle.sol";
import {KinlendLiquidatorV2, PoolKey} from "../src/KinlendLiquidatorV2.sol";

interface IERC20S {
    function balanceOf(address) external view returns (uint256);
    function approve(address, uint256) external returns (bool);
}

contract ArbSysMockS {
    function arbBlockNumber() external view returns (uint256) {
        return block.number;
    }
}

contract KinlendStocksTest is Test {
    using MarketParamsLib for MarketParams;

    IMorpho constant MORPHO = IMorpho(0x8410eD2fCec62F4B314B15697F9c5e5524763A10);
    address constant OWNER = 0xbaC9F3F4231Ee60699c80807375E8adfa043b465;
    address constant IRM = 0x6f462fdda7037Fa5467b205A2ffa0B359fC89C64;
    address constant USDC = 0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65;
    address constant WHYPE = 0xbA876237B0F021A6c6D852d6c26E107997cC5E81;
    address constant PM = 0xE2e105d3F7209A9DA11f83cCf3E7398a753823F1;
    address constant AERO_USDC_WHYPE = 0x97796D80b6A1db78632f7451196b04f307329EB6;
    address constant EQNVDA = 0x5CeFf5C7316067b81B537a9aE011d6882f0A558A;
    address constant EQSPCX = 0x8264c91CedFE6CC078116083d5a3e198c16B1898;
    address constant EQTSLA = 0x7559191F12413d122493Fe43dE6d0B4544C6579F;
    uint256 constant LLTV = 0.385e18;

    address bot = makeAddr("bot");
    address borrower = makeAddr("borrower");
    address lender = makeAddr("lender");
    KinlendPriceHub hub;
    KinlendLiquidatorV2 liq;

    function setUp() public {
        vm.createSelectFork(vm.envOr("FORK_RPC", string("http://127.0.0.1:8546")));
        vm.etch(address(0x64), address(new ArbSysMockS()).code);
        hub = new KinlendPriceHub(OWNER, bot);
        liq = new KinlendLiquidatorV2(address(MORPHO), PM, WHYPE, bot);
    }

    function _v4(PoolKey memory k) internal pure returns (bytes memory) {
        return abi.encode(uint8(1), abi.encode(k));
    }

    function _run(address token, uint256 usdPx, uint256 collAmt, bytes[] memory hops) internal {
        vm.prank(OWNER);
        hub.setPrice(token, usdPx);
        KinlendPushOracle oracle = new KinlendPushOracle(hub, token, 8, 6, 2 hours);
        MarketParams memory mp = MarketParams(USDC, token, address(oracle), IRM, LLTV);
        vm.prank(OWNER);
        MORPHO.createMarket(mp);

        uint256 px = oracle.price();
        uint256 borrowAmt = collAmt * px / 1e36 * LLTV / 1e18 * 99 / 100;
        deal(USDC, lender, borrowAmt * 2);
        vm.startPrank(lender);
        IERC20S(USDC).approve(address(MORPHO), type(uint256).max);
        MORPHO.supply(mp, borrowAmt * 2, 0, lender, "");
        vm.stopPrank();
        deal(token, borrower, collAmt);
        vm.startPrank(borrower);
        IERC20S(token).approve(address(MORPHO), type(uint256).max);
        MORPHO.supplyCollateral(mp, collAmt, borrower, "");
        MORPHO.borrow(mp, borrowAmt, 0, borrower, borrower);
        vm.stopPrank();

        address[] memory a = new address[](1);
        uint256[] memory p = new uint256[](1);
        a[0] = token;
        p[0] = usdPx * 95 / 100;
        vm.prank(bot);
        hub.push(a, p);

        Position memory pos = MORPHO.position(mp.id(), borrower);
        vm.prank(bot);
        uint256 profit = liq.liquidate(mp, borrower, 0, pos.borrowShares, hops, 0);
        console2.log("collateral", token);
        console2.log("  borrowed USDC", borrowAmt);
        console2.log("  profit USDC  ", profit);
        assertEq(MORPHO.position(mp.id(), borrower).borrowShares, 0);
        assertEq(IERC20S(USDC).balanceOf(bot), profit);
    }

    function testEqnvda() public {
        bytes[] memory h = new bytes[](1);
        h[0] = _v4(PoolKey(EQNVDA, USDC, 0x800000, 50, 0x005a4e0Cbf74C3f02f112143B3d04f175833bDe3));
        _run(EQNVDA, 151.48e8, 5e8, h);
    }

    function testEqspcx() public {
        bytes[] memory h = new bytes[](1);
        h[0] = _v4(PoolKey(EQSPCX, USDC, 0x800000, 50, 0xf14aE20E9A018E5b4b2A549902b2992c3c2c7de3));
        _run(EQSPCX, 137.3e8, 5e8, h);
    }

    function testEqtsla() public {
        bytes[] memory h = new bytes[](3);
        h[0] = _v4(PoolKey(address(0), EQTSLA, 3000, 60, address(0)));
        h[1] = abi.encode(uint8(2), bytes(""));
        h[2] = abi.encode(uint8(0), abi.encode(AERO_USDC_WHYPE));
        _run(EQTSLA, 412.59e8, 1e8, h);
    }

    function testPushBoundsAndStale() public {
        vm.prank(OWNER);
        hub.setPrice(EQNVDA, 100e8);
        KinlendPushOracle oracle = new KinlendPushOracle(hub, EQNVDA, 8, 6, 2 hours);
        assertEq(oracle.price(), 100e8 * 1e26);
        address[] memory a = new address[](1);
        uint256[] memory p = new uint256[](1);
        a[0] = EQNVDA;
        p[0] = 130e8;
        vm.prank(bot);
        vm.expectRevert(abi.encodeWithSelector(KinlendPriceHub.StepTooLarge.selector, EQNVDA, 100e8, 130e8));
        hub.push(a, p);
        vm.expectRevert(KinlendPriceHub.NotPusher.selector);
        hub.push(a, p);
        vm.expectRevert(KinlendPriceHub.NotOwner.selector);
        hub.setPrice(EQNVDA, 1);
        a[0] = EQSPCX;
        vm.prank(bot);
        vm.expectRevert(abi.encodeWithSelector(KinlendPriceHub.StepTooLarge.selector, EQSPCX, 0, 130e8));
        hub.push(a, p);
        vm.warp(block.timestamp + 2 hours + 1);
        vm.expectRevert(bytes("stale"));
        oracle.price();
    }
}
