import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import type { EmailResult, Outcome, UrlResult, UrlThresholds } from '../api'
import { UNAVAILABLE, URL_VERDICTS, emailVerdict, type Tone, type Verdict } from '../verdicts'
import { CountUp } from './Motion'

// Written here on purpose: the model's own `note` claims "Calibrated" and ends with a word R2 keeps off the page.
const EMAIL_DISCLAIMER = 'Advisory only. A low phishing score is not a safety guarantee.'
const NO_RULE_MATCHED = 'No strong URL-pattern indicators found'
const CHARACTER_PATTERNS = "The model's score comes from character patterns in this address, which have no plain-language explanation."

export const TONE_TEXT: Record<Tone, string> = {
  danger: 'text-danger',
  warning: 'text-warning',
  'warning-muted': 'text-warning-muted',
  neutral: 'text-neutral',
  unavailable: 'text-unavailable',
}

const TONE_BG: Record<Tone, string> = {
  danger: 'bg-danger',
  warning: 'bg-warning',
  'warning-muted': 'bg-warning-muted',
  neutral: 'bg-neutral',
  unavailable: 'bg-unavailable',
}

const TONE_VAR: Record<Tone, string> = {
  danger: 'var(--danger)',
  warning: 'var(--warning)',
  'warning-muted': 'var(--warning-muted)',
  neutral: 'var(--neutral)',
  unavailable: 'var(--unavailable)',
}

export const TONE_ICON: Record<Tone, ReactNode> = {
  danger: <path d="M8.3 2h7.4L22 8.3v7.4L15.7 22H8.3L2 15.7V8.3zM12 7v6m0 3.5v.5" />,
  warning: <path d="M12 3 22 20H2zM12 10v5m0 2.5v.5" />,
  'warning-muted': <path d="M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7m0 3v.5" />,
  neutral: <path d="M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM8 12h8" />,
  unavailable: <path d="M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM5.6 5.6l12.8 12.8" />,
}

export function Headline({ verdict }: { verdict: Verdict }) {
  return (
    <div className={`flex items-start gap-3 ${TONE_TEXT[verdict.tone]}`}>
      <span className={`stamp relative mt-0.5 shrink-0 ${verdict.tone === 'danger' ? 'shake' : ''}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-9 fill-none stroke-current stroke-2" style={{ filter: 'drop-shadow(0 0 6px currentColor)' }}>
          {TONE_ICON[verdict.tone]}
        </svg>
      </span>
      <div>
        <h2 className="font-display text-xl leading-tight font-bold sm:text-2xl">{verdict.badge}</h2>
        {verdict.subtext && <p className="mt-1 text-ink">{verdict.subtext}</p>}
      </div>
    </div>
  )
}

export function Sheet({ children, tone }: { children: ReactNode; tone: Tone }) {
  return (
    <article className={`sheet brackets ${tone === 'danger' ? 'tone-danger' : 'reveal'}`} style={{ '--tone': TONE_VAR[tone] } as CSSProperties}>
      <div aria-hidden="true" className={`h-1.5 ${TONE_BG[tone]}`} style={{ boxShadow: `0 0 14px ${TONE_VAR[tone]}` }} />
      <div className="relative space-y-6 p-5 sm:p-7">{children}</div>
    </article>
  )
}

function Footer({ version, text }: { version?: string; text?: string }) {
  return (
    <footer className="border-t border-rule pt-4 text-sm text-ink-soft">
      {version && <p className="font-mono text-xs">{version}</p>}
      {text && <p className="mt-1">{text}</p>}
    </footer>
  )
}

export function Label({ children }: { children: ReactNode }) {
  return <h3 className="eyebrow mb-2">{children}</h3>
}

function Bar({ label, percent, unit, tone, marks = [] }: { label: string; percent: number; unit: string; tone: Tone; marks?: number[] }) {
  return (
    <div>
      <div className="flex justify-between font-mono text-sm">
        <span>{label}</span>
        <span>
          {percent.toFixed(1)}
          {unit}
        </span>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="relative mt-1 h-3 rounded-sm border border-rule bg-paper"
      >
        <div className={`fill h-full ${TONE_BG[tone]}`} style={{ width: `${percent}%`, boxShadow: `0 0 12px ${TONE_VAR[tone]}` }} />
        {marks.map((mark) => (
          <div key={mark} data-testid="band-mark" className="absolute -inset-y-1 w-0.5 bg-ink ring-1 ring-sheet" style={{ left: `${mark}%` }} />
        ))}
      </div>
    </div>
  )
}

/** Half-circle score dial. Drawn from the same score as the bar below it; the bar stays the accessible meter. */
function Gauge({ score, tone, marks }: { score: number; tone: Tone; marks: number[] }) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setReady(true))
    return () => cancelAnimationFrame(frame)
  }, [])
  const R = 80
  const C = Math.PI * R
  const point = (value: number, radius: number) => {
    const a = Math.PI * (1 - value / 100)
    return [100 + radius * Math.cos(a), 100 - radius * Math.sin(a)]
  }
  return (
    <div aria-hidden="true" className="mx-auto w-full max-w-64">
      <svg viewBox="0 0 200 118" className="w-full overflow-visible" style={{ color: TONE_VAR[tone] }}>
        <path d="M20 100A80 80 0 0 1 180 100" fill="none" stroke="var(--rule)" strokeWidth="12" strokeLinecap="round" />
        <path
          className="gauge-arc"
          d="M20 100A80 80 0 0 1 180 100"
          fill="none"
          stroke="currentColor"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={ready ? C * (1 - score / 100) : C}
          style={{ filter: 'drop-shadow(0 0 6px currentColor)' }}
        />
        {marks.map((m) => {
          const [x1, y1] = point(m, 68)
          const [x2, y2] = point(m, 94)
          return <line key={m} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--ink)" strokeWidth="2" />
        })}
        <g className="gauge-needle" style={{ transform: `rotate(${ready ? -90 + score * 1.8 : -90}deg)` }}>
          <line x1="100" y1="100" x2="100" y2="34" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </g>
        <circle cx="100" cy="100" r="6" fill="currentColor" />
      </svg>
      <p className="-mt-9 mb-3 text-center font-display text-3xl font-bold" style={{ color: TONE_VAR[tone], textShadow: '0 0 14px currentColor' }}>
        <CountUp to={Math.round(score)} />
      </p>
    </div>
  )
}

/** Copies a plain-text summary of a result. Only defanged links and the verdict go in; the submitted text never does. */
export function CopyReport({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
    }
  }
  return (
    <button type="button" onClick={copy} className="btn-ghost">
      {copied ? 'Report copied' : 'Copy report'}
    </button>
  )
}

function DefangedUrl({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
    }
  }
  return (
    <div>
      <Label>Checked as text, not opened</Label>
      <div className="quarantine flex flex-wrap items-center justify-between gap-3 bg-paper p-3">
        <code className="min-w-0 font-mono text-sm break-all">{text}</code>
        <button type="button" onClick={copy} className="btn-ghost shrink-0">
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  )
}

/** The service's evidence rules skip the character-pattern scores, so a flagged URL can match
 * no rule. "No strong indicators" beside a warning badge reads as a contradiction. */
export function explainEvidence(result: UrlResult, limit?: number): string[] {
  return result.evidence
    .slice(0, limit)
    .map((item) => (item === NO_RULE_MATCHED && result.band !== 'Low' ? CHARACTER_PATTERNS : item))
}

function urlReport(result: UrlResult, badge: string, evidence: string[]) {
  return [
    'TrueNexus report (advisory)',
    `Result: ${badge}`,
    `Risk score: ${result.score.toFixed(1)} / 100`,
    `Link (defanged, never opened): ${result.url_defanged}`,
    ...evidence.map((e) => `- ${e}`),
    result.disclaimer,
  ].join('\n')
}

export function UrlCard({ result, thresholds }: { result: UrlResult; thresholds: UrlThresholds | null }) {
  const verdict = URL_VERDICTS[result.band]
  const evidence = explainEvidence(result, result.band === 'High' ? 3 : undefined)
  return (
    <Sheet tone={verdict.tone}>
      <Headline verdict={verdict} />
      <div>
        <Gauge score={result.score} tone={verdict.tone} marks={thresholds ? [thresholds.thr_medium, thresholds.thr_high] : []} />
        <Bar
          label="Risk score"
          percent={result.score}
          unit=" / 100"
          tone={verdict.tone}
          marks={thresholds ? [thresholds.thr_medium, thresholds.thr_high] : []}
        />
        {thresholds && (
          <p className="mt-2 font-mono text-xs text-ink-soft">
            Marks: Suspicious from {thresholds.thr_medium.toFixed(1)}, High from {thresholds.thr_high.toFixed(1)}
          </p>
        )}
      </div>
      <div>
        <Label>What to do</Label>
        <p className="font-semibold">{verdict.action}</p>
      </div>
      <div>
        <Label>Why?</Label>
        {evidence.length > 0 ? (
          <ul className="list-disc space-y-1 pl-5">
            {evidence.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        ) : (
          <p>{result.note}</p>
        )}
      </div>
      <DefangedUrl text={result.url_defanged} />
      <CopyReport text={urlReport(result, verdict.badge, evidence)} />
      <Footer version={result.model} text={result.disclaimer} />
    </Sheet>
  )
}

export function EmailCard({ result }: { result: EmailResult }) {
  const verdict = emailVerdict(result)
  const rows = [
    { label: 'LEGITIMATE', tone: 'neutral' },
    { label: 'SPAM', tone: 'warning' },
    { label: 'PHISHING', tone: 'danger' },
  ] as const
  const top = rows.reduce((a, b) => (result.probabilities[b.label] > result.probabilities[a.label] ? b : a))
  return (
    <Sheet tone={verdict.tone}>
      <Headline verdict={verdict} />
      <div className="space-y-3">
        {rows.map(({ label, tone }) => (
          <Bar key={label} label={label} percent={result.probabilities[label] * 100} unit="%" tone={tone} />
        ))}
      </div>
      <div>
        <Label>Why?</Label>
        <p>
          The model gave its highest probability to {top.label}, at {(result.probabilities[top.label] * 100).toFixed(1)}%.
        </p>
        {result.truncated && <p className="mt-2">Long email: only the start and end were analysed.</p>}
      </div>
      <Footer version={result.model_version} text={EMAIL_DISCLAIMER} />
    </Sheet>
  )
}

const SCAN_STEPS = {
  url: ['Tidying the address text', 'Reading character patterns', 'Measuring lure words and look-alikes', 'Scoring 0 to 100'],
  email: ['Cleaning the message text', 'Masking links and addresses', 'Reading the wording with the language model', 'Scoring every link found'],
}

/** Shown while a check is running: a short terminal-style log. It only describes the stages; it reports nothing about the input. */
function ScanPanel({ kind }: { kind: 'url' | 'email' }) {
  return (
    <div className="panel brackets p-6 sm:p-7" aria-label="Checking" style={{ '--tone': 'var(--accent)' } as CSSProperties}>
      <p className="eyebrow">Analysing as text · nothing is opened</p>
      <ul className="mt-4 space-y-2 font-mono text-sm">
        {SCAN_STEPS[kind].map((line, i) => (
          <li key={line} className="scan-line" style={{ '--i': i } as CSSProperties}>
            <span className="text-accent">$</span> {line}
            <span className="text-ink-soft">…</span>
          </li>
        ))}
      </ul>
      <div className="scan-bar mt-5" />
    </div>
  )
}

/** The shared result region: scan animation, unavailable card, inline error, toast, or the result. */
export function ResultRegion<T>({
  outcome,
  pending,
  render,
  kind = 'url',
}: {
  outcome: Outcome<T> | null
  pending: boolean
  render: (data: T) => ReactNode
  kind?: 'url' | 'email'
}) {
  return (
    <>
      <div aria-live="polite" className="mt-8 lg:sticky lg:top-6 lg:mt-0">
        {!pending && (!outcome || outcome.kind === 'invalid' || outcome.kind === 'rate_limited') && (
          <div aria-hidden="true" className="relative hidden min-h-96 items-center justify-center overflow-hidden rounded-[10px] border border-dashed border-rule p-8 font-mono text-sm text-ink-soft lg:flex">
            <div className="radar left-1/2 top-1/2 w-72 -translate-x-1/2 -translate-y-1/2 opacity-30" />
            <span className="relative">Result appears here</span>
          </div>
        )}
        {pending && <ScanPanel kind={kind} />}
        {outcome?.kind === 'ok' && render(outcome.data)}
        {outcome?.kind === 'unavailable' && (
          <Sheet tone="unavailable">
            <Headline verdict={UNAVAILABLE} />
          </Sheet>
        )}
      </div>
      {outcome?.kind === 'rate_limited' && (
        <div role="status" className="reveal fixed right-4 bottom-4 left-4 z-[80] rounded-md border border-warning bg-sheet p-4 text-warning sm:left-auto" style={{ boxShadow: '0 0 20px rgb(255 176 32 / .35)' }}>
          Too many checks — wait a minute
        </div>
      )}
    </>
  )
}
