import { Fragment, type CSSProperties } from 'react'
import { LURES, SAMPLE_URL, anatomize } from '../anatomy'

/** Splits text so lure words can be lit up in red. */
function Lit({ text }: { text: string }) {
  const pattern = new RegExp(`(${LURES.map((w) => w.replace(/-/g, '\\-')).join('|')})`, 'gi')
  return (
    <>
      {text.split(pattern).map((part, i) =>
        i % 2 === 1 ? (
          <span key={i} className="text-danger underline decoration-wavy underline-offset-4">
            {part}
          </span>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  )
}

function Dot() {
  // The "[.]" is drawn by CSS, so the address is shown defanged and the page text never holds a live-looking link.
  return <i aria-hidden="true" className="dot not-italic" />
}

/** Live, local "x-ray" of an address: decoration on the left, the domain that decides the destination highlighted.
 * Heuristic hints only: the model's verdict comes from the server and appears in the result panel. */
export default function UrlAnatomy({ value }: { value: string }) {
  const demo = !value.trim()
  const a = anatomize(demo ? SAMPLE_URL : value)
  if (!a) return null
  let i = 0
  const seg = () => ({ '--i': i++ }) as CSSProperties
  const hasHost = a.name !== ''

  return (
    <section className="panel glow p-4 sm:p-5" aria-label="Address anatomy">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="eyebrow">URL x-ray</h2>
        <span className="font-mono text-xs text-ink-soft">{demo ? 'example · type to try your own' : 'local only · never opened'}</span>
      </div>

      <div key={demo ? 'demo' : 'live'} className="mt-3 overflow-x-auto py-1 font-mono text-base break-all sm:text-lg">
        {a.scheme && (
          <span className="xray-seg text-ink-soft" style={seg()}>
            {a.scheme}://
          </span>
        )}
        {a.userinfo && (
          <span className="xray-seg text-danger" style={seg()}>
            {a.userinfo}@
          </span>
        )}
        {hasHost ? (
          <>
            {a.sub.map((label) => (
              <span key={label} className="xray-seg" style={seg()}>
                <span className={a.decoyBrand && demo ? 'decoy-cut text-ink-soft' : 'text-ink-soft'}>{label}</span>
                <Dot />
              </span>
            ))}
            <span className="xray-seg rounded-sm bg-accent/15 px-0.5 font-semibold text-accent underline decoration-2 underline-offset-4" style={seg()}>
              {a.name}
              <Dot />
              {a.tld.split('.').map((t, k, all) => (
                <Fragment key={t + k}>
                  {t}
                  {k < all.length - 1 && <Dot />}
                </Fragment>
              ))}
            </span>
          </>
        ) : (
          <span className="xray-seg text-ink" style={seg()}>
            {a.isIp ? 'IP address' : 'host not recognised yet'}
          </span>
        )}
        {a.port && (
          <span className="xray-seg text-ink-soft" style={seg()}>
            :{a.port}
          </span>
        )}
        {a.path && (
          <span className="xray-seg text-ink-soft" style={seg()}>
            <Lit text={a.path} />
          </span>
        )}
      </div>

      <p className="mt-2 font-mono text-xs text-ink-soft">
        <span className="text-accent">▮</span> the domain you would actually visit (an estimate) &nbsp;
        <span className="text-danger">▮</span> lure words &nbsp;
        <span>▮</span> decoration
      </p>

      {a.flags.length > 0 && (
        <ul className="stagger mt-3 space-y-1.5 text-sm">
          {a.flags.map((f, k) => (
            <li key={f.id} className="flex gap-2" style={{ '--i': k + 3 } as CSSProperties}>
              <span aria-hidden="true" className={f.level === 'warn' ? 'text-danger' : 'text-warning'}>
                {f.level === 'warn' ? '▲' : '●'}
              </span>
              <span>{f.text}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 border-t border-rule pt-2 text-xs text-ink-soft">Quick hints from the text only. They are not the model’s verdict.</p>
    </section>
  )
}
