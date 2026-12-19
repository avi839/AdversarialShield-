import { useCallback, useEffect, useRef, useState } from 'react'

// Design tokens — mirror zkpass.org's production values.
export const Z = Object.freeze({
  lime: '#C5FF4A',
  limeDim: 'rgba(197,255,74,0.02)',
  limeSoft: 'rgba(197,255,74,0.06)',
  limeMid: 'rgba(197,255,74,0.25)',
  limeStrong: 'rgba(197,255,74,0.45)',
  limeVivid: 'rgba(197,255,74,0.7)',
  red: '#ff7a5c',
  orange: '#FFA94A',
  ink1: '#fff',
  ink2: '#e5e5e5',
  ink3: '#c5c5c5',
  ink4: '#8a8a8a',
  ink5: '#7a7a7a',
  ink6: '#6a6a6a',
  ink8: '#3D3D3D',
  bg: '#000',
  border: 'rgba(61,61,61,0.6)',
  borderSoft: 'rgba(61,61,61,0.5)',
  borderStrong: 'rgba(61,61,61,0.8)',
  fSerif: '"PT Serif", Georgia, serif',
  fSans: '"Inter Tight", system-ui, sans-serif',
  fMono: '"JetBrains Mono", ui-monospace, monospace',
  ease: 'cubic-bezier(0.22,1,0.36,1)',
})

export const hair = `1.5px solid ${Z.border}`

export const clamp01 = (v) => Math.max(0, Math.min(1, v))
export const smooth = (t) => t * t * (3 - 2 * t)
export const seg = (v, a, b) => clamp01((v - a) / (b - a))

// Responsive value picker: r(desktop, tablet, mobile)[bp]
export const r = (d, t, m) => ({ desktop: d, tablet: t ?? d, mobile: m ?? t ?? d })

function useMediaQuery(q) {
  const [match, setMatch] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const mq = window.matchMedia(q)
    const on = () => setMatch(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [q])
  return match
}

export function useBreakpoint() {
  const isMobile = useMediaQuery('(max-width: 640px)')
  const isTablet = useMediaQuery('(min-width: 641px) and (max-width: 1024px)')
  return {
    isMobile,
    isTablet,
    isDesktop: !isMobile && !isTablet,
    bp: isMobile ? 'mobile' : isTablet ? 'tablet' : 'desktop',
  }
}

// Text scramble on hover — 12 frames, 24ms each.
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789$%&#@/'
const KEEP = new Set([' ', '·', '/', '*', '`', '[', ']', '.', '&'])

export function useShuffle(text) {
  const [out, setOut] = useState(text)
  const timer = useRef()
  useEffect(() => setOut(text), [text])
  const run = useCallback(() => {
    clearInterval(timer.current)
    let step = 0
    timer.current = setInterval(() => {
      step += 1
      const revealed = (step / 12) * text.length
      setOut(
        text
          .split('')
          .map((ch, i) =>
            KEEP.has(ch) ? ch : i < revealed ? text[i] : GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
          )
          .join(''),
      )
      if (step >= 12) {
        clearInterval(timer.current)
        setOut(text)
      }
    }, 24)
  }, [text])
  useEffect(() => () => clearInterval(timer.current), [])
  return [out, run]
}

// Fires once when the element scrolls into view.
// `amount` is how far (fraction of viewport height) the element must enter
// before firing. Using rootMargin instead of an intersection-ratio threshold
// means very tall elements still trigger.
const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function useInView(amount = 0.1) {
  const ref = useRef(null)
  const [seen, setSeen] = useState(reducedMotion)
  useEffect(() => {
    const el = ref.current
    if (!el || seen) return
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true)
      return
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true)
          io.disconnect()
        }
      },
      { threshold: 0, rootMargin: `0px 0px -${Math.round(amount * 100)}% 0px` },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [seen, amount])
  return [ref, seen]
}
