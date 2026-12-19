import { useEffect, useRef, useState } from 'react'
import { Z, hair, useBreakpoint } from '../zk/tokens'
import { Btn, Em, Label } from '../zk/ui'
import { pct, useReport } from '../zk/report'

const CHAPTERS = 9

function chapters(report) {
  const mlp = report?.primary?.mlp
  const sn = report?.primary?.shieldnet
  const k = report?.protocol?.k_headline ?? 20
  const mlpDrop = mlp ? `${pct(mlp.t2_worst['0'])} → ${pct(mlp.t2_worst[String(k)])}` : null
  const snKeep = sn ? `${pct(sn.t2_worst['0'])} → ${pct(sn.t2_worst[String(k)])}` : null
  const certN = report?.certificate?.shieldnet?.n_files
  return [
    {
      tag: 'A normal day',
      title: <>Riya opens her laptop <Em>to work.</Em></>,
      body: 'Her antivirus runs in the background. Inside it, a machine-learning model checks every new file before it is allowed to run.',
      plain: 'Think of the model as a security guard who looks at a parcel before it comes through the door.',
    },
    {
      tag: 'The lure',
      title: <>An invoice arrives. <Em color={Z.orange}>It isn't one.</Em></>,
      body: 'The email says a payment is overdue. The attachment is named invoice_2026.pdf.exe. It looks like a PDF, but the real ending is .exe: it is a program.',
      plain: 'One double-click is all it needs. This trick is called phishing.',
    },
    {
      tag: 'The spread',
      title: <>One click, a whole <Em color={Z.red}>office.</Em></>,
      body: 'The program encrypts files and demands payment, then copies itself to other computers on the network. In 2017 the WannaCry ransomware spread this way to more than 200,000 computers in about 150 countries.',
      plain: 'This is why detection has to happen before the file runs, not after.',
    },
    {
      tag: 'How malware is made',
      title: <>Attackers <Em color={Z.red}>add,</Em> they never remove.</>,
      body: 'A malicious program has a header, code, data, and a list of imported functions. To slip past a detector, the author pads it with harmless-looking parts: common imports, ordinary text, extra bytes. Deleting the malicious code would break the program, so the attacker can only add.',
      plain: 'Like hiding a weapon in a suitcase by packing more clothes on top. The weapon is still there.',
    },
    {
      tag: 'What a detector sees',
      title: <>A file becomes <Em>2,381 numbers.</Em></>,
      body: 'The detector never runs the file. It reads statistics: byte counts, text strings, header fields, imported functions. White groups are ones an attacker can add to cheaply. Orange groups are tied to what the program actually does.',
      plain: 'The guard does not open the parcel; they weigh it, scan its label, and check where it came from.',
    },
    {
      tag: 'The verdict',
      title: <>Numbers in, <Em>score</Em> out.</>,
      body: 'A neural network combines the 2,381 numbers into one malware score between 0 and 1. Above 0.5 the file is blocked. Here the model catches the original malware with a score of 0.94.',
      plain: 'Signals flow left to right through layers of simple calculations; the last node is the verdict.',
    },
    {
      tag: 'The evasion',
      title: <>Same malware, <Em color={Z.red}>new disguise.</Em></>,
      body: `The attacker adds benign-looking features, one at a time, and watches the score. The undefended network starts trusting them and its score drops below 0.5: the malware is now labelled safe.${mlpDrop ? ` In our tests, the share of attacked malware a plain neural network still caught went ${mlpDrop} once ${k} parts were added.` : ''}`,
      plain: 'The guard sees more holiday clothes and waves the suitcase through.',
    },
    {
      tag: 'The shield',
      title: <>Adding code can only <Em>raise</Em> the score.</>,
      body: `In ShieldNet, every connection from an attackable part to the final score is positive. Adding something can therefore never lower its malware score, so this whole kind of attack cannot succeed, whatever the attacker tries.${snKeep ? ` Measured under the same attack: ${snKeep}.` : ''}${certN ? ` A certificate confirms this on ${certN.toLocaleString()} test files.` : ''}`,
      plain: 'A guard trained so that extra clothes never make a suitcase look safer.',
    },
    {
      tag: 'Deployment',
      title: <>Ship only after <Em>the gate.</Em></>,
      body: 'Before release, a model must pass five checks: right on normal files (R1), resists small nudges (R2), resists added parts (R3), few false alarms (R4), and gives the same results when trained again (R5). Then it runs inside the scanner on each computer, before files execute.',
      plain: 'A detector that only works when nobody is trying to fool it does not ship.',
    },
  ]
}

export default function HowItWorks() {
  const { isMobile } = useBreakpoint()
  const { report } = useReport()
  const wrap = useRef(null)
  const host = useRef(null)
  const sceneRef = useRef(null)
  const [p, setP] = useState(0)
  const [failed, setFailed] = useState(false)
  const items = chapters(report)

  useEffect(() => {
    let alive = true
    import('../zk/workflowScene')
      .then(({ createWorkflowScene }) => {
        if (!alive || !host.current) return
        try {
          sceneRef.current = createWorkflowScene(host.current)
        } catch {
          setFailed(true)
        }
      })
      .catch(() => setFailed(true))
    return () => {
      alive = false
      sceneRef.current?.dispose()
      sceneRef.current = null
    }
  }, [])

  useEffect(() => {
    let raf = 0
    const on = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const el = wrap.current
        if (!el) return
        const r = el.getBoundingClientRect()
        const span = Math.max(1, el.offsetHeight - window.innerHeight)
        const v = Math.min(CHAPTERS - 0.001, Math.max(0, (-r.top / span) * CHAPTERS))
        setP(v)
        sceneRef.current?.setProgress(v)
      })
    }
    on()
    window.addEventListener('scroll', on, { passive: true })
    window.addEventListener('resize', on)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', on)
      window.removeEventListener('resize', on)
    }
  }, [])

  const idx = Math.min(CHAPTERS - 1, Math.floor(p))
  const local = p - idx
  const capOpacity = Math.min(1, Math.min(local / 0.12, (1 - local) / 0.12))
  const c = items[idx]

  const jump = (i) => {
    const el = wrap.current
    if (!el) return
    const span = el.offsetHeight - window.innerHeight
    const top = el.getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top: top + ((i + 0.5) / CHAPTERS) * span, behavior: 'smooth' })
  }

  return (
    <div>
      <section style={{ padding: '72px 20px 40px', maxWidth: 1144, margin: '0 auto' }}>
        <Label>How it works</Label>
        <h1 className="h1" style={{ marginTop: 28, fontSize: 'clamp(44px, 7vw, 96px)', maxWidth: '16ch' }}>
          From one click to a <Em>blocked</Em> attack.
        </h1>
        <p style={{ marginTop: 24, maxWidth: 640, fontFamily: Z.fSans, fontSize: 14, lineHeight: 1.65, color: Z.ink3 }}>
          Nine scenes, written for people who have never worked in security. Scroll to move through the story; the 3D scene follows.
        </p>
      </section>

      <div ref={wrap} style={{ position: 'relative', height: `${CHAPTERS * 100 + 100}vh` }}>
        <div style={{ position: 'sticky', top: 0, height: '100vh', overflow: 'hidden' }}>
          <div ref={host} style={{ position: 'absolute', inset: 0 }} />
          {failed && (
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: Z.fSans, fontSize: 12, color: Z.ink5 }}>
              3D view unavailable on this device. The story continues below.
            </div>
          )}
          {/* vignette for legibility */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              background: isMobile
                ? 'linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.6) 38%, transparent 62%)'
                : 'linear-gradient(to right, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.55) 30%, transparent 52%, transparent 80%, rgba(0,0,0,0.7) 90%, rgba(0,0,0,0.85) 100%)',
            }}
          />

          {/* Caption */}
          <div
            style={{
              position: 'absolute',
              left: isMobile ? 20 : 44,
              right: isMobile ? 20 : 'auto',
              bottom: isMobile ? 84 : 'auto',
              top: isMobile ? 'auto' : '50%',
              transform: isMobile ? 'none' : 'translateY(-46%)',
              maxWidth: isMobile ? 'none' : 470,
              opacity: capOpacity,
              filter: `blur(${(1 - capOpacity) * 6}px)`,
              pointerEvents: 'none',
            }}
          >
            <div style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.26em', color: Z.lime, textTransform: 'uppercase', marginBottom: 18 }}>
              [ {String(idx + 1).padStart(2, '0')} / {String(CHAPTERS).padStart(2, '0')} · {c.tag} ]
            </div>
            <h2 className="h1" style={{ fontSize: isMobile ? 32 : 'clamp(36px, 3.6vw, 54px)', lineHeight: 1.02 }}>
              {c.title}
            </h2>
            <p style={{ marginTop: 18, fontFamily: Z.fSans, fontSize: isMobile ? 13 : 14.5, lineHeight: 1.65, color: Z.ink2 }}>{c.body}</p>
            {!isMobile && (
              <p style={{ marginTop: 16, paddingLeft: 14, borderLeft: `2px solid ${Z.limeStrong}`, fontFamily: Z.fSerif, fontStyle: 'italic', fontSize: 15.5, lineHeight: 1.55, color: Z.ink4 }}>
                {c.plain}
              </p>
            )}
          </div>

          {/* Chapter rail */}
          <div style={{ position: 'absolute', left: isMobile ? 20 : 'auto', right: isMobile ? 20 : 28, bottom: isMobile ? 24 : 'auto', top: isMobile ? 'auto' : '50%', transform: isMobile ? 'none' : 'translateY(-50%)', display: 'flex', flexDirection: isMobile ? 'row' : 'column', gap: isMobile ? 6 : 10 }}>
            {items.map((it, i) => {
              const on = i === idx
              return (
                <button
                  key={it.tag}
                  onClick={() => jump(i)}
                  aria-label={`Go to scene ${i + 1}: ${it.tag}`}
                  style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'flex-end', flex: isMobile ? 1 : 'none' }}
                >
                  {!isMobile && (
                    <span style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase', color: on ? Z.lime : Z.ink6, transition: 'color 200ms ease' }}>
                      {it.tag}
                    </span>
                  )}
                  <span style={{ width: isMobile ? '100%' : on ? 26 : 12, height: 2, background: on ? Z.lime : i < idx ? Z.ink4 : Z.ink8, transition: 'all 300ms ease' }} />
                </button>
              )
            })}
          </div>

          <div style={{ position: 'absolute', bottom: 14, left: '50%', transform: 'translateX(-50%)', fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.24em', color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', opacity: p < 0.3 ? 1 : 0, transition: 'opacity 300ms ease', display: isMobile ? 'none' : 'block' }}>
            ↓ scroll
          </div>
        </div>
      </div>

      {/* Text version, for reading and for accessibility */}
      <section style={{ maxWidth: 1144, margin: '0 auto', padding: '96px 20px 120px' }}>
        <Label>The same story, as text</Label>
        <div style={{ marginTop: 28, border: hair, background: Z.bg }}>
          {items.map((it, i) => (
            <div key={it.tag} style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '72px 260px 1fr', gap: isMobile ? 6 : 0, padding: isMobile ? '18px 20px' : 0, borderBottom: i < items.length - 1 ? hair : 'none' }}>
              <span style={{ padding: isMobile ? 0 : '22px 20px', fontFamily: Z.fSerif, fontStyle: 'italic', fontSize: 22, color: Z.limeVivid }}>{String(i + 1).padStart(2, '0')}</span>
              <span style={{ padding: isMobile ? 0 : '22px 16px', fontFamily: Z.fSerif, fontSize: 20 }}>{it.tag}</span>
              <span style={{ padding: isMobile ? 0 : '22px 20px', fontFamily: Z.fSans, fontSize: 13, lineHeight: 1.65, color: Z.ink3 }}>
                {it.body} <span style={{ color: Z.ink5, fontStyle: 'italic' }}>{it.plain}</span>
              </span>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 40, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <Btn to="/comparison" primary>See the evidence</Btn>
          <Btn to="/arena">Watch the Arena</Btn>
        </div>
      </section>
    </div>
  )
}
