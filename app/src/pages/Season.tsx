import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { API_URL } from '../config'
import type { Rules } from './Points'

const fmtDate = (s?: string) => (s ? new Date(s).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '—')

export function Season() {
  const [rules, setRules] = useState<Rules>()
  useEffect(() => { fetch(`${API_URL}/points`).then((r) => r.json()).then((j) => setRules(j.rules)).catch(() => {}) }, [])
  const boost = rules?.borrowBoost ?? {}
  const boostX = Object.values(boost).length ? Math.max(...Object.values(boost)) : 1

  const faq: [string, string][] = [
    ['When did Season 1 start?', 'November 30, 2026, the day Kinlend launched on Elysium. Points have been counted since the first snapshot.'],
    ['When does it end?', 'The end date has not been set yet. It will be announced on X before the season closes.'],
    ['Do vault deposits count?', 'Yes. USDC in the Core or Frontier vault earns the same supply points as supplying to a market directly.'],
    ['Does collateral earn points?', 'Not on its own. Points come from the USDC you supply or borrow. Posting collateral is what lets you borrow.'],
    ['How do boosts stack?', `Borrows in ${Object.keys(boost).join(', ') || 'boosted markets'} count ${boostX}x, and the early-bird multiplier is applied on top of everything you earn, including the referral share.`],
    ['What are points for?', 'Season points will be convertible into the Kinlend token (TBA). The conversion ratio, timing and eligibility will be announced before the token launches. Wallets removed for abuse are not eligible.'],
    ['Can I game it?', 'Supplying and borrowing against yourself in a loop still costs borrow interest. Wallets found abusing the program, such as with sybil referrals, can be removed from the leaderboard.'],
  ]

  return (
    <div className="wrap page">
      <div className="page-head"><div><p className="eyebrow">Season 1</p><h1 className="serif">Use Kinlend early, earn more</h1><p className="lead">Season 1 rewards the first lenders and borrowers on Elysium. Points are snapshotted every 10 minutes from your onchain positions. You don't need to sign up.</p></div></div>

      <div className="season-steps">
        <div className="card"><p className="eyebrow">Supply</p><b className="big num">{rules?.supplyPerUsdDay ?? 1} pt</b><p className="muted">per $1 of USDC supplied per day, in a vault or a market.</p></div>
        <div className="card"><p className="eyebrow">Borrow</p><b className="big num">{rules?.borrowPerUsdDay ?? 2} pts</b><p className="muted">per $1 of USDC borrowed per day. {boostX > 1 && <>Borrows in {Object.keys(boost).join(', ')} count <b>{boostX}x</b>.</>}</p></div>
        <div className="card"><p className="eyebrow">Refer</p><b className="big num">{Math.round((rules?.referralShare ?? 0.1) * 100)}%</b><p className="muted">of the points earned by every wallet you invite, on top of their own.</p></div>
      </div>

      <div className="card mt">
        <h3>{rules?.earlyMultiplier ?? 2}x early-bird boost {rules?.earlyActive === false ? '(ended)' : ''}</h3>
        <p className="muted">Every point earned until {fmtDate(rules?.earlyEnd)} counts {rules?.earlyMultiplier ?? 2}x. That covers supply, borrow and referral points.</p>
        <div className="share-btns"><Link className="btn btn-dark btn-sm" to="/earn">Supply USDC</Link><Link className="btn btn-ghost btn-sm" to="/borrow">Borrow</Link><Link className="btn btn-ghost btn-sm" to="/points">Leaderboard</Link></div>
      </div>

      <h2 className="serif h2">Season 1 FAQ</h2>
      <div className="risk-list">
        {faq.map(([q, a]) => <div key={q} className="card"><h3>{q}</h3><p className="muted">{a}</p></div>)}
      </div>
    </div>
  )
}
