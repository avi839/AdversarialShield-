import { useEffect, useState } from 'react'

/**
 * Loads /report.json, written by scripts/evaluate_and_save.py.
 * There is no fallback data: if the report is missing, pages say so.
 */
let cache = null
let inflight = null

function load() {
  if (cache) return Promise.resolve(cache)
  if (!inflight) {
    inflight = fetch('/report.json', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d) => {
        cache = { report: d, error: null }
        return cache
      })
      .catch((e) => {
        inflight = null
        return { report: null, error: e.message }
      })
  }
  return inflight
}

export function useReport() {
  const [state, setState] = useState(cache || { report: null, error: null, loading: true })
  useEffect(() => {
    let alive = true
    if (!cache) load().then((s) => alive && setState({ ...s, loading: false }))
    return () => {
      alive = false
    }
  }, [])
  return { loading: !state.report && !state.error, ...state }
}

export const ORDER = [
  'shieldnet',
  'shieldnet_relaxed',
  'shieldnet_noat',
  'adv_mlp',
  'mlp',
  'mono_xgboost',
  'xgboost',
  'lightgbm',
  'random_forest',
  'logreg',
]
export const MAIN = ['shieldnet', 'adv_mlp', 'mlp', 'mono_xgboost', 'xgboost', 'lightgbm', 'random_forest', 'logreg']
export const ABLATIONS = ['shieldnet', 'shieldnet_relaxed', 'shieldnet_noat']

export const pct = (v, d = 1) => (v == null || Number.isNaN(v) ? '—' : `${(v * 100).toFixed(d)}%`)
export const pts = (v, d = 1) => (v == null ? '—' : `${v >= 0 ? '+' : '−'}${Math.abs(v * 100).toFixed(d)} pts`)
export const fmtP = (p) => (p == null ? '—' : p < 0.001 ? 'p < 0.001' : `p = ${p.toFixed(3)}`)
export const sd = (s) => (s && s.values && s.values.length > 1 ? `± ${(s.std * 100).toFixed(1)}` : '')

export function name(report, key) {
  if (key == null) return 'No model'
  return report?.models_info?.[key]?.name ?? key
}

/** Compact per-model headline values. */
export function headline(report, key) {
  const s = report.summary[key]
  const p = report.primary[key]
  const eps = String(report.protocol.eps_headline)
  const k = String(report.protocol.k_headline)
  return {
    clean: s.clean_accuracy.mean,
    cleanSd: s.clean_accuracy,
    auc: s.roc_auc.mean,
    fpr: s.fpr.mean,
    t1: s.t1_worst_head.mean,
    t1Sd: s.t1_worst_head,
    t1Transfer: s.t1_transfer_head.mean,
    t1WB: s.t1_whitebox_head ? s.t1_whitebox_head.mean : null,
    t2: s.t2_worst_head.mean,
    t2Sd: s.t2_worst_head,
    cleanCI: p.clean.accuracy_ci,
    t1CI: p.t1_worst_ci,
    t2CI: p.t2_worst_ci,
    latency: p.latency_ms_per_1k,
    params: p.n_params,
    sizeKb: p.size_kb,
    tprAt1: p.clean.tpr_at_1pct_fpr,
    f1: p.clean.f1,
    curveT1: p.t1_worst,
    curveT2: p.t2_worst,
    eps,
    k,
  }
}

export function rank(report, metric, keys = ORDER) {
  return [...keys]
    .filter((k) => report.summary[k])
    .sort((a, b) => headline(report, b)[metric] - headline(report, a)[metric])
}
