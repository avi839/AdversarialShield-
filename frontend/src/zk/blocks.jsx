import { useState } from 'react'
import { Z, hair, useBreakpoint } from './tokens'
import { Reveal } from './ui'

export function SourceTag({ source }) {
  const computed = source === 'computed'
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        fontFamily: Z.fSans,
        fontSize: 10,
        letterSpacing: '0.22em',
        textTransform: 'uppercase',
        color: computed ? Z.lime : Z.ink4,
        padding: '6px 10px',
        border: `1px solid ${computed ? Z.limeStrong : Z.borderStrong}`,
      }}
    >
      <span style={{ width: 6, height: 6, background: computed ? Z.lime : Z.ink6, animation: computed ? 'zkpBreathLime 3s ease-in-out infinite' : 'none' }} />
      {computed ? 'Computed · results/metrics.json' : 'Reference values · not yet computed'}
    </div>
  )
}

export function StatGrid({ cells }) {
  const { isMobile } = useBreakpoint()
  const cols = isMobile ? 2 : cells.length
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, borderTop: hair, borderLeft: hair, background: Z.bg }}>
      {cells.map((c) => (
        <div key={c.label} style={{ padding: '26px 22px', borderRight: hair, borderBottom: hair }}>
          <div style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.22em', textTransform: 'uppercase', color: Z.ink5, marginBottom: 18 }}>{c.label}</div>
          <div style={{ fontFamily: Z.fSerif, fontSize: 'clamp(34px, 3.6vw, 52px)', lineHeight: 1, letterSpacing: '-0.02em', color: c.accent || Z.ink1 }}>{c.value}</div>
          {c.sub && <div style={{ marginTop: 10, fontFamily: Z.fSans, fontSize: 11, color: Z.ink5 }}>{c.sub}</div>}
        </div>
      ))}
    </div>
  )
}

export function KV({ k, v, accent }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, padding: '11px 0', borderBottom: `1px solid ${Z.borderSoft}` }}>
      <span style={{ fontFamily: Z.fSans, fontSize: 12, color: Z.ink5 }}>{k}</span>
      <span style={{ fontFamily: Z.fSans, fontSize: 12, fontWeight: 500, color: accent ? Z.lime : Z.ink1, textAlign: 'right' }}>{v}</span>
    </div>
  )
}

export function Formula({ children }) {
  return (
    <div style={{ fontFamily: Z.fMono, fontSize: 12.5, color: Z.lime, background: Z.limeSoft, border: `1px solid ${Z.limeMid}`, padding: '12px 14px', overflowX: 'auto', whiteSpace: 'nowrap' }}>
      {children}
    </div>
  )
}

export function SectionTitle({ eyebrow, children, style }) {
  return (
    <Reveal style={{ margin: '88px 0 28px', ...style }}>
      <div style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.24em', color: Z.ink5, textTransform: 'uppercase', marginBottom: 18 }}>[ {eyebrow} ]</div>
      <h2 className="h1" style={{ fontSize: 'clamp(32px, 3.6vw, 52px)', lineHeight: 1, maxWidth: '20ch' }}>
        {children}
      </h2>
    </Reveal>
  )
}

export function Accordion({ tag, title, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  const [h, setH] = useState(false)
  return (
    <div style={{ borderBottom: hair, background: Z.bg }}>
      <button
        onClick={() => setOpen((o) => !o)}
        onMouseEnter={() => setH(true)}
        onMouseLeave={() => setH(false)}
        aria-expanded={open}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          padding: '22px 24px',
          background: h ? Z.limeDim : 'transparent',
          transition: 'background 200ms ease',
          textAlign: 'left',
        }}
      >
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 18, flexWrap: 'wrap' }}>
          <span style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.24em', color: Z.limeVivid, textTransform: 'uppercase' }}>[ {tag} ]</span>
          <span style={{ fontFamily: Z.fSerif, fontSize: 26, letterSpacing: '-0.015em', color: open || h ? Z.lime : Z.ink1, transition: 'color 200ms ease' }}>{title}</span>
        </span>
        <span style={{ fontFamily: Z.fSans, fontSize: 18, color: Z.lime, transform: open ? 'rotate(45deg)' : 'none', transition: `transform 300ms ${Z.ease}` }}>+</span>
      </button>
      <div style={{ display: 'grid', gridTemplateRows: open ? '1fr' : '0fr', transition: `grid-template-rows 500ms ${Z.ease}` }}>
        <div style={{ overflow: 'hidden' }}>
          <div style={{ padding: '4px 24px 32px' }}>{children}</div>
        </div>
      </div>
    </div>
  )
}

export function Note({ children, tone = 'lime' }) {
  const c = tone === 'lime' ? Z.lime : tone === 'red' ? Z.red : Z.ink4
  return (
    <div style={{ marginTop: 20, padding: '16px 18px', borderLeft: `2px solid ${c}`, background: tone === 'lime' ? Z.limeDim : 'rgba(255,255,255,0.015)' }}>
      <p style={{ fontFamily: Z.fSans, fontSize: 13, lineHeight: 1.7, color: Z.ink3, margin: 0 }}>{children}</p>
    </div>
  )
}

export const bodyText = { fontFamily: Z.fSans, fontSize: 13, lineHeight: 1.7, color: Z.ink3, margin: 0 }
