import { Z, hair, useBreakpoint } from '../zk/tokens'
import { Btn, Em, PageHeader, Reveal } from '../zk/ui'
import { Page } from '../zk/layout'
import { KV, Note, SectionTitle } from '../zk/blocks'
import { LineChart } from '../zk/charts'
import { AddDiagram, NudgeDiagram } from '../zk/explain'
import { name, useReport } from '../zk/report'
import { Loading, ReportMissing, SmallestChange } from './Comparison'

function ThreatCard({ tag, title, goal, knowledge, capability, attacks, visual, plain }) {
  return (
    <Reveal style={{ height: '100%' }}>
      <div style={{ height: '100%', border: hair, background: Z.bg, padding: '26px 24px 28px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.24em', color: Z.red }}>[ {tag} ]</div>
        <h3 className="h1" style={{ fontSize: 34, lineHeight: 1.05 }}>{title}</h3>
        <p style={{ fontFamily: Z.fSans, fontSize: 13.5, lineHeight: 1.6, color: Z.ink2, margin: 0 }}>{plain}</p>
        <div style={{ border: `1px solid ${Z.borderSoft}`, background: '#030303', padding: '14px 16px' }}>{visual}</div>
        <div>
          <KV k="What they want" v={goal} />
          <KV k="What they can see" v={knowledge} />
          <KV k="What they can change" v={capability} />
        </div>
        <div>
          <div style={{ fontFamily: Z.fSans, fontSize: 9, letterSpacing: '0.22em', color: Z.ink5, textTransform: 'uppercase', marginBottom: 6 }}>Attacks we ran</div>
          {attacks.map(([a, b]) => (
            <KV key={a} k={a} v={b} />
          ))}
        </div>
      </div>
    </Reveal>
  )
}

export default function Attacks() {
  const { isMobile } = useBreakpoint()
  const { report, error, loading } = useReport()
  if (loading) return <Loading />
  if (!report) return <ReportMissing error={error} />
  const pr = report.protocol
  const pair = ['shieldnet', 'adv_mlp', 'mlp']
  const colors = { shieldnet: Z.lime, adv_mlp: '#7fd7ff', mlp: Z.red }
  const wb = pair.map((k) => ({ key: k, label: name(report, k), color: colors[k], bold: k === 'shieldnet', points: pr.k_sweep.map((kk) => [kk, report.primary[k].t2_whitebox?.[String(kk)] ?? null]) }))
  const bb = pair.map((k) => ({ key: k, label: name(report, k), color: colors[k], bold: k === 'shieldnet', points: pr.k_sweep.map((kk) => [kk, report.primary[k].t2_blackbox[String(kk)]]) }))

  return (
    <Page>
      <PageHeader
        eyebrow="How the attacks work"
        title={<>Two ways to <Em color={Z.red}>fool</Em> a detector.</>}
        sub="For each attack: what the attacker wants, what they can see, and what they are allowed to change. This way of describing attackers comes from Biggio & Roli (2018)."
      />
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 16 }}>
        <ThreatCard
          tag="Attack 1 · Small nudges"
          title={<>Nudge every number <Em color={Z.red}>a little.</Em></>}
          plain={`Each of the 2,381 numbers that describe a file moves up or down by a small amount, chosen to confuse the model as much as possible. The headline nudge size is ${pr.eps_headline}: a tenth of how much each number usually varies between files.`}
          visual={<NudgeDiagram />}
          goal="Any wrong answer"
          knowledge="Either how the model works inside, or nothing at all"
          capability={`Every number, by at most the nudge size. Sizes tried: ${pr.eps_sweep.join(', ')}`}
          attacks={[
            ['One-step attack (FGSM)', 'one push in the most confusing direction (Goodfellow et al. 2015)'],
            [`${pr.pgd_steps}-step attack (PGD)`, 'many small pushes, re-aimed each time (Madry et al. 2018)'],
            ['100-step attack, 3 restarts', 'an extra-strong check on 3,000 files'],
            ['Shared attack set', 'built on a separate model and given to everyone'],
            ['Random nudges', 'for comparison only, not a real attack'],
          ]}
        />
        <ThreatCard
          tag="Attack 2 · Added parts"
          title={<>Add harmless parts until it <Em color={Z.red}>passes.</Em></>}
          plain={`The attacker pads the malware with harmless-looking parts, one at a time, until the detector calls it safe. Locked parts cannot change and nothing can be removed. The headline is ${pr.k_headline} added parts.`}
          visual={<AddDiagram />}
          goal="Malware labelled as safe"
          knowledge="Either how the model works inside, or only its final score plus what normal software usually contains"
          capability={`Add up to ${pr.k_headline} parts from the ${(report.dataset.n_attackable ?? 2149).toLocaleString()} attackable ones, using realistic values. Amounts tried: ${pr.k_sweep.join(', ')}`}
          attacks={[
            ['Inside-view attacker', 'looks inside the model and adds whichever part helps most'],
            ['Outside-view attacker', `only sees the score; tries ${pr.blackbox_candidates_per_step} parts per step, mostly ones common in clean software`],
            ['How we count', 'a malware file counts as caught only if both attackers failed'],
            ['Files attacked', `${pr.n_attack_malware} malware files`],
          ]}
        />
      </div>

      <SectionTitle eyebrow="Why add-only matters">The realistic attacker <Em>can only add.</Em></SectionTitle>
      <Reveal>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)', border: hair, background: Z.bg }}>
          {[
            ['Allowed', 'Add imports, ordinary text, new sections, padding bytes. All cheap, and the program still works.', Z.lime],
            ['Not allowed', 'Delete the malicious code or change header fields tied to what the program does. The file would stop working as malware.', Z.red],
            ['So', 'Small nudges are a standard stress test, but stronger than a real attacker. Added parts is the realistic case, and the one ShieldNet is designed for.', Z.ink2],
          ].map(([t, d, c], i) => (
            <div key={t} style={{ padding: '24px 22px', borderRight: !isMobile && i < 2 ? hair : 'none', borderBottom: isMobile && i < 2 ? hair : 'none' }}>
              <div style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.24em', textTransform: 'uppercase', color: c, marginBottom: 12 }}>[ {t} ]</div>
              <p style={{ fontFamily: Z.fSans, fontSize: 13, lineHeight: 1.65, color: Z.ink3, margin: 0 }}>{d}</p>
            </div>
          ))}
        </div>
        <Note>Researchers call this the "problem-space" view (Pierazzi et al. 2020): an attack only counts if it could be made into a working file, not just a changed list of numbers.</Note>
      </Reveal>

      <SectionTitle eyebrow="Two attackers, same models">Seeing inside vs <Em>seeing only the score.</Em></SectionTitle>
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 16 }}>
        <Reveal style={{ border: hair, background: Z.bg, padding: 22 }}>
          <div style={{ fontFamily: Z.fSerif, fontSize: 20, marginBottom: 12 }}>Attacker who can see inside the model</div>
          <LineChart series={wb} xTicks={pr.k_sweep} xLabel="Harmless parts added" yLabel="Malware still caught" height={300} />
        </Reveal>
        <Reveal delay={0.06} style={{ border: hair, background: Z.bg, padding: 22 }}>
          <div style={{ fontFamily: Z.fSerif, fontSize: 20, marginBottom: 12 }}>Attacker who only sees the score</div>
          <LineChart series={bb} xTicks={pr.k_sweep} xLabel="Harmless parts added" yLabel="Malware still caught" height={300} />
        </Reveal>
      </div>
      <p style={{ marginTop: 12, fontFamily: Z.fSans, fontSize: 11.5, color: Z.ink5 }}>
        Training run {report.seeds[0]}, {pr.n_attack_malware} malware files. A falling line means the attacker can sneak malware past that model. All ten models are on the
        comparison page.
      </p>

      {Object.values(report.primary).some((p) => p.cw) && (
        <>
          <SectionTitle eyebrow="Attack 3 · supplementary">How small a change <Em color={Z.red}>is enough?</Em></SectionTitle>
          <SmallestChange report={report} />
        </>
      )}

      <Reveal style={{ marginTop: 48, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Btn to="/comparison" primary>All models, all attacks</Btn>
        <Btn to="/playground">Explore the curves</Btn>
      </Reveal>
    </Page>
  )
}
