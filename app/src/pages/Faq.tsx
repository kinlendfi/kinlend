import { useState } from 'react'

const QA: [string, string][] = [
  ['What is Kinlend?', 'Kinlend is a lending protocol on Elysium. Lenders supply USDC and earn interest. Borrowers post collateral such as HYPE, kHYPE, KNTQ, UETH or tokenized stocks (NVDA, SPCX, TSLA) and borrow USDC against it. Every market is isolated and runs on Morpho Blue contracts.'],
  ['Where does the yield come from?', 'From borrowers. They pay interest on the USDC they borrow, and that interest goes to the lenders in the same market, minus any protocol fee. There are no emissions behind the base rate.'],
  ['How is the borrow rate set?', 'An adaptive interest rate curve targets 90% utilization. Above the target the rate climbs quickly to bring in lenders and push borrowers to repay. Below it the rate drifts down.'],
  ['When can my position be liquidated?', 'When your debt reaches the market’s liquidation LTV (LLTV) of your collateral value. A liquidator repays some or all of your debt and receives collateral worth that amount plus a bonus. Watch your health factor: below 1.00 the position can be liquidated.'],
  ['Which oracles do you use?', 'Each market reads a 30-minute time-weighted average price (TWAP) from the deepest concentrated-liquidity pool on Elysium, chained through WHYPE to USDC. The oracle contracts are immutable and listed on each market page. Tokenized stocks have no Elysium TWAP, so they use the Chainlink price pushed by a Kinlend relayer, which stops (and pauses the market) if no update lands for 2 hours.'],
  ['Can I withdraw my USDC at any time?', 'You can withdraw whatever has not been borrowed. If a market is fully borrowed, the rate rises sharply until borrowers repay or get liquidated, which frees liquidity for withdrawals.'],
  ['Can I use native HYPE?', 'Yes. In the HYPE market you can deposit native HYPE: it is wrapped to WHYPE in the same flow. Keep a little HYPE for gas.'],
  ['Is Kinlend custodial?', 'No. Positions live in the Morpho Blue contract and only your wallet can move them. Kinlend has no admin key that can take user funds.'],
  ['What are the risks?', 'Smart contract risk, oracle risk (a manipulated or lagging price), liquidation risk if your collateral falls, and liquidity risk for lenders when utilization is high. Only use funds you can afford to lose.'],
  ['How do I get funds onto Elysium?', 'Open Swap and pick “Bridge to Elysium”. Kinlend compares Relay and LI.FI routes from 15 chains, including Base, Arbitrum, Ethereum, Avalanche, Linea, Robinhood Chain and Solana, and shows the best one. The app adds the Elysium network (chain 99901) for you.'],
  ['Can I borrow against stocks?', 'Soon. EQNVDA, EQSPCX and EQTSLA markets exist on Kinlend with a 38.5% LLTV, but no vault lends into them yet, so there is no USDC to borrow until vault liquidity is added. Exit liquidity for these tokens on Elysium is thin. Stock prices only move during US market hours, so gaps can open overnight and on weekends.'],
  ['Can I swap tokens on Elysium?', 'Yes, on the Swap page. Routes come from Relay and LI.FI, which reach Uniswap v4, Kyberswap and other Elysium pools. Kinlend adds no fee and never holds your funds.'],
  ['How do I earn Kinlend Points?', 'Supply or borrow USDC. You earn 1 point per $1 supplied and 2 points per $1 borrowed, every day, snapshotted every 10 minutes. Vault deposits count. Check the Points page for your rank.'],
  ['How do referrals work?', 'Copy your link from the Points page and share it. When a friend opens it and signs a free message (no gas), you earn an extra 10% of the points they earn. A wallet can only be referred once.'],
]

export function FaqList({ limit }: { limit?: number }) {
  const [open, setOpen] = useState<number | null>(0)
  return (
    <div className="faq">
      {QA.slice(0, limit).map(([q, a], i) => (
        <div key={q} className={`faq-item ${open === i ? 'open' : ''}`}>
          <button onClick={() => setOpen(open === i ? null : i)}><span>{q}</span><span className="plus">{open === i ? '−' : '+'}</span></button>
          {open === i && <p className="muted">{a}</p>}
        </div>
      ))}
    </div>
  )
}

export function Faq() {
  return (
    <div className="wrap page narrow">
      <p className="eyebrow">FAQ</p>
      <h1 className="serif">Frequently asked questions</h1>
      <p className="lead">Lending, borrowing, risk and settlement on Kinlend.</p>
      <FaqList />
    </div>
  )
}
