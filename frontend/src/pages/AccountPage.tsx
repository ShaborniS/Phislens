import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { deleteAccount, type User } from '../api'
import { FieldError, INPUT } from '../components/Fields'

export default function AccountPage({ user, onDeleted }: { user: User | null; onDeleted: () => void }) {
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState<string>()
  const [pending, setPending] = useState(false)

  if (!user) {
    return (
      <div className="mx-auto max-w-md">
        <h1 className="neon font-display text-3xl font-bold">Your account</h1>
        <p className="mt-4">
          <Link to="/login" className="font-semibold text-accent underline underline-offset-4">
            Log in
          </Link>{' '}
          to manage your account.
        </p>
      </div>
    )
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(undefined)
    const problem = await deleteAccount(password)
    setPending(false)
    if (problem) {
      setError(problem)
    } else {
      onDeleted()
      navigate('/')
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-8">
      <header>
        <p className="eyebrow">Account</p>
        <h1 className="neon mt-1 font-display text-3xl font-bold">
          Your account
          <span aria-hidden="true" className="caret" />
        </h1>
        <dl className="panel glow mt-5 space-y-1 p-4">
          <div>
            <dt className="inline text-ink-soft">Name: </dt>
            <dd className="inline font-semibold">{user.name}</dd>
          </div>
          <div>
            <dt className="inline text-ink-soft">Email: </dt>
            <dd className="inline font-semibold">{user.email}</dd>
          </div>
        </dl>
      </header>
      <form onSubmit={submit} noValidate className="quarantine panel panel-red space-y-4 p-6">
        <h2 className="font-display text-xl font-bold text-danger">Delete account</h2>
        <p>This removes your name, email and password hash. It cannot be undone.</p>
        <div>
          <label htmlFor="delete-password" className="mb-2 block font-semibold">
            Confirm with your password
          </label>
          <input
            id="delete-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            maxLength={128}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'delete-error' : undefined}
            className={INPUT}
          />
          <FieldError id="delete-error" message={error} />
        </div>
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1 accent-[var(--danger)]" />
          <span>I understand this cannot be undone.</span>
        </label>
        <button
          type="submit"
          disabled={pending || !password || !confirmed}
          className="btn btn-danger w-full"
        >
          {pending ? 'Deleting…' : 'Delete my account'}
        </button>
      </form>
    </div>
  )
}
