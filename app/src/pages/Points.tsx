import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { drawPointsCard } from '../lib/shareCard'
import { StatBar } from '../components/Stat'
import { API_URL, REF_KEY } from '../config'
import { fmtUsd, short } from '../lib/format'
import { useWallet } from '../lib/wallet'

type Row = { rank: number; address: string; points: number; supplyUsd: number; borrowUsd: number; referrals: number }
export type Rules = { supplyPerUsdDay: number; borrowPerUsdDay: number; referralShare: number; earlyMultiplier?: number; earlyEnd?: string; earlyActive?: boolean; borrowBoost?: Record<string, number> }
type Board = { updated: number | null; rules: Rules; total: number; leaderboard: Row[] }
type Me = { rank: number | null; points: number; ownPoints: number; referralPoints: number; referrals: number; ref: string | null }

const fmtPts = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: n < 10 ? 2 : 0 })

export function Points() {
  const { address, openPicker, sign } = useWallet()
  const [board, setBoard] = useState<Board>()
  const [me, setMe] = useState<Me>()
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const invitedBy = localStorage.getItem(REF_KEY)

  const load = useCallback(async () => {
    fetch(`${API_URL}/points`).then((r) => r.json()).then(setBoard).catch(() => {})
    if (address) fetch(`${API_URL}/points/${address}`).then((r) => r.json()).then(setMe).catch(() => {})
  }, [address])
  useEffect(() => { load() }, [load])

  const link = address ? `https://kinlend.org/?ref=${address}` : ''
  const copy = () => { navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500) }
  const canBind = !!address && !!invitedBy && !!me && !me.ref && invitedBy !== address.toLowerCase()

  const bind = async () => {
    if (!address || !invitedBy) return
    setBusy(true); setErr('')
    try {
      const { message } = await fetch(`${API_URL}/ref/message?user=${address}&referrer=${invitedBy}`).then((r) => r.json())
      const signature = await sign(message)
      const r = await fetch(`${API_URL}/ref`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user: address, referrer: invitedBy, signature }) })
      const j = await r.json()
      if (!r.ok) throw new Error(j.error || 'Failed')
      await load()
    } catch (e) {
      setErr(e instanceof Error ? e.message.split('\n')[0] : 'Failed')
    } finally { setBusy(false) }
  }

  const rules = board?.rules
  const [cardUrl, setCardUrl] = useState('')
  const [cardBlob, setCardBlob] = useState<Blob>()
  useEffect(() => {
    if (!address || !me) return
    let url = ''
    drawPointsCard({ address: short(address), points: fmtPts(me.points), rank: me.rank ? `#${me.rank}` : '—', referrals: me.referrals })
      .then((b) => { setCardBlob(b); url = URL.createObjectURL(b); setCardUrl(url) })
    return () => { if (url) URL.revokeObjectURL(url) }
  }, [address, me])
  const tweet = me ? `I've earned ${fmtPts(me.points)} Kinlend points${me.rank ? ` (rank #${me.rank})` : ''} in Season 1 on Elysium.\n\nBorrow USDC against HYPE, ETH & tokenized stocks, built on Morpho Blue. Join with my link 👇\n${link}\n\n@Kinlendfinance` : ''
  const shareX = () => window.open(`https://x.com/intent/tweet?text=${encodeURIComponent(tweet)}`, '_blank', 'noopener')
  const file = cardBlob ? new File([cardBlob], 'kinlend-points.png', { type: 'image/png' }) : undefined
  const canShareFile = !!file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })
  const shareImage = async () => { if (file) await navigator.share({ files: [file], text: tweet }).catch(() => {}) }
  return (
    <div className="wrap page">
      <div className="page-head"><div><p className="eyebrow">Season 1</p><h1 className="serif">Kinlend Points</h1><p className="lead">Earn points every day you supply or borrow USDC on Kinlend. Invite friends and earn a share of their points. <Link className="link" to="/season">Season 1 rules →</Link></p></div></div>

      {rules?.earlyActive && (
        <div className="alert boost">
          <span><b>{rules.earlyMultiplier}x early-bird boost is live</b> on all points until {new Date(rules.earlyEnd!).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}. Borrowing in {Object.keys(rules.borrowBoost ?? {}).join(', ')} earns an extra {Math.max(...Object.values(rules.borrowBoost ?? { x: 1 }))}x.</span>
          <Link className="btn btn-dark btn-sm" to="/borrow">Borrow</Link>
        </div>
      )}

      {address ? (
        <StatBar items={[['Your points', me ? fmtPts(me.points) : '—'], ['Rank', me?.rank ? `#${me.rank}` : '—'], ['Referrals', String(me?.referrals ?? 0)], ['From referrals', me ? fmtPts(me.referralPoints) : '—']]} />
      ) : (
        <div className="card center"><p className="lead">Connect a wallet to see your points and referral link.</p><button className="btn btn-dark" onClick={openPicker}>Connect wallet</button></div>
      )}

      {canBind && (
        <div className="alert mt">
          <span>You were invited by <b className="mono">{short(invitedBy as `0x${string}`)}</b>. Sign a free message to link your wallet.</span>
          <button className="btn btn-dark btn-sm" disabled={busy} onClick={bind}>{busy ? 'Signing…' : 'Activate referral'}</button>
        </div>
      )}
      {err && <p className="err small">{err}</p>}

      {address && me && (
        <div className="card share mt">
          <div>
            <h3>Share your rank</h3>
            <p className="muted small">Post your points card on X with your referral link. You get {Math.round((rules?.referralShare ?? 0.1) * 100)}% of the points of every wallet that joins.</p>
            <div className="share-btns">
              <button className="btn btn-dark btn-sm" onClick={shareX}>Post on X</button>
              {canShareFile && <button className="btn btn-ghost btn-sm" onClick={shareImage}>Share image</button>}
              {cardUrl && <a className="btn btn-ghost btn-sm" href={cardUrl} download="kinlend-points.png">Download image</a>}
            </div>
          </div>
          {cardUrl && <img className="share-img" src={cardUrl} alt="Your Kinlend points card" />}
        </div>
      )}

      <div className="grid2 mt">
        <div className="card">
          <h3>Your referral link</h3>
          {address ? (
            <div className="reflink"><span className="mono small">{link}</span><button className="btn btn-ghost btn-sm" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button></div>
          ) : <p className="muted">Connect a wallet to get your link.</p>}
          <p className="muted small mt">You get {Math.round((rules?.referralShare ?? 0.1) * 100)}% of the points earned by every wallet you invite, on top of their own points.</p>
        </div>
        <div className="card">
          <h3>How points work</h3>
          <p><b>{rules?.supplyPerUsdDay ?? 1} pt</b> per $1 supplied per day (vault or market).<br /><b>{rules?.borrowPerUsdDay ?? 2} pts</b> per $1 borrowed per day.{rules?.borrowBoost && <><br /><b>{Math.max(...Object.values(rules.borrowBoost))}x</b> on borrows in {Object.keys(rules.borrowBoost).join(', ')}.</>}{rules?.earlyActive && <><br /><b>{rules.earlyMultiplier}x</b> early-bird boost on everything.</>}</p>
          <p className="muted small mt">Balances are snapshotted every 10 minutes. Points are tracked offchain and will convert into the Kinlend token (TBA).</p>
        </div>
      </div>

      <h2 className="serif h2">Leaderboard</h2>
      <div className="table">
        <div className="tr th"><span>Rank</span><span>Wallet</span><span className="r">Points</span><span className="r hide-sm">Supplied</span><span className="r hide-sm">Borrowed</span><span className="r hide-sm">Referrals</span></div>
        {board?.leaderboard.map((r) => (
          <div key={r.address} className={`tr ${address && r.address === address.toLowerCase() ? 'me' : ''}`}>
            <span className="num">#{r.rank}</span>
            <span className="mono">{short(r.address as `0x${string}`)}</span>
            <span className="r num">{fmtPts(r.points)}</span>
            <span className="r num hide-sm">{fmtUsd(r.supplyUsd)}</span>
            <span className="r num hide-sm">{fmtUsd(r.borrowUsd)}</span>
            <span className="r num hide-sm">{r.referrals}</span>
          </div>
        ))}
        {board && !board.leaderboard.length && <div className="empty muted">No points yet. Be the first.</div>}
        {!board && <div className="empty muted">Loading…</div>}
      </div>
      {board?.updated && <p className="muted small">Last snapshot {new Date(board.updated * 1000).toLocaleString()}</p>}
    </div>
  )
}
