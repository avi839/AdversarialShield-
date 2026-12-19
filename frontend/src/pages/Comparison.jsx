import { Z, hair, useBreakpoint } from '../zk/tokens'
import { Btn, Em, PageHeader, Reveal } from '../zk/ui'
import { Page } from '../zk/layout'
import { KV, Note, SectionTitle } from '../zk/blocks'
import { ForestPlot, Heatmap, LineChart } from '../zk/charts'
import { AddDiagram, Glossary, NudgeDiagram, Plain, plainSig } from '../zk/explain'
import { ABLATIONS, MAIN, ORDER, headline, name, pct, pts, useReport } from '../zk/report'

const COLORS = {
  shieldnet: Z.lime,
  shieldnet_relaxed: '#8fcf2a',
  shieldnet_noat: '#5f8f1c',
  adv_mlp: '#7fd7ff',
  mlp: '#4f8fb0',
  mono_xgboost: '#d9b3ff',
  xgboost: Z.orange,
  lightgbm: '#ffd84a',
  random_forest: '#ff8fb8',
  logreg: '#9a9a9a',
}

// Models whose add-only robustness holds by construction
const CERTIFIED_BY_DESIGN = { mono_xgboost: 'XGBoost monotone_constraints (+1 on attackable features), by construction' }

export function ReportMissing({ error }) {
  return (
    <Page>
      <PageHeader eyebrow="No results yet" title={<>Run the <Em>evaluation</Em> first.</>} sub="This page only shows computed numbers. There is no placeholder data." />
      <div style={{ border: hair, padding: 24, fontFamily: Z.fMono, fontSize: 13, color: Z.lime, background: Z.bg }}>python scripts/evaluate_and_save.py</div>
      <p style={{ marginTop: 14, fontFamily: Z.fSans, fontSize: 12, color: Z.ink5 }}>It writes frontend/public/report.json. {error ? `(${error})` : ''}</p>
    </Page>
  )
}

export function Loading() {
  return (
    <Page>
      <div style={{ padding: '160px 0', textAlign: 'center', fontFamily: Z.fSerif, fontStyle: 'italic', fontSize: 24, color: Z.ink5 }}>Loading results…</div>
    </Page>
  )
}

function certified(report, k) {
  if (report.certificate?.[k]) return report.certificate[k].certified ? 'measured' : 'failed'
  if (CERTIFIED_BY_DESIGN[k]) return 'design'
  return 'none'
}

function Verdict({ report }) {
  const { isMobile } = useBreakpoint()
  const best = report.best_model
  const sn = headline(report, 'shieldnet')
  const ranked = [...MAIN].sort((a, b) => headline(report, b).t2 - headline(report, a).t2)
  const tieT2 = ranked.filter((k) => Math.abs(headline(report, k).t2 - sn.t2) < 1e-9 && k !== 'shieldnet')
  const certifiedKeys = MAIN.filter((k) => certified(report, k) !== 'none' && certified(report, k) !== 'failed')
  const bestCertT1 = [...certifiedKeys].sort((a, b) => headline(report, b).t1 - headline(report, a).t1)[0]
  const above95 = MAIN.filter((k) => certified(report, k) !== 'none' && headline(report, k).t1 >= 0.95)
  const unique = above95.length === 1 && above95[0] === 'shieldnet'

  const bh = best ? headline(report, best) : null
  const sigBest = best && best !== 'shieldnet' ? report.significance[best]?.t2_worst : null
  const tiedOnEveryFile = sigBest && sigBest.a_only + sigBest.b_only === 0
  const bestIsTree = best && !report.primary[best]?.t1_whitebox
  const th = report.prereg?.thresholds ?? { r1_acc: 0.9, r1_auc: 0.92, r4: 0.05 }
  const missed = MAIN.map((k) => {
    const h = headline(report, k)
    const why = []
    if (h.clean < th.r1_acc) why.push(`${pct(h.clean)} right on normal files`)
    if (h.auc < th.r1_auc) why.push(`ranking quality ${pct(h.auc)}`)
    if (h.fpr > th.r4) why.push(`${pct(h.fpr)} false alarms`)
    return [k, why]
  })
  const claims = [
    best == null
      ? {
          ok: false,
          text: `No model met the minimum bars (at least ${Math.round(th.r1_acc * 100)}% right on normal files, ranking quality at least ${Math.round(th.r1_auc * 100)}%, at most ${Math.round(th.r4 * 100)}% false alarms), so the rule names no winner. We report this instead of loosening the bars after seeing the results. ${missed
            .map(([k, w]) => `${name(report, k)}: ${w.join(', ') || 'met all three'}`)
            .join('; ')}.`,
        }
      : best === 'shieldnet'
      ? { ok: true, text: 'ShieldNet wins under the rule we wrote down before testing.' }
      : {
          ok: false,
          text: `The rule we wrote down before testing picks ${name(report, best)}, not ShieldNet. ${name(report, best)} caught ${pct(bh.t2)} of malware after ${sn.k} added parts; ShieldNet caught ${pct(sn.t2)}.${
            tiedOnEveryFile ? ` On the shared test files the two gave the same answer for every single attacked malware file, so this is a tie decided by rounding across runs.` : ''
          }`,
        },
    ...(best && best !== 'shieldnet' && bestIsTree
      ? [
          {
            ok: false,
            text: `${name(report, best)} is a tree model. Trees cannot be attacked from the inside, so it only faced the outside-view attacks. Its small-nudge score (${pct(bh.t1)}) is an upper bound, and its resistance to added parts has no guarantee behind it.`,
          },
        ]
      : []),
    {
      ok: true,
      text: `After ${sn.k} harmless-looking parts are added, ShieldNet still catches ${pct(sn.t2)} of malware${tieT2.length ? `, level with ${tieT2.map((k) => name(report, k)).join(' and ')}` : ''}. A plain neural network catches ${pct(headline(report, 'mlp').t2)}.`,
    },
    {
      ok: bestCertT1 === 'shieldnet',
      text: `Of the models that come with a no-lowering guarantee, ${name(report, bestCertT1)} resists small nudges best (${pct(headline(report, bestCertT1).t1)} still correct).`,
    },
    {
      ok: unique,
      text: unique
        ? 'ShieldNet is the only model that is both guaranteed against added parts and above 95% under the strongest small-nudge attack.'
        : `Models with a guarantee and at least 95% under small nudges: ${above95.map((k) => name(report, k)).join(', ') || 'none'}.`,
    },
  ]

  return (
    <Reveal>
      <div style={{ border: `1.5px solid ${Z.limeStrong}`, background: Z.bg }}>
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1.1fr 1fr' }}>
          <div style={{ padding: isMobile ? '26px 22px' : '36px 36px', borderRight: isMobile ? 'none' : hair, borderBottom: isMobile ? hair : 'none' }}>
            <div style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.24em', color: Z.lime }}>[ VERDICT · RULE FIXED BEFORE TESTING ]</div>
            <div style={{ marginTop: 22, fontFamily: Z.fSerif, fontSize: 'clamp(40px, 4.6vw, 68px)', lineHeight: 1, color: best === 'shieldnet' ? Z.lime : Z.ink1 }}>{name(report, best)}</div>
            <p style={{ marginTop: 18, fontFamily: Z.fSans, fontSize: 13, lineHeight: 1.65, color: Z.ink3, maxWidth: '52ch' }}>
              The rule: among models that are at least 90% right on normal files and flag at most 5% of clean files, pick the one that still catches the most malware
              after {report.protocol.k_headline} harmless parts are added. Ties go to whichever resists small nudges better.
            </p>
            <p style={{ marginTop: 12, fontFamily: Z.fSans, fontSize: 11, lineHeight: 1.6, color: Z.ink5 }}>
              The rule was written into the evaluation script before the full run and has not been changed since. Data: {report.dataset.source}, average of{' '}
              {report.seeds.length} training run{report.seeds.length > 1 ? 's' : ''}.
            </p>
          </div>
          <div style={{ padding: isMobile ? '22px' : '28px 32px', display: 'flex', flexDirection: 'column', gap: 14 }}>
            {claims.map((c, i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '22px 1fr', gap: 10 }}>
                <span style={{ fontFamily: Z.fMono, fontSize: 13, color: c.ok ? Z.lime : Z.orange }}>{c.ok ? '✓' : '!'}</span>
                <span style={{ fontFamily: Z.fSans, fontSize: 13, lineHeight: 1.6, color: Z.ink2 }}>{c.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Reveal>
  )
}

function TwoAttacks({ report }) {
  const { isMobile } = useBreakpoint()
  const pr = report.protocol
  return (
    <Reveal>
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 16 }}>
        <Plain title="Attack 1 · Small nudges" tone="red" visual={<NudgeDiagram />}>
          Every number describing the file is pushed up or down a little, in whatever direction confuses the model most. Headline size: <b>{pr.eps_headline}</b>,
          meaning each number moves by at most a tenth of its usual spread. A standard stress test, but stronger than a real attacker, who cannot lower some numbers
          without breaking the malware.
        </Plain>
        <Plain title="Attack 2 · Added parts" tone="red" visual={<AddDiagram />}>
          The attacker pads the malware with harmless-looking parts, such as common imports, ordinary text or extra bytes, until it looks safe. Headline: up to{' '}
          <b>{pr.k_headline} parts</b>. Locked groups (orange) cannot change, and nothing can be removed. This is how real malware authors evade detectors.
        </Plain>
      </div>
    </Reveal>
  )
}

function SameForEveryone({ report }) {
  const { isMobile } = useBreakpoint()
  const ds = report.dataset
  const pr = report.protocol
  const items = [
    ['Training files', `${ds.n_train.toLocaleString()}, the same for every model`],
    ['Check files', `${ds.n_val.toLocaleString()}, only used to decide when to stop training`],
    ['Test files', `${ds.n_test.toLocaleString()}, never seen during training`],
    ['Numbers per file', `${ds.n_features.toLocaleString()}: ${ds.n_attackable.toLocaleString()} an attacker can add to, ${ds.n_protected} locked`],
    ['Number scaling', 'Same for everyone: counts are squashed (log), then put on a common scale using training files only'],
    ['Malware threshold', 'Score above 0.5 means malware, for every model'],
    ['Training runs', `${report.seeds.length}, with random starts ${report.seeds.join(', ')}`],
    ['Small nudges tried', `sizes ${pr.eps_sweep.join(', ')}; headline size ${pr.eps_headline}; strongest attack uses ${pr.pgd_steps} steps`],
    ['Shared attack set', 'Built once on a separate model, then given unchanged to all 10 models'],
    ['Added parts tried', `${pr.k_sweep.join(', ')}; headline ${pr.k_headline}; on ${pr.n_attack_malware} malware files`],
    ['Outside-view attacker', `${pr.blackbox_candidates_per_step} tries per step for every model`],
    ['Realistic values only', pr.feature_box],
  ]
  return (
    <Reveal>
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', columnGap: 40, border: hair, background: Z.bg, padding: '10px 24px 18px' }}>
        {items.map(([k, v]) => (
          <KV key={k} k={k} v={v} />
        ))}
      </div>
    </Reveal>
  )
}

function MainTable({ report }) {
  const rows = ORDER.filter((k) => report.summary[k]).map((k) => {
    const h = headline(report, k)
    const c = certified(report, k)
    return {
      key: k,
      label: name(report, k),
      sub: report.models_info[k].role,
      highlight: k === 'shieldnet',
      values: {
        clean: h.clean,
        auc: h.auc,
        fpr: h.fpr,
        tpr1: h.tprAt1,
        t1x: h.t1Transfer,
        t1wb: h.t1WB,
        t1: h.t1,
        t2: h.t2,
        cert: c,
        lat: h.latency,
      },
    }
  })
  const e = report.protocol.eps_headline
  const kk = report.protocol.k_headline
  const cols = [
    { key: 'clean', label: 'Normal files', sub: 'share correct' },
    { key: 'auc', label: 'Ranking quality', sub: 'ROC-AUC' },
    { key: 'fpr', label: 'False alarms', sub: 'clean files flagged · lower is better', neutral: true, fmt: (v) => pct(v, 1) },
    { key: 'tpr1', label: 'Caught at 1% alarms', sub: 'if only 1 in 100 clean files may be flagged' },
    { key: 't1x', label: 'Nudges · shared set', sub: `size ${e} · same files for all` },
    { key: 't1wb', label: 'Nudges · inside view', sub: `size ${e} · neural models only` },
    { key: 't1', label: 'Nudges · worst case', sub: `size ${e} · every attack tried` },
    { key: 't2', label: 'Added parts', sub: `malware still caught · ${kk} parts` },
    {
      key: 'cert',
      label: 'Guarantee',
      sub: 'adding can never help',
      neutral: true,
      fmt: (v) => (v === 'measured' ? '✓ checked' : v === 'design' ? '✓ by design' : v === 'failed' ? '✗ broken' : '—'),
    },
    { key: 'lat', label: 'Speed', sub: 'ms to scan 1,000 files', neutral: true, fmt: (v) => (v == null ? '—' : v.toFixed(1)) },
  ]
  return <Heatmap rows={rows} cols={cols} />
}

export function SmallestChange({ report }) {
  const keys = ORDER.filter((k) => report.primary[k]?.cw)
  if (!keys.length) return null
  const radii = report.protocol.cw_radii || Object.keys(report.primary[keys[0]].cw.still_correct_at).map(Number)
  const n = report.primary[keys[0]].cw.n_files
  const rows = keys.map((k) => {
    const c = report.primary[k].cw
    const values = { flipped: c.share_flipped, med: c.median_change_to_flip }
    radii.forEach((r) => (values[`r${r}`] = c.still_correct_at[String(r)]))
    return { key: k, label: name(report, k), sub: report.models_info[k].role, highlight: k === 'shieldnet', values }
  })
  const cols = [
    { key: 'flipped', label: 'Could be fooled', sub: 'share of files the attack fooled at any size', neutral: true, fmt: (v) => pct(v, 1) },
    { key: 'med', label: 'Typical change needed', sub: 'median size, files it fooled · bigger is better', neutral: true, fmt: (v) => (v == null ? '—' : v.toFixed(2)) },
    ...radii.map((r) => ({ key: `r${r}`, label: `Correct at size ${r}`, sub: 'still right if the change is capped here' })),
  ]
  return (
    <Reveal>
      <Plain title="Attack 3 · Smallest change needed (Carlini & Wagner)" tone="red">
        Instead of a fixed nudge size, this attack searches, file by file, for the <b>smallest overall change</b> that makes the model give the wrong answer. Numbers
        may move up or down, so it is a stress test, not a realistic attacker. It ran on {n.toLocaleString()} random test files for each neural model. Trees were not
        tested because the attack needs the model's gradients. <b>Supplementary:</b> it was added after the rules were written down, so it does not decide the winner
        or the release gate.
      </Plain>
      <div style={{ marginTop: 16 }}>
        <Heatmap rows={rows} cols={cols} />
      </div>
      <p style={{ marginTop: 12, fontFamily: Z.fSans, fontSize: 11.5, lineHeight: 1.6, color: Z.ink5, maxWidth: 900 }}>
        Sizes are total distance in standard units (square root of the summed squared changes). "Could be fooled" counts files the model already got wrong. A file
        the search could not flip is not proof that it cannot be flipped: the search has a fixed number of steps, and constrained models such as ShieldNet are harder
        for it to search. Training run {report.seeds[0]} only.
      </p>
    </Reveal>
  )
}

function Curves({ report }) {
  const { isMobile } = useBreakpoint()
  const keys = MAIN.filter((k) => report.primary[k])
  const t1 = keys.map((k) => ({
    key: k,
    label: name(report, k),
    color: COLORS[k],
    bold: k === 'shieldnet',
    dashed: !report.primary[k].t1_whitebox,
    points: report.protocol.eps_sweep.map((e) => [e, report.primary[k].t1_worst[String(e)]]),
  }))
  const t2 = keys.map((k) => ({
    key: k,
    label: name(report, k),
    color: COLORS[k],
    bold: k === 'shieldnet',
    points: report.protocol.k_sweep.map((kk) => [kk, report.primary[k].t2_worst[String(kk)]]),
  }))
  return (
    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 16 }}>
      <Reveal style={{ border: hair, background: Z.bg, padding: '22px 22px 18px' }}>
        <div style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.22em', color: Z.ink5, marginBottom: 6 }}>[ ATTACK 1 · SMALL NUDGES ]</div>
        <div style={{ fontFamily: Z.fSerif, fontSize: 22, marginBottom: 14 }}>Share still correct as the nudges get bigger</div>
        <LineChart series={t1} xTicks={report.protocol.eps_sweep} xLabel="Nudge size (0 = no attack)" yLabel="Still correct" />
        <p style={{ marginTop: 12, fontFamily: Z.fSans, fontSize: 11.5, lineHeight: 1.6, color: Z.ink5 }}>
          A flat line high up is good. Dashed lines are tree models: they can only be attacked from the outside, so their real score may be lower.
        </p>
      </Reveal>
      <Reveal delay={0.08} style={{ border: hair, background: Z.bg, padding: '22px 22px 18px' }}>
        <div style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.22em', color: Z.ink5, marginBottom: 6 }}>[ ATTACK 2 · ADDED PARTS ]</div>
        <div style={{ fontFamily: Z.fSerif, fontSize: 22, marginBottom: 14 }}>Malware still caught as more parts are added</div>
        <LineChart series={t2} xTicks={report.protocol.k_sweep} xLabel="Harmless-looking parts added (0 = no attack)" yLabel="Still caught" />
        <p style={{ marginTop: 12, fontFamily: Z.fSans, fontSize: 11.5, lineHeight: 1.6, color: Z.ink5 }}>
          A malware file counts as caught only if both attackers failed on it. Lines that fall show models the attacker can fool by padding the file.
        </p>
      </Reveal>
    </div>
  )
}

function Forests({ report }) {
  const { isMobile } = useBreakpoint()
  const keys = MAIN.filter((k) => report.primary[k])
  const mk = (metric, ciKey) =>
    [...keys]
      .sort((a, b) => headline(report, b)[metric] - headline(report, a)[metric])
      .map((k) => ({ key: k, label: name(report, k), value: headline(report, k)[metric], ci: headline(report, k)[ciKey], color: k === 'shieldnet' ? Z.lime : Z.ink3 }))
  const th = report.prereg.thresholds
  return (
    <>
      <Reveal style={{ marginBottom: 16 }}>
        <Plain title="How to read these">
          The square is the result. The bar around it is the <b>likely range</b>: if we repeated the test on a fresh batch of files, the result would land inside
          the bar 95% of the time. If two bars overlap a lot, the two models may not really differ. The dashed line is the pass mark for the release gate.
        </Plain>
      </Reveal>
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 16 }}>
        <Reveal>
          <div style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.22em', color: Z.ink5, marginBottom: 10 }}>
            MALWARE STILL CAUGHT · {report.protocol.k_headline} PARTS ADDED · PASS MARK {Math.round(th.r3 * 100)}%
          </div>
          <ForestPlot rows={mk('t2', 't2CI')} threshold={th.r3} />
        </Reveal>
        <Reveal delay={0.08}>
          <div style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.22em', color: Z.ink5, marginBottom: 10 }}>
            STILL CORRECT · NUDGE SIZE {report.protocol.eps_headline} · PASS MARK {Math.round(th.r2 * 100)}%
          </div>
          <ForestPlot rows={mk('t1', 't1CI')} threshold={th.r2} />
        </Reveal>
      </div>
    </>
  )
}

function Significance({ report }) {
  const { isMobile } = useBreakpoint()
  const keys = ORDER.filter((k) => k !== 'shieldnet' && report.significance[k])
  const cell = (s) => {
    const r = plainSig(s)
    return (
      <div style={{ color: r.color }}>
        <div style={{ fontFamily: Z.fSans, fontSize: 11, letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: 600 }}>{r.word}</div>
        <div style={{ fontFamily: Z.fSans, fontSize: 11.5, marginTop: 5, color: Z.ink4, lineHeight: 1.5 }}>
          {s.a_only + s.b_only === 0 ? (
            'Both models gave the same answer on every file.'
          ) : (
            <>
              Only ShieldNet right: {s.a_only} files · only the other right: {s.b_only} files · chance it's luck: {r.luck}
            </>
          )}
        </div>
      </div>
    )
  }
  return (
    <Reveal>
      <div style={{ marginBottom: 16 }}>
        <Plain title="How this test works">
          Both models look at the exact same test files. We ignore the files they both get right or both get wrong, and count only where they disagree. If ShieldNet
          is right on many more of those, the difference is real. "Chance it's luck" is how often a gap this size would appear between two equally good models;
          under 5% counts as a real difference.
        </Plain>
      </div>
      <div style={{ border: hair, background: Z.bg, overflowX: 'auto' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '200px repeat(3, minmax(200px, 1fr))', minWidth: 800 }}>
          {['ShieldNet vs', 'Normal files', `Small nudges, size ${report.protocol.eps_headline}`, `Added parts, ${report.protocol.k_headline}`].map((h, i) => (
            <div key={h} style={{ padding: '12px 16px', borderBottom: hair, borderRight: i < 3 ? hair : 'none', fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: Z.ink5 }}>
              {h}
            </div>
          ))}
          {keys.map((k, ri) => {
            const s = report.significance[k]
            const b = ri < keys.length - 1 ? `1px solid ${Z.borderSoft}` : 'none'
            return (
              <div key={k} style={{ display: 'contents' }}>
                <div style={{ padding: '14px 16px', borderRight: hair, borderBottom: b, fontFamily: Z.fSerif, fontSize: 16 }}>{name(report, k)}</div>
                {[s.clean, s.t1_worst, s.t2_worst].map((x, i) => (
                  <div key={i} style={{ padding: '14px 16px', borderRight: i < 2 ? `1px solid ${Z.borderSoft}` : 'none', borderBottom: b }}>
                    {cell(x)}
                  </div>
                ))}
              </div>
            )
          })}
        </div>
      </div>
      <p style={{ marginTop: 12, fontFamily: Z.fSans, fontSize: 11.5, lineHeight: 1.6, color: Z.ink5, maxWidth: isMobile ? 'none' : 820 }}>
        Statisticians call this an exact McNemar test. Training run with random start {report.seeds[0]}.
      </p>
    </Reveal>
  )
}

function Ablation({ report }) {
  const { isMobile } = useBreakpoint()
  const rows = ABLATIONS.filter((k) => report.summary[k])
  const base = headline(report, 'shieldnet')
  return (
    <Reveal>
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(3, 1fr)', borderTop: hair, borderLeft: hair }}>
        {rows.map((k) => {
          const h = headline(report, k)
          const c = report.certificate[k]
          return (
            <div key={k} style={{ borderRight: hair, borderBottom: hair, padding: '24px 22px 26px', background: k === 'shieldnet' ? Z.limeDim : Z.bg }}>
              <div style={{ fontFamily: Z.fSerif, fontSize: 24, color: k === 'shieldnet' ? Z.lime : Z.ink1 }}>{name(report, k)}</div>
              <div style={{ marginTop: 6, fontFamily: Z.fSans, fontSize: 11.5, lineHeight: 1.5, color: Z.ink4, minHeight: 36 }}>{report.models_info[k].defense}</div>
              <div style={{ marginTop: 16 }}>
                <KV k="Normal files correct" v={`${pct(h.clean)}${k !== 'shieldnet' ? `  (${pts(h.clean - base.clean)})` : ''}`} />
                <KV k={`Small nudges, size ${report.protocol.eps_headline}`} v={`${pct(h.t1)}${k !== 'shieldnet' ? `  (${pts(h.t1 - base.t1)})` : ''}`} accent={k === 'shieldnet'} />
                <KV k={`Added parts, ${report.protocol.k_headline}`} v={`${pct(h.t2)}${k !== 'shieldnet' ? `  (${pts(h.t2 - base.t2)})` : ''}`} accent={k === 'shieldnet'} />
                <KV k="No-lowering guarantee" v={c ? (c.certified ? '✓ holds' : '✗ broken') : '—'} />
              </div>
            </div>
          )
        })}
      </div>
      <Note>
        Taking out practice-against-attacks (ShieldNet − AT) shows what that training adds against small nudges. Allowing negative connections (relaxed) shows
        what the positive-only rule is worth: with it removed, the guarantee breaks even though this particular attack still failed. That difference is the point
        of a guarantee: it covers attackers we did not try.
      </Note>
    </Reveal>
  )
}

function Sanity({ report }) {
  return (
    <Reveal>
      <div style={{ border: hair, background: Z.bg }}>
        {[...report.sanity].sort((a, b) => a.id.localeCompare(b.id)).map((s, i) => (
          <div key={s.id} style={{ display: 'grid', gridTemplateColumns: '64px 1fr 96px', alignItems: 'start', borderBottom: i < report.sanity.length - 1 ? `1px solid ${Z.borderSoft}` : 'none' }}>
            <div style={{ padding: '16px 18px', fontFamily: Z.fSerif, fontStyle: 'italic', fontSize: 20, color: Z.limeVivid }}>{s.id}</div>
            <div style={{ padding: '16px 0' }}>
              <div style={{ fontFamily: Z.fSerif, fontSize: 17 }}>{s.name}</div>
              <div style={{ marginTop: 4, fontFamily: Z.fSans, fontSize: 12, lineHeight: 1.55, color: Z.ink4 }}>{s.detail}</div>
            </div>
            <div style={{ padding: '16px 18px', textAlign: 'right' }}>
              <span style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.18em', fontWeight: 600, padding: '5px 9px', color: Z.bg, background: s.passed ? Z.lime : Z.orange }}>
                {s.passed ? 'PASS' : 'FLAG'}
              </span>
            </div>
          </div>
        ))}
      </div>
      <p style={{ marginTop: 12, fontFamily: Z.fSans, fontSize: 11.5, lineHeight: 1.6, color: Z.ink5, maxWidth: 820 }}>
        A weak or broken attack can make any model look safe. These checks, from Carlini et al., "On Evaluating Adversarial Robustness" (2019), test the attacker
        itself. A flag is shown, not hidden: it says which number to trust less and what we did about it.
      </p>
    </Reveal>
  )
}

function Seeds({ report }) {
  const keys = ORDER.filter((k) => report.summary[k])
  const n = report.seeds.length
  const f = (s) => (s ? `${(s.mean * 100).toFixed(1)}${n > 1 ? ` ± ${(s.std * 100).toFixed(1)}` : ''}` : '—')
  return (
    <Reveal>
      <div style={{ border: hair, background: Z.bg, overflowX: 'auto' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '200px repeat(4, minmax(130px, 1fr))', minWidth: 720 }}>
          {['Model', 'Normal files %', 'Small nudges %', 'Added parts %', 'False alarms %'].map((h, i) => (
            <div key={h} style={{ padding: '12px 16px', borderBottom: hair, borderRight: i < 4 ? hair : 'none', fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: Z.ink5 }}>
              {h}
            </div>
          ))}
          {keys.map((k, ri) => {
            const s = report.summary[k]
            const b = ri < keys.length - 1 ? `1px solid ${Z.borderSoft}` : 'none'
            return (
              <div key={k} style={{ display: 'contents' }}>
                <div style={{ padding: '12px 16px', borderRight: hair, borderBottom: b, fontFamily: Z.fSerif, fontSize: 15, color: k === 'shieldnet' ? Z.lime : Z.ink1 }}>{name(report, k)}</div>
                {[s.clean_accuracy, s.t1_worst_head, s.t2_worst_head, s.fpr].map((x, i) => (
                  <div key={i} style={{ padding: '12px 16px', borderRight: i < 3 ? `1px solid ${Z.borderSoft}` : 'none', borderBottom: b, fontFamily: Z.fMono, fontSize: 12.5, color: Z.ink2 }}>
                    {f(x)}
                  </div>
                ))}
              </div>
            )
          })}
        </div>
      </div>
      <p style={{ marginTop: 12, fontFamily: Z.fSans, fontSize: 11.5, lineHeight: 1.6, color: Z.ink5 }}>
        Average over {n} training run{n > 1 ? 's' : ''}; "± 1.0" means a typical run landed about 1 point above or below the average. The files are the same in every
        run; only the random starting point of training and of the attacks changes. A big ± means a model is unreliable even if its average looks good.
      </p>
    </Reveal>
  )
}

function Params({ report }) {
  const { isMobile, isTablet } = useBreakpoint()
  const keys = ORDER.filter((k) => report.config[k])
  return (
    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : isTablet ? '1fr 1fr' : 'repeat(3, 1fr)', gap: 16 }}>
      {keys.map((k, i) => {
        const c = report.config[k]
        const p = report.primary[k]
        return (
          <Reveal key={k} delay={(i % 3) * 0.05} style={{ border: `1.5px solid ${k === 'shieldnet' ? Z.limeStrong : Z.border}`, background: Z.bg, padding: '22px 22px 20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontFamily: Z.fSerif, fontSize: 22, color: k === 'shieldnet' ? Z.lime : Z.ink1 }}>{name(report, k)}</span>
              <span style={{ fontFamily: Z.fSans, fontSize: 9, letterSpacing: '0.2em', textTransform: 'uppercase', color: Z.ink5 }}>{report.models_info[k].role}</span>
            </div>
            <div style={{ marginTop: 4, fontFamily: Z.fSans, fontSize: 11, color: Z.ink5 }}>{report.models_info[k].family}</div>
            <div style={{ marginTop: 12 }}>
              {Object.entries(c).map(([a, b]) => (
                <KV key={a} k={a.replace(/_/g, ' ')} v={String(b)} />
              ))}
              {p.n_params != null && <KV k="parameters" v={p.n_params.toLocaleString()} />}
              <KV k="model size" v={`${Math.round(p.size_kb).toLocaleString()} KB`} />
            </div>
          </Reveal>
        )
      })}
    </div>
  )
}

export default function Comparison() {
  const { report, error, loading } = useReport()
  if (loading) return <Loading />
  if (!report) return <ReportMissing error={error} />

  return (
    <Page>
      <PageHeader
        eyebrow="Full comparison"
        title={<>Ten detectors. <Em>Same test.</Em> Every number shown.</>}
        sub="How the comparison was run, what each model scored, how confident we can be, and where the evidence is weaker than it looks. Generated from results/report.json."
      />
      {!report.dataset.synthetic && (
        <Reveal style={{ marginBottom: 20 }}>
          <Note>
            Real Windows programs from {report.dataset.release || 'EMBER 2018'}. {report.dataset.sampling}. {report.dataset.time_split ? `Time order kept: ${report.dataset.time_split}, so models are tested on files newer than any they trained on.` : ''}
          </Note>
        </Reveal>
      )}
      {report.dataset.synthetic && (
        <Reveal style={{ marginBottom: 20 }}>
          <Note tone="red">
            These results use synthetic files shaped like the EMBER malware dataset ({report.dataset.n_features.toLocaleString()} numbers per file, in EMBER's nine
            groups), not real malware. They show how the models compare under the same controlled attacks. They are not a claim about how much real malware any model
            catches. The real EMBER dataset is used automatically when it is placed in data/ember2018.
          </Note>
        </Reveal>
      )}

      <Verdict report={report} />

      <SectionTitle eyebrow="00 · The two attacks">What every model had to <Em>survive.</Em></SectionTitle>
      <TwoAttacks report={report} />

      <SectionTitle eyebrow="01 · Same conditions">Everyone faced the <Em>same</Em> test.</SectionTitle>
      <SameForEveryone report={report} />

      <SectionTitle eyebrow="02 · All results">The full <Em>scoreboard.</Em></SectionTitle>
      <Reveal>
        <MainTable report={report} />
        <p style={{ marginTop: 12, fontFamily: Z.fSans, fontSize: 11.5, lineHeight: 1.6, color: Z.ink5, maxWidth: 900 }}>
          Training run {report.seeds[0]}. Green is 80% or more, orange 60–80%, red under 60%. "Worst case" counts a file as correct only if it survived every attack
          tried on that model. Tree models cannot be attacked from the inside, so their nudge scores face a weaker attacker.
        </p>
      </Reveal>

      <SectionTitle eyebrow="03 · Under pressure">How fast each model <Em>breaks.</Em></SectionTitle>
      <Curves report={report} />

      {Object.values(report.primary).some((p) => p.cw) && (
        <>
          <SectionTitle eyebrow="04 · Extra stress test">The smallest change that <Em>fools it.</Em></SectionTitle>
          <SmallestChange report={report} />
        </>
      )}

      <SectionTitle eyebrow="05 · Uncertainty">How sure are we?</SectionTitle>
      <Forests report={report} />

      <SectionTitle eyebrow="06 · Real or luck?">Is the difference <Em>real?</Em></SectionTitle>
      <Significance report={report} />

      <SectionTitle eyebrow="07 · Remove one part">Which part of ShieldNet <Em>does the work?</Em></SectionTitle>
      <Ablation report={report} />

      <SectionTitle eyebrow="08 · Checking the attacker">Could the attack be <Em>broken?</Em></SectionTitle>
      <Sanity report={report} />

      <SectionTitle eyebrow="09 · Repeat runs">Does it hold if we <Em>train again?</Em></SectionTitle>
      <Seeds report={report} />

      <SectionTitle eyebrow="10 · Settings">Every model's <Em>settings.</Em></SectionTitle>
      <Params report={report} />

      <SectionTitle eyebrow="11 · Glossary">Every term, <Em>in plain words.</Em></SectionTitle>
      <Reveal>
        <Glossary />
      </Reveal>

      <Reveal style={{ marginTop: 56, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Btn to="/methodology" primary>Read the protocol</Btn>
        <Btn to="/research">Assumptions & references</Btn>
        <Btn href="/report.json">Download raw results</Btn>
      </Reveal>
    </Page>
  )
}
