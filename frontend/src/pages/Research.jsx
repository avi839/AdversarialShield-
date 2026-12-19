import { Z, hair, useBreakpoint } from '../zk/tokens'
import { Btn, Em, PageHeader, Reveal } from '../zk/ui'
import { Page } from '../zk/layout'
import { SectionTitle, bodyText } from '../zk/blocks'
import { Plain, ShieldRuleDiagram } from '../zk/explain'
import { headline, name, pct, pts, useReport } from '../zk/report'
import { Loading, ReportMissing } from './Comparison'

const REFS = [
  ['Goodfellow, Shlens & Szegedy', 'Explaining and Harnessing Adversarial Examples', 'ICLR 2015', 'the one-step nudge attack (FGSM)'],
  ['Madry et al.', 'Towards Deep Learning Models Resistant to Adversarial Attacks', 'ICLR 2018', 'the many-step nudge attack (PGD) and practice against attacks'],
  ['Carlini & Wagner', 'Towards Evaluating the Robustness of Neural Networks', 'IEEE S&P 2017', 'a strong optimisation attack (in attacks/cw.py)'],
  ['Athalye, Carlini & Wagner', 'Obfuscated Gradients Give a False Sense of Security', 'ICML 2018', 'why check S4 exists'],
  ['Carlini et al.', 'On Evaluating Adversarial Robustness', 'arXiv 2019', 'the checklist behind the attack checks'],
  ['Wong, Rice & Kolter', 'Fast is Better than Free: Revisiting Adversarial Training', 'ICLR 2020', 'fast practice against attacks'],
  ['Anderson & Roth', 'EMBER: An Open Dataset for Training Static PE Malware ML Models', 'arXiv 2018', 'the nine groups of numbers per file'],
  ['Incer et al.', 'Adversarially Robust Malware Detection Using Monotonic Classification', 'IWSPA 2018', 'never lowering the score when parts are added'],
  ['Grosse et al.', 'Adversarial Examples for Malware Detection', 'ESORICS 2017', 'adding parts to fool malware detectors'],
  ['Pierazzi et al.', 'Intriguing Properties of Adversarial ML Attacks in the Problem Space', 'IEEE S&P 2020', 'attacks must still be working files'],
  ['Biggio & Roli', 'Wild Patterns: Ten Years After the Rise of Adversarial Machine Learning', 'Pattern Recognition 2018', 'describing an attacker by goal, knowledge and ability'],
]

export default function Research() {
  const { isMobile } = useBreakpoint()
  const { report, error, loading } = useReport()
  if (loading) return <Loading />
  if (!report) return <ReportMissing error={error} />
  const sn = headline(report, 'shieldnet')
  const noat = headline(report, 'shieldnet_noat')
  const rel = headline(report, 'shieldnet_relaxed')
  const adv = headline(report, 'adv_mlp')
  const mlp = headline(report, 'mlp')
  const flags = report.sanity.filter((s) => !s.passed)
  const synthetic = !!report.dataset.synthetic

  const monoWins = noat.t2 >= adv.t2 + 0.02
  const atHelpsT1 = sn.t1 >= noat.t1 + 0.005
  const k = sn.k
  const advSd = report.summary.adv_mlp?.t2_worst_head?.std ?? 0
  const relC = report.certificate.shieldnet_relaxed
  const best = report.best_model
  const trees = ['random_forest', 'mono_xgboost', 'xgboost', 'lightgbm'].filter((t) => report.summary[t])
  const strongTrees = trees.filter((t) => headline(report, t).t2 >= 0.9)
  const findings = [
    {
      tone: monoWins ? Z.lime : Z.orange,
      tag: 'Rule vs practice, for added parts',
      title: monoWins ? 'The positive-only rule stops added parts. Practice alone does not.' : 'Practice alone did as well as the positive-only rule here.',
      body: `Malware still caught after ${k} added parts: plain neural network ${pct(mlp.t2)}; one that practised against attacks ${pct(adv.t2)}${advSd > 0.05 ? ` (and very unstable: ± ${(advSd * 100).toFixed(0)} points between runs)` : ''}; ShieldNet with only the rule ${pct(noat.t2)}; full ShieldNet ${pct(sn.t2)}.`,
    },
    {
      tone: atHelpsT1 ? Z.lime : Z.orange,
      tag: 'Practice, for small nudges',
      title: atHelpsT1 ? 'Practice against attacks is what helps with small nudges.' : 'Practice did not measurably help ShieldNet with small nudges.',
      body: `Still correct under the strongest small-nudge attack (size ${report.protocol.eps_headline}): ShieldNet ${pct(sn.t1)}, without practice ${pct(noat.t1)} (${pts(noat.t1 - sn.t1)}).${atHelpsT1 ? ' So the two ingredients protect against different attacks.' : ''}`,
    },
    {
      tone: Z.orange,
      tag: 'Why a guarantee matters',
      title: relC.certified ? 'Allowing negative connections did not break the rule this time.' : 'Allow negative connections, and the guarantee breaks, even though our attack still failed.',
      body: relC.certified
        ? `The relaxed copy caught ${pct(rel.t2)} and its certificate still held on this run.`
        : `The relaxed copy still caught ${pct(rel.t2)} of malware against our attackers. But the certificate found additions that lower its score${relC.n_edits_lowered_score != null ? ` (${relC.n_edits_lowered_score.toLocaleString()} of ${relC.n_random_edits.toLocaleString()} random edits)` : ''}. A cleverer attacker could use them. Passing our attacks is not proof; only the rule covers attackers we did not try.`,
    },
    {
      tone: Z.orange,
      tag: 'An honest surprise',
      title: strongTrees.length ? `${strongTrees.map((t) => name(report, t)).join(' and ')} also resisted added parts.` : 'No tree model resisted added parts.',
      body: strongTrees.length
        ? `${strongTrees.map((t) => `${name(report, t)} caught ${pct(headline(report, t).t2)}`).join('; ')}. ${best && best !== 'shieldnet' ? `Under the rule fixed before testing, ${name(report, best)} wins the tie-break on small nudges. ` : ''}Two caveats: Monotonic XGBoost has a guarantee by design, Random Forest has none. And tree models can only be attacked from the outside, so their small-nudge scores are best-case numbers. Plain XGBoost (${pct(headline(report, 'xgboost').t2)}) and LightGBM (${pct(headline(report, 'lightgbm').t2)}) were easy to fool.`
        : '',
    },
    {
      tone: flags.length ? Z.orange : Z.lime,
      tag: 'Checking ourselves',
      title: flags.length ? `${flags.length} attack check${flags.length > 1 ? 's' : ''} raised a flag. Here is what we did.` : `All ${report.sanity.length} attack checks pass.`,
      body: flags.length ? flags.map((f) => `${f.id} (${f.name}): ${f.detail}`).join(' ') : 'The attacks break undefended models, get stronger with more steps, and show no sign of hidden weaknesses.',
    },
  ]

  const assumptions = [
    ['Changed numbers match real file edits', 'Medium', 'We assume each added part could be made into a working file edit. True for imports, text, sections and padding, but we did not build the files.'],
    ['The locked / attackable split is right', 'Medium', 'Taken from EMBER’s groups. If attackers can also cheaply change header or data-directory fields, the guarantee covers less.'],
    synthetic
      ? ['Synthetic files behave like real ones', 'High', 'The generator copies EMBER’s shape, not its real contents. The ranking may change on real data.']
      : ['Our sample stands for EMBER', 'Medium', `We used ${report.dataset.n_train.toLocaleString()} training and ${report.dataset.n_test.toLocaleString()} test files drawn at random from EMBER 2018, not all 800,000. Results on the full set may differ by a little.`],
    ...(synthetic ? [] : [['Our counting matches EMBER’s', 'Medium', 'We turned EMBER’s raw file descriptions into numbers ourselves, using plain counts so that adding a part can only raise a number. EMBER’s own code would give slightly different numbers.']]),
    ['Our attacks are strong enough', 'Medium', 'Checked by the attack checks. Stronger attacks could lower every number that has no guarantee.'],
    ['Test files are truly separate', 'Low', 'Files were split before any preparation, and scaling used training files only.'],
  ]

  const falsify = [
    'A working "added parts" edit that lowers ShieldNet’s score (would contradict the certificate).',
    synthetic ? 'The ranking reversing on real EMBER files with the same tests.' : 'The ranking reversing on the full EMBER set, or on newer malware than EMBER 2018.',
    'A stronger attack that pushes ShieldNet below the practice-only network on small nudges.',
    'ShieldNet failing R5: its result moving by more than 3 points between training runs.',
  ]

  return (
    <Page>
      <PageHeader
        eyebrow="Research notes"
        title={<>What we found, what we <Em>assumed,</Em> what would prove us wrong.</>}
        sub="Findings are written from the current results, so they change if the results change. Each assumption is rated by how much the conclusion would change if it were wrong."
      />

      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', borderTop: hair, borderLeft: hair }}>
        {findings.map((f, i) => (
          <Reveal key={f.tag} delay={i * 0.05} style={{ borderRight: hair, borderBottom: hair, background: Z.bg, padding: '28px 26px 30px' }}>
            <div style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.22em', textTransform: 'uppercase', color: f.tone, marginBottom: 20 }}>[ F{i + 1} · {f.tag} ]</div>
            <h3 className="h1" style={{ fontSize: 27, lineHeight: 1.1, marginBottom: 14, maxWidth: '24ch' }}>{f.title}</h3>
            <p style={bodyText}>{f.body}</p>
          </Reveal>
        ))}
      </div>

      <SectionTitle eyebrow="The attacker, precisely">Who the attacker is.</SectionTitle>
      <Reveal>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)', border: hair, background: Z.bg }}>
          {[
            ['What they want', 'A malware file that the detector labels as safe (its malware score drops below 0.5).'],
            [
              'What they can see',
              'Small nudges: either everything inside the model, or nothing (they build their attack on a separate model). Added parts: either everything inside the model, or only its final score plus what normal software usually contains.',
            ],
            [
              'What they can change',
              `Small nudges: every number may move up or down by up to the nudge size. Added parts: attackable numbers may only grow, locked numbers cannot change, at most ${report.protocol.k_headline} numbers are touched, and every value stays realistic.`,
            ],
          ].map(([t, d], i) => (
            <div key={t} style={{ padding: '24px 22px', borderRight: !isMobile && i < 2 ? hair : 'none', borderBottom: isMobile && i < 2 ? hair : 'none' }}>
              <div style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.24em', color: Z.limeVivid, marginBottom: 12 }}>[ {t.toUpperCase()} ]</div>
              <p style={bodyText}>{d}</p>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 16 }}>
          <Plain title="The guarantee, in plain words" visual={<ShieldRuleDiagram />}>
            If every connection from an attackable number to the score is positive, and every unit in between can only pass a value on or switch off, then making an
            attackable number bigger can never make the score smaller. So any file made by only adding parts scores at least as high as the original.{' '}
            <b>Malware that was caught stays caught</b>, against every attacker who can only add, including ones we never tried.
          </Plain>
        </div>
      </Reveal>

      <SectionTitle eyebrow="Assumptions register">What has to be true.</SectionTitle>
      <Reveal>
        <div style={{ border: hair, background: Z.bg }}>
          {assumptions.map(([a, risk, d], i) => (
            <div key={a} style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '300px 100px 1fr', gap: isMobile ? 6 : 0, padding: isMobile ? '16px 18px' : 0, borderBottom: i < assumptions.length - 1 ? `1px solid ${Z.borderSoft}` : 'none' }}>
              <span style={{ padding: isMobile ? 0 : '18px 20px', fontFamily: Z.fSerif, fontSize: 17 }}>{a}</span>
              <span style={{ padding: isMobile ? 0 : '20px 14px', fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase', color: risk === 'High' ? Z.red : risk === 'Medium' ? Z.orange : Z.lime }}>{risk} risk</span>
              <span style={{ padding: isMobile ? 0 : '18px 20px', ...bodyText }}>{d}</span>
            </div>
          ))}
        </div>
      </Reveal>

      <SectionTitle eyebrow="Falsification">What would prove us <Em>wrong.</Em></SectionTitle>
      <Reveal>
        <div style={{ border: hair, background: Z.bg }}>
          {falsify.map((t, i) => (
            <div key={t} style={{ display: 'grid', gridTemplateColumns: '56px 1fr', padding: '14px 0', borderBottom: i < falsify.length - 1 ? `1px solid ${Z.borderSoft}` : 'none' }}>
              <span style={{ paddingLeft: 20, fontFamily: Z.fSerif, fontStyle: 'italic', fontSize: 18, color: Z.red }}>{i + 1}</span>
              <span style={{ ...bodyText, paddingRight: 20 }}>{t}</span>
            </div>
          ))}
        </div>
      </Reveal>

      <SectionTitle eyebrow="Limitations">Where the evidence is thin.</SectionTitle>
      <Reveal>
        <div style={{ border: hair, background: Z.bg, padding: '6px 22px' }}>
          {[
            ...(synthetic
              ? [
                  ['Synthetic files', `${report.dataset.source}. Not real malware; real EMBER is used automatically when available.`],
                  ['An easy task', 'The synthetic files are easier to classify than real malware, so every model scores high on normal files.'],
                ]
              : [
                  ['A sample, not all of EMBER', `${report.dataset.sampling || 'A random sample of EMBER 2018'}. Training on all 800,000 files would likely raise every model's normal accuracy a little.`],
                  ['Numbers, not working files', 'Attacks change the numbers that describe a file. We did not build real modified programs and run them.'],
                ]),
            ['Trees only attacked from outside', 'Tree models cannot be attacked from the inside, so their small-nudge numbers are best-case.'],
            report.primary?.mlp?.cw
              ? ['The slowest attack only on neural models', `The Carlini & Wagner attack ran on ${report.primary.mlp.cw.n_files} files per neural model. It needs gradients, so tree models were not tested with it, and it was added after the rules were fixed, so it does not decide the winner.`]
              : ['The slowest attack is not in the batch test', 'The full Carlini & Wagner attack is too slow for 10 models × 6 sizes. A 100-step attack with restarts is the strong check instead.'],
            ['Locked parts have no guarantee', 'The guarantee covers added parts only. Changes to locked parts rely on practice during training, which comes with no guarantee.'],
            ['One split of the files', `${report.seeds.length} training run${report.seeds.length > 1 ? 's' : ''} on one split. We did not repeat with different splits.`],
          ].map(([t, d]) => (
            <div key={t} style={{ padding: '12px 0', borderBottom: `1px solid ${Z.borderSoft}` }}>
              <span style={{ fontFamily: Z.fSans, fontSize: 13, fontWeight: 500, color: Z.ink1 }}>{t}. </span>
              <span style={bodyText}>{d}</span>
            </div>
          ))}
        </div>
      </Reveal>

      <SectionTitle eyebrow="References">Built on published work.</SectionTitle>
      <Reveal>
        <div style={{ border: hair, background: Z.bg }}>
          {REFS.map(([a, t, v, use], i) => (
            <div key={t} style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '40px 1.4fr 1fr', gap: isMobile ? 4 : 0, padding: isMobile ? '14px 18px' : 0, borderBottom: i < REFS.length - 1 ? `1px solid ${Z.borderSoft}` : 'none' }}>
              <span style={{ padding: isMobile ? 0 : '14px 0 14px 18px', fontFamily: Z.fMono, fontSize: 11, color: Z.ink6 }}>[{i + 1}]</span>
              <span style={{ padding: isMobile ? 0 : '14px 16px' }}>
                <span style={{ fontFamily: Z.fSerif, fontSize: 15.5 }}>{t}</span>
                <span style={{ display: 'block', fontFamily: Z.fSans, fontSize: 11.5, color: Z.ink5, marginTop: 3 }}>
                  {a} · {v}
                </span>
              </span>
              <span style={{ padding: isMobile ? 0 : '14px 18px', fontFamily: Z.fSans, fontSize: 12, color: Z.ink4 }}>{use}</span>
            </div>
          ))}
        </div>
      </Reveal>

      <Reveal style={{ marginTop: 48, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Btn to="/comparison" primary>The evidence</Btn>
        <Btn to="/methodology">Protocol</Btn>
      </Reveal>
      <p style={{ marginTop: 20, fontFamily: Z.fSans, fontSize: 11, color: Z.ink6 }}>Best model under the pre-registered rule: {name(report, report.best_model)}.</p>
    </Page>
  )
}
