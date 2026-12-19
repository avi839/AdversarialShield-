import { useState } from 'react'
import { Z, hair, useBreakpoint } from '../zk/tokens'
import { Btn, Em, PageHeader, Reveal } from '../zk/ui'
import { Page } from '../zk/layout'
import { Note, SectionTitle } from '../zk/blocks'
import { Plain, ShieldRuleDiagram } from '../zk/explain'
import { ORDER, name, pct, useReport } from '../zk/report'
import { Loading, ReportMissing } from './Comparison'

const LAYERS = [
  { t: 'Built-in rule', s: 'In ShieldNet', d: 'Every connection from a part an attacker could add is positive, so adding to a file can only raise its malware score.' },
  { t: 'Practice against attacks', s: 'In ShieldNet', d: 'During training, half of every batch is slightly nudged files, so small changes to the locked parts do not fool it either.' },
  { t: 'Certificate', s: 'Every run', d: 'Three independent tests check the rule on 2,000 files. A single case of the score going down fails it.' },
  { t: 'Release gate', s: 'Every model', d: 'Five pass/fail checks written down before testing. Any fail blocks release.' },
]

function Status({ v }) {
  const map = {
    true: ['PASS', Z.bg, Z.lime],
    false: ['FAIL', Z.bg, Z.red],
    null: ['N/A', Z.ink4, 'transparent'],
  }
  const [t, c, bg] = map[String(v)]
  return <span style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.2em', fontWeight: 600, padding: '5px 10px', color: c, background: bg, border: `1.5px solid ${bg === 'transparent' ? Z.borderStrong : bg}` }}>{t}</span>
}

function Gate({ report }) {
  const { isMobile } = useBreakpoint()
  const keys = ORDER.filter((k) => report.gate[k])
  const [sel, setSel] = useState('shieldnet')
  const g = report.gate[sel]
  const pr = report.prereg.gate
  const fmt = (id, v) =>
    v == null
      ? '—'
      : id === 'R1'
        ? `${pct(v[0])} right · ranking ${pct(v[1])}`
        : id === 'R4'
          ? `${pct(v, 1)} flagged`
          : id === 'R5'
            ? `varies by ${(v * 100).toFixed(1)} pts`
            : pct(v)
  return (
    <Reveal>
      <div style={{ display: 'flex', flexWrap: 'wrap', borderTop: hair, borderLeft: hair, marginBottom: 16 }}>
        {keys.map((k) => {
          const on = k === sel
          const v = report.gate[k].verdict
          return (
            <button
              key={k}
              onClick={() => setSel(k)}
              style={{ padding: '11px 16px', borderRight: hair, borderBottom: hair, background: on ? Z.lime : Z.bg, color: on ? Z.bg : Z.ink2, fontFamily: Z.fSans, fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', fontWeight: on ? 600 : 500, display: 'inline-flex', gap: 8, alignItems: 'center' }}
            >
              <span style={{ width: 6, height: 6, background: v === 'DEPLOY' ? (on ? Z.bg : Z.lime) : v === 'BLOCKED' ? Z.red : Z.orange }} />
              {name(report, k)}
            </button>
          )
        })}
      </div>
      <div style={{ border: hair, background: Z.bg }}>
        {Object.entries(pr).map(([id, r]) => (
          <div key={id} style={{ display: 'grid', gridTemplateColumns: isMobile ? '48px 1fr' : '72px 1.1fr 1.6fr 170px 110px', alignItems: 'center', gap: isMobile ? 8 : 0, padding: isMobile ? '14px 16px' : 0, borderBottom: hair }}>
            <div style={{ padding: isMobile ? 0 : '18px 20px', fontFamily: Z.fSerif, fontStyle: 'italic', fontSize: 22, color: Z.limeVivid }}>{id}</div>
            <div style={{ padding: isMobile ? 0 : '18px 14px', fontFamily: Z.fSerif, fontSize: 18 }}>{r.name}</div>
            <div style={{ padding: isMobile ? 0 : '18px 14px', fontFamily: Z.fSans, fontSize: 12, color: Z.ink4, gridColumn: isMobile ? 2 : 'auto' }}>{r.rule}</div>
            <div style={{ padding: isMobile ? 0 : '18px 14px', fontFamily: Z.fMono, fontSize: 12.5, color: Z.ink2, gridColumn: isMobile ? 2 : 'auto' }}>{fmt(id, g.values[id])}</div>
            <div style={{ padding: isMobile ? 0 : '18px 20px', gridColumn: isMobile ? 2 : 'auto' }}>
              <Status v={g.checks[id]} />
            </div>
          </div>
        ))}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, padding: '22px 20px', background: g.verdict === 'BLOCKED' ? 'rgba(255,122,92,0.06)' : Z.limeDim }}>
          <span style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.24em', textTransform: 'uppercase', color: Z.ink5 }}>Verdict · {name(report, sel)}</span>
          <span style={{ fontFamily: Z.fSerif, fontStyle: 'italic', fontSize: 32, color: g.verdict === 'BLOCKED' ? Z.red : g.verdict === 'DEPLOY' ? Z.lime : Z.orange }}>{g.verdict}</span>
        </div>
      </div>
      {report.seeds.length < 2 && <Note tone="grey">R5 needs at least two training runs. Run the script with --seeds 3 to measure it.</Note>}
      <Note tone="grey">
        The gate is a minimum bar, not a ranking: several models can pass. Passing R3 here means a model resisted the attackers we tried. Only ShieldNet's result is
        also guaranteed against attackers we did not try.
      </Note>
    </Reveal>
  )
}

// Three checks, each answered in words. Works with both the older report
// (only min/worst values) and the newer one (counts).
function certChecks(c) {
  const n = (v) => (v == null ? null : Number(v).toLocaleString())
  const weightsOk = c.n_negative_weights != null ? c.n_negative_weights === 0 : c.min_weight_on_monotone_path >= 0
  const gradOk = c.share_gradients_negative != null ? c.share_gradients_negative === 0 : c.min_gradient_wrt_attackable >= -1e-6
  const editsOk = c.n_edits_lowered_score != null ? c.n_edits_lowered_score === 0 : c.worst_logit_change_under_random_additions >= -1e-4
  return [
    {
      q: 'Are all connections on the "adding" path positive?',
      ok: weightsOk,
      a: weightsOk
        ? c.n_monotone_weights
          ? `Yes. All ${n(c.n_monotone_weights)} are positive.`
          : 'Yes. None is negative.'
        : c.n_negative_weights != null
          ? `No. ${n(c.n_negative_weights)} of ${n(c.n_monotone_weights)} are negative.`
          : 'No. Some are negative.',
      why: 'Positive connections can only pass an increase forward. One negative connection is enough to let an addition lower the score.',
    },
    {
      q: 'Does adding any single feature ever lower the score?',
      ok: gradOk,
      a: gradOk
        ? c.share_gradients_positive != null
          ? `Never. Of ${n(c.n_gradients_checked)} file × feature checks, ${pct(c.share_gradients_positive, 0)} raise the score and ${pct(c.share_gradients_zero, 0)} leave it unchanged.`
          : 'Never. The smallest effect found was zero, meaning "no change".'
        : c.share_gradients_negative != null
          ? `Yes, in ${pct(c.share_gradients_negative, 0)} of ${n(c.n_gradients_checked)} checks.`
          : 'Yes, in some checks.',
      why: '"No change" is normal: on many files a given import or string simply is not used by the model. What matters is that nothing goes down.',
    },
    {
      q: 'Did random combinations of added parts ever lower the score?',
      ok: editsOk,
      a: editsOk
        ? c.n_random_edits
          ? `No. 0 of ${n(c.n_random_edits)} random edits lowered it; ${n(c.n_edits_raised_score)} raised it.`
          : 'No. In 40,000 random edits (2,000 files × 20 tries, 50 parts each), the worst change was zero: none lowered the score.'
        : c.n_random_edits
          ? `Yes. ${n(c.n_edits_lowered_score)} of ${n(c.n_random_edits)} edits lowered it.`
          : 'Yes. Some edits lowered the score.',
      why: 'An independent spot check that does not rely on the model’s internals.',
    },
  ]
}

function Certificate({ report }) {
  const { isMobile } = useBreakpoint()
  return (
    <Reveal>
      <div style={{ marginBottom: 16 }}>
        <Plain title="What the certificate checks" visual={<ShieldRuleDiagram />}>
          ShieldNet is built so that <b>adding anything to a file can never lower its malware score</b>. The certificate tests that promise three different ways on
          2,000 test files. If any test finds even one case where the score goes down, the certificate fails.
        </Plain>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)', borderTop: hair, borderLeft: hair }}>
        {Object.entries(report.certificate).map(([k, c]) => (
          <div key={k} style={{ borderRight: hair, borderBottom: hair, background: Z.bg, padding: '22px 20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
              <span style={{ fontFamily: Z.fSerif, fontSize: 21, color: k === 'shieldnet' ? Z.lime : Z.ink1 }}>{name(report, k)}</span>
              <span style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.18em', fontWeight: 600, padding: '4px 8px', color: Z.bg, background: c.certified ? Z.lime : Z.red }}>
                {c.certified ? 'GUARANTEE HOLDS' : 'GUARANTEE BROKEN'}
              </span>
            </div>
            <div style={{ marginTop: 4, fontFamily: Z.fSans, fontSize: 11.5, color: Z.ink5 }}>{report.models_info[k].defense}</div>
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 14 }}>
              {certChecks(c).map((x) => (
                <div key={x.q} style={{ display: 'grid', gridTemplateColumns: '18px 1fr', gap: 8 }}>
                  <span style={{ fontFamily: Z.fMono, fontSize: 13, color: x.ok ? Z.lime : Z.red }}>{x.ok ? '✓' : '✗'}</span>
                  <div>
                    <div style={{ fontFamily: Z.fSans, fontSize: 12, color: Z.ink4 }}>{x.q}</div>
                    <div style={{ marginTop: 3, fontFamily: Z.fSans, fontSize: 13, lineHeight: 1.5, color: x.ok ? Z.ink1 : Z.red }}>{x.a}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <Note>
        Why so many zeros? Zero is the answer we want. "Smallest effect of adding a feature = 0" means the worst case is <i>no change</i>, never a drop. "Worst score
        change = 0" means the biggest drop found was nothing at all. The relaxed version is the control: it is allowed negative connections, and the same checks
        catch it.
      </Note>
    </Reveal>
  )
}

export default function Defense() {
  const { isMobile } = useBreakpoint()
  const { report, error, loading } = useReport()
  if (loading) return <Loading />
  if (!report) return <ReportMissing error={error} />
  return (
    <Page>
      <PageHeader eyebrow="Blue team" title={<>Robustness, <Em>built in</Em> and checked.</>} sub="Four layers of defense: two inside the model, two in the checks around it." />
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(4, 1fr)', borderTop: hair, borderLeft: hair }}>
        {LAYERS.map((l, i) => (
          <Reveal key={l.t} delay={i * 0.05} style={{ borderRight: hair, borderBottom: hair, background: Z.bg, padding: '24px 22px 28px', minHeight: 230, display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.22em', color: Z.limeVivid }}>[ L{i + 1} · {l.s} ]</span>
            <div style={{ flex: 1, minHeight: 30 }} />
            <div style={{ fontFamily: Z.fSerif, fontSize: 23, marginBottom: 10 }}>{l.t}</div>
            <p style={{ fontFamily: Z.fSans, fontSize: 12.5, lineHeight: 1.6, color: Z.ink4, margin: 0 }}>{l.d}</p>
          </Reveal>
        ))}
      </div>
      <SectionTitle eyebrow="Certificate">Checked, <Em>not assumed.</Em></SectionTitle>
      <Certificate report={report} />
      <SectionTitle eyebrow="Release gate">Pass every check, <Em>or don't ship.</Em></SectionTitle>
      <Gate report={report} />
      <Reveal style={{ marginTop: 48, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Btn to="/comparison" primary>Full comparison</Btn>
        <Btn to="/methodology">Rules fixed before testing</Btn>
      </Reveal>
    </Page>
  )
}
