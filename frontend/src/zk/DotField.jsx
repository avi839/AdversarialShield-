import { useEffect, useRef } from 'react'

const GRID = 44
const RADIUS = 130
const PUSH = 16

const smooth = (t) => t * t * (3 - 2 * t)

/**
 * Cursor-reactive overlay for the fixed 44px body dot grid.
 * Dots near the pointer are covered and redrawn displaced, then ease back.
 */
export default function DotField() {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const mouse = { x: -9999, y: -9999, active: false }
    let cols = 0
    let rows = 0
    let offs = new Float32Array(0)
    let raf = 0

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = window.innerWidth
      const h = window.innerHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      cols = Math.ceil(w / GRID) + 2
      rows = Math.ceil(h / GRID) + 2
      offs = new Float32Array(cols * rows * 2)
    }

    const onMove = (e) => {
      mouse.x = e.clientX
      mouse.y = e.clientY
      mouse.active = true
    }
    const onLeave = () => {
      mouse.active = false
    }

    const frame = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      ctx.clearRect(0, 0, w, h)
      // Background is centered horizontally; first dot column sits at this x.
      const x0 = (((w / 2) % GRID) + GRID) % GRID
      const y0 = GRID / 2

      for (let ry = 0; ry < rows; ry++) {
        const y = y0 + ry * GRID - GRID
        if (y < -GRID || y > h + GRID) continue
        for (let cx = 0; cx < cols; cx++) {
          const x = x0 + cx * GRID - GRID
          if (x < -GRID || x > w + GRID) continue
          const i = (ry * cols + cx) * 2
          let tx = 0
          let ty = 0
          if (mouse.active) {
            const dx = x - mouse.x
            const dy = y - mouse.y
            const d2 = dx * dx + dy * dy
            if (d2 < RADIUS * RADIUS && d2 > 0.01) {
              const d = Math.sqrt(d2)
              const f = PUSH * smooth(1 - d / RADIUS)
              tx = (dx / d) * f
              ty = (dy / d) * f
            }
          }
          offs[i] += (tx - offs[i]) * 0.12
          offs[i + 1] += (ty - offs[i + 1]) * 0.12
          const ox = offs[i]
          const oy = offs[i + 1]
          if (Math.abs(ox) < 0.3 && Math.abs(oy) < 0.3) continue
          // Cover the static dot, draw the displaced one.
          ctx.fillStyle = '#000'
          ctx.beginPath()
          ctx.arc(x, y, 1.8, 0, Math.PI * 2)
          ctx.fill()
          ctx.fillStyle = 'rgba(140,140,140,0.95)'
          ctx.beginPath()
          ctx.arc(x + ox, y + oy, 1, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      raf = requestAnimationFrame(frame)
    }

    resize()
    raf = requestAnimationFrame(frame)
    window.addEventListener('resize', resize)
    window.addEventListener('mousemove', onMove, { passive: true })
    document.addEventListener('mouseleave', onLeave)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseleave', onLeave)
    }
  }, [])

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      style={{ position: 'fixed', inset: 0, width: '100vw', height: '100vh', zIndex: 0, pointerEvents: 'none' }}
    />
  )
}
