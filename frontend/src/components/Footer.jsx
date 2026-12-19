import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Z, r, useBreakpoint } from '../zk/tokens'
import { Logomark } from '../zk/ui'

const COLS = [
  { l: 'Platform', items: [['Comparison', '/comparison', true], ['Dashboard', '/dashboard'], ['Models', '/models'], ['Attacks', '/attacks'], ['Defense', '/defense']] },
  { l: 'Explore', items: [['How it works', '/how-it-works'], ['Battle Arena', '/arena'], ['Playground', '/playground']] },
  { l: 'Research', items: [['Methodology', '/methodology'], ['Research notes', '/research'], ['report.json', '/report.json'], ['EMBER paper', 'https://arxiv.org/abs/1804.04637']] },
  { l: 'Backend', items: [['API docs', 'http://localhost:8000/docs'], ['Status', 'http://localhost:8000/api/status']] },
]

function FootLink({ label, to, highlighted, isMobile }) {
  const [h, setH] = useState(false)
  const ext = /^https?:/.test(to)
  const s = {
    fontFamily: Z.fSans,
    fontSize: isMobile ? 12 : 13,
    fontWeight: 500,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    lineHeight: isMobile ? 1.8 : 1.9,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 7,
    padding: highlighted ? '2px 8px' : '2px 0',
    background: highlighted ? (h ? Z.lime : Z.ink1) : 'transparent',
    color: highlighted ? Z.bg : h ? Z.lime : Z.ink1,
    transition: 'color 180ms ease, background 180ms ease',
  }
  const inner = (
    <span onMouseEnter={() => setH(true)} onMouseLeave={() => setH(false)} style={s}>
      {label}
      {ext && !highlighted && (
        <span aria-hidden="true" style={{ fontSize: 11, opacity: h ? 1 : 0, transform: h ? 'translate(1px,-1px)' : 'translate(-4px,2px)', transition: 'transform 180ms ease, opacity 180ms ease' }}>
          ↗
        </span>
      )}
    </span>
  )
  return ext ? (
    <a href={to} target="_blank" rel="noreferrer">
      {inner}
    </a>
  ) : (
    <Link to={to}>{inner}</Link>
  )
}

export default function Footer() {
  const { bp, isMobile } = useBreakpoint()
  const [top, setTop] = useState(false)
  return (
    <footer style={{ position: 'relative', overflow: 'hidden', background: Z.bg, borderTop: `1.5px solid ${Z.borderSoft}` }}>
      <div
        style={{
          minHeight: r(560, 480, 'auto')[bp],
          padding: r('80px 44px 56px', '64px 32px 48px', '40px 20px 32px')[bp],
          display: 'grid',
          gridTemplateColumns: r('auto 1fr', 'auto 1fr', '1fr')[bp],
          gap: r(160, 64, 32)[bp],
          alignItems: 'start',
          maxWidth: 1496,
          margin: '0 auto',
        }}
      >
        <div>
          <Logomark size={r(420, 300, 120)[bp]} color={Z.lime} />
          <div style={{ marginTop: 24, fontFamily: Z.fSerif, fontStyle: 'italic', fontSize: 15, color: Z.ink4, maxWidth: '34ch' }}>
            Adversarial ML defense for malware detection. BCA Honours, Chanakya University.
          </div>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: r('repeat(2, minmax(180px, 240px))', 'repeat(2, minmax(160px, 200px))', 'repeat(2, 1fr)')[bp],
            gap: r('52px 80px', '44px 48px', '28px 16px')[bp],
            paddingTop: 8,
            justifySelf: isMobile ? 'start' : 'end',
          }}
        >
          {COLS.map((c) => (
            <div key={c.l}>
              <div style={{ fontFamily: Z.fSans, fontSize: isMobile ? 9 : 10, color: Z.ink5, letterSpacing: '0.26em', marginBottom: isMobile ? 14 : 22, textTransform: 'uppercase' }}>
                <span style={{ color: Z.lime, marginRight: 6 }}>+</span>
                {c.l}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
                {c.items.map(([l, to, hi]) => (
                  <FootLink key={l} label={l} to={to} highlighted={hi} isMobile={isMobile} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div
        style={{
          borderTop: `1.5px solid ${Z.borderSoft}`,
          padding: r('22px 44px', '22px 32px', '16px 20px')[bp],
          display: 'grid',
          gridTemplateColumns: isMobile ? '1fr auto' : '1fr auto 1fr',
          alignItems: 'center',
          gap: 24,
          fontFamily: Z.fSans,
          fontSize: isMobile ? 9 : 10,
          color: Z.ink5,
          letterSpacing: isMobile ? '0.16em' : '0.22em',
          textTransform: 'uppercase',
          maxWidth: 1496,
          margin: '0 auto',
        }}
      >
        <span>© 2026 AdversarialShield · Shanmukha</span>
        {!isMobile && (
          <button
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            onMouseEnter={() => setTop(true)}
            onMouseLeave={() => setTop(false)}
            style={{
              color: Z.bg,
              background: top ? '#fff' : Z.lime,
              border: `1.5px solid ${top ? '#fff' : Z.lime}`,
              padding: '6px 14px',
              fontFamily: Z.fSans,
              fontSize: 10,
              letterSpacing: '0.22em',
              textTransform: 'uppercase',
              fontWeight: 600,
              transition: 'background 180ms ease, border-color 180ms ease',
              display: 'inline-flex',
              gap: 8,
            }}
          >
            Back to top <span aria-hidden="true">↑</span>
          </button>
        )}
        <span style={{ display: 'inline-flex', justifyContent: 'flex-end', gap: 20 }}>
          <span>EMBER 2018 v2</span>
          <span>Seed 42</span>
        </span>
      </div>
    </footer>
  )
}
