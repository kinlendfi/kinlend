// SPDX-License-Identifier: GPL-2.0-or-later
pragma solidity 0.8.19;

import {Test} from "forge-std/Test.sol";
import {KinlendTwapOracle} from "../src/KinlendTwapOracle.sol";
import {KinlendPriceHub, KinlendPushOracle} from "../src/KinlendPushOracle.sol";
import {TickMath} from "../src/libraries/TickMath.sol";

contract MockV3Pool {
    address public token0;
    address public token1;
    int56 public delta;

    constructor(address t0, address t1) {
        token0 = t0;
        token1 = t1;
    }

    function setDelta(int56 d) external {
        delta = d;
    }

    function observe(uint32[] calldata) external view returns (int56[] memory c, uint160[] memory s) {
        c = new int56[](2);
        s = new uint160[](2);
        c[0] = 1_000_000;
        c[1] = 1_000_000 + delta;
    }
}

contract TwapHarness is KinlendTwapOracle {
    constructor(address p, address c, address l) KinlendTwapOracle(p, c, address(0), l, 1800) {}

    function tickOf(address pool) external view returns (int24) {
        return _twapTick(pool);
    }
}

/// @notice Internal review tests: TWAP tick rounding, price monotonicity, and PriceHub push bounds.
contract KinlendReviewTest is Test {
    address coll = address(0xC011);
    address loan = address(0x10A2);
    MockV3Pool pool;
    TwapHarness oracle;

    function setUp() public {
        pool = new MockV3Pool(coll, loan);
        oracle = new TwapHarness(address(pool), coll, loan);
    }

    /// TWAP tick must round toward negative infinity, like Uniswap's OracleLibrary.
    function testFuzz_twapTickRoundsDown(int24 tick, uint16 extra) public {
        tick = int24(bound(tick, TickMath.MIN_TICK, TickMath.MAX_TICK - 1));
        int56 d = int56(tick) * 1800 + int56(uint56(extra % 1800));
        pool.setDelta(d);
        int24 expected = int24(d / 1800);
        if (d < 0 && d % 1800 != 0) expected--;
        assertEq(oracle.tickOf(address(pool)), expected);
        assertLe(int256(oracle.tickOf(address(pool))) * 1800, int256(d));
    }

    /// Price must increase with the tick when collateral is token0 (and be > 0 across the usable range).
    function testFuzz_priceMonotonic(int24 a, int24 b) public {
        a = int24(bound(a, -400_000, 400_000));
        b = int24(bound(b, -400_000, 400_000));
        vm.assume(a < b);
        pool.setDelta(int56(a) * 1800);
        uint256 pa = oracle.price();
        pool.setDelta(int56(b) * 1800);
        uint256 pb = oracle.price();
        assertGt(pa, 0);
        assertGe(pb, pa);
    }

    /// A single relayer push is bounded to 25%...
    function test_hubSinglePushBounded() public {
        KinlendPriceHub hub = new KinlendPriceHub(address(this), address(this));
        hub.setPrice(coll, 100e8);
        address[] memory a = new address[](1);
        a[0] = coll;
        uint256[] memory p = new uint256[](1);
        p[0] = 126e8;
        vm.expectRevert(abi.encodeWithSelector(KinlendPriceHub.StepTooLarge.selector, coll, 100e8, 126e8));
        hub.push(a, p);
    }

    /// ...but repeated pushes in the same block compound with no rate limit (finding KL-01).
    function test_hubRepeatedPushesCompound() public {
        KinlendPriceHub hub = new KinlendPriceHub(address(this), address(this));
        hub.setPrice(coll, 100e8);
        address[] memory a = new address[](1);
        a[0] = coll;
        uint256[] memory p = new uint256[](1);
        uint256 px = 100e8;
        for (uint256 i; i < 10; ++i) {
            px = (px * 125) / 100;
            p[0] = px;
            hub.push(a, p);
        }
        (uint128 last,) = hub.prices(coll);
        assertGt(uint256(last), 900e8); // >9x in one block
    }

    function test_pushOracleScaleAndStale() public {
        KinlendPriceHub hub = new KinlendPriceHub(address(this), address(this));
        hub.setPrice(coll, 150e8);
        KinlendPushOracle o = new KinlendPushOracle(hub, coll, 8, 6, 2 hours);
        // 1 raw unit (1e-8 share) of a $150 stock = 150 * 1e6 / 1e8 raw USDC, scaled by 1e36.
        assertEq(o.price(), 150 * 1e6 * 1e36 / 1e8);
        vm.warp(block.timestamp + 2 hours + 1);
        vm.expectRevert(bytes("stale"));
        o.price();
    }
}
