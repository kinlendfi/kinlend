import { useState } from 'react'
import { parseUnits, type Address } from 'viem'
import { DEPLOY, TOKENS } from '../config'
import { authAbi, leverageAbi } from '../lib/abi'
import { explorerTx, publicClient } from '../lib/chain'
import { fmtAmt, fmtUsd } from '../lib/format'
import { healthFactor, liquidationPriceUsd, useProtocol, type MarketState } from '../lib/protocol'
import { useWallet } from '../lib/wallet'
import { ensureAllowance } from './ActionPanel'
import { TokenIcon } from './TokenIcon'

const AERO = '0x97796D80b6A1db78632f7451196b04f307329EB6' as Address
const KHYPE_POOL = '0x180Aa783D1cFFc984CECb27B710686146A8905Db' as Address
const UETH_POOL = '0xb349B9E1227d6a77A232518d22109544C8302E38' as Address
const KNTQ_POOL = '0x5ecB73050f35D8bD67231512C3bef91ad0b3dcc7' as Address
const PATHS: Record<string, { open: Address[]; close: Address[] }> = {
  WHYPE: { open: [AERO], close: [AERO] },
  kHYPE: { open: [AERO, KHYPE_POOL], close: [KHYPE_POOL, AERO] },
  UETH: { open: [AERO, UETH_POOL], close: [UETH_POOL, AERO] },
  KNTQ: { open: [AERO, KNTQ_POOL], close: [KNTQ_POOL, AERO] },
}
export const LEVERAGE_MARKETS = Object.keys(PATHS)
const SLIP = 300n // 3%

export function LeveragePanel({ m }: { m: MarketState }) {
  const { address, send, openPicker } = useWallet()
  const { positions, balances, refresh } = useProtocol()
  const [amt, setAmt] = useState('')
  const [step, setStep] = useState('')
  const [err, setErr] = useState('')
  const [done, setDone] = useState<string>()
  const router = DEPLOY.leverage as Address | undefined
  const sym = m.cfg.collateral
  const native = sym === 'WHYPE'
  const col = TOKENS[sym]
  const pos = positions[m.cfg.key]
  const px = m.oraclePrice ?? 0n
  let a = 0n
  try { a = amt ? parseUnits(amt, col.decimals) : 0n } catch { a = 0n }
  const maxLev = Math.min(3, Math.floor((1 / (1 - (Number(m.cfg.lltv) / 1e18) * 0.85)) * 10) / 10)
  const [levRaw, setLev] = useState(Math.min(2, maxLev))
  const lev = Math.min(levRaw, maxLev)
  const levBp = BigInt(Math.round(lev * 100))
  const borrow = px ? (a * px * (levBp - 100n)) / 100n / 10n ** 36n : 0n
  const extraCol = px ? (borrow * 10n ** 36n) / px : 0n
  const curCol = pos?.collateral ?? 0n
  const curDebt = pos?.borrowAssets ?? 0n
  const nextCol = curCol + a + extraCol
  const nextDebt = curDebt + borrow
  const hf = healthFactor(m, nextCol, nextDebt)
  const liq = liquidationPriceUsd(m, nextCol, nextDebt)
  const avail = m.totalSupply - m.totalBorrow
  const bal = native ? balances.HYPE ?? 0n : balances[sym] ?? 0n

  const invalid = !router ? 'Leverage launches soon'
    : !address ? null
    : a === 0n ? 'Enter an amount'
    : a > bal ? `Not enough ${native ? 'HYPE' : sym}`
    : borrow > avail ? 'Not enough USDC liquidity'
    : hf < 1.15 ? 'Leverage too high'
    : null

  async function authorize(me: Address, c: Parameters<Parameters<typeof send>[0]>[0]) {
    const ok = await publicClient.readContract({ address: DEPLOY.morpho as Address, abi: authAbi, functionName: 'isAuthorized', args: [me, router!] })
    if (ok) return
    setStep('Authorize leverage router…')
    const h = await c.writeContract({ address: DEPLOY.morpho as Address, abi: authAbi, functionName: 'setAuthorization', args: [router!, true], account: me, chain: c.chain })
    await publicClient.waitForTransactionReceipt({ hash: h })
  }

  async function exec(kind: 'open' | 'close') {
    setErr(''); setDone(undefined)
    if (!address) return openPicker()
    try {
      const hash = await send(async (c, me) => {
        await authorize(me, c)
        if (kind === 'open') {
          if (!native) await ensureAllowance(c, me, col.address, router!, a, setStep)
          const minOut = (extraCol * (10000n - SLIP)) / 10000n
          setStep(`Open ${lev}x position…`)
          return c.writeContract({ address: router!, abi: leverageAbi, functionName: 'open', args: [m.params, native ? 0n : a, borrow, PATHS[sym].open, minOut], value: native ? a : 0n, account: me, chain: c.chain })
        }
        const flash = curDebt + curDebt / 200n + 1n
        let sell = (flash * 10n ** 36n * (10000n + SLIP + 100n)) / px / 10000n
        if (sell > curCol) sell = curCol
        setStep('Close position…')
        return c.writeContract({ address: router!, abi: leverageAbi, functionName: 'close', args: [m.params, flash, sell, PATHS[sym].close], account: me, chain: c.chain })
      })
      setDone(hash); setAmt('')
      await refresh()
    } catch (e: any) {
      setErr(e?.shortMessage || e?.details || e?.message || 'Transaction failed')
    } finally { setStep('') }
  }

  return (
    <div className="panel action">
      <h3>Leverage {native ? 'HYPE' : sym} in one click</h3>
      <p className="muted small lev-note">Uses a free Morpho flash loan to borrow USDC, buy more {native ? 'HYPE' : sym} and post it as collateral in a single transaction. Close repays all debt and returns what is left.</p>
      <label className="field">
        <div className="field-top"><span>Deposit</span><button className="link" onClick={() => setAmt(String(Number(bal - (native && bal > 10n ** 16n ? 10n ** 16n : 0n)) / 10 ** col.decimals))}>Max {fmtAmt(bal, col.decimals)}</button></div>
        <div className="field-in">
          <input inputMode="decimal" placeholder="0.00" value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^0-9.]/g, ''))} />
          <span className="field-tok"><TokenIcon t={native ? 'HYPE' : sym} size={22} />{native ? 'HYPE' : sym}</span>
        </div>
      </label>
      <div className="field">
        <div className="field-top"><span>Leverage</span><b>{lev.toFixed(1)}x</b></div>
        <input type="range" min={1.1} max={maxLev} step={0.1} value={lev} onChange={(e) => setLev(Number(e.target.value))} style={{ width: '100%', accentColor: '#13A383' }} />
      </div>
      <dl className="kv">
        <div><dt>Total collateral</dt><dd>{fmtAmt(nextCol, col.decimals)} {sym}</dd></div>
        <div><dt>Debt</dt><dd>{fmtAmt(nextDebt, 6, 2)} USDC</dd></div>
        <div><dt>Health factor</dt><dd className={hf < 1.1 ? 'bad' : hf < 1.5 ? 'warn' : 'good'}>{Number.isFinite(hf) ? hf.toFixed(2) : '∞'}</dd></div>
        <div><dt>Liquidation price</dt><dd>{liq ? fmtUsd(liq, 2) : '—'}</dd></div>
        <div><dt>Max slippage</dt><dd>3%</dd></div>
      </dl>
      <button className="btn btn-dark btn-block" disabled={!!address && (!!invalid || !!step)} onClick={() => exec('open')}>
        {step || (!address ? 'Connect wallet' : invalid || `Open ${lev.toFixed(1)}x`)}
      </button>
      {router && curDebt > 0n && (
        <button className="btn btn-block" style={{ marginTop: 8 }} disabled={!!step} onClick={() => exec('close')}>
          Close position ({fmtAmt(curDebt, 6, 2)} USDC debt)
        </button>
      )}
      {err && <p className="err">{err.slice(0, 220)}</p>}
      {done && <p className="ok">Confirmed. <a href={explorerTx(done)} target="_blank" rel="noreferrer">View transaction</a></p>}
    </div>
  )
}
