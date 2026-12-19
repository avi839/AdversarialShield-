import { Z, hair, useBreakpoint } from '../zk/tokens'
import { Btn, Em, PageHeader, Reveal } from '../zk/ui'
import { Page } from '../zk/layout'
import { Note, SectionTitle, StatGrid } from '../zk/blocks'
import { Heatmap } from '../zk/charts'
import { ORDER, headline, name, pct, pts, useReport } from '../zk/report'
import { Loading, ReportMissing } from './Comparison'

export default function Dashboard() {
  const { isMobile } = useBreakpoint()
  const { report, error, loading } = useReport()
  if (loading) return <Loading />
  if (!report) return <ReportMissing error={error} />

  const sn = headline(report, 'shieldnet')
  const mlp = headline(report, 'mlp')
  const adv = headline(report, 'adv_mlp')
  const n = report.seeds.length
  const when = new Date(report.generated_at).toLocaleString()

  const rows = ORDER.filter((k) => report.summary[k]).map((k) => {
    const h = headline(report, k)
    return {
      key: k,
      label: name(report, k),
      sub: report.models_info[k].role,
      highlight: k === 'shieldnet',
      values: { clean: h.clean, t1: h.t1, t2: h.t2, fpr: h.fpr, gate: report.gate[k].verdict },
    }
  })

  return (
    <Page>
      <PageHeader
        eyebrow="Overview"
        title={<>Defense <Em>dashboard.</Em></>}
        sub={`Computed by scripts/evaluate_and_save.py on ${when}. ${report.dataset.source}, ${report.dataset.n_test.toLocaleString()} test files, average of ${n} training run${n > 1 ? 's' : ''}.`}
      />
      <Reveal>
        <StatGrid
          cells={[
            { label: 'ShieldNet · after added parts', value: pct(sn.t2), accent: Z.lime, sub: `malware still caught with ${sn.k} parts added` },
            { label: 'Plain neural net · same attack', value: pct(mlp.t2), accent: Z.red, sub: `${pts(mlp.t2 - sn.t2)} compared with ShieldNet` },
            { label: 'Practice-only net · same attack', value: pct(adv.t2), sub: 'trained on attacked files, no rule' },
            { label: 'ShieldNet · normal files', value: pct(sn.clean), sub: `false alarms ${pct(sn.fpr, 1)} of clean files` },
          ]}
        />
      </Reveal>

      <SectionTitle eyebrow="All models">Clean, under attack, and the <Em>gate.</Em></SectionTitle>
      <Reveal>
        <Heatmap
          rows={rows}
          cols={[
            { key: 'clean', label: 'Normal files', sub: 'share correct' },
            { key: 't1', label: 'Small nudges', sub: `size ${report.protocol.eps_headline} · still correct` },
            { key: 't2', label: 'Added parts', sub: `${report.protocol.k_headline} parts · malware still caught` },
            { key: 'fpr', label: 'False alarms', sub: 'clean files flagged', neutral: true, fmt: (v) => pct(v, 1) },
            {
              key: 'gate',
              label: 'Gate',
              neutral: true,
              fmt: (v) => <span style={{ color: v === 'DEPLOY' ? Z.lime : v === 'BLOCKED' ? Z.red : Z.orange }}>{v}</span>,
            },
          ]}
        />
      </Reveal>
      <Reveal>
        <Note>
          Winner under the rule fixed before testing: <b style={{ color: Z.lime }}>{name(report, report.best_model)}</b>. The full comparison explains why, with likely ranges,
          real-or-luck tests, remove-one-part tests and checks on the attacker behind every number.
        </Note>
      </Reveal>

      <Reveal style={{ marginTop: 40, display: 'flex', gap: 12, flexWrap: isMobile ? 'wrap' : 'nowrap' }}>
        <Btn to="/comparison" primary>Full comparison</Btn>
        <Btn to="/how-it-works">How it works</Btn>
        <Btn to="/defense">Robustness gate</Btn>
      </Reveal>
      <div style={{ marginTop: 32, borderTop: hair, paddingTop: 16, fontFamily: Z.fSans, fontSize: 11, color: Z.ink5 }}>
        Runtime {Math.round(report.runtime_seconds / 60)} min · Python {report.environment.python} · PyTorch {report.environment.torch} · XGBoost {report.environment.xgboost} · LightGBM{' '}
        {report.environment.lightgbm}
      </div>
    </Page>
  )
}
