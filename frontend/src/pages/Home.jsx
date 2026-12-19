import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Hero from '../components/Hero'
import { Z, hair, r, useBreakpoint, useInView, useShuffle } from '../zk/tokens'
import { Btn, Corners, Em, Label, LimeDot, Marquee, Meter, Reveal } from '../zk/ui'
import { Container } from '../zk/layout'
import { headline, name, pct, useReport } from '../zk/report'

function SectionHead({ eyebrow, title, sub, right }) {
  const { bp, isMobile } = useBreakpoint()
  return (
    <div style={{ marginBottom: r(56, 44, 32)[bp] }}>
      <Reveal>
        <Label>{eyebrow}</Label>
      </Reveal>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: right && !isMobile ? 'minmax(0,1fr) auto' : '1fr',
          gap: 32,
          alignItems: 'end',
          marginTop: 28,
        }}
      >
        <Reveal delay={0.06}>
          <h2 className="h1" style={{ fontSize: r('clamp(44px, 6vw, 88px)', 'clamp(40px, 7vw, 64px)', 'clamp(32px, 10vw, 48px)')[bp], maxWidth: '16ch', textWrap: 'balance' }}>
            {title}
          </h2>
        </Reveal>
        {right && <Reveal delay={0.12}>{right}</Reveal>}
      </div>
      {sub && (
        <Reveal delay={0.14}>
          <p style={{ marginTop: 24, maxWidth: 640, fontFamily: Z.fSans, fontSize: 14, lineHeight: 1.6, letterSpacing: '0.02em', color: Z.ink3 }}>{sub}</p>
        </Reveal>
      )}
    </div>
  )
}

// ── 01 · Two surfaces ───────────────────────────────────────────────────────
const ATTACK_FEED = [
  { a: 'ONE-STEP NUDGE', eps: 'size 0.1', note: 'one push, most confusing way' },
  { a: '20-STEP NUDGE', eps: 'size 0.1', note: 'many small pushes' },
  { a: 'SHARED SET', eps: 'size 0.1', note: 'built on another model' },
  { a: 'ADDED PARTS', eps: '20 parts', note: 'padding the malware' },
]

function AttackFeed() {
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setI((v) => (v + 1) % ATTACK_FEED.length), 1600)
    return () => clearInterval(id)
  }, [])
  return (
    <div style={{ border: hair, background: '#030303' }}>
      {ATTACK_FEED.map((f, k) => {
        const on = k === i
        return (
          <div
            key={f.a}
            style={{
              display: 'grid',
              gridTemplateColumns: '18px 1fr auto',
              gap: 12,
              alignItems: 'center',
              padding: '14px 16px',
              borderBottom: k === ATTACK_FEED.length - 1 ? 'none' : `1px solid ${Z.borderSoft}`,
              background: on ? 'rgba(255,122,92,0.06)' : 'transparent',
              transition: 'background 300ms ease',
            }}
          >
            <span style={{ width: 6, height: 6, background: on ? Z.red : Z.ink8, transition: 'background 300ms ease' }} />
            <span style={{ fontFamily: Z.fSans, fontSize: 11, letterSpacing: '0.18em', color: on ? Z.ink1 : Z.ink5 }}>
              {f.a} <span style={{ color: Z.ink6, letterSpacing: '0.1em' }}>· {f.note}</span>
            </span>
            <span style={{ fontFamily: Z.fMono, fontSize: 11, color: on ? Z.red : Z.ink6 }}>{f.eps}</span>
          </div>
        )
      })}
    </div>
  )
}

function ModelMeters() {
  const { report } = useReport()
  if (!report) return <div style={{ border: hair, background: '#030303', padding: 18, fontFamily: Z.fSans, fontSize: 12, color: Z.ink5 }}>Results load from report.json.</div>
  const order = ['shieldnet', 'adv_mlp', 'mlp', 'xgboost', 'lightgbm', 'logreg']
  return (
    <div style={{ border: hair, background: '#030303', padding: '18px 16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ fontFamily: Z.fSans, fontSize: 9, letterSpacing: '0.2em', color: Z.ink5 }}>MALWARE STILL CAUGHT AFTER {report.protocol.k_headline} HARMLESS PARTS ARE ADDED</div>
      {order.map((k, i) => {
        if (!report.summary[k]) return null
        const v = headline(report, k).t2
        const ours = k === 'shieldnet'
        return (
          <div key={k}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase', color: ours ? Z.lime : Z.ink4 }}>
                {name(report, k)}
              </span>
              <span style={{ fontFamily: Z.fMono, fontSize: 11, color: ours ? Z.lime : Z.ink3 }}>{pct(v)}</span>
            </div>
            <Meter value={v} color={ours ? Z.lime : v < 0.6 ? Z.red : 'rgba(197,197,197,0.45)'} delay={i * 0.08} height={3} />
          </div>
        )
      })}
    </div>
  )
}

function Surface({ num, tag, title, body, visual, to, cta, accent, borderRight }) {
  const { bp } = useBreakpoint()
  const [h, setH] = useState(false)
  return (
    <div
      onMouseEnter={() => setH(true)}
      onMouseLeave={() => setH(false)}
      style={{
        position: 'relative',
        padding: r('44px 44px', '36px 32px', '28px 20px')[bp],
        borderRight,
        display: 'flex',
        flexDirection: 'column',
        gap: 28,
        background: h ? Z.limeDim : Z.bg,
        transition: 'background 220ms ease',
        minHeight: r(572, 520, 'auto')[bp],
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.24em', color: accent }}>
          [ {num} · {tag} ]
        </span>
        <LimeDot />
      </div>
      <h3 className="h1" style={{ fontSize: r('clamp(36px, 3.6vw, 56px)', 'clamp(30px, 4.4vw, 44px)', 32)[bp], lineHeight: 1, maxWidth: '12ch' }}>
        {title}
      </h3>
      <p style={{ fontFamily: Z.fSans, fontSize: 13, lineHeight: 1.65, color: Z.ink3, maxWidth: '46ch', margin: 0 }}>{body}</p>
      <div style={{ flex: 1 }}>{visual}</div>
      <div>
        <Btn to={to}>{cta}</Btn>
      </div>
    </div>
  )
}

function TwoSurfaces() {
  const { isMobile } = useBreakpoint()
  return (
    <section style={{ padding: '132px 0' }}>
      <Container>
        <SectionHead eyebrow="Two surfaces, one defense" title={<>Attack it. <Em>Then</Em> trust it.</>} />
        <Reveal>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', border: hair, background: Z.bg }}>
            <Surface
              num="01"
              tag="Red team"
              accent={Z.red}
              title={<>Attacks are for <Em color={Z.red}>breaking.</Em></>}
              body="Attackers who can see inside the model, and attackers who only see its score, probe every detector across the 2,381 numbers that describe a file. The realistic attack only adds parts, the way real malware authors do."
              visual={<AttackFeed />}
              to="/attacks"
              cta="Explore attacks"
              borderRight={isMobile ? 'none' : hair}
            />
            <Surface
              num="02"
              tag="Blue team"
              accent={Z.lime}
              title={<>Defense is for <Em>holding.</Em></>}
              body="ShieldNet's weights on attackable features cannot go negative, so additions can never lower its malware score. Accuracy under attack decides deployment, not accuracy on clean files."
              visual={<ModelMeters />}
              to="/models"
              cta="Compare models"
            />
          </div>
        </Reveal>
      </Container>
    </section>
  )
}

// ── 02 · Live terminal ─────────────────────────────────────────────────────
function buildLog(report) {
  const f = (v) => (v == null ? ' n/a ' : v.toFixed(3))
  if (!report) return [['$', 'python scripts/evaluate_and_save.py', Z.ink1], ['›', 'waiting for results/report.json', Z.ink4]]
  const p = report.primary
  const e = String(report.protocol.eps_headline)
  const k = String(report.protocol.k_headline)
  const line = (key) => {
    const r = p[key]
    return `${name(report, key).padEnd(18).slice(0, 18)} normal ${f(r.clean.accuracy)}  nudges ${f(r.t1_worst[e])}  parts ${f(r.t2_worst[k])}`
  }
  const col = (key) => (p[key].t2_worst[k] >= 0.8 ? Z.lime : Z.red)
  const s = report.sanity.filter((x) => x.passed).length
  return [
    ['$', `python scripts/evaluate_and_save.py --seeds ${report.seeds.length}`, Z.ink1],
    ['›', `${report.dataset.source} · ${report.dataset.n_features} features · ${report.dataset.n_test} test files`, Z.ink4],
    ...['mlp', 'adv_mlp', 'xgboost', 'shieldnet'].filter((x) => p[x]).map((x) => ['›', line(x), col(x)]),
    ['›', `sanity checks ${s}/${report.sanity.length} pass · best: ${name(report, report.best_model)}`, Z.ink2],
  ]
}

function Terminal() {
  const { report } = useReport()
  const LOG = buildLog(report)
  const [ref, seen] = useInView(0.3)
  const [n, setN] = useState(0)
  const [chars, setChars] = useState(0)
  useEffect(() => {
    if (!seen) return
    if (n >= LOG.length) {
      const id = setTimeout(() => {
        setN(0)
        setChars(0)
      }, 3200)
      return () => clearTimeout(id)
    }
    const line = LOG[n][1]
    if (chars < line.length) {
      const id = setTimeout(() => setChars((c) => c + (n === 0 ? 1 : 3)), n === 0 ? 34 : 12)
      return () => clearTimeout(id)
    }
    const id = setTimeout(() => {
      setN((v) => v + 1)
      setChars(0)
    }, n === 0 ? 420 : 260)
    return () => clearTimeout(id)
  }, [seen, n, chars])

  return (
    <div ref={ref} style={{ position: 'relative', border: hair, background: '#030303', minHeight: 360 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px', borderBottom: hair }}>
        <span style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.24em', color: Z.ink5 }}>[ EVALUATION · LATEST RUN ]</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.24em', color: Z.lime }}>
          <LimeDot size={5} speed={1.4} /> REPLAY
        </span>
      </div>
      <div style={{ padding: '20px 18px', fontFamily: Z.fMono, fontSize: 12.5, lineHeight: 1.9 }}>
        {LOG.slice(0, n + 1).map(([pfx, txt, col], i) => {
          const shown = i < n ? txt : txt.slice(0, chars)
          return (
            <div key={i} style={{ whiteSpace: 'pre', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              <span style={{ color: Z.ink6, marginRight: 10 }}>{pfx}</span>
              <span style={{ color: col }}>{shown}</span>
              {i === n && (
                <span style={{ display: 'inline-block', width: 7, height: 14, marginLeft: 2, background: Z.lime, verticalAlign: '-2px', animation: 'caretBlink 1s steps(1) infinite' }} />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function InAction() {
  const { isMobile, bp } = useBreakpoint()
  return (
    <section style={{ padding: '0 0 132px' }}>
      <Container>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1.2fr', gap: r(72, 48, 32)[bp], alignItems: 'center' }}>
          <div>
            <Reveal>
              <Label>See it in action</Label>
            </Reveal>
            <Reveal delay={0.06}>
              <h2 className="h1" style={{ marginTop: 28, fontSize: r('clamp(40px, 4.6vw, 72px)', 'clamp(36px, 6vw, 56px)', 36)[bp], maxWidth: '12ch' }}>
                Every number, <Em>computed.</Em>
              </h2>
            </Reveal>
            <Reveal delay={0.12}>
              <p style={{ marginTop: 24, fontFamily: Z.fSans, fontSize: 14, lineHeight: 1.6, color: Z.ink3, maxWidth: '44ch' }}>
                One script trains all ten detectors, attacks them, runs seven checks on the attacker itself, and writes the results this site reads. The lines on the right are
                from the latest run.
              </p>
            </Reveal>
            <Reveal delay={0.18} style={{ marginTop: 36, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Btn to="/comparison" primary>
                Full comparison
              </Btn>
              <Btn to="/playground">Explore the curves</Btn>
            </Reveal>
          </div>
          <Reveal delay={0.1}>
            <Terminal />
          </Reveal>
        </div>
      </Container>
    </section>
  )
}

// ── 03 · Three layers ──────────────────────────────────────────────────────
const LAYERS = [
  { n: '01', t: 'The Lab', d: 'Ten detectors, two kinds of attack, attackers that see inside or only the score, likely ranges and real-or-luck tests.', k: 'Testing' },
  { n: '02', t: 'The Method', d: 'ShieldNet: built so adding parts can never lower its score, plus practice against attacks. Two remove-one-part copies show what each ingredient does.', k: 'Contribution' },
  { n: '03', t: 'The Product', d: 'A release gate with rules fixed before testing, a certificate checked on every run, and a red-vs-blue Arena.', k: 'Industry layer' },
]

function LayerCell({ l, last, isMobile }) {
  const [h, setH] = useState(false)
  const [title, shuffle] = useShuffle(l.t)
  return (
    <div
      onMouseEnter={() => {
        setH(true)
        shuffle()
      }}
      onMouseLeave={() => setH(false)}
      style={{
        padding: '32px 28px 36px',
        borderRight: last || isMobile ? 'none' : hair,
        borderBottom: isMobile && !last ? hair : 'none',
        background: h ? Z.limeDim : Z.bg,
        transition: 'background 220ms ease',
        minHeight: isMobile ? 'auto' : 300,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span style={{ fontFamily: Z.fSerif, fontStyle: 'italic', fontSize: 44, lineHeight: 1, color: h ? Z.lime : Z.ink8, transition: 'color 220ms ease' }}>{l.n}</span>
        <span style={{ fontFamily: Z.fSans, fontSize: 9, letterSpacing: '0.26em', color: Z.ink5, textTransform: 'uppercase' }}>{l.k}</span>
      </div>
      <div style={{ flex: 1, minHeight: 48 }} />
      <div style={{ fontFamily: Z.fSerif, fontSize: 30, letterSpacing: '-0.015em', color: h ? Z.lime : Z.ink1, transition: 'color 220ms ease', marginBottom: 12 }}>{title}</div>
      <p style={{ fontFamily: Z.fSans, fontSize: 13, lineHeight: 1.6, color: Z.ink4, margin: 0 }}>{l.d}</p>
    </div>
  )
}

function ThreeLayers() {
  const { isMobile } = useBreakpoint()
  return (
    <section style={{ padding: '0 0 132px' }}>
      <Container>
        <SectionHead eyebrow="Architecture" title={<>Three layers, <Em>one verdict.</Em></>} />
        <Reveal>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)', border: hair, background: Z.bg }}>
            {LAYERS.map((l, i) => (
              <LayerCell key={l.n} l={l} last={i === LAYERS.length - 1} isMobile={isMobile} />
            ))}
          </div>
        </Reveal>
      </Container>
    </section>
  )
}

// ── 04 · Principles ────────────────────────────────────────────────────────
const PRINCIPLES = [
  ['Rules before results', 'What we measure, the pass marks, and how the winner is picked were fixed in the script before any result existed.'],
  ['A realistic attacker', 'Attackers can add imports, text and padding. Removing malicious code breaks the malware, so the main attack only adds.'],
  ['Defense by design', 'A guarantee from how the model is built, checked by a certificate on every run, then confirmed by attacks.'],
  ['Check the attacker too', 'Seven checks catch a broken or weak attack. Flags are shown, not hidden.'],
  ['Always show uncertainty', 'Likely ranges, real-or-luck tests, and the spread across three training runs, next to every claim.'],
]

function Principles() {
  const { isMobile, isTablet } = useBreakpoint()
  const cols = isMobile ? 1 : isTablet ? 2 : 5
  return (
    <section style={{ padding: '0 0 132px' }}>
      <Container>
        <SectionHead eyebrow="Principles" title={<>Five principles, <Em>no shortcuts.</Em></>} />
        <Reveal>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, borderTop: hair, borderLeft: hair }}>
            {PRINCIPLES.map(([t, d], i) => (
              <PrincipleCell key={t} i={i} t={t} d={d} />
            ))}
          </div>
        </Reveal>
      </Container>
    </section>
  )
}

function PrincipleCell({ i, t, d }) {
  const [h, setH] = useState(false)
  return (
    <div
      onMouseEnter={() => setH(true)}
      onMouseLeave={() => setH(false)}
      style={{
        borderRight: hair,
        borderBottom: hair,
        padding: '24px 22px 28px',
        minHeight: 260,
        display: 'flex',
        flexDirection: 'column',
        background: h ? Z.lime : Z.bg,
        transition: 'background 300ms ease',
      }}
    >
      <span style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.24em', color: h ? 'rgba(0,0,0,0.6)' : Z.limeVivid }}>
        [ P{String(i + 1).padStart(2, '0')} ]
      </span>
      <div style={{ flex: 1, minHeight: 40 }} />
      <div style={{ fontFamily: Z.fSerif, fontSize: 22, lineHeight: 1.15, letterSpacing: '-0.015em', color: h ? Z.bg : Z.ink1, marginBottom: 12 }}>{t}</div>
      <p style={{ fontFamily: Z.fSans, fontSize: 12, lineHeight: 1.6, color: h ? 'rgba(0,0,0,0.72)' : Z.ink4, margin: 0 }}>{d}</p>
    </div>
  )
}

// ── 05 · Numbers strip ────────────────────────────────────────────────────
function Numbers() {
  const { isMobile } = useBreakpoint()
  const { report } = useReport()
  if (!report) return null
  const sn = headline(report, 'shieldnet')
  const mlp = headline(report, 'mlp')
  const passed = report.sanity.filter((s) => s.passed).length
  const cells = [
    [`ShieldNet · ${sn.k} parts added`, pct(sn.t2)],
    [`Plain neural net · ${sn.k} parts added`, pct(mlp.t2)],
    ['Numbers per file', report.dataset.n_features.toLocaleString()],
    ['Attack checks passed', `${passed} / ${report.sanity.length}`],
  ]
  const source = report.dataset.synthetic ? 'synthetic EMBER-shaped data' : 'EMBER 2018'
  return (
    <section style={{ padding: '0 0 132px' }}>
      <Container>
        <Reveal>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(4, 1fr)', border: hair, background: Z.bg }}>
            {cells.map(([l, v], i) => (
              <div key={l} style={{ padding: '28px 24px', borderRight: (isMobile ? i % 2 === 0 : i < 3) ? hair : 'none', borderBottom: isMobile && i < 2 ? hair : 'none' }}>
                <div style={{ fontFamily: Z.fSerif, fontSize: 'clamp(36px, 4vw, 56px)', letterSpacing: '-0.02em', lineHeight: 1, color: i === 0 ? Z.lime : Z.ink1 }}>{v}</div>
                <div style={{ marginTop: 12, fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.22em', textTransform: 'uppercase', color: Z.ink5 }}>{l}</div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 12, fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: Z.ink5 }}>
            <span style={{ color: Z.lime }}>●</span> Computed · {source} · average of {report.seeds.length} training run{report.seeds.length > 1 ? 's' : ''} ·{' '}
            <Link to="/comparison" style={{ color: Z.lime }}>
              how this was measured →
            </Link>
          </div>
        </Reveal>
      </Container>
    </section>
  )
}

// ── 06 · CTA panel ────────────────────────────────────────────────────────
function CtaHalf({ num, label, sub, to, domain, borderBottom }) {
  const { bp } = useBreakpoint()
  const [h, setH] = useState(false)
  const [txt, shuffle] = useShuffle(label)
  const [ref, seen] = useInView(0.35)
  const fired = useRef(false)
  useEffect(() => {
    if (seen && !fired.current) {
      fired.current = true
      shuffle()
    }
  }, [seen, shuffle])
  return (
    <Link
      ref={ref}
      to={to}
      onMouseEnter={() => {
        setH(true)
        shuffle()
      }}
      onMouseLeave={() => setH(false)}
      style={{
        position: 'relative',
        padding: r('32px 44px', '28px 32px', '24px 20px')[bp],
        minHeight: 176,
        background: h ? Z.lime : Z.bg,
        color: h ? Z.bg : Z.ink1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        transition: 'background 340ms ease, color 340ms ease',
        overflow: 'hidden',
        borderBottom,
      }}
    >
      {h && (
        <span
          aria-hidden="true"
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none', backgroundImage: 'radial-gradient(circle, rgba(0,0,0,0.14) 1px, transparent 1.4px)', backgroundSize: '44px 44px', opacity: 0.7 }}
        />
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', position: 'relative', zIndex: 1 }}>
        <span style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.22em', color: h ? 'rgba(0,0,0,0.65)' : Z.limeVivid }}>[ {num} · CTA ]</span>
        <span style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.22em', color: h ? 'rgba(0,0,0,0.45)' : 'rgba(235,235,235,0.35)' }}>{domain}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative', zIndex: 1, marginTop: 16 }}>
        <span style={{ fontFamily: Z.fSerif, fontStyle: 'italic', fontSize: 'clamp(28px, 3vw, 40px)', letterSpacing: '-0.01em', transform: h ? 'translateX(6px)' : 'none', transition: 'transform 340ms ease' }}>
          {txt}
        </span>
        <span style={{ fontSize: 28, color: h ? Z.bg : Z.lime, transform: h ? 'translate(8px, -8px)' : 'none', transition: 'transform 340ms ease, color 220ms ease' }}>↗</span>
      </div>
      <div style={{ position: 'relative', zIndex: 1, paddingTop: 18, marginTop: 16, borderTop: h ? '1px solid rgba(0,0,0,0.22)' : `1px solid ${Z.border}` }}>
        <span style={{ fontFamily: Z.fSans, fontSize: 12, fontStyle: 'italic', color: h ? 'rgba(0,0,0,0.78)' : 'rgba(235,235,235,0.6)' }}>{sub}</span>
      </div>
    </Link>
  )
}

function CtaPanel() {
  const { bp, isMobile } = useBreakpoint()
  return (
    <section style={{ padding: r('44px 0 220px', '40px 0 140px', '24px 0 88px')[bp] }}>
      <Container>
        <Reveal>
          <div style={{ background: Z.bg, border: hair, display: 'grid', gridTemplateRows: isMobile ? 'auto auto' : '396px auto' }}>
            <div style={{ position: 'relative', padding: r('0 44px', '72px 32px', '56px 20px')[bp], display: 'flex', alignItems: 'center', justifyContent: 'center', borderBottom: hair, overflow: 'hidden' }}>
              <Corners size={isMobile ? 12 : 16} />
              <h2
                style={{
                  fontFamily: Z.fSerif,
                  fontWeight: 400,
                  fontSize: r('clamp(44px, 6vw, 92px)', 'clamp(40px, 6vw, 64px)', 'clamp(30px, 10vw, 48px)')[bp],
                  lineHeight: 1.02,
                  letterSpacing: '-0.025em',
                  margin: 0,
                  textAlign: 'center',
                  maxWidth: '14ch',
                }}
              >
                Robustness is the
                <br />
                <Em>new accuracy.</Em>
              </h2>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', position: 'relative' }}>
              {!isMobile && <div aria-hidden="true" style={{ position: 'absolute', top: 0, bottom: 0, left: '50%', width: 1.5, marginLeft: -0.75, background: Z.border, zIndex: 1 }} />}
              <CtaHalf num="01" label="Enter the Arena" sub="Watch attacks hit ShieldNet in real time." to="/arena" domain="/ARENA" borderBottom={isMobile ? hair : undefined} />
              <CtaHalf num="02" label="See the Evidence" sub="Every model, every attack, every parameter, with error bars." to="/comparison" domain="/COMPARISON" />
            </div>
          </div>
        </Reveal>
      </Container>
    </section>
  )
}

// ── How it works teaser ───────────────────────────────────────────────────
const STORY = ['A normal day', 'The lure', 'The spread', 'How malware is made', 'What a detector sees', 'The verdict', 'The evasion', 'The shield', 'Deployment']

function StoryTeaser() {
  const { isMobile, bp } = useBreakpoint()
  const [h, setH] = useState(-1)
  return (
    <section style={{ padding: '0 0 132px' }}>
      <Container>
        <SectionHead
          eyebrow="How it works · 3D story"
          title={<>From one click to a <Em>blocked</Em> attack.</>}
          sub="Nine scenes, written for people who have never worked in security: how people get infected, how malware is built to evade detectors, and where ShieldNet stops it."
        />
        <Reveal>
          <Link to="/how-it-works" style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(9, 1fr)', borderTop: hair, borderLeft: hair }}>
            {STORY.map((s, i) => (
              <div
                key={s}
                onMouseEnter={() => setH(i)}
                onMouseLeave={() => setH(-1)}
                style={{
                  borderRight: hair,
                  borderBottom: hair,
                  padding: r('20px 16px 22px', '18px 14px', '16px 14px')[bp],
                  minHeight: isMobile ? 110 : 180,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  background: h === i ? Z.lime : i === 7 ? Z.limeDim : Z.bg,
                  transition: 'background 260ms ease',
                }}
              >
                <span style={{ fontFamily: Z.fSerif, fontStyle: 'italic', fontSize: 26, color: h === i ? Z.bg : i === 7 ? Z.lime : Z.ink8 }}>{String(i + 1).padStart(2, '0')}</span>
                <span style={{ fontFamily: Z.fSans, fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', lineHeight: 1.4, color: h === i ? Z.bg : Z.ink2 }}>{s}</span>
              </div>
            ))}
          </Link>
        </Reveal>
        <Reveal style={{ marginTop: 28 }}>
          <Btn to="/how-it-works" primary>
            Watch the story
          </Btn>
        </Reveal>
      </Container>
    </section>
  )
}

export default function Home() {
  return (
    <div>
      <Hero />
      <Marquee
        items={[
          'Measured under attack. Hardened by design.',
          'Adding code can never lower ShieldNet’s malware score',
          'Ten detectors · two kinds of attack · seven checks on the attacker',
          'Release gate with rules fixed before testing: R1 to R5',
        ]}
      />
      <TwoSurfaces />
      <StoryTeaser />
      <InAction />
      <ThreeLayers />
      <Principles />
      <Numbers />
      <CtaPanel />
    </div>
  )
}
