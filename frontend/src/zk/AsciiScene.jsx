import { memo, useEffect, useRef } from 'react'
import { Z } from './tokens'

/**
 * Animated ASCII scene: adversarial perturbation streams (left) converge on a
 * shield (right). Rendered as four <pre> layers of increasing brightness, the
 * same technique zkpass uses for its hero art. Content is original.
 */

const COLS = 200
const ROWS = 56
const ASPECT = 0.92 / 0.6 // char cell height / width
const HALF = COLS / 2
const FPS = 24

const LAYERS = [
  { key: 'dim', min: 0.12, color: 'rgba(200,205,210,0.55)', weight: 400, shadow: 'none', chars: ".,:'`" },
  { key: 'mid', min: 0.34, color: 'rgba(225,230,236,0.80)', weight: 500, shadow: 'none', chars: ':;-=~+' },
  { key: 'bright', min: 0.58, color: 'rgba(245,248,250,0.97)', weight: 500, shadow: '0 0 1px rgba(255,255,255,0.3)', chars: '+*x=#%' },
  {
    key: 'peak',
    min: 0.84,
    color: '#fff',
    weight: 600,
    shadow: '0 0 3px rgba(197,255,74,0.35), 0 0 7px rgba(255,255,255,0.4)',
    chars: '#%@&$',
  },
]

// Shield geometry (metric units: 1 = half the grid width)
// Slightly smaller and lower than before so the top clears the hero subtext,
// and shifted left; the left edge stays just clear of the center logo.
const SX = 0.3
const SY = 0.06
const SW = 0.185
const SH = 0.31
const TIP_L = -0.115 // attack stream convergence point
const TIP_R = SX - SW // shield's left edge

const STREAMS = [-0.36, -0.27, -0.19, -0.11, -0.04, 0.04, 0.12, 0.2, 0.29, 0.37].map((y0, k) => ({
  y0,
  phase: k * 1.7,
  wob: 0.6 + (k % 3) * 0.35,
}))

const sstep = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// Deterministic per-cell hash for texture
const HASH = new Float32Array(COLS * ROWS)
for (let i = 0; i < HASH.length; i++) {
  const s = Math.sin(i * 12.9898) * 43758.5453
  HASH[i] = s - Math.floor(s)
}

function shieldEdge(X, Y) {
  // Signed edge distance (> 0 inside) in metric units, or -1 if far away.
  const u = (X - SX) / SW
  const v = (Y - SY) / SH
  if (v < -1.2 || v > 1.2 || u < -1.3 || u > 1.3) return -1
  const top = -1 + 0.1 * u * u
  const w = v < 0.1 ? 1 : 1 - Math.pow((v - 0.1) / 0.9, 1.45)
  const side = (w - Math.abs(u)) * SW
  const topD = (v - top) * SH
  return Math.min(side, topD)
}

function field(X, Y, t, out) {
  let I = 0

  // ── Shield ──
  const e = shieldEdge(X, Y)
  const inside = e > 0
  if (inside) {
    const rim = Math.exp(-((e / 0.011) ** 2))
    const inner = Math.exp(-(((e - 0.036) / 0.006) ** 2)) * 0.75
    const dx = X - SX
    const dy = (Y - SY + 0.04) * 1.1
    const d = Math.sqrt(dx * dx + dy * dy)
    const rings = (0.5 + 0.5 * Math.cos(d * 95 - t * 2.2)) * 0.32 * sstep(0.05, 0.0, e - 0.05)
    const sweepY = ((t * 0.12) % 1.4) - 0.6
    const sweep = Math.exp(-(((Y - sweepY) / 0.03) ** 2)) * 0.45
    // Check mark emblem
    const cx = (X - SX) / SW
    const cy = (Y - SY) / SH
    const l1 = Math.abs(cy - (cx * 0.55 + 0.244)) < 0.065 && cx > -0.42 && cx < -0.06
    const l2 = Math.abs(cy - (-cx * 0.7 + 0.144)) < 0.065 && cx > -0.1 && cx < 0.45
    const check = (l1 || l2) && e > 0.05 ? 0.92 : 0
    I = Math.max(rim, inner, rings + 0.08 + sweep * 0.6, check)
  } else if (e > -0.09 && e !== -1) {
    // Outer halo
    I = Math.exp(-((e / 0.03) ** 2)) * 0.22
  }

  // ── Deflection ripples off the shield's left face ──
  if (!inside && X > TIP_L - 0.02 && X < SX) {
    const dx = X - TIP_R
    const dy = Y - SY
    const d = Math.sqrt(dx * dx + dy * dy * 1.4)
    const ripple = (0.5 + 0.5 * Math.sin(d * 75 - t * 5.5)) * Math.exp(-d * 9) * sstep(TIP_L, TIP_L + 0.08, X)
    I = Math.max(I, ripple * 0.55)
  }

  // ── Attack streams converging toward TIP_L ──
  if (X < TIP_L + 0.01) {
    const p = (X + 1.02) / (TIP_L + 1.02) // 0 at far left, 1 at tip
    const conv = Math.pow(1 - sstep(0, 1, p), 1.1)
    const fadeIn = sstep(0, 0.18, p)
    let best = 0
    for (let k = 0; k < STREAMS.length; k++) {
      const s = STREAMS[k]
      const yk = s.y0 * conv + Math.sin(X * 6 * s.wob + s.phase + t * 0.9) * 0.022 * (1 - p)
      const width = 0.0065 + 0.012 * (1 - p)
      const dist = (Y - yk) / width
      if (dist > 3 || dist < -3) continue
      const line = Math.exp(-dist * dist)
      const pulse = 0.5 + 0.5 * Math.sin(X * 58 - t * 7.5 + s.phase)
      const v = line * (0.38 + 0.62 * pulse) * fadeIn
      if (v > best) best = v
    }
    // Bright convergence head
    const hx = X - TIP_L
    const head = Math.exp(-((hx / 0.035) ** 2 + (Y / 0.03) ** 2)) * 0.95
    I = Math.max(I, best, head)

    // Turbulent attacker mass on the far left
    if (X < -0.45) {
      const bx = (X + 0.8) / 0.24
      const by = Y / 0.34
      const blob = Math.exp(-(bx * bx + by * by))
      const turb =
        0.5 + 0.5 * Math.sin(X * 23 + t * 1.3 + Math.sin(Y * 17 - t * 0.8) * 2.2) * Math.sin(Y * 19 + t * 0.9 + X * 4)
      I = Math.max(I, blob * turb * 0.72)
    }
  }

  out.v = I
}

function AsciiScene({ opacity = 1, sparks = true }) {
  const refs = useRef([])
  const wrap = useRef(null)

  useEffect(() => {
    const pres = refs.current
    const out = { v: 0 }
    const buffers = LAYERS.map(() => new Array(ROWS * (COLS + 1)))
    let raf = 0
    let last = 0
    let visible = true
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const t0 = performance.now()

    const draw = (now) => {
      const t = (now - t0) / 1000
      for (const b of buffers) b.fill(' ')
      for (let r = 0; r < ROWS; r++) {
        const Y = ((r - ROWS / 2) * ASPECT) / HALF
        for (let c = 0; c < COLS; c++) {
          const X = (c - HALF) / HALF
          field(X, Y, t, out)
          const h = HASH[r * COLS + c]
          // Subtle grain + flicker
          const v = out.v * (0.86 + 0.14 * h) + (out.v > 0.05 ? 0.04 * Math.sin(t * 9 + h * 40) : 0)
          if (v < LAYERS[0].min) continue
          let li = 0
          for (let L = LAYERS.length - 1; L >= 0; L--) {
            if (v >= LAYERS[L].min) {
              li = L
              break
            }
          }
          const chars = LAYERS[li].chars
          buffers[li][r * (COLS + 1) + c] = chars[Math.floor(h * chars.length)]
        }
        for (const b of buffers) b[r * (COLS + 1) + COLS] = '\n'
      }
      for (let i = 0; i < pres.length; i++) if (pres[i]) pres[i].textContent = buffers[i].join('')
    }

    const loop = (now) => {
      raf = requestAnimationFrame(loop)
      if (!visible || document.hidden) return
      if (now - last < 1000 / FPS) return
      last = now
      draw(now)
    }

    draw(performance.now())
    if (!reduce) raf = requestAnimationFrame(loop)

    const io = new IntersectionObserver(([en]) => {
      visible = en.isIntersecting
    })
    if (wrap.current) io.observe(wrap.current)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
    }
  }, [])

  const pre = {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    margin: 0,
    fontFamily: Z.fMono,
    fontSize: 'calc(100vw / 142)',
    lineHeight: 0.92,
    letterSpacing: 0,
    whiteSpace: 'pre',
    textAlign: 'left',
    userSelect: 'none',
    pointerEvents: 'none',
  }

  return (
    <div ref={wrap} style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', opacity }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(ellipse 70% 50% at 50% 50%, rgba(40,48,30,0.18), rgba(0,0,0,0) 72%)',
        }}
      />
      {LAYERS.map((L, i) => (
        <pre
          key={L.key}
          ref={(el) => (refs.current[i] = el)}
          aria-hidden="true"
          style={{ ...pre, color: L.color, fontWeight: L.weight, textShadow: L.shadow }}
        />
      ))}
      {/* CRT scanlines */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'repeating-linear-gradient(to bottom, rgba(255,255,255,0.025) 0 1px, transparent 1px 3px)',
        }}
      />
      {sparks && (
        <>
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: '50%',
              left: 'calc(50% - 4.85vw)',
              width: 5,
              height: 5,
              borderRadius: '50%',
              background: Z.lime,
              boxShadow: '0 0 10px 2px rgba(197,255,74,0.65), 0 0 22px 6px rgba(197,255,74,0.2)',
              animation: 'zkpSparkL 7s ease-in-out infinite',
              zIndex: 2,
            }}
          />
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: '50%',
              left: 'calc(50% + 4.86vw)',
              width: 5,
              height: 5,
              borderRadius: '50%',
              background: '#fff',
              boxShadow: '0 0 10px 2px rgba(255,255,255,0.6), 0 0 22px 6px rgba(255,255,255,0.18)',
              animation: 'zkpSparkR 9s ease-in-out infinite',
              zIndex: 2,
            }}
          />
        </>
      )}
    </div>
  )
}

export default memo(AsciiScene)
