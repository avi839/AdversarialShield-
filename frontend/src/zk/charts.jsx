import { useMemo, useState } from 'react'
import { Z, hair, useInView } from './tokens'

/**
 * Line chart: curves of accuracy vs attack budget.
 * series: [{ key, label, color, points: [[x, y], ...], dashed?, bold? }]
 */
export function LineChart({ series, xLabel, yLabel = 'Accuracy', xTicks, height = 340, yMin = 0, yMax = 1, xFmt = (v) => v }) {
  const [ref, seen] = useInView(0.15)
  const [hover, setHover] = useState(null)
  const W = 720
  const H = height
  const pad = { l: 52, r: 18, t: 18, b: 44 }
  const xs = xTicks
  const xPos = (i) => pad.l + (i / (xs.length - 1)) * (W - pad.l - pad.r)
  const yPos = (v) => pad.t + (1 - (v - yMin) / (yMax - yMin)) * (H - pad.t - pad.b)
  const yTicks = useMemo(() => {
    const out = []
    for (let v = yMin; v <= yMax + 1e-9; v += (yMax - yMin) / 4) out.push(+v.toFixed(3))
    return out
  }, [yMin, yMax])

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }} onMouseLeave={() => setHover(null)}>
        {yTicks.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={yPos(v)} y2={yPos(v)} stroke="rgba(61,61,61,0.5)" strokeDasharray="2 4" />
            <text x={pad.l - 10} y={yPos(v) + 4} textAnchor="end" fill={Z.ink5} fontSize="11" fontFamily={Z.fMono}>
              {Math.round(v * 100)}%
            </text>
          </g>
        ))}
        {xs.map((v, i) => (
          <g key={v}>
            <line x1={xPos(i)} x2={xPos(i)} y1={pad.t} y2={H - pad.b} stroke="rgba(61,61,61,0.25)" />
            <text x={xPos(i)} y={H - pad.b + 20} textAnchor="middle" fill={Z.ink5} fontSize="11" fontFamily={Z.fMono}>
              {xFmt(v)}
            </text>
          </g>
        ))}
        <text x={(W + pad.l) / 2} y={H - 6} textAnchor="middle" fill={Z.ink5} fontSize="10" letterSpacing="2" fontFamily={Z.fSans}>
          {xLabel.toUpperCase()}
        </text>
        <text x={14} y={H / 2} transform={`rotate(-90 14 ${H / 2})`} textAnchor="middle" fill={Z.ink5} fontSize="10" letterSpacing="2" fontFamily={Z.fSans}>
          {yLabel.toUpperCase()}
        </text>
        {series.map((s, si) => {
          const d = s.points.map(([, y], i) => `${i ? 'L' : 'M'}${xPos(i).toFixed(1)},${yPos(y).toFixed(1)}`).join(' ')
          const dim = hover != null && hover.key !== s.key
          return (
            <g key={s.key} style={{ opacity: dim ? 0.18 : 1, transition: 'opacity 200ms ease' }}>
              <path
                d={d}
                fill="none"
                stroke={s.color}
                strokeWidth={s.bold ? 2.6 : 1.5}
                {...(s.dashed ? {} : { pathLength: 1 })}
                style={
                  s.dashed
                    ? { strokeDasharray: '5 5', opacity: seen ? 1 : 0, transition: `opacity 0.8s ${0.08 * si}s ease` }
                    : { strokeDasharray: 1, strokeDashoffset: seen ? 0 : 1, transition: `stroke-dashoffset 1.4s ${0.08 * si}s ${Z.ease}` }
                }
              />
              {s.points.map(([, y], i) => (
                <circle
                  key={i}
                  cx={xPos(i)}
                  cy={yPos(y)}
                  r={s.bold ? 3.6 : 2.6}
                  fill={Z.bg}
                  stroke={s.color}
                  strokeWidth="1.5"
                  style={{ opacity: seen ? 1 : 0, transition: `opacity 0.4s ${0.9 + 0.05 * i}s ease` }}
                  onMouseEnter={() => setHover({ key: s.key, i, x: xPos(i), y: yPos(y), v: y, label: s.label })}
                />
              ))}
            </g>
          )
        })}
        {hover && (
          <g pointerEvents="none">
            <rect x={Math.min(hover.x + 10, W - 190)} y={Math.max(hover.y - 44, 4)} width="180" height="38" fill={Z.bg} stroke={Z.lime} strokeWidth="1" />
            <text x={Math.min(hover.x + 20, W - 180)} y={Math.max(hover.y - 28, 20)} fill={Z.ink1} fontSize="11" fontFamily={Z.fSans}>
              {hover.label}
            </text>
            <text x={Math.min(hover.x + 20, W - 180)} y={Math.max(hover.y - 13, 35)} fill={Z.lime} fontSize="11" fontFamily={Z.fMono}>
              {xFmt(xs[hover.i])} → {(hover.v * 100).toFixed(1)}%
            </text>
          </g>
        )}
      </svg>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 18px', marginTop: 12 }}>
        {series.map((s) => (
          <button
            key={s.key}
            onMouseEnter={() => setHover({ key: s.key, i: 0, x: -999, y: -999, v: 0, label: '' })}
            onMouseLeave={() => setHover(null)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', color: s.bold ? Z.ink1 : Z.ink4 }}
          >
            <span style={{ width: 16, height: 2, background: s.color, display: 'inline-block', opacity: s.dashed ? 0.6 : 1 }} />
            {s.label}
          </button>
        ))}
      </div>
    </div>
  )
}

/**
 * Forest plot: one row per model, point estimate with 95% CI whisker.
 * rows: [{ key, label, value, ci: [lo, hi], color, sub }]
 */
export function ForestPlot({ rows, min = 0, max = 1, threshold, thresholdLabel }) {
  const [ref, seen] = useInView(0.15)
  const x = (v) => `${((v - min) / (max - min)) * 100}%`
  return (
    <div ref={ref} style={{ border: hair, background: Z.bg }}>
      {rows.map((r, i) => (
        <div key={r.key} style={{ display: 'grid', gridTemplateColumns: '190px 1fr 92px', alignItems: 'center', borderBottom: i < rows.length - 1 ? `1px solid ${Z.borderSoft}` : 'none' }}>
          <div style={{ padding: '12px 16px' }}>
            <div style={{ fontFamily: Z.fSerif, fontSize: 16, color: r.color === Z.lime ? Z.lime : Z.ink1 }}>{r.label}</div>
            {r.sub && <div style={{ fontFamily: Z.fSans, fontSize: 9, letterSpacing: '0.16em', textTransform: 'uppercase', color: Z.ink5, marginTop: 3 }}>{r.sub}</div>}
          </div>
          <div style={{ position: 'relative', height: 34, margin: '0 12px' }}>
            <div style={{ position: 'absolute', top: '50%', left: 0, right: 0, height: 1, background: 'rgba(61,61,61,0.5)' }} />
            {threshold != null && (
              <div title={thresholdLabel} style={{ position: 'absolute', top: 2, bottom: 2, left: x(threshold), width: 1, borderLeft: `1px dashed ${Z.ink6}` }} />
            )}
            {r.ci && r.ci[0] != null && (
              <div
                style={{
                  position: 'absolute',
                  top: '50%',
                  height: 2,
                  marginTop: -1,
                  left: x(r.ci[0]),
                  width: `${((r.ci[1] - r.ci[0]) / (max - min)) * 100}%`,
                  background: r.color,
                  opacity: seen ? 0.55 : 0,
                  transition: `opacity 0.6s ${0.3 + i * 0.04}s ease`,
                }}
              />
            )}
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: seen ? x(r.value) : x(min),
                width: 10,
                height: 10,
                marginLeft: -5,
                marginTop: -5,
                background: r.color,
                transition: `left 1.1s ${0.05 * i}s ${Z.ease}`,
              }}
            />
          </div>
          <div style={{ padding: '0 16px', textAlign: 'right', fontFamily: Z.fMono, fontSize: 13, color: r.color === Z.lime ? Z.lime : Z.ink2 }}>{(r.value * 100).toFixed(1)}%</div>
        </div>
      ))}
      <div style={{ display: 'grid', gridTemplateColumns: '190px 1fr 92px', borderTop: hair }}>
        <div />
        <div style={{ position: 'relative', height: 26, margin: '0 12px' }}>
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const v = min + t * (max - min)
            return (
              <span key={t} style={{ position: 'absolute', left: `${t * 100}%`, top: 6, transform: 'translateX(-50%)', fontFamily: Z.fMono, fontSize: 10, color: Z.ink5 }}>
                {Math.round(v * 100)}%
              </span>
            )
          })}
        </div>
        <div />
      </div>
    </div>
  )
}

/** Heatmap table: rows = models, cols = metrics, cell color by value. */
export function Heatmap({ rows, cols }) {
  const color = (v) => {
    if (v == null) return 'transparent'
    if (v >= 0.9) return 'rgba(197,255,74,0.22)'
    if (v >= 0.8) return 'rgba(197,255,74,0.12)'
    if (v >= 0.6) return 'rgba(255,169,74,0.14)'
    return 'rgba(255,122,92,0.18)'
  }
  const fg = (v) => (v == null ? Z.ink6 : v >= 0.8 ? Z.lime : v >= 0.6 ? Z.orange : Z.red)
  return (
    <div style={{ border: hair, background: Z.bg, overflowX: 'auto' }}>
      <div style={{ display: 'grid', gridTemplateColumns: `200px repeat(${cols.length}, minmax(110px, 1fr))`, minWidth: 200 + cols.length * 110 }}>
        <div style={{ padding: '12px 16px', borderBottom: hair, borderRight: hair, fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.2em', color: Z.ink5 }}>MODEL</div>
        {cols.map((c, i) => (
          <div key={c.key} style={{ padding: '12px 14px', borderBottom: hair, borderRight: i < cols.length - 1 ? hair : 'none', fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.16em', color: Z.ink5, textTransform: 'uppercase' }}>
            {c.label}
            {c.sub && <div style={{ marginTop: 4, letterSpacing: '0.08em', textTransform: 'none', color: Z.ink6 }}>{c.sub}</div>}
          </div>
        ))}
        {rows.map((r, ri) => (
          <div key={r.key} style={{ display: 'contents' }}>
            <div style={{ padding: '14px 16px', borderRight: hair, borderBottom: ri < rows.length - 1 ? `1px solid ${Z.borderSoft}` : 'none', background: r.highlight ? Z.limeDim : 'transparent' }}>
              <div style={{ fontFamily: Z.fSerif, fontSize: 16, color: r.highlight ? Z.lime : Z.ink1 }}>{r.label}</div>
              <div style={{ fontFamily: Z.fSans, fontSize: 9, letterSpacing: '0.14em', textTransform: 'uppercase', color: Z.ink5, marginTop: 3 }}>{r.sub}</div>
            </div>
            {cols.map((c, i) => {
              const v = r.values[c.key]
              return (
                <div
                  key={c.key}
                  style={{
                    padding: '14px 14px',
                    borderRight: i < cols.length - 1 ? `1px solid ${Z.borderSoft}` : 'none',
                    borderBottom: ri < rows.length - 1 ? `1px solid ${Z.borderSoft}` : 'none',
                    background: c.neutral ? 'transparent' : color(v),
                    fontFamily: Z.fMono,
                    fontSize: 13,
                    color: c.neutral ? Z.ink2 : fg(v),
                  }}
                >
                  {c.fmt ? c.fmt(v) : v == null ? 'n/a' : `${(v * 100).toFixed(1)}%`}
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
