import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Z, hair, useBreakpoint, useShuffle } from '../zk/tokens'
import { Wordmark } from '../zk/ui'

export const NAV = [
  {
    label: 'Platform',
    items: [
      { l: 'Dashboard', to: '/dashboard', d: 'Headline results.' },
      { l: 'Models', to: '/models', d: 'ShieldNet and nine comparisons.' },
      { l: 'Attacks', to: '/attacks', d: 'Two threat models.' },
      { l: 'Defense', to: '/defense', d: 'Certificate and gate.' },
    ],
  },
  { label: 'How it works', to: '/how-it-works' },
  { label: 'Comparison', to: '/comparison' },
  {
    label: 'Live',
    items: [
      { l: 'Arena', to: '/arena', d: 'Attack waves, replayed.' },
      { l: 'Playground', to: '/playground', d: 'Explore every curve.' },
    ],
  },
  {
    label: 'Research',
    items: [
      { l: 'Methodology', to: '/methodology', d: 'Protocol and parameters.' },
      { l: 'Research notes', to: '/research', d: 'Assumptions, limits, references.' },
    ],
  },
]

const cellText = (active) => ({
  fontFamily: Z.fSans,
  fontSize: 11,
  letterSpacing: '0.22em',
  textTransform: 'uppercase',
  fontWeight: 500,
  color: active ? Z.lime : Z.ink1,
  transition: 'color 160ms ease',
})

const cell = (first) => ({
  background: Z.bg,
  borderTop: hair,
  borderBottom: hair,
  borderLeft: first ? hair : 'none',
  borderRight: hair,
  display: 'flex',
  alignItems: 'center',
  padding: '0 22px',
  flex: 1,
  minWidth: 0,
  position: 'relative',
})

function LinkCell({ group, first, active }) {
  const [txt, shuffle] = useShuffle(group.label)
  const content = <span style={cellText(active)}>{txt}</span>
  if (group.href)
    return (
      <a href={group.href} target="_blank" rel="noreferrer" onMouseEnter={shuffle} style={cell(first)}>
        {content}
      </a>
    )
  return (
    <Link to={group.to} onMouseEnter={shuffle} style={cell(first)}>
      {content}
    </Link>
  )
}

function MenuItem({ item, active, last }) {
  const [h, setH] = useState(false)
  return (
    <Link
      to={item.to}
      onMouseEnter={() => setH(true)}
      onMouseLeave={() => setH(false)}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '12px 16px',
        borderBottom: last ? 'none' : '1.5px solid rgba(61,61,61,0.35)',
        background: h ? Z.lime : active ? Z.limeSoft : 'transparent',
        transition: 'background 160ms ease',
      }}
    >
      <span
        style={{
          fontFamily: Z.fSans,
          fontSize: 11,
          letterSpacing: '0.18em',
          textTransform: 'uppercase',
          fontWeight: h ? 600 : 400,
          color: h ? Z.bg : active ? Z.lime : Z.ink1,
          transition: 'color 160ms ease',
        }}
      >
        {item.l}
      </span>
      <span style={{ fontFamily: Z.fSans, fontSize: 10, color: h ? 'rgba(0,0,0,0.6)' : Z.ink5 }}>→</span>
    </Link>
  )
}

function MenuCell({ group, first, path, open, onOpen, onClose }) {
  const active = group.items.some((i) => i.to === path)
  const [txt, shuffle] = useShuffle(group.label)
  return (
    <div
      onMouseEnter={() => {
        onOpen()
        shuffle()
      }}
      onMouseLeave={onClose}
      style={{ ...cell(first), cursor: 'default', justifyContent: 'space-between' }}
    >
      <span style={cellText(open || active)}>{txt}</span>
      <svg width="10" height="10" viewBox="0 0 16 16" fill="none" aria-hidden="true"
        style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 200ms ease', color: open ? Z.lime : Z.ink5 }}>
        <path d="M3 6L8 11L13 6" stroke="currentColor" strokeWidth="1" />
      </svg>
      {open && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: -1.5,
            right: -1.5,
            background: Z.bg,
            border: '1.5px solid rgba(61,61,61,0.7)',
            borderTop: `1.5px solid ${Z.lime}`,
            zIndex: 200,
            animation: 'zk-fade-in 220ms cubic-bezier(0.22,1,0.36,1)',
          }}
        >
          {group.items.map((it, i) => (
            <MenuItem key={it.to} item={it} active={path === it.to} last={i === group.items.length - 1} />
          ))}
        </div>
      )}
    </div>
  )
}

function LaunchCell({ compact }) {
  const [txt, shuffle] = useShuffle('Launch')
  return (
    <Link
      to="/arena"
      className="zk-cta-primary"
      onMouseEnter={shuffle}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        background: Z.lime,
        color: Z.bg,
        padding: compact ? '0 16px' : '0 18px',
        flex: compact ? 'none' : 1,
        fontFamily: Z.fSans,
        fontSize: compact ? 10 : 11,
        letterSpacing: '0.22em',
        textTransform: 'uppercase',
        fontWeight: 600,
      }}
    >
      <span>{txt}</span>
      <span aria-hidden="true">↗</span>
    </Link>
  )
}

function MobileMenu({ path, top, onClose }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Navigation"
      style={{
        position: 'fixed',
        top,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 99,
        background: Z.bg,
        overflowY: 'auto',
        animation: 'zk-fade-in 280ms cubic-bezier(0.22,1,0.36,1)',
      }}
    >
      <nav style={{ padding: '32px 20px 80px', display: 'flex', flexDirection: 'column', gap: 40 }}>
        {NAV.map((g) => (
          <div key={g.label}>
            <div
              style={{
                fontFamily: Z.fSerif,
                fontStyle: 'italic',
                fontSize: 13,
                color: Z.lime,
                letterSpacing: '0.04em',
                marginBottom: 16,
                paddingBottom: 12,
                borderBottom: `1.5px solid ${Z.borderSoft}`,
              }}
            >
              / {g.label.toLowerCase()}
            </div>
            {(g.items || [{ l: g.label, to: g.to, href: g.href }]).map((it) => {
              const style = {
                display: 'flex',
                justifyContent: 'space-between',
                padding: '14px 0',
                fontFamily: Z.fSans,
                fontSize: 18,
                letterSpacing: '0.02em',
                color: path === it.to ? Z.lime : Z.ink1,
                borderBottom: '1px solid rgba(61,61,61,0.35)',
              }
              const arrow = <span style={{ fontSize: 14, color: Z.ink5 }}>{it.href ? '↗' : '→'}</span>
              return it.href ? (
                <a key={it.l} href={it.href} target="_blank" rel="noreferrer" onClick={onClose} style={style}>
                  <span>{it.l}</span>
                  {arrow}
                </a>
              ) : (
                <Link key={it.l} to={it.to} onClick={onClose} style={style}>
                  <span>{it.l}</span>
                  {arrow}
                </Link>
              )
            })}
          </div>
        ))}
      </nav>
    </div>
  )
}

export default function Navbar() {
  const { pathname } = useLocation()
  const { isMobile, isTablet } = useBreakpoint()
  const compact = isMobile || isTablet
  const [openIdx, setOpenIdx] = useState(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const closeT = useRef()

  useEffect(() => {
    setMobileOpen(false)
    setOpenIdx(null)
  }, [pathname])

  useEffect(() => {
    if (!mobileOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [mobileOpen])

  const open = (i) => {
    clearTimeout(closeT.current)
    setOpenIdx(i)
  }
  const close = () => {
    closeT.current = setTimeout(() => setOpenIdx(null), 160)
  }

  if (compact) {
    const H = 48
    return (
      <>
        <header style={{ position: 'sticky', top: 0, zIndex: 100, height: H, display: 'flex', alignItems: 'stretch' }}>
          <Link to="/" aria-label="Home" style={{ ...cell(true), padding: '0 16px' }}>
            <Wordmark compact={isMobile} />
          </Link>
          <button
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((o) => !o)}
            style={{
              background: mobileOpen ? Z.lime : Z.bg,
              borderTop: hair,
              borderBottom: hair,
              borderRight: hair,
              padding: '0 18px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              fontFamily: Z.fSans,
              fontSize: 11,
              letterSpacing: '0.22em',
              textTransform: 'uppercase',
              color: mobileOpen ? Z.bg : Z.ink1,
              transition: 'background 180ms ease, color 180ms ease',
            }}
          >
            <span>{mobileOpen ? 'Close' : 'Menu'}</span>
            <span aria-hidden="true" style={{ display: 'inline-flex', flexDirection: 'column', gap: 3 }}>
              <span style={{ width: 14, height: 1.5, background: 'currentColor', transform: mobileOpen ? 'rotate(45deg) translate(3px, 3px)' : 'none', transition: 'transform 220ms ease' }} />
              <span style={{ width: 14, height: 1.5, background: 'currentColor', opacity: mobileOpen ? 0 : 1, transition: 'opacity 140ms ease' }} />
              <span style={{ width: 14, height: 1.5, background: 'currentColor', transform: mobileOpen ? 'rotate(-45deg) translate(3px, -3px)' : 'none', transition: 'transform 220ms ease' }} />
            </span>
          </button>
          <LaunchCell compact />
        </header>
        {mobileOpen && <MobileMenu path={pathname} top={H} onClose={() => setMobileOpen(false)} />}
      </>
    )
  }

  return (
    <header style={{ position: 'sticky', top: 0, zIndex: 100, height: 40, display: 'flex', alignItems: 'stretch' }}>
      <Link to="/" aria-label="Home" style={{ ...cell(true), padding: '0 18px' }}>
        <Wordmark />
      </Link>
      <div style={{ width: 8, flexShrink: 0 }} />
      <nav style={{ display: 'flex', flex: 5 }}>
        {NAV.map((g, i) =>
          g.items ? (
            <MenuCell
              key={g.label}
              group={g}
              first={i === 0}
              path={pathname}
              open={openIdx === i}
              onOpen={() => open(i)}
              onClose={close}
            />
          ) : (
            <LinkCell key={g.label} group={g} first={i === 0} active={pathname === g.to} />
          ),
        )}
      </nav>
      <LaunchCell />
    </header>
  )
}
