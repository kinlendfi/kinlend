# Kinlend internal security review — December 2026

**Scope:** Kinlend's own contracts on Elysium (99901): `KinlendTwapOracle`, `KinlendPriceHub` + `KinlendPushOracle`, `KinlendLiquidator`, `KinlendLiquidatorV2`, `KinlendLeverage` (625 lines). Morpho Blue and MetaMorpho v1.1 are unmodified upstream code and out of scope.
**Method:** manual line-by-line review, Slither 0.11.6 (102 detectors), new fuzz/unit tests in `test/KinlendReview.t.sol` (5 tests, all pass), and a check of onchain roles.
**This is not a third-party audit.** It reduces risk before one; it does not replace it.

## Summary

| ID | Severity | Title | Status |
|---|---|---|---|
| KL-01 | Medium | PriceHub 25% step bound is not rate-limited; repeated pushes compound | Open (needs redeploy of hub + stock oracles/markets) |
| KL-02 | Medium | Thin TWAP pools (ICE, BLOB, UNSEEN, LiquidV) are cheap to move; caps are the main defense | Mitigated by 38.5% LLTV + small caps; policy recommended |
| KL-03 | Medium | An oracle revert (TWAP `OLD`, stale push) pauses liquidations in that market | Monitoring exists; alerting recommended |
| KL-04 | Low | `KinlendLeverage.close` has no user minimum-out | Open (UI sizing limits loss) |
| KL-05 | Low | Vault owner = curator = one EOA, no guardian | Open (1-day timelock in place) |
| KL-06 | Low | Pusher key is the same hot key that owns the liquidators | Open (key separation recommended) |
| KL-07 | Info | Minor: USDC assumed $1, uint128 cast in `_set`, unindexed event, missing zero-checks | Acknowledged |

No critical or high-severity issue was found. All Slither "High" results were triaged as false positives (below).

## Findings

### KL-01 (Medium) — PriceHub step bound can be bypassed by repeated pushes
`KinlendPriceHub.push` rejects a move larger than 25% versus the *previous stored* price, but nothing limits how often the pusher can push. Ten pushes in one block move a price more than 9x (`test_hubRepeatedPushesCompound`). The bound only protects against a single bad Chainlink read, not against a compromised pusher key.
**Impact:** whoever holds the pusher key can set any EQNVDA/EQSPCX/EQTSLA price within one block: borrow against inflated stock collateral up to the Frontier caps, or push prices down and liquidate stock borrowers.
**Fix:** deploy a hub with a per-asset minimum interval (e.g. ≥ 5 min) or a cumulative bound per time window, then new push oracles and new stock markets (Morpho market parameters are immutable) and move the Frontier caps to them.
**Until then:** keep stock caps small, separate the pusher key (KL-06), and alert on every `Pushed` event that moves > 5%.

### KL-02 (Medium) — Thin-pool TWAP manipulation
TWAPs are read from single Ramses/Aero CL pools. ICE has ~$10K and BLOB ~$43K of liquidity, concentrated in ranges, so holding a price off-market for 30 minutes can cost less than the TVL figure suggests. An attacker who inflates the TWAP can borrow USDC up to the market cap and leave bad debt.
**Current defense:** 38.5% LLTV and small caps (ICE 2K, BLOB/LiquidV/UNSEEN 10K).
**Recommendation:** a written cap policy, e.g. cap ≤ 25% of in-range pool liquidity, reviewed weekly; lower caps when pool liquidity drops.

### KL-03 (Medium) — Oracle reverts pause liquidations
Morpho calls `price()` in `borrow`, `withdrawCollateral` and `liquidate`. If the TWAP reverts (`OLD` when cardinality fills faster than 30 min) or the push oracle goes stale (> 2h), liquidations in that market stop until it recovers, and bad debt can build up during a crash.
**Current defense:** cardinality raised on every pool (MONTRA 1000, UNSEEN/BLOB 500, LiquidV/ICE 300); the bot records oracle errors on its status page.
**Recommendation:** send oracle errors to Telegram as alerts, and re-check cardinality when pool volume grows.

### KL-04 (Low) — No minimum-out on leverage close
`close` sells `sellColl` with an unbounded price limit and only checks that the flash loan is covered. A sandwich could take the surplus above `flashAmount`. Loss is bounded by the slippage buffer the UI adds. **Fix in a v2 router:** add `minLoanOut` / `minCollOut` parameters.

### KL-05 (Low) — Centralized vault roles
Core and Frontier: owner = curator = `0xbaC9…b465`, guardian unset, timelock 1 day, fee 0. A single key can submit any cap or market change (visible for 24h before it applies). **Recommendation:** set a guardian (a second key you control) so pending changes can be vetoed, or move ownership to a Safe that this address controls.

### KL-06 (Low) — Shared hot key
`0xB3aA…6194` is both the PriceHub pusher and the owner of both liquidators, and lives in a Cloudflare Worker secret. **Recommendation:** use a separate pusher key; rotate with `setPusher`.

### KL-07 (Info)
USDC is treated as $1 in the push oracle; `_set` casts to `uint128` without a check (only trusted callers); `PusherSet` has no indexed field; constructors lack zero-address checks.

## Slither triage
| Detector | Result |
|---|---|
| arbitrary-send-eth (`_wrap`) | False positive — sends only to immutable `WNATIVE` |
| reentrancy-balance / reentrancy-eth / reentrancy-no-eth | False positive — callbacks are gated by `msg.sender == MORPHO/POOL_MANAGER/activePool`; `open`/`close` hold a busy lock; routes act only for `msg.sender` |
| incorrect-equality (`prev == 0`) | Intended |
| unused-return (`settle`) | Safe — amount is checked via `take` |
| Low/Info (calls-loop, zero-check, naming, low-level-calls) | Acknowledged |

## Verified behaviour (tests)
- TWAP tick rounds toward negative infinity like Uniswap's OracleLibrary (fuzzed over the full tick range).
- TWAP price is positive and monotonic over ticks −400,000…400,000.
- A single push > 25% reverts; a stale push oracle reverts after `MAX_AGE`; push-oracle scaling is correct for 8-decimal stocks and 6-decimal USDC.
