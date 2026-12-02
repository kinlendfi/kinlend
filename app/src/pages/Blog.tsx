import { type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { SOCIAL } from '../config'

type Post = { slug: string; tag: string; title: string; cover: [string, string]; date: string; read: number; excerpt: string; body: ReactNode }

export const POSTS: Post[] = [
  {
    slug: 'blob-ice', tag: 'Markets', title: 'BLOB and ICE join Kinlend', cover: ['More collateral.', 'BLOB · ICE'], date: '2 December 2026', read: 3,
    excerpt: 'Two more Elysium tokens are now collateral on Kinlend. Each is an isolated Morpho Blue market with a conservative LTV and a 30-minute TWAP oracle.',
    body: <>
      <p>BLOB and ICE are live on Kinlend. You can post either one and borrow USDC against it, in markets that are fully isolated from every other Kinlend market.</p>
      <h2>How we pick a token</h2>
      <p>Market cap is not enough. A Kinlend oracle reads a 30-minute time-weighted price from a v3-style pool on Elysium, so a token needs a pool deep enough that holding its price off-market for half an hour costs more than an attacker could borrow. We screened every Elysium token above roughly $1M in value; BLOB has about $43K in its Ramses BLOB/WHYPE pool and ICE about $10K.</p>
      <h2>The settings</h2>
      <ul>
        <li><b>BLOB / USDC:</b> 38.5% LLTV, TWAP from Ramses BLOB/WHYPE chained to USDC, 10,000 USDC cap in the Frontier vault.</li>
        <li><b>ICE / USDC:</b> 38.5% LLTV, TWAP from Ramses ICE/WHYPE, a smaller 2,000 USDC cap because its pool is thinner.</li>
      </ul>
      <p>Vault caps go through a 24-hour timelock before the Frontier vault can lend into a new market, so lenders always see a change before it takes effect.</p>
      <p>Open them on <Link className="link" to="/market/blob">BLOB / USDC</Link> and <Link className="link" to="/market/ice">ICE / USDC</Link>.</p>
    </>,
  },
  {
    slug: 'stake-hype', tag: 'Product', title: 'Stake HYPE, then borrow against it', cover: ['Stake HYPE.', 'Borrow on it.'], date: '1 December 2026', read: 3,
    excerpt: 'The new Stake page turns HYPE into kHYPE from Elysium or HyperEVM, shows the live Kinetiq rate, and takes you straight to the kHYPE market.',
    body: <>
      <p>kHYPE is Kinetiq’s liquid staked HYPE. It earns staking yield and is one of Kinlend’s deepest collateral markets, with a 77% LLTV.</p>
      <h2>How it works on Elysium</h2>
      <p>kHYPE on Elysium is bridged from HyperEVM; Kinetiq has no staking contract on Elysium itself. The <Link className="link" to="/stake">Stake</Link> page routes HYPE into kHYPE through Relay or LI.FI, from Elysium or directly from HyperEVM, and compares each quote with Kinetiq’s exchange rate so you can see the difference before you sign.</p>
      <h2>Then put it to work</h2>
      <p>Post kHYPE in the kHYPE market and borrow USDC, or loop it with one-click leverage. kHYPE borrows earn Season 1 points with a 1.5x market boost.</p>
    </>,
  },
  {
    slug: 'season-1', tag: 'Points', title: 'Season 1: earn points from day one', cover: ['Season 1', 'is live.'], date: '1 December 2026', read: 4,
    excerpt: 'Points for every dollar you supply or borrow, a 2x early-bird boost until 31 December, and 10% of your referrals’ points.',
    body: <>
      <p>Season 1 rewards the people who use Kinlend first. Points are counted from onchain balances every 10 minutes, with no sign-up.</p>
      <ul>
        <li><b>1 point</b> per $1 supplied per day, in a vault or a market.</li>
        <li><b>2 points</b> per $1 borrowed per day.</li>
        <li><b>1.5x</b> on borrows in WHYPE, kHYPE and KNTQ.</li>
        <li><b>2x</b> early-bird boost on everything until 31 December 2026.</li>
        <li><b>10%</b> of the points of every wallet you invite.</li>
      </ul>
      <p>Season points will convert into the Kinlend token (TBA). The ratio, timing and eligibility will be announced before launch. The full rules are on <Link className="link" to="/season">Season 1</Link>.</p>
    </>,
  },
  {
    slug: 'open-source', tag: 'Announcement', title: 'Kinlend is open source', cover: ['Built in', 'the open.'], date: '1 December 2026', read: 2,
    excerpt: 'Contracts, app, API and liquidation bot are now public on GitHub, and Kinlend’s TVL adapter is merged into DefiLlama.',
    body: <>
      <p>A lending protocol asks people to trust code with their money, so the code should be public. Kinlend’s contracts, website, API and liquidation bot are now on <a className="link" href={`${SOCIAL.github}/kinlend`} target="_blank" rel="noreferrer">GitHub</a>.</p>
      <p>Kinlend’s own contracts (oracles, liquidator, leverage router) have not been audited yet. An audit and a bug bounty are on the roadmap.</p>
      <p>Our TVL adapter was also merged into DefiLlama, so Kinlend’s TVL will be tracked straight from the chain.</p>
    </>,
  },
  {
    slug: 'introducing-kinlend', tag: 'Announcement', title: 'Introducing Kinlend, the lending layer for Elysium', cover: ['The lending layer', 'for Elysium.'], date: '30 November 2026', read: 4,
    excerpt: 'Morpho Blue and MetaMorpho on Elysium: isolated markets, onchain oracles, curated USDC vaults and a liquidation bot, live on mainnet.',
    body: <>
      <p>Elysium has fast blocks, cheap gas and a growing set of tokens, but until now no place to borrow against them. Kinlend is that place.</p>
      <h2>What is live</h2>
      <ul>
        <li>Morpho Blue, the immutable lending core, deployed on Elysium.</li>
        <li>Isolated USDC markets against HYPE, kHYPE, KNTQ, ETH and Elysium tokens, with tokenized stocks to follow.</li>
        <li>Two curated vaults, Core and Frontier, for lenders who want one deposit.</li>
        <li>30-minute TWAP oracles and a liquidation bot that runs every minute.</li>
      </ul>
      <p>Start on <Link className="link" to="/earn">Earn</Link> or <Link className="link" to="/borrow">Borrow</Link>, or read the <Link className="link" to="/docs/start">docs</Link>.</p>
    </>,
  },
]

const Cover = ({ p, big }: { p: Post; big?: boolean }) => (
  <div className={`bcover ${big ? 'big' : ''}`} aria-hidden>
    <span className="bc-brand">Kinlend</span>
    <b>{p.cover[0]}<br /><i>{p.cover[1]}</i></b>
  </div>
)

export function Blog() {
  const [top, ...rest] = POSTS
  return (
    <div className="wrap page blog">
      <h1>Blog</h1>
      <p className="dlead">News and notes from the team that builds Kinlend.</p>
      <Link to={`/blog/${top.slug}`} className="bfeat"><Cover p={top} big /><div className="bf-txt"><span className="btag">{top.tag}</span><h2>{top.title}</h2><p>{top.excerpt}</p><small>{top.date} · {top.read} min read</small></div></Link>
      <div className="bgrid">
        {rest.map((p) => <Link key={p.slug} to={`/blog/${p.slug}`} className="bcard"><Cover p={p} /><span className="btag">{p.tag}</span><h3>{p.title}</h3><p>{p.excerpt}</p><small>{p.date} · {p.read} min read</small></Link>)}
      </div>
    </div>
  )
}

export function BlogPost() {
  const { slug } = useParams()
  const i = POSTS.findIndex((p) => p.slug === slug)
  const p = POSTS[i]
  if (!p) return <div className="wrap page center"><h1 className="serif">Post not found</h1><Link className="btn btn-ghost" to="/blog">Back to blog</Link></div>
  const more = POSTS.filter((x) => x.slug !== p.slug).slice(0, 2)
  return (
    <div className="wrap page bpost">
      <Link className="link" to="/blog">← Blog</Link>
      <span className="btag">{p.tag}</span>
      <h1>{p.title}</h1>
      <small className="muted">{p.date} · {p.read} min read</small>
      <Cover p={p} big />
      <div className="bbody">{p.body}</div>
      <div className="bmore"><p className="dlabel">More from the blog</p>
        <div className="bgrid two">{more.map((x) => <Link key={x.slug} to={`/blog/${x.slug}`} className="bcard"><Cover p={x} /><span className="btag">{x.tag}</span><h3>{x.title}</h3><small>{x.date}</small></Link>)}</div>
      </div>
    </div>
  )
}
