import { useState } from 'react'
import { Z, hair, useBreakpoint } from '../zk/tokens'
import { Btn, Em, LimeDot, Meter, PageHeader, Reveal } from '../zk/ui'
import { Page } from '../zk/layout'
import { Note, SectionTitle } from '../zk/blocks'
import { Plain, ShieldRuleDiagram } from '../zk/explain'
import { ORDER, headline, name, pct, useReport } from '../zk/report'
import { Loading, ReportMissing } from './Comparison'

const WHY = {
  shieldnet: 'Our model. Adding parts to a file can never lower its malware score, by construction. It also practises on slightly nudged files during training, so small changes to the locked parts do not fool it either.',
  shieldnet_relaxed: 'Remove-one-part test: the same network, but connections are allowed to be negative. Shows whether the positive-only rule is what gives the guarantee.',
  shieldnet_noat: 'Remove-one-part test: the same network without practice against attacks. Shows what that practice adds on top of the positive-only rule.',
  adv_mlp: 'The standard textbook defense: a neural network that practises on attacked files during training (Madry et al. 2018). Good against small nudges, but no guarantee against added parts.',
  mlp: 'A plain neural network with the same training time. Shows how a model with no defense behaves.',
  mono_xgboost: 'An industry-style defense: decision trees told never to lower the score when an attackable number grows (Incer et al. 2018).',
  xgboost: 'The strongest classic model for tables of numbers like these.',
  lightgbm: 'Another tree library; the model used in the original EMBER benchmark.',
  random_forest: 'Many decision trees voting together. Common in published malware research.',
  logreg: 'The simplest possible model: one weighted sum. Easiest to fool.',
}

function Architecture({ ds }) {
  const { isMobile } = useBreakpoint()
  const box = (t, s, c = Z.ink1, b = Z.border) => (
    <div style={{ border: `1.5px solid ${b}`, background: Z.bg, padding: '14px 16px' }}>
      <div style={{ fontFamily: Z.fSerif, fontSize: 18, color: c }}>{t}</div>
      <div style={{ marginTop: 4, fontFamily: Z.fSans, fontSize: 11, lineHeight: 1.5, color: Z.ink5 }}>{s}</div>
    </div>
  )
  const arrow = <div style={{ textAlign: 'center', color: Z.ink6, fontFamily: Z.fMono, padding: '6px 0' }}>{isMobile ? '↓' : '→'}</div>
  return (
    <Reveal>
      <div style={{ border: hair, background: '#030303', padding: isMobile ? 18 : 28 }}>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1.1fr 32px 1fr 32px 0.9fr 32px 0.7fr', alignItems: 'center', gap: isMobile ? 0 : 6 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {box(`${(ds.n_attackable ?? 2149).toLocaleString()} numbers an attacker can add to`, 'byte counts, text strings, sections, imported functions', Z.lime, Z.limeStrong)}
            {box(`${(ds.n_protected ?? 232).toLocaleString()} locked numbers`, 'header fields, exports, data directories, plus string length and string entropy (they can go down when text is added)', Z.orange, 'rgba(255,169,74,0.45)')}
          </div>
          {arrow}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {box('Positive-only path', 'two layers (256, then 128 units); every connection is positive', Z.lime, Z.limeStrong)}
            {box('Free path', 'two layers (256, then 128 units); connections can be anything', Z.ink1)}
          </div>
          {arrow}
          {box('Combine · 64 units', 'the positive-only path joins through positive connections', Z.ink1)}
          {arrow}
          {box('Malware score', 'joined through positive connections', Z.lime, Z.limeStrong)}
        </div>
        <div style={{ marginTop: 22 }}>
          <Plain title="The rule, in one sentence" visual={<ShieldRuleDiagram />}>
            Every connection between an attackable number and the final score is <b>positive</b>, and each unit can only pass a value on or switch off, never flip
            it. So when an attacker makes any of those numbers bigger, the score can only go up or stay the same. It can never go down, whatever they add.
          </Plain>
        </div>
        <p style={{ marginTop: 14, fontFamily: Z.fSans, fontSize: 12.5, lineHeight: 1.65, color: Z.ink4, maxWidth: 860 }}>
          The locked numbers use a free path, so they get no guarantee. To cover them, ShieldNet practises during training: half of every batch is files nudged by
          up to 0.1 in the most confusing direction. How the "always positive" part is enforced: each connection's strength is passed through a function that
          always returns a positive number (softplus).
        </p>
      </div>
      <Note>
        The first version of <code>models/shieldnet.py</code> joined the two paths with unrestricted connections, which silently broke the rule. The version we test in
        <code> scripts/evaluate_and_save.py</code> keeps the whole path positive, and a certificate checks this on every run.
      </Note>
    </Reveal>
  )
}

function Card({ report, k, i }) {
  const [hv, setHv] = useState(false)
  const h = headline(report, k)
  const ours = k === 'shieldnet'
  const info = report.models_info[k]
  return (
    <Reveal delay={(i % 3) * 0.05}>
      <div
        onMouseEnter={() => setHv(true)}
        onMouseLeave={() => setHv(false)}
        style={{ height: '100%', border: `1.5px solid ${ours ? Z.limeStrong : Z.border}`, background: hv ? Z.limeDim : Z.bg, transition: 'background 220ms ease', padding: '24px 22px', display: 'flex', flexDirection: 'column', gap: 16 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.22em', textTransform: 'uppercase', color: ours ? Z.lime : Z.ink5 }}>[ {info.role} ]</span>
          {ours && <LimeDot />}
        </div>
        <div>
          <h3 className="h1" style={{ fontSize: 32, lineHeight: 1, color: ours || hv ? Z.lime : Z.ink1, transition: 'color 220ms ease' }}>{name(report, k)}</h3>
          <div style={{ marginTop: 6, fontFamily: Z.fSerif, fontStyle: 'italic', fontSize: 14, color: Z.ink4 }}>{info.family} · {info.defense}</div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', border: hair }}>
          {[
            ['Normal files', h.clean],
            ['Small nudges', h.t1],
            ['Added parts', h.t2],
          ].map(([l, v], j) => {
            const c = j === 0 ? Z.ink1 : v >= 0.8 ? Z.lime : v >= 0.6 ? Z.orange : Z.red
            return (
              <div key={l} style={{ padding: '12px 12px 14px', borderRight: j < 2 ? hair : 'none' }}>
                <div style={{ fontFamily: Z.fSans, fontSize: 9, letterSpacing: '0.2em', textTransform: 'uppercase', color: Z.ink5, marginBottom: 8 }}>{l}</div>
                <div style={{ fontFamily: Z.fSerif, fontSize: 24, lineHeight: 1, color: c, marginBottom: 10 }}>{pct(v)}</div>
                <Meter value={v} color={c} height={3} />
              </div>
            )
          })}
        </div>
        <p style={{ fontFamily: Z.fSans, fontSize: 12.5, lineHeight: 1.6, color: Z.ink4, margin: 0 }}>{WHY[k]}</p>
      </div>
    </Reveal>
  )
}

export default function Models() {
  const { isMobile, isTablet } = useBreakpoint()
  const { report, error, loading } = useReport()
  if (loading) return <Loading />
  if (!report) return <ReportMissing error={error} />
  return (
    <Page>
      <PageHeader eyebrow="Model zoo" title={<>One method, <Em>nine</Em> comparisons.</>} sub="Ten detectors trained on the same files, prepared the same way. Two are copies of ShieldNet with one ingredient removed, to see what each ingredient does." />
      <SectionTitle eyebrow="How ShieldNet is built" style={{ marginTop: 0 }}>
        Built so additions <Em>cannot</Em> help the attacker.
      </SectionTitle>
      <Architecture ds={report.dataset} />
      <SectionTitle eyebrow="All ten models">Who it was compared against, <Em>and why.</Em></SectionTitle>
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : isTablet ? '1fr 1fr' : 'repeat(3, 1fr)', gap: 16 }}>
        {ORDER.filter((k) => report.summary[k]).map((k, i) => (
          <Card key={k} report={report} k={k} i={i} />
        ))}
      </div>
      <Reveal style={{ marginTop: 40, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Btn to="/comparison" primary>Every setting</Btn>
        <Btn to="/attacks">How they were attacked</Btn>
      </Reveal>
    </Page>
  )
}
