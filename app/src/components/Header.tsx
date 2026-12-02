import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { SOCIAL, elysium } from '../config'
import { short } from '../lib/format'
import { useWallet } from '../lib/wallet'
import { useTvl } from '../lib/tvl'
import { fmtCompactUsd, fmtUsd } from '../lib/format'
import { GitHubIcon, Logo, XIcon } from './Logo'

const NAV = [
  ['/earn', 'Earn'],
  ['/borrow', 'Borrow'],
  ['/portfolio', 'Portfolio'],
  ['/stake', 'Stake'],
  ['/swap', 'Swap'],
  ['/points', 'Points'],
  ['/stats', 'Stats'],
  ['/docs', 'Docs'],
  ['/blog', 'Blog'],
  ['/faq', 'FAQ'],
] as const

export function Header() {
  const { address, chainId, openPicker, disconnect } = useWallet()
  const [menu, setMenu] = useState(false)
  const [acct, setAcct] = useState(false)
  const loc = useLocation()
  useEffect(() => { setMenu(false); setAcct(false) }, [loc.pathname])
  const isHome = loc.pathname === '/'
  const { tvl, ready } = useTvl()

  return (
    <>
      <div className="banner">
        <span className="banner-dot" />
        <span><b>Kinlend is live on Elysium.</b><span className="hide-sm"> Borrow USDC against HYPE, kHYPE, ETH and Elysium tokens.</span></span>
        {ready && <Link to="/stats" className="banner-tvl">TVL <b className="num">{tvl < 1e5 ? fmtUsd(tvl) : fmtCompactUsd(tvl)}</b></Link>}
      </div>
      <header className="header">
        <div className="wrap header-in">
          <Link to="/" aria-label="Kinlend home"><Logo /></Link>
          <nav className="nav">
            {NAV.map(([to, label]) => (
              <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'active' : '')}>{label}</NavLink>
            ))}
          </nav>
          <div className="header-right">
            <a className="xlink hide-sm" href={SOCIAL.x} target="_blank" rel="noreferrer" aria-label="Kinlend on X"><XIcon /></a>
            <a className="xlink hide-sm" href={SOCIAL.github} target="_blank" rel="noreferrer" aria-label="Kinlend on GitHub"><GitHubIcon /></a>
            {isHome && !address ? (
              <Link to="/borrow" className="btn btn-dark">Launch app</Link>
            ) : address ? (
              <div className="acct">
                <button className="btn btn-ghost" onClick={() => setAcct(!acct)}>
                  <span className={`dot ${chainId === elysium.id ? 'ok' : 'bad'}`} />
                  {short(address)}
                </button>
                {acct && (
                  <div className="acct-menu">
                    <div className="acct-row">{chainId === elysium.id ? 'Elysium' : 'Wrong network'}</div>
                    <Link to="/portfolio">Portfolio</Link>
                    <a href={`https://elysium.kinetiq.xyz/address/${address}`} target="_blank" rel="noreferrer">View on Elysium Explorer</a>
                    <button onClick={disconnect}>Disconnect</button>
                  </div>
                )}
              </div>
            ) : (
              <button className="btn btn-dark" onClick={openPicker}>Connect wallet</button>
            )}
            <button className="burger" aria-label="Menu" onClick={() => setMenu(!menu)}>
              <span /><span /><span />
            </button>
          </div>
        </div>
        {menu && (
          <nav className="mnav">
            {NAV.map(([to, label]) => <NavLink key={to} to={to}>{label}</NavLink>)}
            <a href={SOCIAL.x} target="_blank" rel="noreferrer" className="xhandle"><XIcon size={14} /> {SOCIAL.xHandle.replace('@', '')}</a>
            <a href={SOCIAL.github} target="_blank" rel="noreferrer" className="xhandle"><GitHubIcon size={14} /> GitHub</a>
          </nav>
        )}
      </header>
    </>
  )
}
