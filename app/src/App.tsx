import { Vault } from './pages/Vault'
import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { WalletModal } from './components/WalletModal'
import { Borrow } from './pages/Borrow'
import { Docs } from './pages/Docs'
import { Earn } from './pages/Earn'
import { Swap } from './pages/Swap'
import { Stake } from './pages/Stake'
import { Blog, BlogPost } from './pages/Blog'
import { Faq } from './pages/Faq'
import { Home } from './pages/Home'
import { Market } from './pages/Market'
import { NotFound } from './pages/NotFound'
import { Portfolio } from './pages/Portfolio'
import { Stats } from './pages/Stats'
import { Points } from './pages/Points'
import { Season } from './pages/Season'
import { Risk } from './pages/Risk'
import { REF_KEY } from './config'
import { useReveal } from './components/Motion'

export default function App() {
  const { pathname, search } = useLocation()
  useEffect(() => {
    const r = new URLSearchParams(search).get('ref')
    if (r && /^0x[0-9a-fA-F]{40}$/.test(r)) localStorage.setItem(REF_KEY, r.toLowerCase())
  }, [search])
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  useReveal()
  return (
    <>
      <Header />
      <main key={pathname.split('/')[1]} className="page-in">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/earn" element={<Earn />} />
          <Route path="/borrow" element={<Borrow />} />
          <Route path="/market/:key" element={<Market />} />
          <Route path="/portfolio" element={<Portfolio />} />
          <Route path="/stats" element={<Stats />} />
          <Route path="/points" element={<Points />} />
          <Route path="/season" element={<Season />} />
          <Route path="/risk" element={<Risk />} />
          <Route path="/docs" element={<Docs />} />
          <Route path="/docs/:slug" element={<Docs />} />
          <Route path="/blog" element={<Blog />} />
          <Route path="/blog/:slug" element={<BlogPost />} />
          <Route path="/faq" element={<Faq />} />
          <Route path="/swap" element={<Swap />} />
          <Route path="/stake" element={<Stake />} />
          <Route path="/vault/:address" element={<Vault />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
      <WalletModal />
    </>
  )
}
