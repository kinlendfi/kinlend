// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity 0.8.19;

import {Test, console2} from "forge-std/Test.sol";
import {IMorpho, MarketParams, Id, Position, Market} from "morpho-blue/interfaces/IMorpho.sol";
import {IOracle} from "morpho-blue/interfaces/IOracle.sol";
import {MarketParamsLib} from "morpho-blue/libraries/MarketParamsLib.sol";
import {KinlendLiquidator} from "../src/KinlendLiquidator.sol";

interface IERC20T {
    function balanceOf(address) external view returns (uint256);
    function approve(address, uint256) external returns (bool);
    function transfer(address, uint256) external returns (bool);
}

contract ArbSysMock {
    function arbBlockNumber() external view returns (uint256) {
        return block.number;
    }
}

contract KinlendLiquidatorTest is Test {
    using MarketParamsLib for MarketParams;

    IMorpho constant MORPHO = IMorpho(0x8410eD2fCec62F4B314B15697F9c5e5524763A10);
    address constant IRM = 0x6f462fdda7037Fa5467b205A2ffa0B359fC89C64;
    address constant USDC = 0xb47c4C8F73F009CC0C0d3f92B388d13E293F0B65;
    address constant WHYPE = 0xbA876237B0F021A6c6D852d6c26E107997cC5E81;
    address constant KHYPE = 0x248888D396A546A69A188f3Deb476964e581E9d0;
    address constant KNTQ = 0xe45a355d9e9cAd2aD85F2d03E3eE3102A036acF0;
    address constant MONTRA = 0x063F7Cc5339f92a5FD7BaF3D22233044FdA1F327;
    address constant LIQUIDV = 0xd12609Ddb1CD18280C7C14fB2CB5091CFEa37f2D;
    address constant UNSEEN = 0x6d1523348ad84210eE51d08676618fF5DD2B2819;
    address constant AERO_USDC_WHYPE = 0x97796D80b6A1db78632f7451196b04f307329EB6;

    address bot = makeAddr("bot");
    address borrower = makeAddr("borrower");
    address lender = makeAddr("lender");
    KinlendLiquidator liq;
    uint256 pxOverride;

    function setUp() public {
        vm.createSelectFork(vm.envOr("FORK_RPC", string("http://127.0.0.1:8546")));
        liq = new KinlendLiquidator(address(MORPHO), bot);
        vm.etch(address(0x64), address(new ArbSysMock()).code);
    }

    function _run(address collateral, address oracle, uint256 lltv, uint256 collAmt, address[] memory path) internal {
        MarketParams memory mp = MarketParams(USDC, collateral, oracle, IRM, lltv);
        Id id = mp.id();
        if (pxOverride != 0) vm.mockCall(oracle, abi.encodeWithSelector(IOracle.price.selector), abi.encode(pxOverride));
        uint256 px = IOracle(oracle).price();
        uint256 collValue = collAmt * px / 1e36;
        uint256 borrowAmt = collValue * lltv / 1e18 * 99 / 100;

        deal(USDC, lender, borrowAmt * 2);
        vm.startPrank(lender);
        IERC20T(USDC).approve(address(MORPHO), type(uint256).max);
        MORPHO.supply(mp, borrowAmt * 2, 0, lender, "");
        vm.stopPrank();

        deal(collateral, borrower, collAmt);
        vm.startPrank(borrower);
        IERC20T(collateral).approve(address(MORPHO), type(uint256).max);
        MORPHO.supplyCollateral(mp, collAmt, borrower, "");
        MORPHO.borrow(mp, borrowAmt, 0, borrower, borrower);
        vm.stopPrank();

        vm.mockCall(oracle, abi.encodeWithSelector(IOracle.price.selector), abi.encode(px * 95 / 100));

        Position memory p = MORPHO.position(id, borrower);
        vm.prank(bot);
        uint256 profit = liq.liquidate(mp, borrower, 0, p.borrowShares, path, 0);
        Position memory after_ = MORPHO.position(id, borrower);
        console2.log("collateral", collateral);
        console2.log("  borrowed USDC", borrowAmt);
        console2.log("  profit USDC  ", profit);
        console2.log("  coll left    ", after_.collateral);
        assertEq(after_.borrowShares, 0);
        assertEq(IERC20T(USDC).balanceOf(bot), profit);
    }

    function _p1() internal pure returns (address[] memory a) {
        a = new address[](1);
        a[0] = AERO_USDC_WHYPE;
    }

    function _p2(address first) internal pure returns (address[] memory a) {
        a = new address[](2);
        a[0] = first;
        a[1] = AERO_USDC_WHYPE;
    }

    function testWhype() public {
        _run(WHYPE, 0xcF5cc18A09023D15756b538Fd355d3f5f8393c1a, 0.77e18, 20e18, _p1());
    }

    function testKhype() public {
        _run(KHYPE, 0x6f5d635bDa7Bf87dF92c9bAAb04BE15210A7f542, 0.77e18, 2e18, _p2(0x180Aa783D1cFFc984CECb27B710686146A8905Db));
    }

    function testKntq() public {
        _run(KNTQ, 0x1Ecf45284Ac9F7e6b6F758e937C08c32feE62232, 0.625e18, 2000e18, _p2(0x5ecB73050f35D8bD67231512C3bef91ad0b3dcc7));
    }

    function testMontra() public {
        pxOverride = 2.5e22; // MONTRA oracle window can be stale on the fork; ~$0.025
        _run(MONTRA, 0x5EC9Af850176217845445468eD3941486B18bD04, 0.385e18, 10_000e18, _p2(0xFAAF52394737A2CcA1853798E5641A6d8E7e4D92));
    }

    function testLiquidv() public {
        _run(LIQUIDV, 0xdc8037308fdb068Fa562AAE39AAdc89088130aF6, 0.385e18, 100_000e18, _p2(0x3D364901a3d4Cb33597Fc76C60eA2A93a5E413fE));
    }

    function testUnseen() public {
        _run(UNSEEN, 0x679ad3146CfB5cd5F0047D59125888F88299F188, 0.385e18, 100_000e18, _p2(0x69c6e1Ab4d3B4A6D7810C6c383e429570B7147c0));
    }

    function testUeth() public {
        _run(0x7A66A75fe41Bc26867C17fe1bc7D1C076EBd4eCd, 0x8283b5E03B4AaCa6679a5B5d61D53212c1FDf5af, 0.385e18, 2e18, _p2(0xb349B9E1227d6a77A232518d22109544C8302E38));
    }

    function testOnlyOwner() public {
        MarketParams memory mp;
        vm.expectRevert(KinlendLiquidator.NotOwner.selector);
        liq.liquidate(mp, borrower, 0, 1, new address[](0), 0);
    }
}
