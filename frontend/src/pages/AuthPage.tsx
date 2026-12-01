import { useState, type CSSProperties, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { login, signup, type User } from '../api'
import { passwordStrength } from '../anatomy'
import { Logo } from '../components/Motion'
import { FieldError, INPUT } from '../components/Fields'

export default function AuthPage({ mode, onAuth }: { mode: 'login' | 'signup'; onAuth: (user: User) => void }) {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string>()
  const [pending, setPending] = useState(false)
  const [reveal, setReveal] = useState(false)
  const signingUp = mode === 'signup'
  const strength = passwordStrength(password)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(undefined)
    const outcome = signingUp ? await signup(name, email, password) : await login(email, password)
    setPending(false)
    if (outcome.kind === 'ok') {
      onAuth(outcome.user)
      navigate('/')
    } else {
      setError(outcome.message)
    }
  }

  return (
    <div className="mx-auto max-w-md">
      <div className="flex items-center gap-3">
        <Logo className="size-12" />
        <div>
          <p className="eyebrow">Access terminal</p>
          <h1 className="neon font-display text-3xl font-bold">
            {signingUp ? 'Create an account' : 'Log in'}
            <span aria-hidden="true" className="caret" />
          </h1>
        </div>
      </div>
      <form onSubmit={submit} noValidate className="panel brackets glow mt-8 space-y-5 p-6 sm:p-8" style={{ '--tone': 'var(--accent)' } as CSSProperties}>
        {signingUp && (
          <div>
            <label htmlFor="name" className="mb-2 block font-semibold">
              Name
            </label>
            <input id="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} className={INPUT} />
          </div>
        )}
        <div>
          <label htmlFor="email" className="mb-2 block font-semibold">
            Email
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            maxLength={254}
            className={INPUT}
          />
        </div>
        <div>
          <label htmlFor="password" className="mb-2 block font-semibold">
            Password {signingUp && <span className="font-normal text-ink-soft">(at least 8 characters)</span>}
          </label>
          <div className="flex gap-2">
          <input
            id="password"
            type={reveal ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={signingUp ? 'new-password' : 'current-password'}
            maxLength={128}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'auth-error' : undefined}
            className={INPUT}
          />
          <button type="button" onClick={() => setReveal((v) => !v)} aria-pressed={reveal} className="btn-ghost shrink-0">
            {reveal ? 'Hide' : 'Show'}
          </button>
          </div>
          {signingUp && password && (
            <div className="mt-2" aria-hidden="true">
              <div className="strength h-1.5 overflow-hidden rounded bg-rule">
                <i style={{ width: `${strength.score * 25}%`, background: ['', 'var(--danger)', 'var(--warning)', 'var(--cyan)', 'var(--accent)'][strength.score] }} />
              </div>
            </div>
          )}
          {signingUp && password && <p className="mt-1 font-mono text-xs text-ink-soft">Strength: {strength.label}</p>}
          <FieldError id="auth-error" message={error} />
        </div>
        <button
          type="submit"
          disabled={pending || !email.trim() || !password || (signingUp && !name.trim())}
          data-pending={pending}
          className="btn w-full"
        >
          {pending ? 'Please wait…' : signingUp ? 'Create account' : 'Log in'}
        </button>
      </form>
      <p className="mt-5 text-sm text-ink-soft">
        {signingUp ? 'Already have an account? ' : 'New here? '}
        <Link to={signingUp ? '/login' : '/signup'} className="font-semibold text-accent underline underline-offset-4">
          {signingUp ? 'Log in' : 'Create an account'}
        </Link>
      </p>
    </div>
  )
}
