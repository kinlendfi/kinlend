import { Link } from 'react-router-dom'
import { TOKENS } from '../config'
import { fmtCompactUsd, fmtPct, fmtPrice, fmtUsd } from '../lib/format'
import { useProtocol } from '../lib/protocol'
import { useTvl } from '../lib/tvl'
import { TokenIcon } from '../components/TokenIcon'
import { FaqList } from './Faq'
import { CountUp, HeroFloaters, HeroLines, Marquee, Ticker } from '../components/Motion'

export function Home() {
  const { markets, prices, vaults } = useProtocol()
  const supplied = markets.reduce((s, m) => s + Number(m.totalSupply) / 1e6, 0)
  const borrowed = markets.reduce((s, m) => s + Number(m.totalBorrow) / 1e6, 0)
  const bestApy = Math.max(...vaults.map((v) => v.apy), ...markets.map((m) => m.supplyApy))
  const live = markets.some((m) => m.live)
  const { tvl, collateral, ready } = useTvl()

  return (
    <>
      <section className="hero wrap">
        <div className="hero-bg" aria-hidden><HeroLines /></div>
        <div className="hero-copy">
          <p className="eyebrow">The lending layer for Elysium</p>
          <h1 className="serif hero-title">{'Credit for every asset on Elysium'.split(' ').map((w, i) => <span key={i} style={{ animationDelay: `${i * 70}ms` }}>{w}&nbsp;</span>)}</h1>
          <p className="lead">Lend USDC and earn interest from borrowers. Borrow USDC against HYPE, kHYPE, KNTQ and the long tail of Elysium tokens, each in its own isolated market.</p>
          <div className="hero-tags">
            <small className="muted">Collateral accepted</small>
            <div>{['HYPE', 'Staked HYPE', 'Crypto', 'Stocks', 'Ecosystem', 'Memecoins'].map((t) => <span key={t}>{t}</span>)}</div>
          </div>
          <div className="row gap">
            <Link to="/earn" className="btn btn-dark">Supply USDC</Link>
            <Link to="/borrow" className="btn btn-ghost">Borrow</Link>
          </div>
          <p className="muted small mt">Isolated markets on Morpho Blue, 30-minute onchain TWAP oracles and permissionless liquidations, all settling on Elysium.</p>
        </div>
        <div className="hero-art" aria-hidden>
          <HeroFloaters />
          <svg viewBox="0 0 600 420" preserveAspectRatio="none">
            <defs>
              <linearGradient id="g1" x1="0" x2="1"><stop offset="0" stopColor="#0B5D4E" /><stop offset="1" stopColor="#0E7C66" /></linearGradient>
              <linearGradient id="g2" x1="0" x2="1"><stop offset="0" stopColor="#13A383" /><stop offset="1" stopColor="#2DD4A7" /></linearGradient>
            </defs>
            <path className="wave w1" d="M120 230 Q 380 120 600 40 L 600 250 Q 380 220 120 230 Z" fill="url(#g1)" />
            <path className="wave w2" d="M40 300 Q 330 210 600 200 L 600 330 Q 330 330 40 300 Z" fill="url(#g2)" />
            <rect x="0" y="330" width="600" height="90" fill="#D7F5EA" />
            <path className="glint" d="M420 140 L 600 90 L 600 110 L 420 160 Z" fill="#ffffff" opacity=".18" />
          </svg>
        </div>
      </section>

      <Ticker />

      <section className="wrap">
        <div className="tvl">
          <small className="muted">Total value locked</small>
          <div className="tvl-num num">{live ? (ready ? <CountUp value={tvl} format={(v) => (v < 1e5 ? fmtUsd(v) : fmtCompactUsd(v))} /> : '…') : 'Launching soon'}</div>
          {live && <div className="tvl-split muted small"><span>Supplied <b>{fmtCompactUsd(supplied)}</b></span><span>Collateral <b>{fmtCompactUsd(collateral)}</b></span><span>Borrowed <b>{fmtCompactUsd(borrowed)}</b></span></div>}
          <div className="built">
            <small className="muted">Built on</small>
            <Marquee items={['Elysium', 'Morpho Blue', 'Kinetiq', 'HYPE', 'Aerodrome', 'Ramses', 'Uniswap v4', 'Relay', 'LI.FI', 'Chainlink']} />
          </div>
        </div>
      </section>

      <section className="wrap grid2">
        <div className="card big">
          <h2 className="serif">{live && bestApy >= 0.001 ? <>Earn up to {fmtPct(bestApy)} APY</> : <>Earn USDC yield on Elysium</>}</h2>
          <p className="muted">Lend USDC into overcollateralized markets. One position per market, every rate, cap and oracle verifiable onchain.</p>
          <div className="mini-stats">
            <div><small className="muted">TVL</small><b>{fmtCompactUsd(tvl)}</b></div>
            <div><small className="muted">Total supplied</small><b>{fmtCompactUsd(supplied)}</b></div>
            <div><small className="muted">Total borrowed</small><b>{fmtCompactUsd(borrowed)}</b></div>
            <div><small className="muted">Markets</small><b>{markets.length}</b></div>
          </div>
          <Link to="/earn" className="btn btn-dark">Start earning</Link>
        </div>
        <div className="card big">
          <h2 className="serif">Borrow without selling your HYPE</h2>
          <p className="muted">Deposit HYPE or kHYPE, draw USDC, repay any time. No lockups and no maturity. Your collateral keeps its upside.</p>
          <div className="price-list">
            {markets.map((m) => (
              <Link key={m.cfg.key} to={`/market/${m.cfg.key}`} className="price-row">
                <span className="mk"><TokenIcon t={m.cfg.collateral} size={24} /><b>{TOKENS[m.cfg.collateral].symbol}</b></span>
                <span className="num">{fmtPrice(prices[m.cfg.collateral]?.usd ?? 0)}</span>
                <span className="muted small">LLTV {fmtPct(Number(m.cfg.lltv) / 1e18, 1)}</span>
              </Link>
            ))}
          </div>
          <Link to="/borrow" className="btn btn-dark">Borrow now</Link>
        </div>
      </section>

      <section className="wrap">
        <div className="alert" style={{ background: 'var(--card)', borderColor: 'var(--line)', padding: '20px 24px' }}>
          <span><b>Season 1 Points are live.</b> Earn points every day you supply or borrow, and 10% extra from friends you invite.</span>
          <Link to="/points" className="btn btn-dark btn-sm">View points</Link>
        </div>
      </section>

      <section className="wrap steps">
        <h2 className="serif">How Kinlend works</h2>
        <div className="grid3">
          <div className="card"><span className="shape sh-iso" aria-hidden><i /><i /><i /></span><span className="step-n">01</span><h3>Isolated markets</h3><p className="muted">Each collateral has its own market with its own oracle and liquidation LTV. A problem in one market cannot spread to another.</p></div>
          <div className="card"><span className="shape sh-orb" aria-hidden><i /><i /></span><span className="step-n">02</span><h3>Onchain oracles</h3><p className="muted">Prices come from 30-minute TWAPs on the deepest Elysium pools, chained through WHYPE to USDC. No offchain keeper can move them.</p></div>
          <div className="card"><span className="shape sh-dia" aria-hidden><i /><i /></span><span className="step-n">03</span><h3>Permissionless liquidations</h3><p className="muted">When a position crosses its LLTV, anyone can repay the debt and take the collateral plus a bonus. Lenders stay whole.</p></div>
        </div>
      </section>

      <section className="wrap faq-home">
        <h2 className="serif">Questions</h2>
        <FaqList limit={5} />
        <Link to="/faq" className="btn btn-ghost">All questions</Link>
      </section>
    </>
  )
}
