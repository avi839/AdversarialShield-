import { useCallback, useEffect, useRef, useState } from 'react'
import { Z, hair, useBreakpoint } from '../zk/tokens'
import { Btn, Em, LimeDot, Meter, PageHeader, Reveal } from '../zk/ui'
import { Page } from '../zk/layout'
import { API, useBackendStatus } from '../zk/api'

const ATK = {
  fgsm: { label: 'NUDGES · INSIDE', color: '#FFD84A', note: 'Small nudges, attacker sees inside the model' },
  transfer: { label: 'NUDGES · SHARED', color: Z.orange, note: 'Small nudges built on a separate model' },
  addonly_wb: { label: 'PARTS · INSIDE', color: Z.red, note: 'Added parts, attacker sees inside the model' },
  addonly_bb: { label: 'PARTS · OUTSIDE', color: '#d9b3ff', note: 'Added parts, attacker only sees the score' },
}
const DEFENDERS = [
  ['shieldnet', 'ShieldNet'],
  ['adv_mlp', 'Adversarial MLP'],
  ['mlp', 'MLP'],
]
const WS_URL = API.replace(/^http/, 'ws') + '/ws/arena'
const EMPTY = { total: 0, blocked: 0, evaded: 0, avgRobustness: 0 }

function StatusPill({ running, backendUp }) {
  if (running)
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.22em', color: Z.red, padding: '5px 10px', border: `1px solid ${Z.red}` }}>
        <span style={{ width: 6, height: 6, background: Z.red, animation: 'caretBlink 1s steps(1) infinite' }} /> LIVE
      </span>
    )
  if (backendUp === false)
    return <span style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.22em', color: Z.ink4, padding: '5px 10px', border: `1px solid ${Z.borderStrong}` }}>BACKEND OFFLINE</span>
  if (backendUp)
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.22em', color: Z.lime, padding: '5px 10px', border: `1px solid ${Z.limeStrong}` }}>
        <LimeDot size={5} /> CONNECTED
      </span>
    )
  return <span style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.22em', color: Z.ink5 }}>CHECKING…</span>
}

export default function Arena() {
  const { isMobile, isTablet } = useBreakpoint()
  const [backendUp, setBackendUp] = useBackendStatus()
  const [running, setRunning] = useState(false)
  const [log, setLog] = useState([])
  const [wave, setWave] = useState(null)
  const [stats, setStats] = useState(EMPTY)
  const [error, setError] = useState(null)
  const [defender, setDefender] = useState('shieldnet')
  const ws = useRef(null)
  const logBox = useRef(null)

  useEffect(() => {
    const el = logBox.current
    if (el) el.scrollTop = 0
  }, [log])

  const stop = useCallback(() => {
    ws.current?.close()
    ws.current = null
    setRunning(false)
  }, [])

  const reset = useCallback(() => {
    stop()
    setLog([])
    setWave(null)
    setStats(EMPTY)
    setError(null)
  }, [stop])

  const start = useCallback(() => {
    reset()
    setRunning(true)
    const sock = new WebSocket(WS_URL)
    ws.current = sock
    sock.onopen = () => {
      setBackendUp(true)
      sock.send(JSON.stringify({ duration: 300, defense_model: defender, sample_rate: 2 }))
    }
    sock.onmessage = (e) => {
      const d = JSON.parse(e.data)
      if (d.type === 'attack_wave') {
        setWave(d)
        setLog((prev) => [{ id: `${d.iteration}-${d.elapsed}`, ...d }, ...prev].slice(0, 120))
        setStats((p) => {
          const total = p.total + 1
          return {
            total,
            blocked: p.blocked + (d.defense_held ? 1 : 0),
            evaded: p.evaded + (d.defense_held ? 0 : 1),
            avgRobustness: (p.avgRobustness * p.total + d.adversarial_accuracy) / total,
          }
        })
      } else if (d.type === 'simulation_end') {
        setRunning(false)
      } else if (d.type === 'error') {
        setError(d.message)
        setRunning(false)
      }
    }
    sock.onerror = () => {
      setBackendUp(false)
      setError('Could not reach the backend. Start it with: python backend/api.py')
      setRunning(false)
    }
    sock.onclose = () => setRunning(false)
  }, [reset, setBackendUp, defender])

  useEffect(() => () => ws.current?.close(), [])

  const blockRate = stats.total ? stats.blocked / stats.total : 0
  const headerH = isMobile || isTablet ? 48 : 40

  return (
    <>
      {/* Sticky control bar */}
      <div style={{ position: 'sticky', top: headerH, zIndex: 50, background: 'rgba(0,0,0,0.92)', backdropFilter: 'blur(10px)', borderBottom: hair }}>
        <div style={{ maxWidth: 1496, margin: '0 auto', padding: '10px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <span style={{ fontFamily: Z.fSans, fontSize: 11, letterSpacing: '0.22em', color: Z.ink1, fontWeight: 600 }}>BATTLE ARENA</span>
            <StatusPill running={running} backendUp={backendUp} />
            <div style={{ display: 'flex', border: hair }}>
              {DEFENDERS.map(([k, l], i) => (
                <button
                  key={k}
                  disabled={running}
                  onClick={() => setDefender(k)}
                  style={{
                    padding: '6px 10px',
                    borderRight: i < DEFENDERS.length - 1 ? hair : 'none',
                    background: defender === k ? Z.lime : 'transparent',
                    color: defender === k ? Z.bg : Z.ink3,
                    fontFamily: Z.fSans,
                    fontSize: 10,
                    letterSpacing: '0.14em',
                    textTransform: 'uppercase',
                    cursor: running ? 'not-allowed' : 'pointer',
                    opacity: running && defender !== k ? 0.4 : 1,
                  }}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
          {!isMobile && stats.total > 0 && (
            <div style={{ display: 'flex', gap: 24, fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase', color: Z.ink5 }}>
              <span>Waves <span style={{ color: Z.ink1, fontFamily: Z.fMono }}>{stats.total}</span></span>
              <span>Blocked <span style={{ color: Z.lime, fontFamily: Z.fMono }}>{stats.blocked}</span></span>
              <span>Evaded <span style={{ color: Z.red, fontFamily: Z.fMono }}>{stats.evaded}</span></span>
              <span>Robustness <span style={{ color: Z.ink1, fontFamily: Z.fMono }}>{(stats.avgRobustness * 100).toFixed(1)}%</span></span>
            </div>
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            {running ? (
              <Btn onClick={stop} style={{ padding: '10px 16px' }} arrow={false}>■ Stop</Btn>
            ) : (
              <Btn onClick={start} primary style={{ padding: '10px 16px' }} arrow={false}>▶ Start simulation</Btn>
            )}
            <Btn onClick={reset} style={{ padding: '10px 16px' }} arrow={false}>Reset</Btn>
          </div>
        </div>
      </div>

      <Page>
        <PageHeader
          eyebrow="Red team vs blue team"
          title={<>Battle <Em>arena.</Em></>}
          sub="Pick a defender, then press start. Each wave is an attack at a budget that was actually evaluated. The backend draws a batch of 100 files using the measured accuracy, so waves vary the way real batches would. Above 80% counts as held."
        />

        {error && (
          <Reveal style={{ marginBottom: 20, padding: '14px 18px', border: `1.5px solid ${Z.red}`, fontFamily: Z.fSans, fontSize: 12, color: Z.red }}>
            {error}
          </Reveal>
        )}

        {/* Stat strip */}
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(4, 1fr)', borderTop: hair, borderLeft: hair, background: Z.bg }}>
          {[
            ['Total waves', stats.total, Z.ink1],
            ['Blocked', stats.blocked, Z.lime],
            ['Evaded', stats.evaded, Z.red],
            ['Block rate', `${(blockRate * 100).toFixed(1)}%`, Z.ink1],
          ].map(([l, v, c]) => (
            <div key={l} style={{ padding: '22px 22px', borderRight: hair, borderBottom: hair }}>
              <div style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.22em', textTransform: 'uppercase', color: Z.ink5, marginBottom: 14 }}>{l}</div>
              <div style={{ fontFamily: Z.fSerif, fontSize: 44, lineHeight: 1, color: c }}>{v}</div>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: 16, marginTop: 16 }}>
          {/* Current wave */}
          <div style={{ border: hair, background: Z.bg, minHeight: 420, display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '12px 16px', borderBottom: hair, fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.24em', color: Z.ink5 }}>[ CURRENT WAVE ]</div>
            {!wave ? (
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 32, textAlign: 'center' }}>
                <div>
                  <div style={{ fontFamily: Z.fSerif, fontStyle: 'italic', fontSize: 26, color: Z.ink4 }}>{running ? 'Connecting…' : 'Awaiting first wave.'}</div>
                  <div style={{ marginTop: 10, fontFamily: Z.fSans, fontSize: 11, letterSpacing: '0.18em', color: Z.ink6, textTransform: 'uppercase' }}>
                    {running ? 'Opening WebSocket' : 'Press start simulation'}
                  </div>
                </div>
              </div>
            ) : (
              <div key={wave.iteration} style={{ flex: 1, padding: '26px 24px', display: 'flex', flexDirection: 'column', gap: 22, animation: 'zk-fade-in 0.35s cubic-bezier(0.22,1,0.36,1)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <div>
                    <div style={{ fontFamily: Z.fSerif, fontSize: 40, lineHeight: 1, color: ATK[wave.attack]?.color }}>{ATK[wave.attack]?.label}</div>
                    <div style={{ marginTop: 8, fontFamily: Z.fSerif, fontStyle: 'italic', fontSize: 15, color: Z.ink4 }}>
                      {ATK[wave.attack]?.note} · {wave.axis === 'eps' ? `nudge size ${wave.budget}` : `${wave.budget} parts added`}
                    </div>
                  </div>
                  <span style={{ fontFamily: Z.fSans, fontSize: 11, letterSpacing: '0.2em', fontWeight: 600, padding: '8px 12px', color: Z.bg, background: wave.defense_held ? Z.lime : Z.red }}>
                    {wave.defense_held ? 'BLOCKED' : 'EVADED'}
                  </span>
                </div>
                {[
                  [`This batch (${wave.batch} files)`, wave.adversarial_accuracy, Z.lime],
                  ['Measured in evaluation', wave.measured_accuracy, 'rgba(197,255,74,0.45)'],
                  ['Clean accuracy', wave.clean_accuracy, 'rgba(197,197,197,0.5)'],
                ].map(([l, v, c]) => (
                  <div key={l}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span style={{ fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.2em', textTransform: 'uppercase', color: Z.ink5 }}>{l}</span>
                      <span style={{ fontFamily: Z.fMono, fontSize: 13, color: Z.ink1 }}>{(v * 100).toFixed(1)}%</span>
                    </div>
                    <div style={{ height: 4, background: 'rgba(61,61,61,0.35)' }}>
                      <div style={{ height: '100%', width: `${v * 100}%`, background: c, transition: `width 0.45s ${Z.ease}` }} />
                    </div>
                  </div>
                ))}
                <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'space-between', fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.2em', color: Z.ink6, textTransform: 'uppercase' }}>
                  <span>Wave #{wave.iteration}</span>
                  <span>{Number(wave.elapsed).toFixed(1)}s elapsed</span>
                </div>
              </div>
            )}
          </div>

          {/* Battle log */}
          <div style={{ border: hair, background: '#030303', display: 'flex', flexDirection: 'column', minHeight: 420 }}>
            <div style={{ padding: '12px 16px', borderBottom: hair, display: 'flex', justifyContent: 'space-between', fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.24em', color: Z.ink5 }}>
              <span>[ BATTLE LOG ]</span>
              <span style={{ color: Z.lime }}>{log.length} EVENTS</span>
            </div>
            <div ref={logBox} style={{ flex: 1, maxHeight: 460, overflowY: 'auto', padding: '10px 0', fontFamily: Z.fMono, fontSize: 12 }}>
              {log.length === 0 && <div style={{ padding: '18px 16px', color: Z.ink6 }}>› no events yet</div>}
              {log.map((e) => (
                <div
                  key={e.id}
                  style={{ display: 'grid', gridTemplateColumns: '54px 1fr 70px 70px', gap: 10, padding: '7px 16px', borderBottom: '1px solid rgba(61,61,61,0.25)', animation: 'zk-fade-in 0.3s ease' }}
                >
                  <span style={{ color: Z.ink6 }}>#{String(e.iteration).padStart(3, '0')}</span>
                  <span style={{ color: ATK[e.attack]?.color }}>{ATK[e.attack]?.label}</span>
                  <span style={{ color: Z.ink3 }}>{(e.adversarial_accuracy * 100).toFixed(1)}%</span>
                  <span style={{ color: e.defense_held ? Z.lime : Z.red, textAlign: 'right' }}>{e.defense_held ? 'BLOCK' : 'EVADE'}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Per-attack breakdown */}
        <div style={{ marginTop: 16, display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(4, 1fr)', borderTop: hair, borderLeft: hair, background: Z.bg }}>
          {Object.entries(ATK).map(([k, a]) => {
            const rows = log.filter((e) => e.attack === k)
            const held = rows.filter((e) => e.defense_held).length
            const rate = rows.length ? held / rows.length : 0
            return (
              <div key={k} style={{ padding: '20px 20px 22px', borderRight: hair, borderBottom: hair }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
                  <span style={{ fontFamily: Z.fSans, fontSize: 11, letterSpacing: '0.18em', color: a.color }}>{a.label}</span>
                  <span style={{ fontFamily: Z.fMono, fontSize: 11, color: Z.ink4 }}>{rows.length} waves</span>
                </div>
                <Meter value={rate} height={3} color={Z.lime} />
                <div style={{ marginTop: 10, fontFamily: Z.fSans, fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', color: Z.ink5 }}>
                  Blocked {(rate * 100).toFixed(0)}%
                </div>
              </div>
            )
          })}
        </div>
        <p style={{ marginTop: 16, fontFamily: Z.fSans, fontSize: 12, lineHeight: 1.6, color: Z.ink5, maxWidth: 820 }}>
          The arena is a replay, not a new experiment. Every wave's rate comes from results/report.json; the only randomness is which attack and
          budget is drawn, and binomial sampling of a 100-file batch. Try MLP as the defender to see add-only waves break through.
        </p>
      </Page>
    </>
  )
}
