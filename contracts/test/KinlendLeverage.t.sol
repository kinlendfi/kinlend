// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity 0.8.19;

import {Test, console2} from "forge-std/Test.sol";
import {IMorpho, MarketParams, Position} from "morpho-blue/interfaces/IMorpho.sol";
import {MarketParamsLib} from "morpho-blue/libraries/MarketParamsLib.sol";
import {IOracle} from "morpho-blue/interfaces/IOracle.sol";
import {KinlendLeverage} from "../src/KinlendLeverage.sol";

interface IERC20T2 {
    function balanceOf(address) external view returns (uint256);
    function approve(address, uint256) external returns (bool);
}

contract ArbSysMockL {
    function arbBlockNumber() external view returns (uint256) {
        return block.number;
    }
}

contract KinlendLeverageTest is Test {
    using MarketParamsLib for MarketParams;

    IMorpho constant MORPHO = IMorpho(0x8410eD2fCec62F4B314B15697F9c5e5524763A10);
    address constant IRM = 0x6f462fdda7037Fa5467b205A2ffa0B359fC89C64;
    address constant USDC = 0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65;
    address constant WHYPE = 0xbA876237B0F021A6c6D852d6c26E107997cC5E81;
    address constant KHYPE = 0x248888D396A546A69A188f3Deb476964e581E9d0;
    address constant AERO = 0x97796D80b6A1db78632f7451196b04f307329EB6;
    address constant KHYPE_POOL = 0x180Aa783D1cFFc984CECb27B710686146A8905Db;
    KinlendLeverage lev;
    address alice = makeAddr("alice");
    address lender = makeAddr("lender");

    function setUp() public {
        vm.createSelectFork(vm.envOr("FORK_RPC", string("http://127.0.0.1:8547")));
        vm.etch(address(0x64), address(new ArbSysMockL()).code);
        lev = new KinlendLeverage(address(MORPHO), WHYPE);
    }

    function _cycle(address coll, address oracle, address[] memory openPath, address[] memory closePath, bool native) internal {
        _cycleL(coll, oracle, 0.77e18, 10e18, 15, openPath, closePath, native);
    }

    function _cycleL(address coll, address oracle, uint256 lltv, uint256 collIn, uint256 extraTenths, address[] memory openPath, address[] memory closePath, bool native) internal {
        MarketParams memory mp = MarketParams(USDC, coll, oracle, IRM, lltv);
        deal(USDC, lender, 5_000e6);
        vm.startPrank(lender);
        IERC20T2(USDC).approve(address(MORPHO), type(uint256).max);
        MORPHO.supply(mp, 5_000e6, 0, lender, "");
        vm.stopPrank();

        uint256 px = IOracle(oracle).price();
        if (collIn == 0) collIn = 200e6 * 1e36 / px;
        uint256 borrow = collIn * px / 1e36 * extraTenths / 10;
        vm.startPrank(alice);
        MORPHO.setAuthorization(address(lev), true);
        if (native) {
            vm.deal(alice, collIn);
            lev.open{value: collIn}(mp, 0, borrow, openPath, borrow * 1e36 / px * 95 / 100);
        } else {
            deal(coll, alice, collIn);
            IERC20T2(coll).approve(address(lev), collIn);
            lev.open(mp, collIn, borrow, openPath, borrow * 1e36 / px * 95 / 100);
        }
        Position memory p = MORPHO.position(mp.id(), alice);
        console2.log("collateral after open", p.collateral);
        assertGt(p.collateral, collIn + collIn * extraTenths / 10 * 9 / 10);
        assertGt(p.borrowShares, 0);

        uint256 flash = borrow + borrow / 100;
        lev.close(mp, flash, flash * 1e36 / px * 104 / 100, closePath);
        vm.stopPrank();
        p = MORPHO.position(mp.id(), alice);
        assertEq(p.borrowShares, 0);
        assertEq(p.collateral, 0);
        console2.log("coll back", IERC20T2(coll).balanceOf(alice));
        console2.log("usdc back", IERC20T2(USDC).balanceOf(alice));
        assertEq(IERC20T2(coll).balanceOf(address(lev)), 0);
        assertEq(IERC20T2(USDC).balanceOf(address(lev)), 0);
    }

    function testWhypeNative() public {
        address[] memory p = new address[](1);
        p[0] = AERO;
        _cycle(WHYPE, 0xcF5cc18A09023D15756b538Fd355d3f5f8393c1a, p, p, true);
    }

    function testKhype() public {
        address[] memory o = new address[](2);
        o[0] = AERO;
        o[1] = KHYPE_POOL;
        address[] memory c = new address[](2);
        c[0] = KHYPE_POOL;
        c[1] = AERO;
        _cycle(KHYPE, 0x6f5d635bDa7Bf87dF92c9bAAb04BE15210A7f542, o, c, false);
    }

    function _pair(address pool) internal pure returns (address[] memory o, address[] memory c) {
        o = new address[](2);
        o[0] = AERO;
        o[1] = pool;
        c = new address[](2);
        c[0] = pool;
        c[1] = AERO;
    }

    function testUeth() public {
        (address[] memory o, address[] memory c) = _pair(0xb349B9E1227d6a77A232518d22109544C8302E38);
        _cycleL(0x7A66A75fe41Bc26867C17fe1bc7D1C076EBd4eCd, 0x8283b5E03B4AaCa6679a5B5d61D53212c1FDf5af, 0.385e18, 0, 3, o, c, false);
    }

    function testKntq() public {
        (address[] memory o, address[] memory c) = _pair(0x5ecB73050f35D8bD67231512C3bef91ad0b3dcc7);
        _cycleL(0xe45a355d9e9cAd2aD85F2d03E3eE3102A036acF0, 0x1Ecf45284Ac9F7e6b6F758e937C08c32feE62232, 0.625e18, 0, 6, o, c, false);
    }

    function testCallbackGuard() public {
        vm.expectRevert(KinlendLeverage.NotMorpho.selector);
        lev.onMorphoFlashLoan(1, "");
    }
}
