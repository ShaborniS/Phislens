import { useEffect, useRef, type CSSProperties } from 'react'

const WORDS = ['paypa1[.]com', 'KYC update', 'OTP?', 'free airdrop', 'verify now', 'login', 'secure-verify[.]xyz', 'account suspended']
const GLYPHS = '01<>/{}$#@'

/** Ambient cyber layer: falling glyphs on a canvas, drifting lure words, scan lines, and a cursor spotlight for .glow cards.
 * All of it is decoration: aria-hidden, pointer-events none, and still when the visitor prefers reduced motion. */
export default function Backdrop() {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const cv = canvas.current
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!cv || reduced || /jsdom/i.test(navigator.userAgent)) return
    let ctx: CanvasRenderingContext2D | null = null
    try {
      ctx = cv.getContext('2d')
    } catch {
      ctx = null
    }
    if (!ctx) return
    const g = ctx
    let w = 0
    let h = 0
    let drops: number[] = []
    const resize = () => {
      w = cv.width = innerWidth
      h = cv.height = innerHeight
      drops = Array.from({ length: Math.ceil(w / 18) }, () => Math.random() * (h / 18))
    }
    resize()
    addEventListener('resize', resize)

    let last = 0
    let frame = 0
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw)
      if (document.hidden || now - last < 70) return
      last = now
      const light = document.documentElement.dataset.theme === 'light'
      const style = getComputedStyle(document.documentElement)
      g.fillStyle = light ? 'rgba(232,241,245,.14)' : 'rgba(4,9,14,.12)'
      g.fillRect(0, 0, w, h)
      g.font = '14px monospace'
      const calm = style.getPropertyValue('--rain').trim() || '#0a6b4c'
      const hot = style.getPropertyValue('--rain-hot').trim() || '#ff3b5c'
      drops.forEach((y, i) => {
        g.fillStyle = Math.random() < 0.02 ? hot : calm
        g.fillText(GLYPHS[(Math.random() * GLYPHS.length) | 0], i * 18, y * 18)
        drops[i] = y * 18 > h && Math.random() > 0.975 ? 0 : y + 1
      })
    }
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('resize', resize)
    }
  }, [])

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.('.glow') as HTMLElement | null
      if (!el) return
      const r = el.getBoundingClientRect()
      el.style.setProperty('--mx', `${e.clientX - r.left}px`)
      el.style.setProperty('--my', `${e.clientY - r.top}px`)
    }
    addEventListener('pointermove', move, { passive: true })
    return () => removeEventListener('pointermove', move)
  }, [])

  return (
    <div aria-hidden="true">
      <canvas ref={canvas} className="bg-canvas" />
      {WORDS.map((word, i) => (
        <span
          key={word}
          className="lure-float"
          style={{ left: `${5 + i * 12}%`, top: `${55 + ((i * 37) % 35)}%`, animationDelay: `${i * 1.7}s` } as CSSProperties}
        >
          {word}
        </span>
      ))}
      <div className="scanlines" />
    </div>
  )
}
