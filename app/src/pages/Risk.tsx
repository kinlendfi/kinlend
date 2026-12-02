import { Link } from 'react-router-dom'
import { MARKETS } from '../config'
import { fmtPct } from '../lib/format'

const lif = (lltv: number) => Math.min(1.15, 1 / (1 - 0.3 * (1 - lltv))) - 1

const RISKS: [string, string, string][] = [
  ['Liquidation risk', 'CORE', 'Every borrow has a liquidation LTV (LLTV). If your collateral falls until your debt crosses it, anyone can repay your loan and take collateral worth the repaid amount plus a fixed bonus. Keep a buffer below the max LTV. Your health factor and liquidation price are on Portfolio, and a banner warns you below 1.15.'],
  ['Oracle risk', 'HIGH', 'Collateral is priced by 30-minute TWAPs from Elysium DEX pools, chained through WHYPE to USDC. TWAPs lag fast moves, and pools with thin liquidity are cheaper to push. Thin assets (MONTRA, LiquidV, UNSEEN, BLOB, ICE) get a 38.5% LLTV and small vault caps. If a pool stops recording enough history the oracle reverts, which pauses new borrows and liquidations in that market until it recovers.'],
  ['Relayer oracle risk (stocks)', 'HIGH', 'Tokenized stocks (EQNVDA, EQSPCX, EQTSLA) have no Elysium pool with a TWAP, so their price is read from Chainlink on Robinhood Chain and pushed onchain by a Kinlend relayer. Each push can move the price at most 25%, and the oracle reverts if no push lands for 2 hours, which pauses borrows and liquidations. Pushes are not rate-limited, so a compromised relayer key could move a price far in a few pushes; small vault caps limit the damage. Stock prices do not move outside US market hours, and exit liquidity on Elysium is thin.'],
  ['Smart contract risk', 'DISCLOSED', 'Lending runs on unmodified Morpho Blue and MetaMorpho, which are audited and formally verified. The Kinlend TWAP oracles and the liquidation contract are new code that has not been audited yet. Start small.'],
  ['Liquidity risk', 'MEDIUM', 'Lenders can only withdraw USDC that is not currently borrowed. At high utilization the adaptive rate climbs fast so borrowers repay and new lenders arrive, but withdrawals can be delayed until they do.'],
  ['Bad debt', 'CONTAINED', 'If collateral is worth less than the debt when liquidated, the shortfall is realised immediately and shared only by lenders in that one market. Markets are isolated: a loss in UNSEEN cannot touch WHYPE lenders. The vault limits exposure per market with caps.'],
  ['Governance and admin', 'DISCLOSED', 'The vault owner and curator can add markets, raise caps (after a 1-day timelock) and lower caps instantly. They cannot move user funds. Morpho Blue markets are immutable once created.'],
  ['Liquidator dependence', 'MEDIUM', 'Kinlend runs a liquidation bot every minute that repays debt using the seized collateral, so it needs no capital. Liquidation is permissionless: if the bot is down, anyone can liquidate through Morpho Blue directly.'],
]

export function Risk() {
  return (
    <div className="wrap page">
      <div className="page-head"><div><p className="eyebrow">Risk framework</p><h1 className="serif">The risks, stated plainly</h1><p className="lead">Lending crypto assets carries risk, including loss of principal. Here is what can go wrong and how Kinlend is designed to contain it. Nothing here is investment advice.</p></div></div>
      <div className="risk-list">
        {RISKS.map(([t, tag, d]) => (
          <div key={t} className="card"><div className="risk-head"><h3>{t}</h3><span className="chip on">{tag}</span></div><p className="muted">{d}</p></div>
        ))}
      </div>
      <h2 className="serif h2">Parameters per market</h2>
      <div className="table">
        <div className="tr th"><span>Market</span><span className="r">LLTV</span><span className="r">Liquidation bonus</span><span className="hide-sm">Oracle</span></div>
        {MARKETS.map((m) => {
          const l = Number(m.lltv) / 1e18
          return (
            <Link key={m.key} to={`/market/${m.key}`} className="tr">
              <span><b>{m.collateral} / USDC</b></span>
              <span className="r num">{fmtPct(l, 1)}</span>
              <span className="r num">{fmtPct(lif(l), 1)}</span>
              <span className="hide-sm small muted">{m.oracleLabel}</span>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
