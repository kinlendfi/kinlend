import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { erc20Abi, formatUnits, parseUnits, type Address, type Hex } from 'viem'
import { hyperEvm } from 'viem/chains'
import { StatBar } from '../components/Stat'
import { TokenIcon } from '../components/TokenIcon'
import { elysium, TOKENS } from '../config'
import { fmtAmt, fmtCompactUsd, fmtPct } from '../lib/format'
import { useProtocol } from '../lib/protocol'
import { clientFor, NATIVE, quoteAll, trackStatus, type Quote } from '../lib/swap'
import { useWallet } from '../lib/wallet'

const POOL = 'https://yields.llama.fi/chart/9f25a954-db87-4bb2-a8b2-4be0b843a44c'
const PREVIEW_USER: Address = '0x000000000000000000000000000000000000dEaD'
const KHYPE = TOKENS.kHYPE.address
type Mode = 'stake' | 'unstake'
type Kinetiq = { apy: number; apy7d: number; rate: number; tvl: number }

export function Stake() {
  const { address, sendOn, openPicker } = useWallet()
  const { markets } = useProtocol()
  const [mode, setMode] = useState<Mode>('stake')
  const [from, setFrom] = useState<number>(elysium.id)
  const [amt, setAmt] = useState('')
  const [bal, setBal] = useState<bigint>()
  const [kbal, setKbal] = useState<bigint>()
  const [quotes, setQuotes] = useState<Quote[]>([])
  const [loading, setLoading] = useState(false)
  const [qErr, setQErr] = useState('')
  const [step, setStep] = useState('')
  const [err, setErr] = useState('')
  const [done, setDone] = useState<{ hash: string; status: 'done' | 'failed' | 'pending'; explorer: string }>()
  const [kq, setKq] = useState<Kinetiq>()

  const fromChain = mode === 'stake' ? from : elysium.id
  const chain = fromChain === hyperEvm.id ? hyperEvm : elysium
  const explorer = fromChain === hyperEvm.id ? 'https://hyperevmscan.io' : 'https://elysium.kinetiq.xyz'
  const inTok: Address = mode === 'stake' ? NATIVE : KHYPE
  const outTok: Address = mode === 'stake' ? KHYPE : NATIVE
  const inSym = mode === 'stake' ? 'HYPE' : 'kHYPE'
  const outSym = mode === 'stake' ? 'kHYPE' : 'HYPE'
  const amount = useMemo(() => { try { return amt ? parseUnits(amt, 18) : 0n } catch { return 0n } }, [amt])
  const q = quotes[0]
  const km = markets.find((m) => m.cfg.collateral === 'kHYPE')

  useEffect(() => {
    fetch(POOL).then((r) => r.json()).then((d) => {
      const x = d.data?.[d.data.length - 1]
      if (x) setKq({ apy: x.apy / 100, apy7d: (x.apyBase7d ?? x.apy) / 100, rate: x.pricePerShare ?? 0, tvl: x.tvlUsd })
    }).catch(() => {})
  }, [])

  useEffect(() => {
    setBal(undefined)
    if (!address) return
    const pc = clientFor(chain)
    const p = inTok === NATIVE ? pc.getBalance({ address }) : pc.readContract({ address: inTok, abi: erc20Abi, functionName: 'balanceOf', args: [address] })
    p.then(setBal).catch(() => {})
    clientFor(elysium).readContract({ address: KHYPE, abi: erc20Abi, functionName: 'balanceOf', args: [address] }).then(setKbal).catch(() => {})
  }, [address, chain, inTok, done])

  useEffect(() => {
    setQuotes([]); setQErr('')
    if (amount === 0n) return
    let live = true
    setLoading(true)
    const t = setTimeout(() => {
      quoteAll({ fromChain, toChain: elysium.id, fromToken: inTok, toToken: outTok, amount, user: address ?? PREVIEW_USER })
        .then(({ quotes, errors }) => { if (!live) return; setQuotes(quotes); if (!quotes.length) setQErr(errors[0] ?? 'No route found') })
        .finally(() => live && setLoading(false))
    }, 600)
    return () => { live = false; clearTimeout(t) }
  }, [amount, fromChain, inTok, outTok, address])

  const fair = kq?.rate && amount ? Number(formatUnits(amount, 18)) * (mode === 'stake' ? 1 / kq.rate : kq.rate) : 0
  const got = q ? Number(formatUnits(q.toAmount, 18)) : 0
  const diff = fair && got ? got / fair - 1 : 0

  async function run() {
    setErr(''); setDone(undefined)
    if (!address) return openPicker()
    if (!q) return
    try {
      const pc = clientFor(chain)
      const hash = await sendOn(chain, async (c, me) => {
        if (q.approval) {
          const cur = await pc.readContract({ address: q.approval.token, abi: erc20Abi, functionName: 'allowance', args: [me, q.approval.spender] })
          if (cur < q.approval.amount) {
            setStep(`Approve ${inSym}…`)
            const h = await c.writeContract({ address: q.approval.token, abi: erc20Abi, functionName: 'approve', args: [q.approval.spender, q.approval.amount], account: me, chain: c.chain })
            await pc.waitForTransactionReceipt({ hash: h })
          }
        }
        let last: Hex = '0x'
        for (const [i, tx] of q.txs.entries()) {
          setStep(q.txs.length > 1 ? `Confirm step ${i + 1} of ${q.txs.length}…` : 'Confirm in your wallet…')
          last = await c.sendTransaction({ to: tx.to, data: tx.data, value: tx.value, account: me, chain: c.chain })
          if (i < q.txs.length - 1) await pc.waitForTransactionReceipt({ hash: last })
        }
        return last
      })
      const cross = fromChain !== elysium.id
      setDone({ hash, status: cross ? 'pending' : 'done', explorer })
      setAmt('')
      if (cross) {
        setStep('Bridging to Elysium…')
        for (let i = 0; i < 120; i++) {
          await new Promise((r) => setTimeout(r, 5000))
          const s = await trackStatus(q, hash).catch(() => 'pending' as const)
          if (s !== 'pending') { setDone({ hash, status: s, explorer }); break }
        }
      }
    } catch (e: any) {
      setErr(e?.shortMessage || e?.details || e?.message || 'Transaction failed')
    } finally {
      setStep('')
    }
  }

  const invalid = !address ? null : amount === 0n ? 'Enter an amount' : bal !== undefined && amount > bal ? `Not enough ${inSym}` : !q ? (loading ? 'Finding routes…' : qErr || 'No route') : null
  const max = bal === undefined ? undefined : inTok === NATIVE && bal > 10n ** 16n ? bal - 10n ** 16n : bal

  return (
    <div className="wrap page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Liquid staking</p>
          <h1 className="serif">Stake HYPE, borrow against it</h1>
          <p className="muted lead-sm">Turn HYPE into kHYPE, Kinetiq's liquid staked HYPE. kHYPE keeps earning staking rewards while you post it as collateral on Kinlend to borrow USDC or loop it with 1-click leverage.</p>
        </div>
      </div>
      <StatBar items={[
        ['kHYPE staking APY', kq ? fmtPct(kq.apy) : '…'],
        ['1 kHYPE', kq ? `${kq.rate.toFixed(4)} HYPE` : '…'],
        ['Kinetiq TVL', kq ? fmtCompactUsd(kq.tvl) : '…'],
        ['Your kHYPE on Elysium', kbal === undefined ? '–' : fmtAmt(kbal, 18)],
      ]} />

      <div className="stake-grid">
        <div className="panel swap">
          <div className="tabs">
            {(['stake', 'unstake'] as const).map((m) => <button key={m} className={mode === m ? 'on' : ''} onClick={() => { setMode(m); setAmt('') }}>{m === 'stake' ? 'Stake' : 'Unstake'}</button>)}
          </div>
          {mode === 'stake' && (
            <div className="toggle-row">
              <span className="small muted">Pay with HYPE on</span>
              {[elysium.id, hyperEvm.id].map((id) => <button key={id} className={`chip sm ${from === id ? 'on' : ''}`} onClick={() => setFrom(id)}>{id === elysium.id ? 'Elysium' : 'HyperEVM'}</button>)}
            </div>
          )}
          <label className="field">
            <div className="field-top">
              <span>You {mode === 'stake' ? 'stake' : 'unstake'}</span>
              {max !== undefined && <button className="link" onClick={() => setAmt(formatUnits(max, 18))}>Balance {fmtAmt(bal!, 18)}</button>}
            </div>
            <div className="field-in">
              <input inputMode="decimal" placeholder="0.00" value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^0-9.]/g, ''))} />
              <span className="field-tok"><TokenIcon t={inSym as any} size={22} />{inSym}</span>
            </div>
          </label>
          <div className="stake-out">
            <span className="small muted">You receive on Elysium</span>
            <div><b className="num">{q ? fmtAmt(q.toAmount, 18) : loading ? '…' : '0.00'}</b><span className="field-tok"><TokenIcon t={outSym as any} size={22} />{outSym}</span></div>
          </div>
          {q && (
            <div className="fine stake-meta">
              <span>Route: {q.provider} · {q.route}{q.feeUsd ? ` · fees $${q.feeUsd.toFixed(2)}` : ''}</span>
              {fair > 0 && <span className={diff < -0.01 ? 'err' : ''}>Vs Kinetiq rate: {diff >= 0 ? '+' : ''}{(diff * 100).toFixed(2)}%</span>}
              <span>Minimum received {fmtAmt(q.toAmountMin, 18)} {outSym} (0.5% slippage)</span>
            </div>
          )}
          <button className="btn btn-dark wide" disabled={Boolean(invalid) || Boolean(step)} onClick={run}>
            {step || (!address ? 'Connect wallet' : invalid ?? (mode === 'stake' ? 'Stake HYPE' : 'Unstake kHYPE'))}
          </button>
          {err && <p className="err">{err}</p>}
          {done && (
            <p className={done.status === 'failed' ? 'err' : 'ok'}>
              {done.status === 'done' ? 'Done. ' : done.status === 'failed' ? 'Route failed or refunded. ' : 'Sent, waiting for the bridge. '}
              <a href={`${done.explorer}/tx/${done.hash}`} target="_blank" rel="noreferrer">View transaction</a>
              {done.status === 'done' && mode === 'stake' && <> · <Link to="/market/khype">Use it as collateral</Link></>}
            </p>
          )}
        </div>

        <div className="stake-steps">
          <h3 className="serif">Put your kHYPE to work</h3>
          <ol>
            <li><b>Stake</b><span>Swap HYPE into kHYPE. It earns about {kq ? fmtPct(kq.apy) : '2%'} a year from Kinetiq staking.</span></li>
            <li><b>Post collateral</b><span>Supply kHYPE to the Kinlend kHYPE market, up to 77% LLTV.</span></li>
            <li><b>Borrow or loop</b><span>Borrow USDC{km?.live ? ` at ${fmtPct(km.borrowApy)} APY` : ''}, or open a leveraged kHYPE position in one transaction.</span></li>
          </ol>
          <div className="row gap">
            <Link to="/market/khype" className="btn btn-dark">Borrow against kHYPE</Link>
            <Link to="/market/khype" className="btn btn-ghost">Loop kHYPE</Link>
          </div>
          <p className="fine">kHYPE borrows earn 1.5x Season 1 points, plus the 2x early-bird boost.</p>
        </div>
      </div>

      <p className="fine">kHYPE on Elysium is Kinetiq's kHYPE bridged from HyperEVM. Kinlend buys and sells it through Relay and LI.FI routes at market price, so the rate can differ slightly from Kinetiq's. To mint or redeem at the exact rate, use <a href="https://kinetiq.xyz" target="_blank" rel="noreferrer">kinetiq.xyz</a> on HyperEVM; redemptions go through Kinetiq's unstaking queue. APY and TVL data from DefiLlama.</p>
    </div>
  )
}
