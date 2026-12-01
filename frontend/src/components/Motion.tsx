import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

const prefersReduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** True once the element has scrolled into view. Without IntersectionObserver (old browsers, tests) it is true at once. */
export function useInView<T extends Element>() {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const el = ref.current
    if (seen || !el) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true)
          io.disconnect()
        }
      },
      { threshold: 0.12 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [seen])
  return [ref, seen] as const
}

/** Fades and blurs its children in when they scroll into view. */
export function Reveal({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  const [ref, seen] = useInView<HTMLDivElement>()
  return (
    <div ref={ref} className={`rv ${seen ? 'rv-on' : ''} ${className}`} style={{ '--d': `${delay}s` } as CSSProperties}>
      {children}
    </div>
  )
}

/** Counts up to a number once visible. */
export function CountUp({ to, decimals = 0, suffix = '', duration = 1400 }: { to: number; decimals?: number; suffix?: string; duration?: number }) {
  const [ref, seen] = useInView<HTMLSpanElement>()
  const [value, setValue] = useState(0)
  useEffect(() => {
    if (!seen) return
    if (prefersReduced() || to === 0) {
      setValue(to)
      return
    }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration)
      setValue(to * (1 - Math.pow(1 - p, 3)))
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [seen, to, duration])
  return (
    <span ref={ref}>
      {value.toFixed(decimals)}
      {suffix}
    </span>
  )
}

/** The brand mark: a shield with a hook through it. */
export function Logo({ className = 'size-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={className} fill="none">
      <path d="M20 3 6 8.5v10.2c0 9 6 15.3 14 18.3 8-3 14-9.3 14-18.3V8.5z" stroke="var(--accent)" strokeWidth="2" style={{ filter: 'drop-shadow(0 0 5px var(--accent))' }} />
      <path d="M13 15l7 7 7-7" stroke="var(--cyan)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="20" cy="28" r="2.2" fill="var(--danger)">
        <animate attributeName="opacity" values="1;0.2;1" dur="1.8s" repeatCount="indefinite" />
      </circle>
    </svg>
  )
}

export function Led({ state }: { state: 'on' | 'off' | 'wait' }) {
  return <span aria-hidden="true" className={`led ${state === 'on' ? '' : state}`} />
}

export function RadarSweep({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`radar ${className}`} />
}

/** Scrolling strip of the phrases phishing relies on. Purely decorative. */
export function Ticker({ items }: { items: string[] }) {
  const row = (
    <div className="flex shrink-0 items-center gap-10 pr-10">
      {items.map((t) => (
        <span key={t} className="font-mono text-sm whitespace-nowrap text-danger/80">
          <span className="mr-2 text-accent">▸</span>
          {t}
        </span>
      ))}
    </div>
  )
  return (
    <div aria-hidden="true" className="overflow-hidden border-y border-rule py-2">
      <div className="marquee">
        {row}
        {row}
      </div>
    </div>
  )
}

/** One lane of pulsing nodes, left to right. */
export function Lane({ label, nodes, cyan = false }: { label: string; nodes: string[]; cyan?: boolean }) {
  return (
    <div>
      <p className="eyebrow mb-2" style={cyan ? { color: 'var(--cyan)' } : undefined}>
        {label}
      </p>
      <div className="relative flex flex-wrap items-center gap-2">
        {nodes.map((n, i) => (
          <span key={n} className="contents">
            <span className={`node ${cyan ? 'cy' : ''}`} style={{ '--i': i } as CSSProperties}>
              {n}
            </span>
            {i < nodes.length - 1 && <span className="arrow">›</span>}
          </span>
        ))}
      </div>
    </div>
  )
}

export function IconUrl() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className="size-16 fill-none stroke-current" strokeWidth="2.5" strokeLinecap="round">
      <path d="M26 38a9 9 0 0 0 13 0l8-8a9 9 0 0 0-13-13l-3 3" />
      <path d="M38 26a9 9 0 0 0-13 0l-8 8a9 9 0 0 0 13 13l3-3" />
      <circle cx="52" cy="52" r="7" stroke="var(--accent)" />
      <path d="m57 57 5 5" stroke="var(--accent)" />
    </svg>
  )
}

export function IconMail() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className="size-16 fill-none stroke-current" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="6" y="14" width="46" height="34" rx="3" />
      <path d="m8 17 21 17 21-17" />
      <path d="M30 56c8-2 14-7 14-15v-6l-14-4-14 4v6c0 8 6 13 14 15z" transform="translate(14 -2) scale(.7)" stroke="var(--accent)" />
    </svg>
  )
}
