import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Health } from '../api'
import { CountUp, IconMail, IconUrl, Lane, Led, RadarSweep, Reveal, Ticker } from '../components/Motion'
import UrlAnatomy from '../components/UrlAnatomy'

const LURES = ['paypa1[.]com', 'KYC update', 'OTP?', 'free airdrop', 'verify now', 'account suspended', 'secure-verify[.]xyz', 'act within 24 hours', 'login', 'gift card']

function Entry({ to, mark, title, text, ready, icon }: { to: string; mark: string; title: string; text: string; ready: boolean | null; icon: ReactNode }) {
  return (
    <Link to={to} className="panel glow group flex min-h-52 flex-col p-6 transition-all duration-300 hover:-translate-y-1 hover:border-accent sm:p-8 lg:min-h-80">
      <span className="flex items-start justify-between gap-3">
        <span className="font-display text-5xl leading-none font-black text-accent neon lg:text-6xl">{mark}</span>
        <span className="text-cyan transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3">{icon}</span>
      </span>
      <span className="mt-auto pt-6 font-display text-xl font-bold">{title}</span>
      <span className="mt-2 text-ink-soft">{text}</span>
      <span className="mt-4 flex items-center justify-between font-mono text-xs">
        <span className="text-accent transition-transform group-hover:translate-x-1">run a check →</span>
        {ready === false ? (
          <span className="flex items-center gap-1.5 text-danger">
            <Led state="off" /> Model not loaded
          </span>
        ) : (
          <span className="flex items-center gap-1.5 text-ink-soft">
            <Led state={ready ? 'on' : 'wait'} /> {ready ? 'model ready' : 'checking…'}
          </span>
        )}
      </span>
    </Link>
  )
}

const FACTS: { to: number; label: string }[] = [
  { to: 0, label: 'links ever opened' },
  { to: 0, label: 'submissions stored' },
  { to: 20, label: 'links checked per email' },
  { to: 3, label: 'email classes: legitimate, spam, phishing' },
]

const RULES = ['Never opens a link', 'Never sends it to a third party', 'Never gives a green light', 'Fails closed on any error', 'Shows links defanged']

const VERDICTS: { name: string; color: string; text: string; hot?: boolean }[] = [
  { name: 'HIGH', color: 'var(--danger)', text: 'Email is PHISHING, or any link is High', hot: true },
  { name: 'MEDIUM', color: 'var(--warning)', text: 'Email is SPAM, or any link is Suspicious' },
  { name: 'UNCERTAIN', color: '#6c8fb3', text: 'The email model is unsure' },
  { name: 'INCOMPLETE', color: 'var(--unavailable)', text: 'A model failed: never reported as clean' },
  { name: 'LOW', color: 'var(--neutral)', text: 'No warning signs found. Not a guarantee.' },
]

export default function Home({ health }: { health: Health | null | undefined }) {
  const ready = (loaded?: boolean) => (health ? Boolean(loaded) : health === null ? false : null)
  return (
    <div className="space-y-16 lg:space-y-24">
      <section className="relative lg:grid lg:min-h-[calc(100dvh-14rem)] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-center lg:gap-12">
        <RadarSweep className="top-1/2 left-0 w-[min(70vmin,560px)] -translate-x-1/3 -translate-y-1/2 opacity-30" />
        <div className="relative">
          <p className="eyebrow">
            <span className="hook mr-2 text-2xl" aria-hidden="true">
              🎣
            </span>
            AI phishing detection
          </p>
          <h1 className="glitch neon mt-3 font-display text-3xl leading-[1.15] font-black text-accent sm:text-4xl lg:text-5xl">Read the bait without biting it.</h1>
          <p className="mt-5 max-w-prose text-xl text-ink-soft">
            PhisLens checks a URL or an email as plain text and flags phishing patterns. It never opens what you give it, and its results are advisory.
          </p>
          <p className="mt-4 font-mono text-sm text-cyan">Connecting trust. Detecting deception.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/url" className="btn">
              Check a URL
            </Link>
            <Link to="/email" className="btn-ghost !px-5 !py-3 !font-display !text-xs !tracking-widest !uppercase">
              Check an email
            </Link>
          </div>
        </div>
        <div className="relative mt-10 lg:mt-0">
          <UrlAnatomy value="" />
        </div>
      </section>

      <Ticker items={LURES} />

      <section className="grid gap-5 sm:grid-cols-2">
        <Reveal>
          <Entry to="/url" mark="A" title="Check a URL" text="Paste a web address and get a risk band with a score." ready={ready(health?.url_model)} icon={<IconUrl />} />
        </Reveal>
        <Reveal delay={0.12}>
          <Entry to="/email" mark="B" title="Check an email" text="Paste a subject and body and see how the model classes it." ready={ready(health?.email_model)} icon={<IconMail />} />
        </Reveal>
      </section>

      <section>
        <Reveal>
          <p className="eyebrow">Design guarantees</p>
          <h2 className="neon mt-1 font-display text-2xl font-bold sm:text-3xl">Built so it cannot bite back</h2>
        </Reveal>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FACTS.map((f, i) => (
            <Reveal key={f.label} delay={i * 0.1}>
              <div className="panel h-full p-5 text-center">
                <p className="neon font-display text-5xl font-black text-accent">
                  <CountUp to={f.to} />
                </p>
                <p className="mt-2 text-ink-soft">{f.label}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <Reveal delay={0.2}>
          <ul className="mt-6 flex flex-wrap justify-center gap-3">
            {RULES.map((r, i) => (
              <li
                key={r}
                className="rounded-full border border-accent bg-accent/10 px-4 py-2 font-semibold text-accent"
                style={{ animation: 'pulse 2.4s ease-in-out infinite alternate', animationDelay: `${i * 0.3}s` } as CSSProperties}
              >
                {r}
              </li>
            ))}
          </ul>
        </Reveal>
      </section>

      <section>
        <Reveal>
          <p className="eyebrow">Under the hood</p>
          <h2 className="neon mt-1 font-display text-2xl font-bold sm:text-3xl">Two models. One verdict.</h2>
        </Reveal>
        <Reveal delay={0.1}>
          <div className="panel mt-6 space-y-6 p-5 sm:p-7">
            <Lane label="URL PATH" nodes={['URL text', 'Tidy', 'Features', 'Gradient-boosted trees', 'Score 0 to 100']} />
            <Lane label="EMAIL PATH" cyan nodes={['Subject + body', 'Clean + find links', 'DistilBERT', 'Calibrate', 'Email verdict']} />
            <p className="border-l-4 border-accent bg-accent/10 py-3 pr-4 pl-4 font-display font-bold tracking-wide text-accent">WORST SIGNAL WINS</p>
          </div>
        </Reveal>
        <div className="mt-5 grid gap-3">
          {VERDICTS.map((v, i) => (
            <Reveal key={v.name} delay={i * 0.08}>
              <div className="panel flex items-center gap-4 px-4 py-3" style={{ '--k': v.color } as CSSProperties}>
                <span className="w-32 shrink-0 rounded-md py-1.5 text-center font-display text-xs font-bold text-black" style={{ background: v.color, boxShadow: v.hot ? `0 0 22px ${v.color}` : undefined }}>
                  {v.name}
                </span>
                <span>{v.text}</span>
              </div>
            </Reveal>
          ))}
        </div>
        <Reveal delay={0.1}>
          <p className="mt-6 text-center">
            <Link to="/how-it-works" className="btn-ghost !px-5 !py-2">
              See how it works →
            </Link>
          </p>
        </Reveal>
      </section>
    </div>
  )
}
