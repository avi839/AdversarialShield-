import { Z, hair, useBreakpoint } from './tokens'

/**
 * Plain-language explainers and small diagrams, used instead of formulas.
 */

// Words used everywhere for the two attacks and their budgets
export const T1_NAME = 'Small nudges'
export const T2_NAME = 'Added parts'
export const nudge = (v) => `nudge size ${v}`
export const parts = (k) => `${k} part${Number(k) === 1 ? '' : 's'} added`

/** "What it means" box: a short plain sentence, optional visual underneath. */
export function Plain({ title, children, visual, tone = 'lime' }) {
  const c = tone === 'red' ? Z.red : Z.lime
  return (
    <div style={{ border: `1px solid ${tone === 'red' ? 'rgba(255,122,92,0.35)' : Z.limeMid}`, background: tone === 'red' ? 'rgba(255,122,92,0.04)' : Z.limeDim }}>
      <div style={{ padding: '14px 16px' }}>
        {title && <div style={{ fontFamily: Z.fSans, fontSize: 9.5, letterSpacing: '0.22em', textTransform: 'uppercase', color: c, marginBottom: 8 }}>{title}</div>}
        <div style={{ fontFamily: Z.fSans, fontSize: 13.5, lineHeight: 1.6, color: Z.ink1 }}>{children}</div>
      </div>
      {visual && <div style={{ borderTop: `1px solid ${Z.borderSoft}`, padding: '14px 16px', background: '#030303' }}>{visual}</div>}
    </div>
  )
}

// Fixed pseudo-random bar heights so the diagrams are stable between renders
const BASE = [0.55, 0.3, 0.72, 0.2, 0.45, 0.62, 0.38, 0.8, 0.26, 0.5, 0.66, 0.34]
const PROTECTED = new Set([3, 8])

function Bars({ mode }) {
  // mode: 'nudge' (every bar may move a little up or down) | 'add' (some bars grow; protected ones locked)
  const W = 300
  const H = 110
  const n = BASE.length
  const bw = W / n
  const added = new Set([1, 5, 9])
  return (
    <svg viewBox={`0 0 ${W} ${H + 24}`} style={{ width: '100%', maxWidth: 420, display: 'block' }} aria-hidden="true">
      <line x1="0" x2={W} y1={H} y2={H} stroke={Z.ink8} />
      {BASE.map((h, i) => {
        const x = i * bw + bw * 0.18
        const w = bw * 0.64
        const y = H - h * (H - 14)
        const prot = mode === 'add' && PROTECTED.has(i)
        const nudgeUp = (i * 7) % 3 === 0
        const grow = mode === 'add' && added.has(i)
        const newY = mode === 'nudge' ? y + (nudgeUp ? -8 : 8) : grow ? y - 28 : y
        return (
          <g key={i}>
            <rect x={x} y={y} width={w} height={H - y} fill={prot ? 'rgba(255,169,74,0.55)' : 'rgba(255,255,255,0.22)'} />
            {mode === 'nudge' && (
              <>
                <rect x={x} y={Math.min(y, newY)} width={w} height={Math.abs(newY - y)} fill={nudgeUp ? 'rgba(255,122,92,0.7)' : 'rgba(255,122,92,0.25)'} />
                <text x={x + w / 2} y={Math.min(y, newY) - 3} textAnchor="middle" fill={Z.red} fontSize="9" fontFamily={Z.fMono}>
                  {nudgeUp ? '↑' : '↓'}
                </text>
              </>
            )}
            {grow && (
              <>
                <rect x={x} y={newY} width={w} height={y - newY} fill={Z.red} />
                <text x={x + w / 2} y={newY - 3} textAnchor="middle" fill={Z.red} fontSize="10" fontFamily={Z.fMono}>
                  +
                </text>
              </>
            )}
            {prot && (
              <text x={x + w / 2} y={y - 4} textAnchor="middle" fill={Z.orange} fontSize="9" fontFamily={Z.fMono}>
                🔒
              </text>
            )}
          </g>
        )
      })}
      <text x="0" y={H + 17} fill={Z.ink5} fontSize="9" fontFamily={Z.fSans} letterSpacing="1.5">
        {mode === 'nudge' ? 'EVERY NUMBER MAY MOVE A LITTLE, UP OR DOWN' : 'SOME NUMBERS GROW · ORANGE ONES ARE LOCKED · NOTHING SHRINKS'}
      </text>
    </svg>
  )
}

export function NudgeDiagram() {
  return <Bars mode="nudge" />
}

export function AddDiagram() {
  return <Bars mode="add" />
}

/** ShieldNet's rule as a picture: add → score goes up or stays, never down. */
export function ShieldRuleDiagram() {
  const { isMobile } = useBreakpoint()
  const step = (title, body, c) => (
    <div style={{ border: hair, background: Z.bg, padding: '12px 14px', flex: 1 }}>
      <div style={{ fontFamily: Z.fSans, fontSize: 9.5, letterSpacing: '0.2em', textTransform: 'uppercase', color: c }}>{title}</div>
      <div style={{ marginTop: 6, fontFamily: Z.fSans, fontSize: 12.5, lineHeight: 1.5, color: Z.ink2 }}>{body}</div>
    </div>
  )
  const arrow = <div style={{ alignSelf: 'center', color: Z.ink5, fontFamily: Z.fMono, padding: '0 8px' }}>{isMobile ? '↓' : '→'}</div>
  return (
    <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: isMobile ? 6 : 0, alignItems: 'stretch' }}>
      {step('Attacker adds a part', 'e.g. an extra import, harmless text, padding bytes', Z.red)}
      {arrow}
      {step('Every connection it passes is positive', 'positive in, positive out: nothing on the way can turn it negative', Z.ink1)}
      {arrow}
      {step('Malware score goes up or stays', 'it can never go down, so caught malware stays caught', Z.lime)}
    </div>
  )
}

/** Glossary table of the terms that appear on the site. */
export const GLOSSARY = [
  ['Clean accuracy', 'Share of normal, un-attacked files the model labels correctly.'],
  ['Small nudges', 'An attack that moves every number describing a file up or down by a small amount. A standard stress test.'],
  ['Nudge size', 'How far each number may move. 0.1 means one tenth of how much that number usually varies between files.'],
  ['Added parts', 'The realistic attack: the attacker adds harmless-looking parts to the malware (imports, text, padding). Nothing can be removed, or the malware would stop working.'],
  ['Parts added', 'How many harmless-looking parts the attacker may add.'],
  ['Caught after attack', 'Share of malware still labelled as malware after the attack.'],
  ['Ranking quality (ROC-AUC)', 'How well the model ranks malware above clean files. 100% is perfect, 50% is guessing.'],
  ['False alarms', 'Share of clean files wrongly flagged as malware.'],
  ['Caught at 1% false alarms', 'Share of malware caught if the alarm threshold is set so only 1 in 100 clean files is flagged.'],
  ['Likely range', 'If we repeated the test on new files, the result would land in this range 95% of the time.'],
  ['Chance it’s luck', 'How likely a difference this big would appear between two equally good models. Below 5% counts as a real difference.'],
  ['± spread', 'How much the result changed across three training runs with different random starts.'],
  ['Inside view / outside view', 'Inside view: the attacker can see how the model works. Outside view: the attacker only sees its final score.'],
  ['Shared attack set', 'Attacked files built once on a separate model, then given to every model. The fairest like-for-like test.'],
  ['Remove-one-part test', 'Train ShieldNet with one ingredient taken out, to see what that ingredient contributes.'],
  ['Smallest change (Carlini & Wagner)', 'An attack that searches each file for the smallest total change that makes the model wrong. A bigger typical change means a harder model to fool.'],
]

export function Glossary() {
  const { isMobile } = useBreakpoint()
  return (
    <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', border: hair, background: Z.bg }}>
      {GLOSSARY.map(([t, d], i) => (
        <div key={t} style={{ padding: '14px 18px', borderBottom: `1px solid ${Z.borderSoft}`, borderRight: !isMobile && i % 2 === 0 ? `1px solid ${Z.borderSoft}` : 'none' }}>
          <div style={{ fontFamily: Z.fSerif, fontSize: 16, color: Z.lime }}>{t}</div>
          <div style={{ marginTop: 4, fontFamily: Z.fSans, fontSize: 12.5, lineHeight: 1.55, color: Z.ink3 }}>{d}</div>
        </div>
      ))}
    </div>
  )
}

/** Plain reading of a McNemar result between ShieldNet and another model. */
export function plainSig(s) {
  if (!s || s.a_only + s.b_only === 0) return { word: 'Identical on every file', color: Z.ink4, luck: '—' }
  const luck = s.p < 0.001 ? 'under 0.1%' : `${(s.p * 100).toFixed(s.p < 0.1 ? 1 : 0)}%`
  if (s.p >= 0.05) return { word: 'No real difference', color: Z.ink4, luck }
  return s.a_only > s.b_only ? { word: 'ShieldNet better', color: Z.lime, luck } : { word: 'ShieldNet worse', color: Z.red, luck }
}
