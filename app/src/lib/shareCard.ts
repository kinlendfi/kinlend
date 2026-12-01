const W = 1200, H = 630

export async function drawPointsCard(o: { address: string; points: string; rank: string; referrals: number }) {
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const g = c.getContext('2d')!
  const bg = g.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, '#0B0F0E'); bg.addColorStop(1, '#0B3D33')
  g.fillStyle = bg; g.fillRect(0, 0, W, H)
  const glow = g.createRadialGradient(980, 120, 0, 980, 120, 520)
  glow.addColorStop(0, 'rgba(19,163,131,.45)'); glow.addColorStop(1, 'rgba(19,163,131,0)')
  g.fillStyle = glow; g.fillRect(0, 0, W, H)

  const sans = '-apple-system, "Segoe UI", Inter, Roboto, Helvetica, Arial, sans-serif'
  // logo mark
  g.save(); g.translate(72, 64)
  g.fillStyle = '#fff'; roundRect(g, 0, 0, 56, 56, 14); g.fill()
  g.strokeStyle = '#0B0F0E'; g.lineWidth = 5.6; g.lineCap = 'round'; g.lineJoin = 'round'
  const s = 56 / 32
  g.beginPath(); g.moveTo(10 * s, 7 * s); g.lineTo(10 * s, 25 * s); g.stroke()
  g.beginPath(); g.moveTo(22.5 * s, 7.5 * s); g.lineTo(13 * s, 16 * s); g.lineTo(22.5 * s, 24.5 * s); g.stroke()
  g.fillStyle = '#13A383'; g.beginPath(); g.arc(23 * s, 16 * s, 2.2 * s, 0, Math.PI * 2); g.fill()
  g.restore()
  g.fillStyle = '#fff'; g.font = `700 34px ${sans}`; g.textBaseline = 'middle'
  g.fillText('Kinlend', 146, 93)

  g.fillStyle = '#13A383'; g.font = `600 22px ${sans}`
  g.fillText('SEASON 1 POINTS', 72, 210)
  g.fillStyle = '#fff'; g.font = `800 136px ${sans}`
  g.fillText(o.points, 66, 305)

  const stats: [string, string][] = [['Rank', o.rank], ['Referrals', String(o.referrals)], ['Wallet', o.address]]
  stats.forEach(([k, v], i) => {
    const x = 72 + i * 300
    g.fillStyle = 'rgba(255,255,255,.55)'; g.font = `500 22px ${sans}`; g.fillText(k, x, 432)
    g.fillStyle = '#fff'; g.font = `700 38px ${sans}`; g.fillText(v, x, 476)
  })

  g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(72, 540, W - 144, 1)
  g.fillStyle = 'rgba(255,255,255,.75)'; g.font = `500 24px ${sans}`
  g.fillText('The lending layer for Elysium', 72, 582)
  g.textAlign = 'right'; g.fillStyle = '#fff'; g.font = `700 24px ${sans}`
  g.fillText('kinlend.org', W - 72, 582)

  return new Promise<Blob>((res) => c.toBlob((b) => res(b!), 'image/png'))
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r)
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath()
}
