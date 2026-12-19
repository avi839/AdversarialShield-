import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Z, clamp01, seg, smooth, r, useBreakpoint } from '../zk/tokens'
import { Cross, Logomark } from '../zk/ui'
import AsciiScene from '../zk/AsciiScene'

const BLOCK = 96
// Lime blocks that grow out of the center mark as you scroll.
// w/h: size in BLOCK units, cx/cy: offset from center, act: progress at which it starts growing.
const BLOCKS = [
  { w: 1, h: 1, cx: 0, cy: 0, act: 0, grow: 1 },
  { w: 1.7, h: 0.5, cx: -0.3, cy: -0.34, act: 0.06, grow: 0.92 },
  { w: 0.5, h: 1.5, cx: 0.48, cy: 0.12, act: 0.11, grow: 0.88 },
  { w: 1.4, h: 0.42, cx: -0.12, cy: 0.46, act: 0.17, grow: 0.95 },
  { w: 0.6, h: 0.5, cx: 0.4, cy: -0.48, act: 0.22, grow: 1 },
  { w: 0.45, h: 1.1, cx: -0.56, cy: 0.08, act: 0.28, grow: 0.9 },
  { w: 0.85, h: 0.36, cx: -0.42, cy: 0.5, act: 0.34, grow: 1 },
  { w: 0.7, h: 0.8, cx: 0.62, cy: -0.14, act: 0.4, grow: 0.95 },
]

const TEXT_EASE = Z.ease

function OnLimeBtn({ to, solid, children }) {
  const [h, setH] = useState(false)
  const [down, setDown] = useState(false)
  const bg = h ? (solid ? Z.lime : Z.bg) : solid ? Z.bg : 'transparent'
  const fg = h ? (solid ? Z.bg : Z.lime) : solid ? Z.lime : Z.bg
  return (
    <Link
      to={to}
      onMouseEnter={() => setH(true)}
      onMouseLeave={() => {
        setH(false)
        setDown(false)
      }}
      onMouseDown={() => setDown(true)}
      onMouseUp={() => setDown(false)}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 12,
        padding: '14px 22px',
        fontFamily: Z.fSans,
        fontSize: 12,
        letterSpacing: '0.2em',
        textTransform: 'uppercase',
        color: fg,
        background: bg,
        border: '1.5px solid #000',
        transform: `translateY(${down ? 1 : 0}px)`,
        transition: 'background 0.25s ease, color 0.25s ease, transform 0.1s ease',
        whiteSpace: 'nowrap',
      }}
    >
      <span>{children}</span>
      <span aria-hidden="true" style={{ display: 'inline-block', transform: `translateX(${h ? 4 : 0}px)`, transition: 'transform 0.25s ease' }}>
        →
      </span>
    </Link>
  )
}

function HeroCopy({ bp, opacity }) {
  return (
    <div
      style={{
        position: 'absolute',
        top: '11%',
        left: '50%',
        transform: 'translateX(-50%)',
        width: 'min(1100px, 92%)',
        opacity,
        pointerEvents: 'none',
        zIndex: 6,
        textAlign: 'center',
      }}
    >
      <h1
        style={{
          fontFamily: Z.fSerif,
          fontWeight: 400,
          fontSize: r('clamp(44px, 5.4vw, 96px)', 'clamp(36px, 6.4vw, 64px)')[bp],
          lineHeight: 1.02,
          letterSpacing: '-0.025em',
          color: Z.ink1,
          textShadow: '0 0 40px rgba(0,0,0,0.6)',
          whiteSpace: 'nowrap',
          margin: 0,
          animation: `zkBlurIn12 1s ${TEXT_EASE} both`,
        }}
      >
        Measured under attack.
        <br />
        Hardened{' '}
        <em style={{ fontStyle: 'italic', color: Z.lime, fontWeight: 400, animation: 'zkpBreathLime 4.5s ease-in-out infinite' }}>
          by design.
        </em>
      </h1>
      <p
        style={{
          margin: '28px auto 0',
          maxWidth: 680,
          fontFamily: Z.fSans,
          fontSize: 14,
          lineHeight: 1.75,
          color: 'rgba(235,235,235,0.82)',
          letterSpacing: '0.005em',
          animation: `zkBlurIn8 1s 0.18s ${TEXT_EASE} both`,
        }}
      >
        Malware authors slip past detectors by adding harmless-looking code.
        <br />
        ShieldNet is built so that adding code can never lower its malware score.
        <br />
        <span style={{ color: Z.limeVivid }}>Checked by a certificate, then attacked alongside nine other models.</span>
      </p>
    </div>
  )
}

function FinalScene({ bp, opacity, y }) {
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0 6vw',
        opacity,
        transform: `translateY(${y}px)`,
        zIndex: 10,
        pointerEvents: opacity > 0.5 ? 'auto' : 'none',
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 10,
          fontFamily: Z.fSans,
          fontSize: 11,
          letterSpacing: '0.24em',
          color: Z.bg,
          textTransform: 'uppercase',
          marginBottom: 22,
          opacity: 0.62,
        }}
      >
        <span style={{ width: 6, height: 6, background: Z.bg, display: 'inline-block' }} />
        The robustness primitive
      </div>
      <h2
        style={{
          fontFamily: Z.fSerif,
          fontWeight: 400,
          fontSize: r('clamp(40px, 5.4vw, 92px)', 'clamp(34px, 6vw, 60px)')[bp],
          lineHeight: 1.04,
          letterSpacing: '-0.022em',
          color: Z.bg,
          margin: 0,
          maxWidth: 1280,
          textAlign: 'center',
          textWrap: 'balance',
        }}
      >
        A detector ships only when it <em>survives</em>
        <br />
        the attacks it will <em>face.</em>
      </h2>
      <p
        style={{
          fontFamily: Z.fSans,
          fontSize: 16,
          lineHeight: 1.55,
          color: 'rgba(0,0,0,0.78)',
          maxWidth: 680,
          textAlign: 'center',
          margin: '24px 0 32px',
        }}
      >
        Two threat models. Ten detectors. Seven sanity checks. One gate. Every model is scored clean and under attack before it is
        allowed to deploy.
      </p>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
        <OnLimeBtn to="/arena" solid>
          Enter the Arena
        </OnLimeBtn>
        <OnLimeBtn to="/comparison">See the full comparison</OnLimeBtn>
      </div>
    </div>
  )
}

function DesktopHero() {
  const { bp } = useBreakpoint()
  const wrap = useRef(null)
  const [p, setP] = useState(0)

  useEffect(() => {
    let raf = 0
    const update = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const el = wrap.current
        if (!el) return
        const rect = el.getBoundingClientRect()
        const span = Math.max(1, el.offsetHeight - window.innerHeight)
        setP(clamp01(-rect.top / span))
      })
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])

  // Scroll choreography
  const artScale = 1 + 2.2 * smooth(seg(p, 0, 0.72))
  const artOpacity = 1 - smooth(seg(p, 0.52, 0.78))
  const limeScale = 1 + 2.2 * smooth(seg(p, 0.06, 0.46)) + 60 * Math.pow(seg(p, 0.46, 0.82), 1.4)
  const markOpacity = 1 - seg(p, 0.06, 0.2)
  const finalOpacity = smooth(seg(p, 0.78, 0.96))
  const finalY = (1 - smooth(seg(p, 0.74, 0.98))) * 36
  const copyOpacity = (1 - smooth(seg(p, 0.05, 0.4))) * 0.95

  return (
    <div ref={wrap} data-screen-label="01 Hero" style={{ height: '200vh', position: 'relative' }}>
      <section style={{ position: 'sticky', top: 0, height: '100vh', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <div style={{ position: 'relative', flex: 1, minHeight: 420, overflow: 'hidden' }}>
          {/* ASCII art */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              transform: `translateY(18%) scale(${artScale})`,
              transformOrigin: '50% 50%',
              opacity: artOpacity,
              willChange: 'transform, opacity',
            }}
          >
            <AsciiScene />
          </div>

          {/* Lime blocks */}
          <div style={{ position: 'absolute', inset: 0, transform: 'translateY(18%)', zIndex: 7 }}>
            {BLOCKS.map((b) => {
              const s = limeScale * (b.act === 0 ? 1 : smooth(seg(p, b.act, b.act + 0.55 * b.grow)))
              if (s < 0.01) return null
              return (
                <div
                  key={b.act}
                  style={{
                    position: 'absolute',
                    left: `calc(50% + ${BLOCK * b.cx}px)`,
                    top: `calc(50% + ${BLOCK * b.cy}px)`,
                    width: BLOCK * b.w,
                    height: BLOCK * b.h,
                    transform: `translate(-50%, -50%) scale(${s})`,
                    background: Z.lime,
                    willChange: 'transform',
                  }}
                />
              )
            })}
          </div>

          {/* Center mark */}
          <div
            style={{
              position: 'absolute',
              top: '68%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              opacity: markOpacity,
              zIndex: 8,
              pointerEvents: 'none',
            }}
          >
            <Logomark size={56} color="#000" />
          </div>

          {/* Dot grid on lime, masked around the center */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: 'radial-gradient(circle, #000 1px, transparent 1px)',
              backgroundSize: '44px 44px',
              opacity: finalOpacity,
              pointerEvents: 'none',
              zIndex: 9,
              WebkitMaskImage: 'radial-gradient(ellipse 56% 44% at 50% 50%, transparent 0%, transparent 50%, #000 78%)',
              maskImage: 'radial-gradient(ellipse 56% 44% at 50% 50%, transparent 0%, transparent 50%, #000 78%)',
            }}
          />

          {finalOpacity < 0.05 &&
            [{ left: 18, top: 18 }, { right: 18, top: 18 }, { left: 18, bottom: 18 }, { right: 18, bottom: 18 }].map((s, i) => (
              <Cross key={i} size={10} color="rgba(100,100,100,0.5)" style={{ position: 'absolute', zIndex: 6, ...s }} />
            ))}

          <HeroCopy bp={bp} opacity={copyOpacity} />
          <FinalScene bp={bp} opacity={finalOpacity} y={finalY} />
        </div>

        <div
          style={{
            position: 'absolute',
            bottom: 14,
            left: '50%',
            transform: 'translateX(-50%)',
            fontFamily: Z.fSans,
            fontSize: 10,
            letterSpacing: '0.24em',
            color: 'rgba(255,255,255,0.5)',
            textTransform: 'uppercase',
            opacity: clamp01(1 - 6 * p),
            pointerEvents: 'none',
            zIndex: 13,
          }}
        >
          ↓ scroll
        </div>
      </section>
    </div>
  )
}

function MobileHero() {
  const rise = (d, y = 12) => ({ animation: `${y === 8 ? 'zkRise8' : 'zkRise12'} 1s ${d}s ${Z.ease} both` })
  return (
    <section style={{ position: 'relative', minHeight: 'calc(100vh - 48px)', padding: '32px 20px 40px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, opacity: 0.45 }}>
        <AsciiScene sparks={false} />
      </div>
      {[{ top: 14, right: 14 }, { bottom: 14, right: 14 }].map((s, i) => (
        <Cross key={i} size={12} color={Z.limeStrong} style={{ position: 'absolute', zIndex: 2, ...s }} />
      ))}
      <div
        style={{
          ...rise(0, 8),
          display: 'inline-flex',
          alignItems: 'center',
          gap: 10,
          alignSelf: 'flex-start',
          fontFamily: Z.fSans,
          fontSize: 10,
          letterSpacing: '0.26em',
          color: Z.lime,
          textTransform: 'uppercase',
          padding: '6px 10px',
          border: `1px solid ${Z.limeStrong}`,
          zIndex: 1,
        }}
      >
        <span style={{ width: 6, height: 6, background: Z.lime, animation: 'zkpBreathLime 3s ease-in-out infinite' }} />
        Research build · v1.0
      </div>
      <div style={{ ...rise(0.15, 8), marginTop: 36, fontFamily: Z.fSans, fontSize: 11, letterSpacing: '0.28em', color: Z.ink5, textTransform: 'uppercase', zIndex: 1 }}>
        Adversarial defense layer
      </div>
      <h1
        style={{
          margin: '20px 0 0',
          fontFamily: Z.fSerif,
          fontWeight: 400,
          fontStyle: 'italic',
          fontSize: 'clamp(32px, 9.5vw, 48px)',
          lineHeight: 1.02,
          letterSpacing: '-0.025em',
          color: Z.ink1,
          zIndex: 1,
          maxWidth: '100%',
          overflowWrap: 'break-word',
          animation: `zkBlurIn8 1s 0.25s ${Z.ease} both`,
        }}
      >
        Measured under attack.
        <br />
        <span style={{ color: Z.lime }}>Hardened by design.</span>
      </h1>
      <p style={{ ...rise(0.45), margin: '24px 0 0', fontFamily: Z.fSans, fontSize: 13, lineHeight: 1.7, color: 'rgba(235,235,235,0.78)', maxWidth: '42ch', zIndex: 1 }}>
        Malware authors slip past detectors by adding harmless-looking code. ShieldNet is built so that adding code can never lower its
        malware score, and is attacked alongside nine other models to prove it.
      </p>
      <div style={{ flex: 1, minHeight: 40 }} />
      <div
        style={{
          height: 1,
          background: Z.limeStrong,
          marginBottom: 24,
          transformOrigin: 'left',
          animation: `zkScaleX 1.2s 0.6s ${Z.ease} both`,
        }}
      />
      <div style={{ ...rise(0.7), display: 'flex', flexDirection: 'column', gap: 10, zIndex: 1 }}>
        <Link
          to="/arena"
          style={{ display: 'flex', justifyContent: 'space-between', padding: '14px 18px', background: Z.lime, color: Z.bg, border: `1.5px solid ${Z.lime}`, fontFamily: Z.fSans, fontSize: 11, letterSpacing: '0.2em', textTransform: 'uppercase', fontWeight: 600 }}
        >
          <span>Enter the Arena</span>
          <span>→</span>
        </Link>
        <Link
          to="/methodology"
          style={{ display: 'flex', justifyContent: 'space-between', padding: '14px 18px', color: Z.ink1, border: `1.5px solid ${Z.borderStrong}`, fontFamily: Z.fSans, fontSize: 11, letterSpacing: '0.2em', textTransform: 'uppercase', fontWeight: 500 }}
        >
          <span>Read methodology</span>
          <span style={{ color: Z.lime }}>→</span>
        </Link>
      </div>
    </section>
  )
}

export default function Hero() {
  const { isMobile } = useBreakpoint()
  return isMobile ? <MobileHero /> : <DesktopHero />
}
