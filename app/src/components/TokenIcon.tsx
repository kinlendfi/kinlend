import { useState } from 'react'
import { TOKENS, type TokenKey } from '../config'
import { useProtocol } from '../lib/protocol'

const LOCAL: Record<string, string> = {
  USDC: '/tokens/usdc.svg',
  WHYPE: '/tokens/hype.svg',
  HYPE: '/tokens/hype.svg',
  kHYPE: '/tokens/khype.svg',
  KNTQ: '/tokens/kntq.png',
  MONTRA: '/tokens/montra.jpg',
  LiquidV: '/tokens/liquidv.png',
  UNSEEN: '/tokens/unseen.jpg',
  BLOB: '/tokens/blob.png',
  UETH: '/tokens/ueth.png',
  EQNVDA: '/tokens/eqnvda.png',
  EQSPCX: '/tokens/eqspcx.png',
  EQTSLA: '/tokens/eqtsla.png',
  ETH: '/tokens/eth.png',
  SOL: '/tokens/sol.png',
  AVAX: '/tokens/avax.png',
  APE: '/tokens/ape.png',
  XPL: '/tokens/xpl.png',
  BNB: '/tokens/bnb.png',
  USDT0: '/tokens/usdt0.png',
}

export function TokenIcon({ t, size = 28 }: { t: TokenKey | 'HYPE'; size?: number }) {
  const { prices } = useProtocol()
  const [err, setErr] = useState(false)
  const src = LOCAL[t] ?? (t !== 'HYPE' ? prices[t]?.icon : undefined)
  const tok = t === 'HYPE' ? TOKENS.WHYPE : TOKENS[t]
  if (src && !err) return <img className="tok" src={src} width={size} height={size} alt={t} onError={() => setErr(true)} />
  return (
    <span className="tok tok-fallback" style={{ width: size, height: size, background: tok?.color ?? '#7A8582', fontSize: size * 0.38 }}>
      {t.replace(/^[wk]/, '').slice(0, 2)}
    </span>
  )
}

export function Pair({ a, b, size = 28 }: { a: TokenKey; b: TokenKey; size?: number }) {
  return (
    <span className="pair">
      <TokenIcon t={a} size={size} />
      <span style={{ marginLeft: -size * 0.3 }}><TokenIcon t={b} size={size * 0.62} /></span>
    </span>
  )
}
