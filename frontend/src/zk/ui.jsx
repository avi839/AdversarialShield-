import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Z, useShuffle, useInView } from './tokens'

// Thin "+" registration mark used at panel corners.
export function Cross({ size = 10, color = 'currentColor', style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" style={style} aria-hidden="true">
      <line x1="8" y1="0" x2="8" y2="16" stroke={color} strokeWidth="1" />
      <line x1="0" y1="8" x2="16" y2="8" stroke={color} strokeWidth="1" />
    </svg>
  )
}

export function Corners({ inset = 14, size = 12, color = Z.limeStrong }) {
  const spots = [
    { left: inset, top: inset },
    { right: inset, top: inset },
    { left: inset, bottom: inset },
    { right: inset, bottom: inset },
  ]
  return spots.map((s, i) => (
    <Cross key={i} size={size} color={color} style={{ position: 'absolute', zIndex: 2, ...s }} />
  ))
}

// AdversarialShield block mark: an "S" built from solid blocks.
export function Logomark({ size = 20, color = Z.lime }) {
  return (
    <svg width={size} height={size} viewBox="0 0 540 540" fill="none" aria-hidden="true" style={{ display: 'block' }}>
      <rect x="0" y="0" width="540" height="108" fill={color} />
      <rect x="0" y="108" width="108" height="108" fill={color} />
      <rect x="0" y="216" width="540" height="108" fill={color} />
      <rect x="432" y="324" width="108" height="108" fill={color} />
      <rect x="0" y="432" width="540" height="108" fill={color} />
    </svg>
  )
}

export function Wordmark({ color = Z.ink1, compact = false }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: compact ? 8 : 10, minWidth: 0 }}>
      <Logomark size={14} color={Z.lime} />
      <span
        style={{
          fontFamily: Z.fSans,
          fontSize: compact ? 11 : 12,
          fontWeight: 600,
          letterSpacing: compact ? '0.1em' : '0.18em',
          textTransform: 'uppercase',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          color,
        }}
      >
        {compact ? 'A·Shield' : 'AdversarialShield'}
      </span>
    </span>
  )
}

// "[ LABEL ]" eyebrow.
export function Label({ children, color = Z.ink5, style }) {
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        fontFamily: Z.fSans,
        fontSize: 11,
        letterSpacing: '0.18em',
        textTransform: 'uppercase',
        color,
        ...style,
      }}
    >
      <span aria-hidden="true">[</span>
      <span>{children}</span>
      <span aria-hidden="true">]</span>
    </div>
  )
}

export function LimeDot({ size = 6, speed = 3 }) {
  return (
    <span
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        background: Z.lime,
        display: 'inline-block',
        animation: `zkpBreathLime ${speed}s ease-in-out infinite`,
      }}
    />
  )
}

// Square-edged button with text scramble on hover.
export function Btn({ children, to, href, onClick, primary = false, disabled = false, style, arrow = true, type = 'button' }) {
  const text = String(children)
  const [label, shuffle] = useShuffle(text)
  const [hover, setHover] = useState(false)
  const on = hover && !disabled

  const s = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    padding: '14px 20px',
    fontFamily: Z.fSans,
    fontSize: 11,
    fontWeight: 500,
    letterSpacing: '0.16em',
    textTransform: 'uppercase',
    textDecoration: 'none',
    cursor: disabled ? 'not-allowed' : 'pointer',
    opacity: disabled ? 0.45 : 1,
    border: `1.5px solid ${primary || on ? Z.lime : Z.borderStrong}`,
    background: primary ? (on ? Z.ink1 : Z.lime) : on ? Z.limeSoft : 'transparent',
    color: primary ? Z.bg : on ? Z.lime : Z.ink1,
    transition: 'background 220ms ease, color 220ms ease, border-color 220ms ease',
    whiteSpace: 'nowrap',
    ...style,
  }
  const inner = (
    <>
      <span>{label}</span>
      {arrow && (
        <span
          aria-hidden="true"
          style={{
            fontSize: 13,
            transform: on ? 'translate(2px, -2px)' : 'translate(0, 0)',
            transition: 'transform 220ms ease',
          }}
        >
          {href ? '↗' : '→'}
        </span>
      )}
    </>
  )
  const events = {
    onMouseEnter: () => {
      setHover(true)
      if (!disabled) shuffle()
    },
    onMouseLeave: () => setHover(false),
  }

  if (href)
    return (
      <a href={href} target="_blank" rel="noreferrer" style={s} {...events}>
        {inner}
      </a>
    )
  if (to)
    return (
      <Link to={to} style={s} {...events}>
        {inner}
      </Link>
    )
  return (
    <button type={type} onClick={disabled ? undefined : onClick} disabled={disabled} style={s} {...events}>
      {inner}
    </button>
  )
}

// Infinite ticker strip.
export function Marquee({ items, speed = 34 }) {
  return (
    <div
      style={{
        position: 'relative',
        background: Z.bg,
        borderTop: `1.5px solid ${Z.borderSoft}`,
        borderBottom: `1.5px solid ${Z.borderSoft}`,
        overflow: 'hidden',
        padding: '14px 0',
      }}
    >
      <div style={{ display: 'inline-flex', whiteSpace: 'nowrap', animation: `zk-run ${speed}s linear infinite` }}>
        {Array.from({ length: 8 }).map((_, c) => (
          <span key={c} style={{ display: 'inline-flex', alignItems: 'center', gap: 28, paddingRight: 28 }}>
            {items.map((it, i) => (
              <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 28 }}>
                <span style={{ fontFamily: Z.fSans, color: Z.lime, fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase' }}>
                  {it}
                </span>
                <span style={{ color: Z.ink8 }}>✦</span>
              </span>
            ))}
          </span>
        ))}
      </div>
    </div>
  )
}

// Blur + rise reveal when scrolled into view (zkpass entrance motion).
export function Reveal({ children, delay = 0, y = 16, blur = 8, as: Tag = 'div', style }) {
  const [ref, seen] = useInView(0.2)
  return (
    <Tag
      ref={ref}
      style={{
        opacity: seen ? 1 : 0,
        filter: seen ? 'blur(0px)' : `blur(${blur}px)`,
        transform: seen ? 'translateY(0)' : `translateY(${y}px)`,
        transition: `opacity 1s ${delay}s ${Z.ease}, filter 1s ${delay}s ${Z.ease}, transform 1s ${delay}s ${Z.ease}`,
        ...style,
      }}
    >
      {children}
    </Tag>
  )
}

// Vertical bar that fills on mount.
export function Meter({ value = 0.7, color = Z.lime, height = 4, delay = 0 }) {
  const [ref, seen] = useInView(0.3)
  return (
    <div ref={ref} style={{ height, background: 'rgba(61,61,61,0.35)', position: 'relative', overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          width: `${(seen ? value : 0) * 100}%`,
          background: color,
          transition: `width 1.6s ${delay}s ${Z.ease}`,
        }}
      />
    </div>
  )
}

// Hairline-bordered panel.
export function Panel({ children, style, hover = false, onClick }) {
  const [h, setH] = useState(false)
  return (
    <div
      onMouseEnter={() => setH(true)}
      onMouseLeave={() => setH(false)}
      onClick={onClick}
      style={{
        position: 'relative',
        border: `1.5px solid ${Z.border}`,
        background: hover && h ? Z.limeDim : Z.bg,
        transition: 'background 220ms ease',
        ...style,
      }}
    >
      {children}
    </div>
  )
}

// Standard inner-page header: label, big serif headline, subhead.
export function PageHeader({ eyebrow, title, sub }) {
  return (
    <section style={{ padding: '72px 0 48px' }}>
      <Reveal>
        <Label>{eyebrow}</Label>
      </Reveal>
      <Reveal delay={0.08}>
        <h1
          className="h1"
          style={{
            marginTop: 28,
            fontSize: 'clamp(44px, 7vw, 96px)',
            lineHeight: 0.94,
            maxWidth: '18ch',
            textWrap: 'balance',
          }}
        >
          {title}
        </h1>
      </Reveal>
      {sub && (
        <Reveal delay={0.16}>
          <p
            style={{
              marginTop: 28,
              maxWidth: 680,
              fontFamily: Z.fSans,
              fontSize: 14,
              lineHeight: 1.6,
              letterSpacing: '0.02em',
              color: Z.ink3,
            }}
          >
            {sub}
          </p>
        </Reveal>
      )}
    </section>
  )
}

export const Em = ({ children, color = Z.lime }) => (
  <em style={{ fontStyle: 'italic', color, fontWeight: 400 }}>{children}</em>
)
