import { Z, hair, useBreakpoint } from '../zk/tokens'
import { Btn, Em, PageHeader, Reveal } from '../zk/ui'
import { Page } from '../zk/layout'
import { Accordion, KV, Note, bodyText } from '../zk/blocks'
import { AddDiagram, Glossary, NudgeDiagram } from '../zk/explain'
import { useReport } from '../zk/report'
import { Loading, ReportMissing } from './Comparison'

function Cols({ children }) {
  const { isMobile } = useBreakpoint()
  return <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: isMobile ? 0 : 40 }}>{children}</div>
}
const H4 = ({ children }) => <div style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.22em', textTransform: 'uppercase', color: Z.ink5, margin: '22px 0 6px' }}>{children}</div>
const Cmd = ({ children }) => (
  <div style={{ fontFamily: Z.fMono, fontSize: 12.5, color: Z.lime, background: Z.limeSoft, border: `1px solid ${Z.limeMid}`, padding: '12px 14px', overflowX: 'auto', whiteSpace: 'nowrap' }}>{children}</div>
)

const GEN_LABELS = {
  families_per_class: ['Families per class', (v) => `${v} kinds of malware and ${v} kinds of clean software`],
  features_per_prototype: ['Typical numbers per family', (v) => `each family has ${v} numbers that stand out`],
  malicious_evidence_protected_share: ['Malware clues in locked numbers', (v) => `${Math.round(v * 100)}% (the rest can be added to)`],
  benign_evidence_attackable_share: ['Clean-software clues an attacker can copy', (v) => `${Math.round(v * 100)}%`],
  prototype_strength_gamma: ['How strong a family pattern is', (v) => `random, shape ${v[0]}, scale ${v[1]}`],
  mimicry_malware_share: ['Malware built to look clean', (v) => `${Math.round(v * 100)}% of malware`],
  label_noise: ['Deliberately wrong labels', (v) => `${Math.round(v * 100)}% of files`],
  background_density: ['Numbers that are non-zero by chance', (v) => `${Math.round(v * 100)}%`],
}

export default function Methodology() {
  const { report, error, loading } = useReport()
  if (loading) return <Loading />
  if (!report) return <ReportMissing error={error} />
  const ds = report.dataset
  const pr = report.protocol
  const pre = report.prereg
  const env = report.environment
  const th = pre.thresholds

  return (
    <Page max={1144}>
      <PageHeader
        eyebrow="How it was tested"
        title={<>Methodology, <Em>in plain words.</Em></>}
        sub="Everything needed to repeat or challenge the results. Every value below is read from the same results file the charts use."
      />
      <Reveal>
        <div style={{ borderTop: hair, borderLeft: hair, borderRight: hair }}>
          <Accordion tag="01 · Rules first" title="Decided before seeing any results" defaultOpen>
            <p style={bodyText}>
              What we measure, the pass marks, and how the winner is picked were written into the evaluation script before the full run. They were not adjusted after
              seeing results. If they had been, the change would be visible in the file history.
            </p>
            <Cols>
              <div>
                <H4>What we measure</H4>
                <KV k="Normal files" v={pre.headline.clean} />
                <KV k="Small nudges" v={pre.headline.t1} />
                <KV k="Added parts" v={pre.headline.t2} accent />
              </div>
              <div>
                <H4>Release gate</H4>
                {Object.entries(pre.gate).map(([k, v]) => (
                  <KV key={k} k={`${k} · ${v.name}`} v={v.rule} />
                ))}
              </div>
            </Cols>
            <Note>
              How the winner is picked: among models that are at least {Math.round(th.r1_acc * 100)}% right on normal files and flag at most {Math.round(th.r4 * 100)}% of
              clean files, the one that still catches the most malware after {pr.k_headline} added parts wins. Ties go to the one that resists small nudges better.
            </Note>
          </Accordion>

          <Accordion tag="02 · Files" title="What the models were trained and tested on">
            <Cols>
              <div>
                <KV k="Source" v={ds.source} accent />
                <KV k="Training files" v={ds.n_train.toLocaleString()} />
                <KV k="Check files" v={`${ds.n_val.toLocaleString()} (only to decide when to stop training)`} />
                <KV k="Test files" v={`${ds.n_test.toLocaleString()} (never seen during training)`} />
                <KV k="Share of test files that are malware" v={`${(ds.malware_share_test * 100).toFixed(1)}%`} />
                <KV k="Numbers per file" v={`${ds.n_features.toLocaleString()}: ${ds.n_attackable.toLocaleString()} can be added to, ${ds.n_protected} locked`} />
                <KV k="Preparing the numbers" v="Counts are squashed so huge values do not dominate (log), then put on a common scale using the training files only" />
              </div>
              <div>
                <H4>The nine groups of numbers (same layout as EMBER)</H4>
                {ds.groups.map((g) => (
                  <KV key={g.name} k={g.name.replace(/_/g, ' ')} v={`${g.size} · ${g.attackable ? 'can be added to' : 'locked'}`} accent={!g.attackable} />
                ))}
              </div>
            </Cols>
            {!ds.synthetic && (
              <>
                <H4>Where the real files come from</H4>
                {ds.release && <KV k="Dataset" v={ds.release} accent />}
                {ds.sampling && <KV k="How files were picked" v={ds.sampling} />}
                {ds.time_split && <KV k="Time order" v={`${ds.time_split}. Test files are newer, as in real use.`} />}
                {ds.vectorizer && <KV k="Turning files into numbers" v={ds.vectorizer} />}
                {ds.locked_inside_attackable_groups && <KV k="Also locked" v={ds.locked_inside_attackable_groups} />}
              </>
            )}
            {ds.synthetic && (
              <>
                <H4>How the synthetic files were generated</H4>
                <Cols>
                  <div>
                    {Object.entries(ds.generator)
                      .slice(0, 4)
                      .map(([k, v]) => (
                        <KV key={k} k={GEN_LABELS[k]?.[0] ?? k} v={GEN_LABELS[k] ? GEN_LABELS[k][1](v) : String(v)} />
                      ))}
                  </div>
                  <div>
                    {Object.entries(ds.generator)
                      .slice(4)
                      .map(([k, v]) => (
                        <KV key={k} k={GEN_LABELS[k]?.[0] ?? k} v={GEN_LABELS[k] ? GEN_LABELS[k][1](v) : String(v)} />
                      ))}
                  </div>
                </Cols>
                <Note tone="red">
                  These are made-up files, not real malware. They copy EMBER's shape: the same nine groups, mostly zeros, and a few very large counts. Malware clues sit
                  partly in locked numbers and partly in numbers an attacker can add to. Clean-software clues are mostly in numbers an attacker can add to, which is what
                  lets an attacker dress malware up as clean software. Use them to compare models, not to predict how much real malware a model would catch.
                </Note>
              </>
            )}
          </Accordion>

          <Accordion tag="03 · Attack 1" title="Small nudges">
            <div style={{ marginBottom: 14 }}>
              <NudgeDiagram />
            </div>
            <p style={bodyText}>{pr.t1}.</p>
            <div style={{ marginTop: 16 }}>
              <KV k="Nudge sizes tried" v={pr.eps_sweep.join(', ')} />
              <KV k="Headline nudge size" v={pr.eps_headline} accent />
              <KV k="What a nudge size means" v={pr.units ?? 'Each number moves by at most this fraction of how much it usually varies between files'} />
              <KV k="Strongest attack" v={`${pr.pgd_steps} small steps, each re-aimed at the most confusing direction`} />
              <KV k="Realistic values only" v={pr.feature_box} />
            </div>
          </Accordion>

          <Accordion tag="04 · Attack 2" title="Added parts">
            <div style={{ marginBottom: 14 }}>
              <AddDiagram />
            </div>
            <p style={bodyText}>{pr.t2}.</p>
            <div style={{ marginTop: 16 }}>
              <KV k="Parts tried" v={pr.k_sweep.join(', ')} />
              <KV k="Headline" v={`${pr.k_headline} parts`} accent />
              <KV k="Malware files attacked" v={pr.n_attack_malware} />
              <KV k="Outside-view attacker's tries per step" v={pr.blackbox_candidates_per_step} />
            </div>
          </Accordion>

          {pr.cw && (
            <Accordion tag="Extra · Attack 3" title="Smallest change needed (Carlini & Wagner)">
              <p style={bodyText}>{pr.cw}.</p>
              <div style={{ marginTop: 16 }}>
                <KV k="Change caps reported" v={(pr.cw_radii || []).join(', ')} />
                <KV k="How the search works" v="Each file gets its own search: try a trade-off between 'small change' and 'wrong answer', then halve the gap until the smallest working change is found" />
                <KV k="Counts toward the winner?" v="No. Added after the rules were fixed, so it is reported but does not decide anything" accent />
              </div>
            </Accordion>
          )}

          <Accordion tag="05 · Training" title="How every model was trained">
            <p style={bodyText}>
              Neural models learn in small batches of 256 files, at a standard learning speed, and stop early once they stop improving on the check files. Models
              that "practise against attacks" are shown files nudged by up to {pr.eps_train} during training: half of each batch's lesson comes from normal files and
              half from nudged ones. Every model's exact settings, size and speed are on the comparison page.
            </p>
          </Accordion>

          <Accordion tag="06 · Confidence" title="How sure we are">
            <p style={bodyText}>{pr.statistics}.</p>
            <Note>
              Likely ranges cover the luck of which test files we happened to use. The ± spread covers the luck of training.{' '}
              {ds.synthetic ? 'Neither covers the gap between synthetic and real files.' : 'Neither covers malware that is newer or different from EMBER 2018.'}
            </Note>
          </Accordion>

          <Accordion tag="07 · Repeat it" title="Run it yourself">
            <Cols>
              <div>
                <KV k="Training runs (random starts)" v={report.seeds.join(', ')} accent />
                <KV k="Time taken" v={`${Math.round(report.runtime_seconds / 60)} minutes on ${env.cpu_threads} CPU threads`} />
                <KV k="Results written" v={new Date(report.generated_at).toLocaleString()} />
              </div>
              <div>
                <KV k="Python" v={env.python} />
                <KV k="PyTorch · NumPy" v={`${env.torch} · ${env.numpy}`} />
                <KV k="XGBoost · LightGBM" v={`${env.xgboost} · ${env.lightgbm}`} />
              </div>
            </Cols>
            <div style={{ marginTop: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Cmd>python scripts/evaluate_and_save.py --seeds 3</Cmd>
              <Cmd>python scripts/evaluate_and_save.py --quick   # 5-minute test run, does not replace published results</Cmd>
            </div>
            <H4>Last lines of the run log</H4>
            <pre style={{ margin: 0, padding: '14px 16px', border: hair, background: '#030303', fontFamily: Z.fMono, fontSize: 11, lineHeight: 1.6, color: Z.ink3, overflowX: 'auto', maxHeight: 340 }}>
              {report.log.slice(-22).join('\n')}
            </pre>
          </Accordion>

          <Accordion tag="08 · Glossary" title="Every term, in plain words">
            <Glossary />
          </Accordion>
        </div>
      </Reveal>
      <Reveal style={{ marginTop: 48, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Btn to="/comparison" primary>See the results</Btn>
        <Btn href="/report.json">Download raw results</Btn>
      </Reveal>
    </Page>
  )
}
