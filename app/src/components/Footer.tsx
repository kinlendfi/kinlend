import { Link } from 'react-router-dom'
import { SOCIAL } from '../config'
import { GitHubIcon, MorphoBadge, Logo, XIcon } from './Logo'

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer-in">
        <div>
          <Logo />
          <p className="muted small">The lending layer for Elysium. Isolated markets, onchain oracles, non-custodial.</p>
          <MorphoBadge />
          <a className="xlink" href={SOCIAL.x} target="_blank" rel="noreferrer" aria-label="Kinlend on X"><XIcon /></a>
          <a className="xlink" href={SOCIAL.github} target="_blank" rel="noreferrer" aria-label="Kinlend on GitHub"><GitHubIcon /></a>
        </div>
        <div className="footer-cols">
          <div><h4>App</h4><Link to="/earn">Earn</Link><Link to="/borrow">Borrow</Link><Link to="/portfolio">Portfolio</Link><Link to="/stats">Stats</Link><Link to="/points">Points</Link><Link to="/season">Season 1</Link></div>
          <div><h4>Learn</h4><Link to="/docs">Docs</Link><Link to="/risk">Risk</Link><Link to="/faq">FAQ</Link></div>
          <div><h4>Community</h4><a href={SOCIAL.github} target="_blank" rel="noreferrer" className="xhandle"><GitHubIcon size={14} /> GitHub</a></div>
          <div><h4>Network</h4><a href="https://elysium.kinetiq.xyz" target="_blank" rel="noreferrer">Explorer</a><Link to="/swap">Swap & bridge</Link><Link to="/stake">Stake HYPE</Link></div>
        </div>
      </div>
      <div className="wrap footer-base muted small">© {new Date().getFullYear()} Kinlend. Lending carries risk, including total loss of collateral.</div>
    </footer>
  )
}
