import type { CSSProperties, ReactNode } from 'react'
import { Logo, Reveal } from '../components/Motion'

const RULES = [
  ['Never fetch a submitted URL', 'M12 3v18M3 12h18'],
  ['Never show a green tick', 'M5 12l4 4 10-10'],
  ['Fail closed on any error', 'M6 6l12 12M18 6 6 18'],
  ['Show links defanged, never clickable', 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6'],
  ['Never store or log submissions', 'M6 11V8a6 6 0 0 1 12 0v3M5 11h14v10H5z'],
  ['Never invent metrics', 'M4 20V10m6 10V4m6 16v-7m4 7H2'],
]

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Reveal>
      <section className="space-y-3 border-t border-rule pt-6">
        <h2 className="neon font-display text-xl font-bold">{title}</h2>
        {children}
      </section>
    </Reveal>
  )
}

const initials = (name: string) =>
  name
    .split(' ')
    .filter((w) => /^[A-Z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0])
    .join('')

export default function About() {
  return (
    <div className="max-w-4xl space-y-8">
      <header className="flex items-start gap-4">
        <Logo className="mt-1 size-14 shrink-0" />
        <div>
        <p className="eyebrow">About</p>
        <h1 className="neon mt-1 font-display text-3xl font-bold sm:text-4xl">
          PhisLens
          <span aria-hidden="true" className="caret" />
        </h1>
        <p className="mt-3 text-xl text-ink-soft">
          PhisLens: an integrated machine learning system for URL and email phishing detection. A final-year B.Tech project (Computer Science and Engineering) at KIIT, Bhubaneswar. It checks a URL or an email as plain text and gives an
          advisory result.
        </p>
        </div>
      </header>

      {(TEAM.length > 0 || SUPERVISOR) && (
        <Block title="Team">
          {TEAM.length > 0 && (
            <ul className="stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {TEAM.map((m, i) => (
                <li key={m.name} className="panel glow flex items-center gap-3 p-3 transition-transform hover:-translate-y-0.5" style={{ '--i': i } as CSSProperties}>
                  <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full border border-accent font-display text-sm font-bold text-accent" style={{ boxShadow: '0 0 12px rgb(0 255 156 / .45)' }}>
                    {initials(m.name)}
                  </span>
                  <span>
                    {m.name}
                    {m.roll && <span className="block font-mono text-sm text-ink-soft">{m.roll}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {SUPERVISOR && (
            <p>
              Supervisor: <span className="font-semibold">{SUPERVISOR}</span>
            </p>
          )}
        </Block>
      )}

      <Block title="Rules that never bend">
        <ul className="stagger grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {RULES.map(([text, path], i) => (
            <li key={text} className="panel panel-green flex items-center gap-3 p-3" style={{ '--i': i } as CSSProperties}>
              <svg viewBox="0 0 24 24" aria-hidden="true" className="size-7 shrink-0 fill-none stroke-accent stroke-2" strokeLinecap="round" strokeLinejoin="round">
                <path d={path} />
              </svg>
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </Block>

      <Block title="What we store">
        <p>
          Nothing you check. URLs and emails are analysed in memory and never saved or logged. If you create an account, we store your
          name, your email address and a one-way hash of your password, nothing else.
        </p>
      </Block>

      <Block title="Built with">
        <p>
          React, TypeScript, Vite and Tailwind CSS for the website; FastAPI and SQLite for the server; LightGBM for the URL model; PyTorch,
          Hugging Face Transformers and DistilBERT for the email model.
        </p>
      </Block>

      <Block title="Data and licences">
        <ul className="list-disc space-y-3 pl-5">
          <li>
            <span className="font-semibold">Phishing email corpora curated by Champa et al.</span>, used through the Kaggle dataset{' '}
            <code className="font-mono text-sm">naserabdullahalam/phishing-email-dataset</code> (CEAS-08, SpamAssassin, Nazario, Nigerian
            Fraud, Enron and Ling). Licence: CC BY 4.0.
          </li>
          <li>
            <span className="font-semibold">phishing_pot</span> by rf-peixoto (GitHub), real phishing emails collected by honeypots, used
            only for external testing. Licence: CC BY-NC 4.0, so non-commercial use only.
          </li>
          <li>
            <span className="font-semibold">DistilBERT</span> (<code className="font-mono text-sm">distilbert-base-uncased</code>) by Hugging
            Face, the base of the email model. Licence: Apache 2.0.
          </li>
          <li>The URL model's training sources are listed in the project report.</li>
        </ul>
      </Block>
    </div>
  )
}
