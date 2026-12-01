import { useMemo, useState, type FormEvent, type KeyboardEvent } from 'react'
import { analyzeEmail, analyzeEml, type AnalyzeResult } from '../api'
import { AnalysisView } from '../components/Analysis'
import { Examples, FieldError, INPUT, PANES, SectionHead, Submit } from '../components/Fields'
import { ResultRegion } from '../components/Result'
import { EMAIL_EXAMPLES } from '../examples'
import { scanEmail } from '../anatomy'
import { useCheck } from '../useCheck'

const MAX_CHARS = 100_000
const MAX_EML_BYTES = 2 * 1024 * 1024

/** Live pressure-cue count while typing. Word lists only, so it is a hint and never the model's verdict. */
function QuickScan({ text }: { text: string }) {
  const { cues, links } = useMemo(() => scanEmail(text), [text])
  if (!text.trim()) return null
  return (
    <div className="reveal panel p-3 text-sm">
      <p className="eyebrow">Quick scan · local, not the verdict</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className="rounded-full border border-cyan px-2.5 py-0.5 font-mono text-xs text-cyan">
          Links spotted: {links}
          {links > 20 ? ' (first 20 are checked)' : ''}
        </span>
        {cues.length === 0 && <span className="text-ink-soft">No pressure words spotted.</span>}
        {cues.map((c) => (
          <span key={c.id} className="pulse rounded-full border border-warning px-2.5 py-0.5 font-mono text-xs text-warning">
            {c.label} ×{c.count}
          </span>
        ))}
      </div>
    </div>
  )
}

function Tabs({ tab, onChange }: { tab: 'paste' | 'upload'; onChange: (tab: 'paste' | 'upload') => void }) {
  const item = (value: 'paste' | 'upload', label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === value}
      onClick={() => onChange(value)}
      className={`border-b-2 px-1 pb-1 font-semibold transition-colors ${tab === value ? 'border-accent text-accent' : 'border-transparent text-ink-soft hover:border-rule hover:text-ink'}`}
    >
      {label}
    </button>
  )
  return (
    <div role="tablist" aria-label="How to give the email" className="mb-5 flex gap-6">
      {item('paste', 'Paste text')}
      {item('upload', 'Upload .eml')}
    </div>
  )
}

export default function EmailPage() {
  const [tab, setTab] = useState<'paste' | 'upload'>('paste')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string>()
  const { outcome, pending, run } = useCheck<AnalyzeResult>()
  const chars = subject.length + body.length
  const tooLong = chars > MAX_CHARS

  function submit(event?: FormEvent) {
    event?.preventDefault()
    if (tab === 'paste') void run((signal) => analyzeEmail(subject, body, signal))
    else if (file) void run((signal) => analyzeEml(file, signal))
  }

  function submitWithKeys(event: KeyboardEvent) {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && body.trim() && !tooLong && !pending) submit()
  }

  function pickFile(picked: File | undefined) {
    setFile(null)
    setFileError(undefined)
    if (!picked) return
    if (!picked.name.toLowerCase().endsWith('.eml')) setFileError('Choose a .eml file (a saved email).')
    else if (picked.size > MAX_EML_BYTES) setFileError('File is larger than 2 MB.')
    else setFile(picked)
  }

  const serverError = outcome?.kind === 'invalid' ? outcome.message : undefined
  const pasteError = tooLong ? 'Email is longer than 100,000 characters.' : serverError
  const uploadError = fileError ?? serverError
  return (
    <div className={PANES}>
      <div>
        <SectionHead mark="B" title="Check an email">
          The model reads the email text, and every link in it is checked with the URL model. Nothing is stored, and nothing is opened.
        </SectionHead>
        <Tabs tab={tab} onChange={setTab} />
        <form onSubmit={submit} noValidate className="space-y-4">
          {tab === 'paste' ? (
            <>
              <div>
                <label htmlFor="subject" className="mb-2 block font-semibold">
                  Subject <span className="font-normal text-ink-soft">(optional)</span>
                </label>
                <input id="subject" value={subject} onChange={(e) => setSubject(e.target.value)} autoComplete="off" className={INPUT} />
              </div>
              <div>
                <div className="mb-2 flex items-baseline justify-between gap-3">
                  <label htmlFor="body" className="font-semibold">
                    Body
                  </label>
                  <span className={`font-mono text-xs ${tooLong ? 'font-medium text-danger' : 'text-ink-soft'}`}>
                    {chars.toLocaleString('en-IN')} / {MAX_CHARS.toLocaleString('en-IN')}
                  </span>
                </div>
                <textarea
                  id="body"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={10}
                  spellCheck={false}
                  onKeyDown={submitWithKeys}
                  aria-invalid={Boolean(pasteError)}
                  aria-describedby={pasteError ? 'body-error' : undefined}
                  className={`${INPUT} lg:h-[calc(100dvh-33rem)] lg:min-h-28`}
                />
                <FieldError id="body-error" message={pasteError} />
                <p className="mt-1 font-mono text-xs text-ink-soft">Ctrl + Enter to check</p>
              </div>
              <QuickScan text={`${subject}\n${body}`} />
              <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
                <Submit pending={pending} disabled={!body.trim() || tooLong} />
                <button
                  type="button"
                  className="btn-ghost !py-2"
                  onClick={() => {
                    setSubject('')
                    setBody('')
                  }}
                >
                  Clear
                </button>
                <Examples
                  items={EMAIL_EXAMPLES}
                  label={(e) => e.label}
                  onPick={(e) => {
                    setSubject(e.subject)
                    setBody(e.body)
                  }}
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label htmlFor="eml" className="mb-2 block font-semibold">
                  Email file <span className="font-normal text-ink-soft">(.eml, up to 2 MB)</span>
                </label>
                <input
                  id="eml"
                  type="file"
                  accept=".eml,message/rfc822"
                  onChange={(e) => pickFile(e.target.files?.[0])}
                  aria-invalid={Boolean(uploadError)}
                  aria-describedby={uploadError ? 'eml-error' : 'eml-help'}
                  className="field block w-full p-3 text-sm file:mr-4 file:cursor-pointer file:rounded file:border-0 file:bg-accent file:px-3 file:py-1 file:font-semibold file:text-on-accent"
                />
                <p id="eml-help" className="mt-2 text-sm text-ink-soft">
                  In most mail apps: open the email, then Save as or Download message. Attachments are ignored and never opened.
                </p>
                <FieldError id="eml-error" message={uploadError} />
              </div>
              <Submit pending={pending} disabled={!file} />
            </>
          )}
        </form>
      </div>
      <ResultRegion kind="email" outcome={outcome} pending={pending} render={(data) => <AnalysisView result={data} />} />
    </div>
  )
}
