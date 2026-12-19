import * as THREE from 'three'

/**
 * Scroll-driven 3D story of the AdversarialShield pipeline.
 * createWorkflowScene(el) → { setProgress(p), dispose() }, p in [0, CHAPTERS].
 *
 * Stations are placed at different world positions; the camera flies between
 * them. Every actor fades with a chapter window so only what matters is
 * visible.
 */

export const CHAPTERS = 9

const LIME = new THREE.Color('#c5ff4a')
const RED = new THREE.Color('#ff5a42')
const WHITE = new THREE.Color('#ffffff')
const GREY = new THREE.Color('#8a8a8a')
const ORANGE = new THREE.Color('#ffa94a')

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = (t) => t * t * (3 - 2 * t)
const seg = (v, a, b) => clamp((v - a) / (b - a))
const lerp = (a, b, t) => a + (b - a) * t
// Visible from chapter a to chapter b (inclusive), fading over f chapters
const win = (p, a, b, f = 0.35) => smooth(seg(p, a - f, a + 0.05)) * (1 - smooth(seg(p, b + 0.95, b + 0.95 + f)))

// ── Material registry: every actor's opacity is driven by a weight ─────────
class Actor {
  constructor(scene) {
    this.group = new THREE.Group()
    this.mats = []
    scene.add(this.group)
  }
  track(mat, base = 1) {
    mat.transparent = true
    mat.depthWrite = false
    mat.userData.base = base
    this.mats.push(mat)
    return mat
  }
  set(w) {
    this.group.visible = w > 0.002
    for (const m of this.mats) m.opacity = m.userData.base * w * (m.userData.mul ?? 1)
  }
}

function edgeBox(actor, w, h, d, color = WHITE, fill = 0.85, line = 0.9) {
  const g = new THREE.BoxGeometry(w, h, d)
  const mesh = new THREE.Mesh(g, actor.track(new THREE.MeshBasicMaterial({ color: '#050505' }), fill))
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(g), actor.track(new THREE.LineBasicMaterial({ color }), line))
  const grp = new THREE.Group()
  grp.add(mesh, edges)
  grp.userData.edges = edges
  grp.userData.mesh = mesh
  return grp
}

function edgePoly(actor, geo, color = WHITE, fill = 0.85, line = 0.9) {
  const mesh = new THREE.Mesh(geo, actor.track(new THREE.MeshBasicMaterial({ color: '#050505' }), fill))
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 15), actor.track(new THREE.LineBasicMaterial({ color }), line))
  const grp = new THREE.Group()
  grp.add(mesh, edges)
  grp.userData.edges = edges
  return grp
}

function label(actor, text, { color = '#ffffff', size = 44, bg = null, scale = 1, weight = 600 } = {}) {
  const c = document.createElement('canvas')
  const ctx = c.getContext('2d')
  const font = `${weight} ${size}px "Inter Tight", system-ui, sans-serif`
  ctx.font = font
  const pad = bg ? 22 : 6
  const w = Math.ceil(ctx.measureText(text).width + pad * 2 + text.length * 4)
  const h = Math.ceil(size * 1.5 + (bg ? 10 : 0))
  c.width = w
  c.height = h
  const x = c.getContext('2d')
  if (bg) {
    x.fillStyle = bg
    x.fillRect(0, 0, w, h)
  }
  x.font = font
  x.fillStyle = color
  x.textBaseline = 'middle'
  x.letterSpacing = '4px'
  x.fillText(text, pad, h / 2 + 2)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.minFilter = THREE.LinearFilter
  const s = new THREE.Sprite(actor.track(new THREE.SpriteMaterial({ map: tex, depthTest: false })))
  const k = 0.0042 * scale
  s.scale.set(w * k, h * k, 1)
  s.renderOrder = 10
  return s
}

function screenTexture(kind) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 340
  const x = c.getContext('2d')
  const bg = kind === 'ransom' ? '#2a0603' : '#0b0f08'
  x.fillStyle = bg
  x.fillRect(0, 0, 512, 340)
  x.font = '600 26px "Inter Tight", sans-serif'
  if (kind === 'desk') {
    x.fillStyle = '#c5ff4a'
    x.fillRect(28, 28, 140, 10)
    x.fillStyle = 'rgba(255,255,255,0.25)'
    for (let i = 0; i < 6; i++) x.fillRect(28, 70 + i * 34, 300 + ((i * 53) % 150), 12)
  } else if (kind === 'mail') {
    x.fillStyle = '#ffffff'
    x.fillText('Inbox (1)', 28, 52)
    x.fillStyle = 'rgba(255,255,255,0.12)'
    x.fillRect(20, 80, 472, 86)
    x.fillStyle = '#ffffff'
    x.font = '600 22px "Inter Tight", sans-serif'
    x.fillText('URGENT: unpaid invoice', 40, 116)
    x.fillStyle = '#ffa94a'
    x.fillText('📎 invoice_2026.pdf.exe', 40, 148)
    x.fillStyle = 'rgba(255,255,255,0.18)'
    for (let i = 0; i < 4; i++) x.fillRect(28, 196 + i * 30, 380 - i * 40, 10)
  } else {
    x.fillStyle = '#ff5a42'
    x.font = '700 40px "Inter Tight", sans-serif'
    x.fillText('FILES ENCRYPTED', 60, 130)
    x.font = '500 22px "Inter Tight", sans-serif'
    x.fillStyle = '#ffd2c8'
    x.fillText('Pay 2 BTC to recover your data', 74, 180)
    x.strokeStyle = '#ff5a42'
    x.lineWidth = 4
    x.strokeRect(40, 70, 432, 150)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function person(actor, { visor = null, color = WHITE } = {}) {
  const g = new THREE.Group()
  const torso = edgePoly(actor, new THREE.CylinderGeometry(0.2, 0.26, 0.62, 8), color)
  torso.position.y = 0.95
  const head = edgePoly(actor, new THREE.IcosahedronGeometry(0.17, 1), color)
  head.position.y = 1.43
  const armL = edgeBox(actor, 0.09, 0.09, 0.48, color)
  armL.position.set(-0.22, 1.02, -0.22)
  armL.rotation.x = 0.25
  const armR = armL.clone(true)
  armR.position.x = 0.22
  const legs = edgeBox(actor, 0.36, 0.12, 0.5, color)
  legs.position.set(0, 0.6, -0.18)
  const shins = edgeBox(actor, 0.32, 0.5, 0.1, color)
  shins.position.set(0, 0.33, -0.42)
  g.add(torso, head, armL, armR, legs, shins)
  if (visor) {
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.04), actor.track(new THREE.MeshBasicMaterial({ color: visor })))
    v.position.set(0, 1.45, -0.16)
    g.add(v)
  }
  const chair = edgeBox(actor, 0.5, 0.06, 0.5, GREY, 0.6, 0.5)
  chair.position.set(0, 0.52, 0)
  const back = edgeBox(actor, 0.5, 0.6, 0.06, GREY, 0.6, 0.5)
  back.position.set(0, 0.85, 0.25)
  g.add(chair, back)
  return g
}

function desk(actor, color = WHITE) {
  const g = new THREE.Group()
  const top = edgeBox(actor, 1.5, 0.06, 0.75, color)
  top.position.y = 0.78
  g.add(top)
  for (const [x, z] of [[-0.68, -0.32], [0.68, -0.32], [-0.68, 0.32], [0.68, 0.32]]) {
    const leg = edgeBox(actor, 0.05, 0.76, 0.05, GREY, 0.6, 0.6)
    leg.position.set(x, 0.38, z)
    g.add(leg)
  }
  return g
}

function monitor(actor, tex) {
  const g = new THREE.Group()
  const base = edgeBox(actor, 0.62, 0.025, 0.42, WHITE)
  base.position.y = 0.825
  const screenFrame = edgeBox(actor, 0.62, 0.42, 0.02, WHITE)
  screenFrame.position.set(0, 1.03, -0.2)
  screenFrame.rotation.x = -0.18
  const screenMat = actor.track(new THREE.MeshBasicMaterial({ map: tex }))
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.38), screenMat)
  screen.position.set(0, 1.03, -0.188)
  screen.rotation.x = -0.18
  g.add(base, screenFrame, screen)
  g.userData.screen = screenMat
  return g
}

function makeDots(scene) {
  const pts = []
  for (let x = -40; x <= 40; x += 1) for (let z = -40; z <= 30; z += 1) pts.push(x, 0, z)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  const m = new THREE.PointsMaterial({ color: '#3d3d3d', size: 2, sizeAttenuation: false, transparent: true, opacity: 0.8 })
  const p = new THREE.Points(g, m)
  scene.add(p)
  return p
}

// ── Neural network visual ──────────────────────────────────────────────────
function network(actor, { layers = [10, 7, 5, 3, 1], spacing = 0.95, height = 2.4, shield = false }) {
  const g = new THREE.Group()
  const nodes = []
  layers.forEach((n, li) => {
    const col = []
    for (let i = 0; i < n; i++) {
      const y = n === 1 ? height / 2 : (i / (n - 1)) * height
      const p = new THREE.Vector3(li * spacing, y + 0.4, 0)
      col.push(p)
    }
    nodes.push(col)
  })
  const linePos = []
  const lineCol = []
  const edges = []
  for (let li = 0; li < layers.length - 1; li++) {
    for (const a of nodes[li]) {
      for (const b of nodes[li + 1]) {
        linePos.push(a.x, a.y, a.z, b.x, b.y, b.z)
        const c = shield && li === 0 && a.y > height * 0.4 + 0.4 ? LIME : GREY
        lineCol.push(c.r, c.g, c.b, c.r, c.g, c.b)
        edges.push([a, b])
      }
    }
  }
  const lg = new THREE.BufferGeometry()
  lg.setAttribute('position', new THREE.Float32BufferAttribute(linePos, 3))
  lg.setAttribute('color', new THREE.Float32BufferAttribute(lineCol, 3))
  const lines = new THREE.LineSegments(lg, actor.track(new THREE.LineBasicMaterial({ vertexColors: true }), 0.32))
  g.add(lines)
  const nodeGeo = new THREE.IcosahedronGeometry(0.075, 0)
  nodes.flat().forEach((p, i) => {
    const isOut = i === nodes.flat().length - 1
    const m = new THREE.Mesh(isOut ? new THREE.IcosahedronGeometry(0.2, 1) : nodeGeo, actor.track(new THREE.MeshBasicMaterial({ color: isOut ? RED : WHITE })))
    m.position.copy(p)
    g.add(m)
    if (isOut) g.userData.out = m
  })
  // Signal pulses travelling along edges
  const nP = 140
  const pg = new THREE.BufferGeometry()
  pg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(nP * 3), 3))
  const pulses = new THREE.Points(pg, actor.track(new THREE.PointsMaterial({ color: '#ffffff', size: 4, sizeAttenuation: false })))
  g.add(pulses)
  const meta = Array.from({ length: nP }, () => ({ e: Math.floor(Math.random() * edges.length), o: Math.random() }))
  g.userData.tick = (t, speed = 1) => {
    const arr = pg.attributes.position.array
    meta.forEach((m, i) => {
      const k = (t * 0.9 * speed + m.o) % 1
      if (k < 0.02) m.e = Math.floor(Math.random() * edges.length)
      const [a, b] = edges[m.e]
      arr[i * 3] = lerp(a.x, b.x, k)
      arr[i * 3 + 1] = lerp(a.y, b.y, k)
      arr[i * 3 + 2] = lerp(a.z, b.z, k)
    })
    pg.attributes.position.needsUpdate = true
  }
  g.userData.pulsesMat = pulses.material
  g.userData.inputs = nodes[0]
  return g
}

// ════════════════════════════════════════════════════════════════════════════

export function createWorkflowScene(el) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  const dpr = Math.min(window.devicePixelRatio || 1, 1.75)
  renderer.setPixelRatio(dpr)
  renderer.setClearColor(0x000000, 0)
  el.appendChild(renderer.domElement)
  Object.assign(renderer.domElement.style, { width: '100%', height: '100%', display: 'block' })

  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(0x000000, 14, 46)
  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 120)
  makeDots(scene)

  const actors = {}
  const A = (k) => (actors[k] = new Actor(scene))

  // ── Station 1: home desk (chapters 0–2) ────────────────────────────────
  const home = A('home')
  const texDesk = screenTexture('desk')
  const texMail = screenTexture('mail')
  const texRansom = screenTexture('ransom')
  const user = person(home)
  // person() faces -z (arms, legs, visor point that way); the desk and screen are at -z
  user.position.set(0, 0, 0.45)
  const homeDesk = desk(home)
  const pc = monitor(home, texDesk)
  home.group.add(user, homeDesk, pc)
  home.group.position.set(0, 0, 0)

  // Envelope (chapter 1)
  const mail = A('mail')
  const env = edgeBox(mail, 0.42, 0.28, 0.03, ORANGE, 0.95, 1)
  const flap = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.21, 0.14, 0.02), new THREE.Vector3(0, -0.02, 0.02), new THREE.Vector3(0, -0.02, 0.02), new THREE.Vector3(0.21, 0.14, 0.02)]),
    mail.track(new THREE.LineBasicMaterial({ color: ORANGE })),
  )
  env.add(flap)
  const envLabel = label(mail, 'invoice.pdf.exe', { color: '#ffa94a', size: 34 })
  envLabel.position.set(0, 0.32, 0)
  env.add(envLabel)
  mail.group.add(env)

  // ── Network of computers (chapters 2 and 8) ────────────────────────────
  const net = A('net')
  const nodes = []
  const ringR = [3.2, 5.6]
  ringR.forEach((r, ri) => {
    const n = ri === 0 ? 6 : 11
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ri * 0.3
      const box = edgeBox(net, 0.5, 0.34, 0.06, GREY, 0.9, 0.9)
      box.position.set(Math.cos(a) * r, 0.5, Math.sin(a) * r)
      box.lookAt(0, 0.5, 0)
      const stand = edgeBox(net, 0.04, 0.32, 0.04, GREY, 0.6, 0.5)
      stand.position.set(Math.cos(a) * r, 0.16, Math.sin(a) * r)
      net.group.add(box, stand)
      nodes.push({ box, pos: box.position.clone(), d: r + Math.random() * 0.6 })
    }
  })
  const linkPts = []
  nodes.forEach((n) => linkPts.push(0, 0.5, 0, n.pos.x, 0.5, n.pos.z))
  const links = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(linkPts, 3)),
    net.track(new THREE.LineBasicMaterial({ color: '#3d3d3d' }), 0.9),
  )
  net.group.add(links)
  const spreadN = 260
  const spreadGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(spreadN * 3), 3))
  const spreadMat = net.track(new THREE.PointsMaterial({ color: '#ff5a42', size: 4, sizeAttenuation: false }))
  net.group.add(new THREE.Points(spreadGeo, spreadMat))
  const spreadMeta = Array.from({ length: spreadN }, () => ({ n: Math.floor(Math.random() * nodes.length), o: Math.random() }))

  // ── Station 2: attacker's workshop (chapter 3) ─────────────────────────
  const lab = A('lab')
  lab.group.position.set(-14, 0, -4)
  const hacker = person(lab, { visor: '#ff5a42', color: new THREE.Color('#b0b0b0') })
  hacker.position.set(-1.8, 0, 0.45)
  const hDesk = desk(lab, new THREE.Color('#b0b0b0'))
  hDesk.position.x = -1.8
  const hPc = monitor(lab, texRansom)
  hPc.position.x = -1.8
  lab.group.add(hacker, hDesk, hPc)
  const slabs = [
    ['PE HEADER', 0.16, WHITE],
    ['.text  · code', 0.36, RED],
    ['.data', 0.22, WHITE],
    ['.rsrc', 0.18, WHITE],
    ['IMPORTS', 0.2, RED],
  ]
  const file = new THREE.Group()
  let y = 0.3
  slabs.forEach(([t, h, c]) => {
    const s = edgeBox(lab, 1.3, h, 0.9, c, 0.92, 0.95)
    s.position.y = y + h / 2
    const l = label(lab, t, { color: c === RED ? '#ff8a76' : '#ffffff', size: 30 })
    // labels are centred sprites: push longer ones further out so none crosses the red ring (radius 1.15)
    l.position.set(1.3 + t.length * 0.036, y + h / 2, 0)
    file.add(s, l)
    y += h + 0.05
  })
  const added = []
  ;[['+ benign imports', 0.18], ['+ harmless strings', 0.14], ['+ padding bytes', 0.12]].forEach(([t, h], i) => {
    const s = edgeBox(lab, 1.3, h, 0.9, LIME, 0.92, 1)
    const l = label(lab, t, { color: '#c5ff4a', size: 30 })
    const g = new THREE.Group()
    g.add(s, l)
    l.position.set(1.3 + t.length * 0.036, 0, 0)
    g.userData.y = y + h / 2 + i * 0.02
    y += h + 0.05
    file.add(g)
    added.push(g)
  })
  file.position.set(1.4, 0, 0)
  const packer = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.012, 6, 90), lab.track(new THREE.MeshBasicMaterial({ color: '#ff5a42' }), 0.7))
  packer.rotation.x = Math.PI / 2
  packer.position.set(1.4, 1.0, 0)
  lab.group.add(file, packer)
  const labTitle = label(lab, 'MALWARE.EXE', { color: '#000', bg: '#ff5a42', size: 30 })
  labTitle.position.set(1.4, y + 0.35, 0)
  lab.group.add(labTitle)

  // ── Station 3: feature extraction (chapter 4) ──────────────────────────
  const feat = A('feat')
  feat.group.position.set(0, 0, -14)
  const NB = 120
  const groupsSpec = [
    ['byte histogram', 256, true],
    ['entropy', 256, true],
    ['strings', 104, true],
    ['general', 10, false],
    ['header', 62, false],
    ['sections', 255, true],
    ['imports', 1280, true],
    ['exports', 128, false],
    ['data dirs', 30, false],
  ]
  // Visual width per group grows with sqrt(size), with a floor, so small
  // groups (general = 10 features) stay readable next to imports (1,280).
  const width = 6.0
  const GAP = 0.09
  const weights = groupsSpec.map(([, size]) => Math.max(1, Math.sqrt(size / 30)))
  const wSum = weights.reduce((a, b) => a + b, 0)
  const unit = (width - GAP * (groupsSpec.length - 1)) / wSum
  const spans = []
  let cursor = -width / 2
  weights.forEach((w) => {
    spans.push([cursor, cursor + w * unit])
    cursor += w * unit + GAP
  })
  const counts = weights.map((w) => Math.max(3, Math.round((w / wSum) * NB)))
  const nBars = counts.reduce((a, b) => a + b, 0)
  const barGeo = new THREE.BoxGeometry(0.05, 1, 0.05)
  barGeo.translate(0, 0.5, 0)
  const barMat = feat.track(new THREE.MeshBasicMaterial({ color: '#ffffff' }))
  const bars = new THREE.InstancedMesh(barGeo, barMat, nBars)
  const barH = new Float32Array(nBars)
  const barX = new Float32Array(nBars)
  const dummy = new THREE.Object3D()
  let bi = 0
  groupsSpec.forEach(([, , att], g) => {
    const [a, b] = spans[g]
    for (let j = 0; j < counts[g]; j++) {
      barX[bi] = a + ((j + 0.5) / counts[g]) * (b - a)
      barH[bi] = 0.15 + Math.pow(Math.random(), 2.2) * 1.5
      bars.setColorAt(bi, att ? WHITE : ORANGE)
      bi++
    }
  })
  bars.instanceColor.needsUpdate = true
  feat.group.add(bars)

  // Group labels on two staggered rows, with a bracket under each group
  const short = { 'byte histogram': 'BYTE HISTOGRAM', entropy: 'ENTROPY', strings: 'STRINGS', general: 'GENERAL', header: 'HEADER', sections: 'SECTIONS', imports: 'IMPORTS', exports: 'EXPORTS', 'data dirs': 'DATA DIRS' }
  const bracketPts = []
  groupsSpec.forEach(([n, size, att], g) => {
    const [a, b] = spans[g]
    const mid = (a + b) / 2
    const row = g % 2
    const y = row === 0 ? -0.3 : -0.62
    bracketPts.push(a, -0.06, 0.2, b, -0.06, 0.2, mid, -0.06, 0.2, mid, y + 0.12, 0.2)
    const l = label(feat, short[n], { color: att ? '#d8d8d8' : '#ffa94a', size: 24, scale: 0.8 })
    l.position.set(mid, y, 0.2)
    const c = label(feat, String(size), { color: att ? '#7a7a7a' : '#b07a3a', size: 20, scale: 0.8, weight: 500 })
    c.position.set(mid, y - 0.17, 0.2)
    feat.group.add(l, c)
  })
  const brackets = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(bracketPts, 3)),
    feat.track(new THREE.LineBasicMaterial({ color: '#5a5a5a' }), 0.9),
  )
  feat.group.add(brackets)

  const scan = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 1.9), feat.track(new THREE.MeshBasicMaterial({ color: '#c5ff4a' }), 0.55))
  feat.group.add(scan)
  const fTitle = label(feat, '2,381 NUMBERS DESCRIBE THE FILE', { color: '#c5ff4a', size: 30 })
  fTitle.position.set(0, 2.45, 0)
  const legA = label(feat, '■ ATTACKABLE · can be added to', { color: '#ffffff', size: 22, scale: 0.9 })
  legA.position.set(-1.55, 2.08, 0)
  const legP = label(feat, '■ PROTECTED · tied to behaviour', { color: '#ffa94a', size: 22, scale: 0.9 })
  legP.position.set(1.55, 2.08, 0)
  feat.group.add(fTitle, legA, legP)

  // ── Station 4: the two detectors (chapters 5–7) ────────────────────────
  const det = A('det')
  det.group.position.set(10.2, 0, -14)
  const plain = network(det, {})
  plain.position.set(0, 0, 0)
  const plainLabel = label(det, 'UNDEFENDED MODEL', { color: '#ffffff', size: 30 })
  plainLabel.position.set(1.9, 3.3, 0)
  det.group.add(plain, plainLabel)

  const sn = A('sn')
  sn.group.position.set(15.4, 0, -14)
  const shieldNet = network(sn, { shield: true })
  const snLabel = label(sn, 'SHIELDNET', { color: '#c5ff4a', size: 30 })
  snLabel.position.set(1.9, 3.3, 0)
  const dome = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(2.3, 1)),
    sn.track(new THREE.LineBasicMaterial({ color: '#c5ff4a' }), 0.5),
  )
  dome.position.set(1.9, 1.6, 0)
  dome.userData.mat = dome.material
  sn.group.add(shieldNet, snLabel, dome)

  // verdict labels
  const verdict = A('verdict')
  const vPlainMal = label(verdict, 'MALWARE · 0.94', { color: '#000', bg: '#ff5a42', size: 28 })
  const vPlainBen = label(verdict, 'BENIGN · 0.31  ✗ EVADED', { color: '#000', bg: '#ffffff', size: 28 })
  const vSnMal = label(verdict, 'MALWARE · 0.94 → 0.95  ✓', { color: '#000', bg: '#c5ff4a', size: 28 })
  vPlainMal.position.set(10.2 + 4.3, 1.6, -14)
  vPlainBen.position.set(10.2 + 4.3, 1.6, -14)
  vSnMal.position.set(15.4 + 4.6, 1.6, -14)
  ;[vPlainMal, vPlainBen, vSnMal].forEach((v) => {
    v.material.userData.mul = 0
    verdict.group.add(v)
  })

  // Benign additions entering the input layer (chapter 6–7)
  const inject = A('inject')
  const injN = 90
  const injGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(injN * 3), 3))
  const injMat = inject.track(new THREE.PointsMaterial({ color: '#c5ff4a', size: 5, sizeAttenuation: false }))
  inject.group.add(new THREE.Points(injGeo, injMat))
  const injLabel = label(inject, '+ BENIGN FEATURES ADDED', { color: '#c5ff4a', size: 28 })
  inject.group.add(injLabel)
  const injMeta = Array.from({ length: injN }, () => ({ o: Math.random(), y: Math.random() * 2.4 + 0.4, z: (Math.random() - 0.5) * 0.8 }))

  // ── Final: gate checks (chapter 8) ─────────────────────────────────────
  const gate = A('gate')
  const checks = ['R1 NORMAL FILES', 'R2 SMALL NUDGES', 'R3 ADDED PARTS', 'R4 FALSE ALARMS', 'R5 STABLE RUNS']
  const pillars = checks.map((t, i) => {
    const p = edgeBox(gate, 0.7, 1.6, 0.7, LIME, 0.9, 1)
    p.position.set((i - 2) * 1.5, 0.8, -6)
    // only the check id: from the overhead shot the full names were unreadable; the caption names each one
    const l = label(gate, t.split(' ')[0], { color: '#c5ff4a', size: 30, scale: 2.4 })
    l.position.set((i - 2) * 1.5, 2.0, -6)
    gate.group.add(p, l)
    return p
  })

  // ── Camera path ────────────────────────────────────────────────────────
  const V = (x, y, z) => new THREE.Vector3(x, y, z)
  const shots = [
    // look targets sit left of the desk so the scene lands right of the caption
    { pos: V(3.2, 2.6, 4.0), look: V(-1.55, 0.95, -0.1) },  // 0 normal day
    { pos: V(1.9, 1.9, 1.9), look: V(-0.85, 1.0, -0.2) },   // 1 lure (over the shoulder)
    { pos: V(-2.4, 13.2, 14.2), look: V(-2.4, 0, 0) },      // 2 infection spreads (office sits right of the caption)
    { pos: V(-10.45, 3.1, 5.45), look: V(-14.55, 1.2, -3.35) }, // 3 workshop (hacker + file, pulled back and shifted right)
    { pos: V(-1.33, 2.4, -3.25), look: V(-1.33, 0.95, -14) }, // 4 features (between the caption and the chapter list)
    { pos: V(11.6, 2.6, -4.4), look: V(11.6, 1.6, -14) },   // 5 detector decides (undefended network; ShieldNet gets its own chapter 7)
    { pos: V(11.6, 2.2, -5.1), look: V(11.6, 1.6, -14) },   // 6 evasion (undefended network only)
    { pos: V(16.3, 2.3, -3.9), look: V(16.6, 1.6, -14) },   // 7 shieldnet
    { pos: V(-1.1, 17, 14), look: V(-3.1, 0, -3.5) },       // 8 deploy (office sits right of the caption)
  ]
  const camPos = new THREE.Vector3()
  const camLook = new THREE.Vector3()

  let progress = 0
  let shown = 0
  const resize = () => {
    const w = el.clientWidth || 1
    const h = el.clientHeight || 1
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.fov = w / h < 0.8 ? 60 : 42
    camera.updateProjectionMatrix()
  }
  resize()
  const ro = new ResizeObserver(resize)
  ro.observe(el)

  let visible = true
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting
  })
  io.observe(el)

  const clock = new THREE.Clock()
  let raf = 0
  const frame = () => {
    raf = requestAnimationFrame(frame)
    if (!visible || document.hidden) return
    const t = clock.getElapsedTime()
    shown += (progress - shown) * 0.09
    const p = shown

    // Camera: ease between shots
    const i = clamp(Math.floor(p), 0, shots.length - 1)
    const j = clamp(i + 1, 0, shots.length - 1)
    // hold the shot while the caption is read, then fly to the next one
    const k = smooth(smooth(seg(p - i, 0.5, 1)))
    camPos.lerpVectors(shots[i].pos, shots[j].pos, k)
    camLook.lerpVectors(shots[i].look, shots[j].look, k)
    camPos.x += Math.sin(t * 0.25) * 0.08
    camPos.y += Math.sin(t * 0.31) * 0.05
    camera.position.copy(camPos)
    camera.lookAt(camLook)
    // fog follows the camera distance, so pulled-back shots are not washed out
    const fogShift = Math.max(0, camPos.distanceTo(camLook) - 10)
    scene.fog.near = 14 + fogShift
    scene.fog.far = 46 + fogShift

    // Weights
    // home desk fades out before the workshop shot, so it never shows behind the chapter-3 caption
    actors.home.set(smooth(seg(p, -0.35, 0.05)) * (1 - smooth(seg(p, 2.6, 2.9))))
    actors.mail.set(win(p, 1, 1, 0.25))
    actors.net.set(Math.max(win(p, 2, 2), win(p, 8, 8)))
    actors.lab.set(win(p, 3, 3))
    actors.feat.set(win(p, 4, 4))
    actors.det.set(win(p, 5, 6)) // undefended network leaves before the ShieldNet close-up
    actors.sn.set(win(p, 7, 7)) // ShieldNet appears in its own chapter; the two networks never share a too-wide frame
    actors.verdict.set(win(p, 5, 7))
    actors.inject.set(win(p, 6, 7, 0.25))
    actors.gate.set(win(p, 8, 8))

    // 0–2: screen states
    pc.userData.screen.map = p < 0.9 ? texDesk : p < 1.75 ? texMail : texRansom
    // 1: envelope flight
    const lm = clamp(p - 1)
    const fly = smooth(seg(lm, 0.05, 0.7))
    env.position.set(lerp(1.8, 0, fly), lerp(1.9, 1.05, fly) + Math.sin(t * 2) * 0.02 * (1 - fly), lerp(-1.2, -0.17, fly))
    env.rotation.set(-0.18 * fly, lerp(-0.8, 0, fly) + Math.sin(t) * 0.1 * (1 - fly), 0)
    const sc = 1 - smooth(seg(lm, 0.72, 0.95)) * 0.85
    env.scale.setScalar(sc)

    // 2: infection spreading out from the desk; 8: protection
    const ls = clamp(p - 2)
    const lp8 = clamp(p - 8)
    nodes.forEach((n) => {
      const inf = smooth(seg(ls * 7, n.d - 2.6, n.d - 2.0))
      const prot = smooth(seg(lp8 * 7, n.d - 3.0, n.d - 2.4))
      const c = p > 7.5 ? GREY.clone().lerp(LIME, prot) : GREY.clone().lerp(RED, inf)
      n.box.userData.edges.material.color.copy(c)
    })
    const sp = spreadGeo.attributes.position.array
    spreadMeta.forEach((m, idx) => {
      const n = nodes[m.n]
      const kk = (t * 0.45 + m.o) % 1
      const reach = clamp(ls * 1.4)
      sp[idx * 3] = n.pos.x * kk * reach
      sp[idx * 3 + 1] = 0.5 + Math.sin(kk * Math.PI) * 0.4
      sp[idx * 3 + 2] = n.pos.z * kk * reach
    })
    spreadGeo.attributes.position.needsUpdate = true
    spreadMat.color.copy(p > 7.5 ? LIME : RED)
    spreadMat.userData.mul = p > 7.5 ? smooth(seg(lp8, 0.05, 0.3)) : smooth(seg(ls, 0.08, 0.3))

    // 3: workshop — benign padding slides on
    const l3 = clamp(p - 3)
    added.forEach((g, ai) => {
      const a = smooth(seg(l3, 0.35 + ai * 0.12, 0.55 + ai * 0.12))
      g.position.set(lerp(2.4, 0, a), g.userData.y, 0)
      g.children.forEach((c) => c.traverse?.((o) => o.material && (o.material.userData.mul = a)))
    })
    packer.rotation.z = t * 0.6
    packer.position.y = 1.0 + Math.sin(t * 1.3) * 0.5

    // 4: bars grow, scan line sweeps
    const l4 = clamp(p - 4)
    for (let b = 0; b < nBars; b++) {
      const grow = smooth(seg(l4, 0.02 + (b / nBars) * 0.22, 0.14 + (b / nBars) * 0.22))
      dummy.position.set(barX[b], 0, 0)
      dummy.scale.set(1, Math.max(0.001, barH[b] * grow), 1)
      dummy.updateMatrix()
      bars.setMatrixAt(b, dummy.matrix)
    }
    bars.instanceMatrix.needsUpdate = true
    scan.position.set(-width / 2 + ((t * 0.35) % 1) * width, 0.95, 0.05)

    // 5–7: networks running
    plain.userData.tick(t)
    shieldNet.userData.tick(t)
    const l6 = clamp(p - 6)
    const l7 = clamp(p - 7)
    const evaded = smooth(seg(l6, 0.4, 0.6))
    plain.userData.out.material.color.copy(RED.clone().lerp(WHITE, evaded))
    vPlainMal.material.userData.mul = 1 - evaded
    vPlainBen.material.userData.mul = evaded * (1 - smooth(seg(p, 6.9, 7.2)))
    // ShieldNet's verdict tag only in its own close-up (chapter 7); in chapter 5 its red output node shows the verdict
    vSnMal.material.userData.mul = smooth(seg(p, 6.9, 7.3))
    dome.material.userData.mul = smooth(seg(l7, 0.15, 0.5)) * (0.6 + 0.4 * Math.sin(t * 2.2))
    dome.rotation.y = t * 0.15
    shieldNet.userData.pulsesMat.color.copy(p > 6.8 ? LIME : WHITE)

    // Injection stream to whichever network is in focus
    const targetNet = p < 6.85 ? plain : shieldNet
    const base = targetNet === plain ? 10.2 : 15.4
    const ia = injGeo.attributes.position.array
    injMeta.forEach((m, idx) => {
      const kk = (t * 0.55 + m.o) % 1
      ia[idx * 3] = base - 2.6 + kk * 2.6
      ia[idx * 3 + 1] = m.y
      ia[idx * 3 + 2] = -14 + m.z * (1 - kk)
    })
    injGeo.attributes.position.needsUpdate = true
    injLabel.position.set(base - 1.5, 3.25, -14)

    // 8: gate pillars rise one by one
    pillars.forEach((pl, pi) => {
      const a = smooth(seg(lp8, 0.15 + pi * 0.1, 0.35 + pi * 0.1))
      pl.scale.y = Math.max(0.001, a)
      pl.position.y = 0.8 * a
    })

    renderer.render(scene, camera)
  }
  raf = requestAnimationFrame(frame)

  return {
    setProgress(p) {
      progress = clamp(p, 0, CHAPTERS - 0.001)
    },
    dispose() {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      scene.traverse((o) => {
        o.geometry?.dispose?.()
        if (o.material) {
          o.material.map?.dispose?.()
          o.material.dispose?.()
        }
      })
      ;[texDesk, texMail, texRansom].forEach((tx) => tx.dispose())
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
