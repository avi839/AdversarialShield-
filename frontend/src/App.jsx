import { Suspense, lazy, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, useLocation, Link, Navigate } from 'react-router-dom'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import DotField from './zk/DotField'
import Home from './pages/Home'
import { Z } from './zk/tokens'

// Every page except Home is split into its own chunk.
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Comparison = lazy(() => import('./pages/Comparison'))
const HowItWorks = lazy(() => import('./pages/HowItWorks'))
const Models = lazy(() => import('./pages/Models'))
const Attacks = lazy(() => import('./pages/Attacks'))
const Defense = lazy(() => import('./pages/Defense'))
const Research = lazy(() => import('./pages/Research'))
const Arena = lazy(() => import('./pages/Arena'))
const Playground = lazy(() => import('./pages/Playground'))
const Methodology = lazy(() => import('./pages/Methodology'))

function NotFound() {
  return (
    <div style={{ minHeight: '70vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 24 }}>
      <div style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.26em', color: Z.ink5 }}>[ 404 · NOT FOUND ]</div>
      <h1 className="h1" style={{ fontSize: 'clamp(44px, 6vw, 88px)' }}>
        This route <em style={{ color: Z.lime }}>evaded</em> us.
      </h1>
      <Link to="/" style={{ fontFamily: Z.fSans, fontSize: 11, letterSpacing: '0.2em', textTransform: 'uppercase', color: Z.lime }}>
        ← Back home
      </Link>
    </div>
  )
}

function PageFallback() {
  return <div style={{ minHeight: '80vh' }} />
}

function Routed() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])

  return (
    <div key={pathname} style={{ animation: 'zk-fade-in 0.4s cubic-bezier(0.22,1,0.36,1)' }}>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/comparison" element={<Comparison />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/models" element={<Models />} />
          <Route path="/attacks" element={<Attacks />} />
          <Route path="/defense" element={<Defense />} />
          <Route path="/research" element={<Research />} />
          <Route path="/analysis" element={<Navigate to="/research" replace />} />
          <Route path="/arena" element={<Arena />} />
          <Route path="/playground" element={<Playground />} />
          <Route path="/methodology" element={<Methodology />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </div>
  )
}

export default function App() {
  return (
    <Router>
      <DotField />
      <div style={{ position: 'relative', zIndex: 1 }}>
        <Navbar />
        <main>
          <Routed />
        </main>
        <Footer />
      </div>
    </Router>
  )
}
