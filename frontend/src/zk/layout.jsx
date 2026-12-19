import { useEffect, useState } from 'react'

const MAX = 1496

// Width snapped to the 88px dot rhythm so panel edges land on dot columns.
export function useGridWidth(max = MAX) {
  const calc = () => {
    const vw = window.innerWidth
    if (vw <= 1024) return null
    return 88 * Math.floor(Math.min(max, vw - 88) / 88)
  }
  const [w, setW] = useState(calc)
  useEffect(() => {
    const on = () => setW(calc())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return w
}

// Centered column aligned to the dot grid.
export function Container({ children, style, max }) {
  const w = useGridWidth(max)
  return (
    <div
      style={{
        position: 'relative',
        width: w ? `${w}px` : '100%',
        maxWidth: '100%',
        margin: '0 auto',
        padding: w ? 0 : '0 20px',
        ...style,
      }}
    >
      {children}
    </div>
  )
}

// Inner page wrapper (route content below the header).
export function Page({ children, max }) {
  return (
    <div style={{ position: 'relative', paddingBottom: 120 }}>
      <Container max={max}>{children}</Container>
    </div>
  )
}
