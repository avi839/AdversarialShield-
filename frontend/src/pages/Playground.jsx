import { useMemo, useState } from 'react'
import { Z, hair, useBreakpoint } from '../zk/tokens'
import { Btn, Em, PageHeader } from '../zk/ui'
import { Page } from '../zk/layout'
import { LineChart } from '../zk/charts'
import { ORDER, name, pct, useReport } from '../zk/report'
import { Loading, ReportMissing } from './Comparison'

const THREATS = [
  { id: 't1_worst', label: 'Small nudges · worst case', axis: 'eps', d: 'safe only if it survived every nudge attack' },
  { id: 't1_transfer', label: 'Small nudges · shared set', axis: 'eps', d: 'the same attacked files for every model' },
  { id: 't1_whitebox', label: 'Small nudges · inside view', axis: 'eps', d: 'attacker sees inside; neural models only' },
  { id: 't1_noise', label: 'Small nudges · random', axis: 'eps', d: 'for comparison, not a real attack' },
  { id: 't2_worst', label: 'Added parts · worst case', axis: 'k', d: 'caught only if both attackers failed' },
  { id: 't2_whitebox', label: 'Added parts · inside view', axis: 'k', d: 'attacker sees inside the model' },
  { id: 't2_blackbox', label: 'Added parts · outside view', axis: 'k', d: 'attacker only sees the score' },
]

function Choice({ on, onClick, title, sub, disabled, borderRight, borderBottom }) {
  return (
    <button
      onClick={disabled ? undefined : onClick}
      aria-pressed={on}
      disabled={disabled}
      style={{
        textAlign: 'left',
        padding: '13px 14px 14px',
        borderRight,
        borderBottom,
        background: on ? Z.limeSoft : 'transparent',
        boxShadow: on ? `inset 0 0 0 1.5px ${Z.lime}` : 'none',
        opacity: disabled ? 0.3 : 1,
        cursor: disabled ? 'not-allowed' : 'pointer',
        transition: 'background 200ms ease',
      }}
    >
      <div style={{ fontFamily: Z.fSerif, fontSize: 16, color: on ? Z.lime : Z.ink1 }}>{title}</div>
      {sub && <div style={{ marginTop: 3, fontFamily: Z.fSans, fontSize: 10.5, color: Z.ink5 }}>{sub}</div>}
    </button>
  )
}

export default function Playground() {
  const { isMobile } = useBreakpoint()
  const { report, error, loading } = useReport()
  const [models, setModels] = useState(['shieldnet', 'adv_mlp', 'mlp'])
  const [threat, setThreat] = useState('t2_worst')
  const [step, setStep] = useState(3)

  const t = THREATS.find((x) => x.id === threat)
  const xs = report ? (t.axis === 'eps' ? report.protocol.eps_sweep : report.protocol.k_sweep) : []
  const budget = xs[Math.min(step, xs.length - 1)]
  const keys = report ? ORDER.filter((k) => report.primary[k]) : []
  const has = (k) => report && report.primary[k][threat] != null

  const series = useMemo(() => {
    if (!report) return []
    const palette = [Z.lime, '#7fd7ff', Z.red, Z.orange, '#d9b3ff', '#ffd84a', '#ff8fb8', '#9a9a9a', '#5f8f1c', '#8fcf2a']
    return models
      .filter(has)
      .map((k, i) => ({ key: k, label: name(report, k), color: palette[ORDER.indexOf(k) % palette.length] ?? palette[i], bold: k === 'shieldnet', points: xs.map((x) => [x, report.primary[k][threat][String(x)]]) }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report, models, threat])

  if (loading) return <Loading />
  if (!report) return <ReportMissing error={error} />

  const toggle = (k) => setModels((m) => (m.includes(k) ? m.filter((x) => x !== k) : [...m, k]))
  const results = models.filter(has).map((k) => ({ k, v: report.primary[k][threat][String(budget)] })).sort((a, b) => b.v - a.v)

  return (
    <Page>
      <PageHeader
        eyebrow="Explore the results"
        title={<>Pick the models. <Em>Turn up</Em> the attack.</>}
        sub={`Every value here was measured by the evaluation script (training run ${report.seeds[0]}). Nothing is simulated: the slider steps through the attack sizes that were actually tested.`}
      />
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '380px 1fr', gap: 16, alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ border: hair, background: Z.bg }}>
            <div style={{ padding: '12px 14px', borderBottom: hair, fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.22em', color: Z.ink5 }}>01 · MODELS</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
              {keys.map((k, i) => (
                <Choice key={k} on={models.includes(k)} onClick={() => toggle(k)} title={name(report, k)} sub={report.models_info[k].role} disabled={!has(k)} borderRight={i % 2 === 0 ? hair : 'none'} borderBottom={i < keys.length - 2 ? hair : 'none'} />
              ))}
            </div>
          </div>
          <div style={{ border: hair, background: Z.bg }}>
            <div style={{ padding: '12px 14px', borderBottom: hair, fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.22em', color: Z.ink5 }}>02 · ATTACK</div>
            {THREATS.map((x, i) => (
              <Choice
                key={x.id}
                on={threat === x.id}
                onClick={() => {
                  setThreat(x.id)
                  if (x.axis !== t.axis) setStep(x.axis === 'eps' ? 2 : 3)
                }}
                title={x.label}
                sub={x.d}
                borderBottom={i < THREATS.length - 1 ? `1px solid ${Z.borderSoft}` : 'none'}
              />
            ))}
          </div>
          <div style={{ border: hair, background: Z.bg, padding: '18px 16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 14 }}>
              <span style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.22em', color: Z.ink5 }}>03 · {t.axis === 'eps' ? 'NUDGE SIZE' : 'PARTS ADDED'}</span>
              <span style={{ fontFamily: Z.fSerif, fontSize: 40, lineHeight: 1, color: Z.lime }}>{budget}</span>
            </div>
            <input className="zk-range" type="range" min="0" max={xs.length - 1} step="1" value={Math.min(step, xs.length - 1)} onChange={(e) => setStep(+e.target.value)} aria-label="Attack budget" />
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontFamily: Z.fMono, fontSize: 10, color: Z.ink6 }}>
              {xs.map((x) => (
                <span key={x}>{x}</span>
              ))}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ border: hair, background: Z.bg, padding: '20px 20px 16px' }}>
            <div style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.22em', color: Z.ink5, marginBottom: 12 }}>[ {t.label.toUpperCase()} ]</div>
            {series.length ? (
              <LineChart key={threat + series.map((s) => s.key).join()} series={series} xTicks={xs} xLabel={t.axis === 'eps' ? 'Nudge size (0 = no attack)' : 'Harmless parts added (0 = no attack)'} yLabel={t.axis === 'k' ? 'Malware still caught' : 'Still correct'} height={320} />
            ) : (
              <div style={{ padding: '80px 0', textAlign: 'center', fontFamily: Z.fSerif, fontStyle: 'italic', color: Z.ink5 }}>Select a model that this attack applies to.</div>
            )}
          </div>
          <div style={{ border: hair, background: Z.bg }}>
            <div style={{ padding: '12px 16px', borderBottom: hair, fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.22em', color: Z.ink5 }}>
              {t.axis === 'eps' ? `AT NUDGE SIZE ${budget}` : `WITH ${budget} PARTS ADDED`}
            </div>
            {results.map(({ k, v }, i) => {
              const c = v >= 0.8 ? Z.lime : v >= 0.6 ? Z.orange : Z.red
              return (
                <div key={k} style={{ display: 'grid', gridTemplateColumns: '28px 170px 1fr 70px', alignItems: 'center', gap: 12, padding: '12px 16px', borderBottom: i < results.length - 1 ? `1px solid ${Z.borderSoft}` : 'none' }}>
                  <span style={{ fontFamily: Z.fMono, fontSize: 11, color: Z.ink6 }}>{i + 1}</span>
                  <span style={{ fontFamily: Z.fSerif, fontSize: 16, color: k === 'shieldnet' ? Z.lime : Z.ink1 }}>{name(report, k)}</span>
                  <div style={{ height: 4, background: 'rgba(61,61,61,0.35)' }}>
                    <div style={{ height: '100%', width: `${v * 100}%`, background: c, transition: `width 0.6s ${Z.ease}` }} />
                  </div>
                  <span style={{ fontFamily: Z.fMono, fontSize: 13, color: c, textAlign: 'right' }}>{pct(v)}</span>
                </div>
              )
            })}
          </div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Btn to="/comparison" primary>Full comparison</Btn>
            <Btn to="/attacks">What each attack does</Btn>
          </div>
        </div>
      </div>
    </Page>
  )
}
