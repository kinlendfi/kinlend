import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { API_URL, DEPLOY, MARKETS, TOKENS } from '../config'
import { explorerAddr } from '../lib/chain'
import { fmtPct } from '../lib/format'

const SECTIONS = [['overview', 'Overview'], ['markets', 'Markets'], ['rates', 'Interest rates'], ['oracles', 'Oracles'], ['liquidations', 'Liquidations'], ['points', 'Points & referrals'], ['swap', 'Swap & bridge'], ['flash', 'Flash loans'], ['api', 'API'], ['mcp', 'AI agents (MCP)'], ['risk', 'Risk'], ['contracts', 'Contracts'], ['roadmap', 'Roadmap']]

export function Docs() {
  const { hash } = useLocation()
  useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }) }, [hash])
  const addr = (a: string) => (a ? <a href={explorerAddr(a)} target="_blank" rel="noreferrer" className="mono">{a}</a> : <span className="muted">Deploying soon</span>)
  return (
    <div className="wrap page docs">
      <aside className="docs-nav">{SECTIONS.map(([id, l]) => <a key={id} href={`#${id}`}>{l}</a>)}</aside>
      <article>
        <p className="eyebrow">Documentation</p>
        <h1 className="serif">Kinlend docs</h1>

        <h2 id="overview">Overview</h2>
        <p>Kinlend is the lending layer for Elysium, the Kinetiq L2 that settles to HyperEVM. Lenders supply USDC; borrowers post collateral and borrow USDC. The core is <b>Morpho Blue</b>: a single immutable contract that holds every market, with no upgrade key and no pause.</p>
        <p>Every market is defined by five parameters that can never change: loan token, collateral token, oracle, interest rate model and liquidation LTV. Markets are isolated, so bad debt in one cannot touch lenders in another.</p>

        <h2 id="markets">Markets</h2>
        <div className="table">
          <div className="tr th"><span>Market</span><span className="r">LLTV</span><span>Oracle</span></div>
          {MARKETS.map((m) => <div key={m.key} className="tr"><span><b>{TOKENS[m.collateral].symbol} / USDC</b></span><span className="r">{fmtPct(Number(m.lltv) / 1e18, 1)}</span><span className="small">{m.oracleLabel}</span></div>)}
        </div>
        <p className="muted small">New markets are added when an asset has enough onchain liquidity for a manipulation-resistant TWAP.</p>

        <h2 id="rates">Interest rates</h2>
        <p>Rates follow the Adaptive Curve IRM. It targets 90% utilization. At the target the rate drifts over time toward whatever level keeps utilization there. Above the target the curve is four times steeper, so a fully borrowed market quickly pays lenders enough to return liquidity.</p>
        <p>Supply APY = borrow APY × utilization × (1 − fee).</p>

        <h2 id="oracles">Oracles</h2>
        <p>Each oracle is an immutable contract that reads the 30-minute time-weighted average tick from Uniswap-v3-style pools on Elysium (Aerodrome Slipstream and Ramses). Prices of HYPE-paired tokens are chained: token → WHYPE → USDC. A TWAP cannot be moved by a single block or a flash loan; moving it requires holding a price off-market for the full window, against arbitrage.</p>
        <p>Tokenized stocks (EQNVDA, EQSPCX, EQTSLA) only trade in Uniswap v4 pools, which have no TWAP. Their oracle reads a price hub that a Kinlend relayer updates from Chainlink feeds on Robinhood Chain every 30 minutes, or sooner when the price moves 0.3%. Each update can move the price at most 25%, and the oracle reverts if the last update is older than 2 hours, which pauses borrows and liquidations in that market.</p>

        <h2 id="liquidations">Liquidations</h2>
        <p>A position is healthy while <span className="mono">debt ≤ collateral × price × LLTV</span>. Once it crosses that line, anyone may call <span className="mono">liquidate</span>: they repay debt and receive collateral worth the repaid amount times the liquidation incentive factor, <span className="mono">min(1.15, 1 / (0.3 × LLTV + 0.7))</span>. At 77% LLTV the bonus is about 7.4%; at 38.5% it is 15%.</p>

        <h2 id="points">Points & referrals</h2>
        <p>Season 1 points accrue every 10 minutes: <b>1 point per $1 supplied per day</b> (vault or direct market supply) and <b>2 points per $1 borrowed per day</b>. Share your link <span className="mono">kinlend.org/?ref=YOUR_WALLET</span>; invited wallets sign a free message once, and you earn 10% of their points on top. Points are tracked offchain and will be convertible into the Kinlend token (TBA); the ratio, timing and eligibility will be announced before launch. See the <a className="link" href="/points">leaderboard</a>.</p>

        <h2 id="swap">Swap & bridge</h2>
        <p>The <a className="link" href="/swap">Swap</a> page quotes Relay and LI.FI side by side and picks the route that returns the most. Bridge USDC, ETH, SOL, AVAX and other native tokens from Base, Arbitrum, Ethereum, Optimism, BNB Chain, Avalanche, Linea, Ink, Abstract, ApeChain, Plasma, Arc, Robinhood Chain, HyperEVM or Solana (via Phantom) to Elysium, or swap between Elysium tokens through Uniswap v4, Kyberswap and other pools. Your wallet signs each step on the source chain; Kinlend adds no fee and never holds funds. Across does not support Elysium yet.</p>

        <h2 id="flash">Flash loans</h2>
        <p>Morpho Blue offers free flash loans of any token it holds, including every USDC in every Kinlend market. Call <span className="mono">flashLoan(token, assets, data)</span> on the Morpho contract and repay in <span className="mono">onMorphoFlashLoan</span> within the same transaction. There is no fee. The Kinlend liquidation bot uses the same callback pattern to liquidate without holding USDC.</p>

        <h2 id="api">API</h2>
        <p>Public JSON endpoints for bots, dashboards and AI agents. CORS is open and responses are cached for 30–60 seconds.</p>
        <div className="table">
          <div className="tr th"><span>Endpoint</span><span>Returns</span></div>
          {[['/markets', 'Markets, LLTV, supply, borrow, utilization, APYs, oracle price'], ['/points', 'Top 100 leaderboard and point rules'], ['/points/:address', 'Points, rank and referrals for one wallet'], ['/liquidations', 'Latest 50 liquidations']].map(([e, d]) => (
            <div key={e} className="tr"><span><a className="mono" href={`${API_URL}${e.replace(':address', DEPLOY.vault || '')}`} target="_blank" rel="noreferrer">{e}</a></span><span className="small">{d}</span></div>
          ))}
        </div>
        <p className="muted small">Base URL: <span className="mono">{API_URL}</span></p>

        <h2 id="mcp">AI agents (MCP)</h2>
        <p>Kinlend speaks the Model Context Protocol. Claude, Cursor or any MCP client can read markets and positions and build unsigned supply, borrow, repay and collateral transactions. The server holds no keys and never signs: your wallet signs every step.</p>
        <p>Endpoint: <span className="mono">{API_URL}/mcp</span> (POST, Streamable HTTP, stateless, no key).</p>
        <ul>
          <li><b>Claude:</b> Settings → Connectors → Add custom connector → paste the endpoint.</li>
          <li><b>Claude Code:</b> <span className="mono">claude mcp add --transport http kinlend {API_URL}/mcp</span></li>
          <li><b>Cursor:</b> add <span className="mono">{`{"mcpServers":{"kinlend":{"url":"${API_URL}/mcp"}}}`}</span> to mcp.json.</li>
        </ul>
        <p>Tools: <span className="mono">get_markets</span>, <span className="mono">get_position</span>, <span className="mono">get_points</span>, <span className="mono">build_transaction</span>, <span className="mono">get_swap_quote</span>.</p>

        <h2 id="risk">Risk</h2>
        <p>The full risk framework, with liquidation bonus per market, is on the <a className="link" href="/risk">Risk page</a>.</p>
        <ul>
          <li><b>Smart contract risk.</b> Morpho Blue is audited and formally verified, but no code is risk-free. Kinlend oracles are new code.</li>
          <li><b>Oracle risk.</b> TWAPs lag fast moves and can be pushed on thin pools. LLTVs are set lower for thinner assets.</li>
          <li><b>Liquidation risk.</b> If collateral falls, positions are liquidated with a bonus paid from your collateral.</li>
          <li><b>Liquidity risk.</b> Lenders can only withdraw USDC that is not borrowed.</li>
          <li><b>Bad debt.</b> If collateral is worth less than debt at liquidation, the loss is shared by lenders in that market only.</li>
        </ul>

        <h2 id="contracts">Contracts (Elysium 99901)</h2>
        <dl className="kv">
          <div><dt>Morpho Blue</dt><dd>{addr(DEPLOY.morpho)}</dd></div>
          <div><dt>Adaptive Curve IRM</dt><dd>{addr(DEPLOY.irm)}</dd></div>
          {DEPLOY.vaultFactory && <div><dt>Vault factory</dt><dd>{addr(DEPLOY.vaultFactory)}</dd></div>}
          {DEPLOY.liquidator && <div><dt>Liquidation bot contract</dt><dd>{addr(DEPLOY.liquidator)}</dd></div>}
          {DEPLOY.liquidatorV2 && <div><dt>Liquidation bot contract (v4 routes)</dt><dd>{addr(DEPLOY.liquidatorV2)}</dd></div>}
          {DEPLOY.leverage && <div><dt>One-click leverage router</dt><dd>{addr(DEPLOY.leverage)}</dd></div>}
          {DEPLOY.priceHub && <div><dt>Stock price hub (relayer)</dt><dd>{addr(DEPLOY.priceHub)}</dd></div>}
          <div><dt>Kinlend Core USDC vault</dt><dd>{addr(DEPLOY.vault)}</dd></div>
          {DEPLOY.vaultFrontier && <div><dt>Kinlend Frontier USDC vault</dt><dd>{addr(DEPLOY.vaultFrontier)}</dd></div>}
          {MARKETS.map((m) => <div key={m.key}><dt>{TOKENS[m.collateral].symbol} oracle</dt><dd>{addr(DEPLOY.oracles[m.key] || '')}</dd></div>)}
          <div><dt>USDC</dt><dd>{addr(TOKENS.USDC.address)}</dd></div>
        </dl>

        <h2 id="roadmap">Roadmap</h2>
        <ol>
          <li><b>Phase 1:</b> Site, docs, wallet connect, live prices.</li>
          <li><b>Phase 2:</b> Morpho Blue, IRM and oracles on Elysium mainnet. HYPE, kHYPE, KNTQ, MONTRA, LiquidV and UNSEEN markets.</li>
          <li><b>Phase 3:</b> Kinlend Core USDC vault, liquidation bot, stats.</li>
          <li><b>Phase 4:</b> Points, referrals, liquidation feed, Telegram health alerts, public API and MCP, Frontier vault, 1-click leverage, swap and bridge.</li>
          <li><b>Phase 5 (live):</b> Season 1 points with a 2x early-bird boost and 1.5x borrow boosts, shareable points cards, DefiLlama adapter submitted.</li>
          <li><b>Phase 6:</b> <b>Kinlend token (TBA).</b> Season points convert into the token. Ratio, timing and eligibility will be announced before launch.</li>
          <li><b>Phase 7:</b> Audit and bug bounty, more collateral, higher vault caps.</li>
        </ol>
      </article>
    </div>
  )
}
