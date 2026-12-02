import { useEffect, useState, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { API_URL, DEPLOY, MARKETS, SOCIAL, TOKENS } from '../config'
import { explorerAddr } from '../lib/chain'
import { fmtPct } from '../lib/format'

type Section = { id: string; title: string; body: ReactNode }
type Page = { slug: string; group: string; title: string; lead: ReactNode; sections: Section[] }

const addr = (a?: string) => (a ? <a href={explorerAddr(a)} target="_blank" rel="noreferrer" className="mono">{a}</a> : <span className="muted">Deploying soon</span>)
const Rows = ({ rows }: { rows: [ReactNode, ReactNode][] }) => (
  <div className="drows">{rows.map(([k, v], i) => <div key={i} className="drow"><b>{k}</b><div>{v}</div></div>)}</div>
)
const Grid = ({ head, rows }: { head: string[]; rows: ReactNode[][] }) => (
  <div className="dgrid" style={{ ['--cols' as string]: head.length }}>
    <div className="dg-h">{head.map((h) => <span key={h}>{h}</span>)}</div>
    {rows.map((r, i) => <div key={i} className="dg-r">{r.map((c, j) => <span key={j}>{c}</span>)}</div>)}
  </div>
)
const M = ({ children }: { children: ReactNode }) => <span className="mono">{children}</span>

const PAGES: Page[] = [
  {
    slug: 'start', group: 'Start', title: 'What Kinlend is',
    lead: 'Kinlend is the lending layer for Elysium. Lenders supply USDC and earn interest; borrowers post collateral and draw USDC. These pages cover how it works, what it costs and what can go wrong.',
    sections: [
      { id: 'parts', title: 'Three parts', body: <Rows rows={[
        ['Morpho Blue on Elysium', 'One immutable contract that holds every market. No upgrade key, no pause. Each market has a loan token, a collateral token, an oracle, a rate model and a liquidation LTV, and none of them can ever change.'],
        ['Two curated USDC vaults', <>MetaMorpho vaults that spread deposits across markets. <b>Core</b> lends against HYPE, kHYPE, KNTQ and MONTRA. <b>Frontier</b> takes on long-tail Elysium tokens with small caps.</>],
        ['Kinlend infrastructure', 'Onchain TWAP oracles, a liquidation bot that runs every minute, a one-click leverage router, swap and bridge routes, health alerts on Telegram, and a public API with an MCP server for AI agents.'],
      ]} /> },
      { id: 'isolated', title: 'Why markets are isolated', body: <>
        <p>Every collateral asset has its own market. If a token crashes and leaves bad debt, only the lenders in that one market share the loss. WHYPE lenders are never exposed to a memecoin.</p>
        <p>Vaults choose which markets to lend into, with a cap on each. A vault depositor's risk is the mix of markets the curator allows, and every cap is public onchain.</p>
      </> },
      { id: 'public', title: 'What is public', body: <p>Everything. Positions, balances, oracle prices, vault allocations and every liquidation live onchain on Elysium and can be checked on the <a className="link" href="https://elysium.kinetiq.xyz" target="_blank" rel="noreferrer">Elysium explorer</a>. Kinlend's source code is on <a className="link" href={`${SOCIAL.github}/kinlend`} target="_blank" rel="noreferrer">GitHub</a>.</p> },
      { id: 'next', title: 'Where to go next', body: <Rows rows={[
        [<Link className="link" to="/docs/getting-started">Getting started</Link>, 'Connect a wallet, get gas and USDC on Elysium.'],
        [<Link className="link" to="/docs/lend">Lending</Link>, 'Earn on USDC through a vault or a single market.'],
        [<Link className="link" to="/docs/borrow">Borrowing</Link>, 'Post collateral, draw USDC and keep your position healthy.'],
        [<Link className="link" to="/docs/risk">Risk</Link>, 'What can go wrong, and how Kinlend limits it.'],
      ]} /> },
    ],
  },
  {
    slug: 'getting-started', group: 'Start', title: 'Getting started',
    lead: 'You need a wallet, a little HYPE for gas and either USDC to lend or collateral to borrow against. It takes about two minutes.',
    sections: [
      { id: 'steps', title: 'Four steps', body: <Grid head={['Step', 'What to do']} rows={[
        ['1. Connect', 'Click Connect wallet. Any EIP-6963 wallet works: MetaMask, Rabby, Bitget, OKX, Phantom and others. Kinlend adds Elysium (chain 99901) to your wallet for you.'],
        ['2. Get gas', 'Transactions on Elysium are paid in HYPE and cost a fraction of a cent. Bridge a few dollars of HYPE from HyperEVM on the Swap page.'],
        ['3. Bring funds', 'Bridge USDC, ETH, SOL and other tokens from 15 chains on the Swap page. Relay and LI.FI quote side by side.'],
        ['4. Lend or borrow', <>Deposit USDC on <Link className="link" to="/earn">Earn</Link>, or open a market on <Link className="link" to="/borrow">Borrow</Link>.</>],
      ]} /> },
      { id: 'network', title: 'Network details', body: <Rows rows={[
        ['Chain', 'Elysium, chain ID 99901'], ['Gas token', 'HYPE'],
        ['RPC', <M>https://rpc.elysium.kinetiq.xyz</M>], ['Explorer', <a className="link" href="https://elysium.kinetiq.xyz" target="_blank" rel="noreferrer">elysium.kinetiq.xyz</a>],
      ]} /> },
    ],
  },
  {
    slug: 'lend', group: 'Using Kinlend', title: 'Lending',
    lead: 'Lend USDC through a curated vault, or supply a single market directly. Interest comes from borrowers, so the rate rises with demand.',
    sections: [
      { id: 'vaults', title: 'Vaults', body: <Rows rows={[
        ['Core USDC', 'Markets with the deepest collateral: WHYPE, kHYPE, KNTQ, MONTRA. Lower risk, lower rate. Also holds small LiquidV and UNSEEN caps.'],
        ['Frontier USDC', 'Long-tail Elysium tokens (MONTRA, LiquidV, UNSEEN, BLOB, ICE) and UETH. Higher rate, higher risk, small caps per market. Tokenized stocks are coming soon.'],
      ]} /> },
      { id: 'yield', title: 'Where the yield comes from', body: <>
        <p>Supply APY = borrow APY × utilization × (1 − fee). With no borrowers, the supply APY is 0%. Kinlend does not print a token to inflate it.</p>
        <p>Lenders also earn Season 1 points: 1 point per $1 supplied per day, doubled by the early-bird boost until 31 December 2026.</p>
      </> },
      { id: 'withdraw', title: 'Withdrawing', body: <p>You can withdraw any USDC that is not lent out. When a market is fully borrowed, the rate climbs fast until borrowers repay or new lenders arrive, which frees liquidity again.</p> },
    ],
  },
  {
    slug: 'borrow', group: 'Using Kinlend', title: 'Borrowing',
    lead: 'Post collateral and borrow USDC against it. Your position stays open as long as the debt stays under the market’s liquidation LTV.',
    sections: [
      { id: 'markets', title: 'Markets', body: <>
        <Grid head={['Market', 'LLTV', 'Oracle']} rows={MARKETS.map((m) => [<b>{TOKENS[m.collateral].symbol} / USDC</b>, fmtPct(Number(m.lltv) / 1e18, 1), <span className="small">{m.oracleLabel}</span>])} />
        <p className="muted small">New markets are added when a token has enough onchain liquidity for a manipulation-resistant price.</p>
      </> },
      { id: 'health', title: 'Health factor', body: <>
        <p>Health factor = collateral × price × LLTV ÷ debt. Above 1 the position is safe; at 1 it can be liquidated. Kinlend lets you borrow up to 95% of your limit, and the market page shows your liquidation price before you confirm.</p>
        <p>Turn on <a className="link" href="https://t.me/KinlendAlertsBot" target="_blank" rel="noreferrer">Telegram alerts</a> to get a message when your health factor drops.</p>
      </> },
      { id: 'leverage', title: 'One-click leverage', body: <p>The leverage router loops a position in one transaction: it flash-borrows USDC, swaps it into your collateral, supplies it and borrows against it. Closing works the same way in reverse. Kinlend charges no fee for this; you pay swap costs and the borrow rate.</p> },
    ],
  },
  {
    slug: 'stake', group: 'Using Kinlend', title: 'Staking HYPE',
    lead: 'Turn HYPE into kHYPE, Kinetiq’s liquid staked HYPE, and use it as collateral on Kinlend.',
    sections: [
      { id: 'how', title: 'How it works', body: <p>kHYPE on Elysium is bridged from HyperEVM, and Kinetiq has no staking contract on Elysium. The <Link className="link" to="/stake">Stake</Link> page swaps HYPE for kHYPE through Relay or LI.FI, from Elysium or straight from HyperEVM, and shows how far the quote is from Kinetiq’s exchange rate before you confirm.</p> },
      { id: 'then', title: 'Then borrow against it', body: <p>kHYPE has a 77% LLTV market. Borrows there earn Season 1 points with a 1.5x market boost.</p> },
    ],
  },
  {
    slug: 'swap', group: 'Using Kinlend', title: 'Swap & bridge',
    lead: 'Move funds to Elysium from 15 chains, or swap between Elysium tokens, without leaving Kinlend.',
    sections: [
      { id: 'routes', title: 'Routes', body: <p>The <Link className="link" to="/swap">Swap</Link> page asks Relay and LI.FI for a quote and picks the one that returns the most. Supported sources include Base, Arbitrum, Ethereum, Optimism, BNB Chain, Avalanche, Linea, Ink, Abstract, ApeChain, Plasma, Arc, Robinhood Chain, HyperEVM and Solana. Your wallet signs each step; Kinlend never holds funds.</p> },
    ],
  },
  {
    slug: 'fees', group: 'Using Kinlend', title: 'Fees',
    lead: 'Kinlend takes no fee today. Everything you pay goes to lenders, to the network or to a routing provider.',
    sections: [
      { id: 'all', title: 'Every cost', body: <Grid head={['Action', 'Kinlend fee', 'Other costs']} rows={[
        [<b>Supply or withdraw</b>, 'None', 'Elysium gas in HYPE.'],
        [<b>Vault deposit</b>, 'None (0% performance fee)', 'Elysium gas.'],
        [<b>Borrow</b>, 'None (0% market fee)', 'The borrow rate, paid to lenders.'],
        [<b>Leverage</b>, 'None', 'Swap price impact and the borrow rate.'],
        [<b>Swap & bridge</b>, 'None', 'Relay or LI.FI route fees, shown before you sign.'],
        [<b>Liquidation</b>, 'None', 'A liquidation bonus from the borrower’s collateral to the liquidator.'],
        [<b>Flash loan</b>, 'None', 'Morpho Blue flash loans are free.'],
      ]} /> },
      { id: 'later', title: 'Will that change', body: <p>A vault performance fee may be turned on once TVL grows. It would be announced first, applied only to interest earned, and visible onchain.</p> },
    ],
  },
  {
    slug: 'points', group: 'Using Kinlend', title: 'Points',
    lead: 'Season 1 points reward early lenders and borrowers. They will convert into the Kinlend token (TBA).',
    sections: [
      { id: 'rules', title: 'Rules', body: <Grid head={['Activity', 'Points']} rows={[
        ['Supply USDC (vault or market)', '1 per $1 per day'], ['Borrow USDC', '2 per $1 per day'],
        ['Borrow in WHYPE, kHYPE, KNTQ', '1.5x market boost'], ['Early bird, until 31 Dec 2026', '2x on everything'],
        ['Referrals', '10% of every invited wallet’s points'],
      ]} /> },
      { id: 'snap', title: 'How it is counted', body: <p>Balances are snapshotted every 10 minutes. Share <M>kinlend.org/?ref=YOUR_WALLET</M>; an invited wallet signs one free message to link. Full rules are on <Link className="link" to="/season">Season 1</Link>, and the ranking on <Link className="link" to="/points">Points</Link>.</p> },
    ],
  },
  {
    slug: 'rates', group: 'Under the hood', title: 'Interest rates',
    lead: 'Rates follow Morpho’s Adaptive Curve IRM, which moves the rate to keep markets usable for both sides.',
    sections: [
      { id: 'curve', title: 'The curve', body: <>
        <p>The model targets 90% utilization. At the target, the rate drifts over time toward whatever level keeps utilization there. Above the target the curve is four times steeper, so a fully borrowed market quickly pays lenders enough to bring liquidity back.</p>
        <p>Supply APY = borrow APY × utilization × (1 − fee).</p>
      </> },
    ],
  },
  {
    slug: 'oracles', group: 'Under the hood', title: 'Oracles',
    lead: 'Collateral is priced onchain. No offchain signer can set the price of a DEX-traded token.',
    sections: [
      { id: 'twap', title: 'TWAP oracles', body: <p>Each oracle is an immutable contract that reads the 30-minute time-weighted average tick from v3-style pools on Elysium (Aerodrome Slipstream and Ramses). HYPE-paired tokens are chained: token → WHYPE → USDC. A TWAP cannot be moved by one block or a flash loan; moving it means holding a price off-market for the full window, against arbitrage.</p> },
      { id: 'stocks', title: 'Tokenized stocks', body: <p>EQNVDA, EQSPCX and EQTSLA only trade in Uniswap v4 pools, which have no TWAP. Their oracle reads a price hub that a Kinlend relayer updates from Chainlink feeds every 30 minutes, or sooner on a 0.3% move. Each relayer update is capped at a 25% move (updates are not rate-limited, so this guards against a bad feed read, not a compromised relayer key), and the oracle reverts if the last update is older than 2 hours, which pauses borrows and liquidations in that market.</p> },
    ],
  },
  {
    slug: 'liquidations', group: 'Under the hood', title: 'Liquidations',
    lead: 'When a position’s debt crosses its limit, anyone can repay part of it and take collateral at a discount.',
    sections: [
      { id: 'rule', title: 'The rule', body: <p>A position is healthy while <M>debt ≤ collateral × price × LLTV</M>. Past that line, anyone may call <M>liquidate</M>: they repay debt and receive collateral worth the repaid amount times <M>min(1.15, 1 / (0.3 × LLTV + 0.7))</M>. At 77% LLTV the bonus is about 7.4%; at 38.5% it is 15%.</p> },
      { id: 'bot', title: 'The Kinlend bot', body: <p>A bot checks every borrower every minute and liquidates through a Morpho callback: it seizes collateral, swaps it to USDC and repays in one transaction, so it needs no capital of its own. Anyone else can liquidate too. The feed of past liquidations is on <Link className="link" to="/stats">Stats</Link>.</p> },
    ],
  },
  {
    slug: 'risk', group: 'Under the hood', title: 'Risk',
    lead: 'Lending carries risk, including total loss of collateral. This is what can go wrong and how Kinlend limits it.',
    sections: [
      { id: 'list', title: 'Risks', body: <Rows rows={[
        ['Smart contracts', 'Morpho Blue and MetaMorpho are audited and formally verified. Kinlend’s oracles, liquidator and leverage router are new code and not yet audited.'],
        ['Oracles', 'TWAPs lag fast moves and thin pools are cheaper to push. Thin assets get a 38.5% LLTV and small vault caps.'],
        ['Liquidation', 'If collateral falls, your position is liquidated and the bonus comes out of your collateral.'],
        ['Liquidity', 'Lenders can only withdraw USDC that is not borrowed.'],
        ['Bad debt', 'If collateral is worth less than the debt at liquidation, lenders in that one market share the loss.'],
      ]} /> },
      { id: 'more', title: 'Full framework', body: <p>Liquidation bonus per market and the rest of the framework are on the <Link className="link" to="/risk">Risk page</Link>.</p> },
    ],
  },
  {
    slug: 'contracts', group: 'Under the hood', title: 'Contracts',
    lead: 'Every Kinlend contract on Elysium mainnet (chain 99901). Both vaults are owned by 0xbaC9F3F4231Ee60699c80807375E8adfa043b465.',
    sections: [
      { id: 'core', title: 'Core', body: <Rows rows={[
        ['Morpho Blue', addr(DEPLOY.morpho)], ['Adaptive Curve IRM', addr(DEPLOY.irm)],
        ['Core USDC vault', addr(DEPLOY.vault)], ['Frontier USDC vault', addr(DEPLOY.vaultFrontier)],
        ['Leverage router', addr(DEPLOY.leverage)], ['Liquidator', addr(DEPLOY.liquidatorV2 || DEPLOY.liquidator)],
        ['Stock price hub', addr(DEPLOY.priceHub)], ['USDC', addr(TOKENS.USDC.address)],
      ]} /> },
      { id: 'oracles', title: 'Oracles', body: <Rows rows={MARKETS.map((m) => [`${TOKENS[m.collateral].symbol} / USDC`, addr(DEPLOY.oracles[m.key])])} /> },
    ],
  },
  {
    slug: 'api', group: 'Developers', title: 'API',
    lead: 'Public JSON endpoints for bots, dashboards and AI agents. No key, open CORS, cached for 30–60 seconds.',
    sections: [
      { id: 'endpoints', title: 'Endpoints', body: <>
        <Grid head={['Endpoint', 'Returns']} rows={[['/markets', 'Markets, LLTV, supply, borrow, utilization, APYs, oracle price'], ['/points', 'Top 100 leaderboard and point rules'], ['/points/:address', 'Points, rank and referrals for one wallet'], ['/liquidations', 'Latest 50 liquidations']].map(([e, d]) => [<a className="mono" href={`${API_URL}${e.replace('/:address', '')}`} target="_blank" rel="noreferrer">{e}</a>, d])} />
        <p className="muted small">Base URL: <M>{API_URL}</M></p>
      </> },
      { id: 'flash', title: 'Flash loans', body: <p>Morpho Blue lends any token it holds for free within one transaction. Call <M>flashLoan(token, assets, data)</M> on the Morpho contract and repay in <M>onMorphoFlashLoan</M>.</p> },
    ],
  },
  {
    slug: 'mcp', group: 'Developers', title: 'AI agents (MCP)',
    lead: 'Kinlend speaks the Model Context Protocol. An agent can read markets and positions and build unsigned transactions; your wallet signs every one.',
    sections: [
      { id: 'connect', title: 'Connect', body: <>
        <p>Endpoint: <M>{API_URL}/mcp</M> (POST, Streamable HTTP, stateless, no key).</p>
        <Rows rows={[
          ['Claude', 'Settings → Connectors → Add custom connector → paste the endpoint.'],
          ['Claude Code', <M>claude mcp add --transport http kinlend {API_URL}/mcp</M>],
          ['Cursor', <M>{`{"mcpServers":{"kinlend":{"url":"${API_URL}/mcp"}}}`}</M>],
        ]} />
      </> },
      { id: 'tools', title: 'Tools', body: <p><M>get_markets</M>, <M>get_position</M>, <M>get_points</M>, <M>build_transaction</M>, <M>get_swap_quote</M>.</p> },
    ],
  },
  {
    slug: 'roadmap', group: 'More', title: 'Roadmap',
    lead: 'What has shipped and what comes next.',
    sections: [
      { id: 'phases', title: 'Phases', body: <Grid head={['Phase', 'Scope']} rows={[
        ['1 · Done', 'Site, docs, wallet connect, live prices.'],
        ['2 · Done', 'Morpho Blue, IRM and oracles on Elysium mainnet. HYPE, kHYPE, KNTQ, MONTRA, LiquidV and UNSEEN markets, later BLOB and ICE.'],
        ['3 · Done', 'Core USDC vault, liquidation bot, stats.'],
        ['4 · Done', 'Points, referrals, liquidation feed, Telegram alerts, public API and MCP, Frontier vault, one-click leverage, swap and bridge.'],
        ['5 · Live', 'Season 1 points with boosts, shareable points cards, DefiLlama adapter, HYPE staking.'],
        ['6 · Next', 'Kinlend token (TBA). Season points convert into it; ratio, timing and eligibility are announced before launch.'],
        ['7 · Later', 'Audit and bug bounty, more collateral, higher vault caps.'],
      ]} /> },
    ],
  },
]
const GROUPS = [...new Set(PAGES.map((p) => p.group))]
const LEGACY: Record<string, string> = { overview: 'start', markets: 'borrow', flash: 'api', swap: 'swap' }

export function Docs() {
  const { slug } = useParams()
  const { hash } = useLocation()
  const [cur, setCur] = useState('')
  const nav = useNavigate()
  const i = PAGES.findIndex((p) => p.slug === slug)
  const page = i >= 0 ? PAGES[i] : undefined
  useEffect(() => {
    window.scrollTo(0, 0)
    if (!page) return
    const io = new IntersectionObserver((es) => { const v = es.find((e) => e.isIntersecting); if (v) setCur(v.target.id) }, { rootMargin: '-90px 0px -70% 0px' })
    page.sections.forEach((s) => { const el = document.getElementById(s.id); if (el) io.observe(el) })
    setCur(page.sections[0]?.id ?? '')
    return () => io.disconnect()
  }, [page])
  if (!slug) {
    const h = hash.slice(1)
    const to = LEGACY[h] ?? (PAGES.some((p) => p.slug === h) ? h : 'start')
    return <Navigate to={`/docs/${to}`} replace />
  }
  if (!page) return <Navigate to="/docs/start" replace />
  const prev = PAGES[i - 1], next = PAGES[i + 1]
  return (
    <div className="wrap page docs3">
      <aside className="dside">
        {GROUPS.map((g) => (
          <div key={g} className="dgroup"><p className="dlabel">{g}</p>
            {PAGES.filter((p) => p.group === g).map((p) => <Link key={p.slug} to={`/docs/${p.slug}`} className={p.slug === slug ? 'on' : ''}>{p.title}</Link>)}
          </div>
        ))}
        <div className="dgroup"><p className="dlabel">Elsewhere</p><Link to="/blog">Blog</Link><Link to="/faq">FAQ</Link></div>
      </aside>
      <select className="dpick" value={slug} onChange={(e) => nav(`/docs/${e.target.value}`)} aria-label="Docs page">
        {GROUPS.map((g) => <optgroup key={g} label={g}>{PAGES.filter((p) => p.group === g).map((p) => <option key={p.slug} value={p.slug}>{p.title}</option>)}</optgroup>)}
      </select>
      <article className="dmain">
        <p className="dlabel">{page.group}</p>
        <h1>{page.title}</h1>
        <p className="dlead">{page.lead}</p>
        {page.sections.map((s) => <section key={s.id}><h2 id={s.id}>{s.title}</h2>{s.body}</section>)}
        <nav className="dpn">
          {prev ? <Link to={`/docs/${prev.slug}`}><small>Previous</small>{prev.title}</Link> : <span />}
          {next ? <Link to={`/docs/${next.slug}`} className="r"><small>Next</small>{next.title}</Link> : <span />}
        </nav>
      </article>
      <aside className="dtoc"><p className="dlabel">On this page</p>{page.sections.map((s) => <a key={s.id} href={`#${s.id}`} className={cur === s.id ? 'on' : ''} onClick={(e) => { e.preventDefault(); document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth' }) }}>{s.title}</a>)}</aside>
    </div>
  )
}
