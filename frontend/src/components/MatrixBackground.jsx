import { useEffect, useRef } from 'react'

/**
 * Flowing dot-mesh background — closely matches zkpass.org's 3D particle wave.
 * Renders a grid of small dots that undulate in a wave pattern.
 */
const MatrixBackground = () => {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')

    let W = window.innerWidth
    let H = window.innerHeight
    canvas.width  = W
    canvas.height = H

    const SPACING = 28        // distance between dots
    const DOT_BASE = 1.2      // base dot radius
    const AMPLITUDE = 12      // wave height
    const WAVE_SPEED = 0.0008 // how fast the wave moves
    const WAVE_FREQ  = 0.018  // spatial frequency

    let t = 0
    let rafId

    const draw = () => {
      ctx.clearRect(0, 0, W, H)

      const cols = Math.ceil(W / SPACING) + 2
      const rows = Math.ceil(H / SPACING) + 2

      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const baseX = c * SPACING
          const baseY = r * SPACING

          // Wave displacement — two overlapping sine waves like zkpass
          const wave1 = Math.sin(baseX * WAVE_FREQ + t) * AMPLITUDE
          const wave2 = Math.sin(baseY * WAVE_FREQ * 0.7 + t * 0.8) * AMPLITUDE * 0.5
          const y     = baseY + wave1 + wave2

          // Depth illusion: dots further "back" (top) are smaller & dimmer
          const depthFactor = 0.4 + 0.6 * (y / H)
          const radius      = DOT_BASE * depthFactor
          const alpha       = 0.08 + 0.22 * depthFactor

          ctx.beginPath()
          ctx.arc(baseX, y, radius, 0, Math.PI * 2)
          ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`
          ctx.fill()
        }
      }

      t += WAVE_SPEED * 16 // ~60fps
      rafId = requestAnimationFrame(draw)
    }

    draw()

    const onResize = () => {
      W = window.innerWidth
      H = window.innerHeight
      canvas.width  = W
      canvas.height = H
    }
    window.addEventListener('resize', onResize)

    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 1,
      }}
    />
  )
}

export default MatrixBackground
