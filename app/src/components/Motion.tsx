import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { MARKETS, TOKENS } from '../config'
import { fmtPrice } from '../lib/format'
import { useProtocol } from '../lib/protocol'
import { TokenIcon } from './TokenIcon'

const REVEAL = 'main .card, main .panel, main .tvl, main .statbar, main .alert, main .table, main section > h2, main .page > h1, main .market-head'
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Fades elements in as they scroll into view, with a small stagger between siblings. */
export function useReveal() {
  const { pathname } = useLocation()
  useEffect(() => {
    if (reduced() || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) } }), { rootMargin: '0px 0px -40px 0px' })
    const scan = () => document.querySelectorAll<HTMLElement>(REVEAL).forEach((el) => {
      if (el.classList.contains('rv')) return
      const sibs = el.parentElement ? Array.from(el.parentElement.children).filter((c) => c.matches(REVEAL)) : []
      el.style.transitionDelay = `${Math.min(sibs.indexOf(el), 5) * 70}ms`
      el.classList.add('rv')
      io.observe(el)
    })
    scan()
    const mo = new MutationObserver(scan)
    mo.observe(document.querySelector('main')!, { childList: true, subtree: true })
    return () => { io.disconnect(); mo.disconnect() }
  }, [pathname])
}

export function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const [n, setN] = useState(reduced() ? value : 0)
  const from = useRef(0)
  useEffect(() => {
    if (reduced()) return setN(value)
    const start = performance.now(), a = from.current, d = 1200
    let raf = 0
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / d), e = 1 - Math.pow(1 - k, 3)
      setN(a + (value - a) * e)
      if (k < 1) raf = requestAnimationFrame(tick)
      else from.current = value
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value])
  return <>{format(n)}</>
}

export function Ticker() {
  const { prices } = useProtocol()
  const keys = [...new Set(MARKETS.map((m) => m.collateral))]
  const items = keys.map((k) => ({ k, p: prices[k] })).filter((x) => x.p?.usd)
  if (!items.length) return null
  const row = items.map(({ k, p }) => (
    <span key={k} className="tick">
      <TokenIcon t={k} size={18} /><b>{TOKENS[k].symbol}</b><span className="num">{fmtPrice(p!.usd)}</span>
      {p!.change24h !== undefined && <span className={`num small ${p!.change24h >= 0 ? 'good' : 'bad'}`}>{p!.change24h >= 0 ? '▲' : '▼'} {Math.abs(p!.change24h).toFixed(2)}%</span>}
    </span>
  ))
  return (
    <div className="ticker" aria-label="Collateral prices">
      <div className="ticker-track" style={{ animationDuration: `${Math.max(24, items.length * 4)}s` }}>{row}{row}</div>
    </div>
  )
}

const FLOATERS = ['WHYPE', 'kHYPE', 'UETH', 'EQNVDA', 'EQTSLA', 'KNTQ'] as const
export function HeroFloaters() {
  return (
    <div className="floaters" aria-hidden>
      {FLOATERS.map((t, i) => <span key={t} className={`floater f${i}`}><TokenIcon t={t} size={i % 2 ? 34 : 42} /></span>)}
    </div>
  )
}

/** Morpho-style "string art": lines fanning through a swaying waist, drawn on a canvas behind the hero. */
export function HeroLines() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const g = c.getContext('2d')!
    let raf = 0
    const N = 46
    const draw = (t: number) => {
      const dpr = window.devicePixelRatio || 1
      const w = c.clientWidth, h = c.clientHeight
      if (c.width !== w * dpr) { c.width = w * dpr; c.height = h * dpr }
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, w, h)
      const s = t / 1000
      const cx = w * 0.5 + Math.sin(s * 0.35) * w * 0.04
      const cy = h * 0.5 + Math.cos(s * 0.27) * h * 0.04
      for (let i = 0; i < N; i++) {
        const k = i / (N - 1)
        const spread = 0.55 + 0.08 * Math.sin(s * 0.5 + k * 6)
        const xTop = cx + (k - 0.5) * w * spread * 2
        const xBot = cx - (k - 0.5) * w * spread * 2
        const waist = 6 + 4 * Math.sin(s * 0.8)
        const mx = cx + (k - 0.5) * waist
        g.strokeStyle = `rgba(19,163,131,${0.10 + 0.14 * (1 - Math.abs(k - 0.5) * 2)})`
        g.lineWidth = 1
        g.beginPath()
        g.moveTo(xTop, -10)
        g.quadraticCurveTo(mx, cy, xBot, h + 10)
        g.stroke()
        const p = (s * 0.12 + k * 0.618) % 1
        const y = -10 + p * (h + 20)
        const q = y / (h + 20)
        const x = (1 - q) * (1 - q) * xTop + 2 * (1 - q) * q * mx + q * q * xBot
        g.fillStyle = 'rgba(19,163,131,.55)'
        g.fillRect(x - 1.2, y - 1.2, 2.4, 2.4)
      }
      if (!reduced()) raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [])
  return <canvas ref={ref} className="hero-lines" aria-hidden />
}

export function Marquee({ items }: { items: string[] }) {
  return (
    <div className="logo-marquee"><div className="logo-track">{[...items, ...items].map((x, i) => <span key={i}>{x}</span>)}</div></div>
  )
}
