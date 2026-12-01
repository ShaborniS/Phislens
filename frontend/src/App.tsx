import { useEffect, useRef, useState } from 'react'
import { NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { getHealth, getMe, logout, type Health, type User } from './api'
import Backdrop from './components/Backdrop'
import { Led, Logo } from './components/Motion'
import About from './pages/About'
import AccountPage from './pages/AccountPage'
import AuthPage from './pages/AuthPage'
import EmailPage from './pages/EmailPage'
import Home from './pages/Home'
import HowItWorks from './pages/HowItWorks'
import UrlPage from './pages/UrlPage'

const THEME_KEY = 'Phislens-theme'

function ThemeToggle() {
  // Dark is the default look. The choice is only a display preference, never anything the visitor submitted.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY)
      if (saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved
    } catch {
      /* storage blocked: keep the default */
    }
  }, [])
  function toggle() {
    const root = document.documentElement
    const next = (root.dataset.theme ?? 'dark') === 'dark' ? 'light' : 'dark'
    root.dataset.theme = next
    try {
      localStorage.setItem(THEME_KEY, next)
    } catch {
      /* ignore */
    }
  }
  return (
    <button type="button" onClick={toggle} className="btn-ghost">
      Theme
    </button>
  )
}

const navClass = ({ isActive }: { isActive: boolean }) => `nav-link ${isActive ? 'is-active' : ''}`

/** Two lights in the header: green when the server reports that model as loaded. */
function ModelLights({ health }: { health: Health | null | undefined }) {
  const state = (loaded?: boolean) => (health === undefined ? 'wait' : health && loaded ? 'on' : 'off')
  const label = (name: string, loaded?: boolean) => `${name} model: ${health === undefined ? 'checking' : health && loaded ? 'ready' : 'not loaded'}`
  return (
    <div className="flex items-center gap-3 font-mono text-xs text-ink-soft" title="Model status">
      <span className="flex items-center gap-1.5" title={label('URL', health?.url_model)}>
        <Led state={state(health?.url_model)} />
        <span aria-hidden="true">URL</span>
      </span>
      <span className="flex items-center gap-1.5" title={label('Email', health?.email_model)}>
        <Led state={state(health?.email_model)} />
        <span aria-hidden="true">MAIL</span>
      </span>
    </div>
  )
}

export default function App() {
  const [health, setHealth] = useState<Health | null | undefined>(undefined)
  const [user, setUser] = useState<User | null>(null)
  const location = useLocation()

  useEffect(() => {
    const controller = new AbortController()
    getHealth(controller.signal).then((h) => {
      if (!controller.signal.aborted) setHealth(h)
    })
    getMe(controller.signal).then((u) => {
      if (!controller.signal.aborted) setUser(u)
    })
    return () => controller.abort()
  }, [])

  // Scroll to the top on navigation, but not on the first load (the browser restores its own position).
  const firstPath = useRef(true)
  useEffect(() => {
    if (firstPath.current) firstPath.current = false
    else window.scrollTo({ top: 0 })
  }, [location.pathname])

  async function signOut() {
    await logout()
    setUser(null)
  }

  return (
    <>
      <Backdrop />
      <div key={location.pathname} aria-hidden="true" className="route-bar" />
      <div className="relative z-10 mx-auto flex min-h-dvh max-w-[90rem] flex-col px-4 sm:px-6 lg:px-10">
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-rule py-4">
          <NavLink to="/" className="group flex items-center gap-2.5">
            <Logo className="size-9 transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110" />
            <span className="neon font-display text-xl font-bold tracking-wider">PhisLens</span>
          </NavLink>
          <nav aria-label="Sections" className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <NavLink to="/url" className={navClass}>
              URL
            </NavLink>
            <NavLink to="/email" className={navClass}>
              Email
            </NavLink>
            <NavLink to="/how-it-works" className={navClass}>
              How it works
            </NavLink>
            <NavLink to="/about" className={navClass}>
              About
            </NavLink>
            {user ? (
              <>
                <NavLink to="/account" className="text-sm text-ink-soft hover:text-ink">
                  Signed in as <span className="font-semibold text-accent">{user.name}</span>
                </NavLink>
                <button type="button" onClick={signOut} className="nav-link cursor-pointer">
                  Log out
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className={navClass}>
                  Log in
                </NavLink>
                <NavLink to="/signup" className="btn px-3! py-1.5! text-xs!">
                  Sign up
                </NavLink>
              </>
            )}
            <ModelLights health={health} />
            <ThemeToggle />
          </nav>
        </header>
        <main className="page-in flex-1 py-8 lg:py-10" key={location.pathname}>
          <Routes location={location}>
            <Route path="/" element={<Home health={health} />} />
            <Route path="/url" element={<UrlPage />} />
            <Route path="/email" element={<EmailPage />} />
            <Route path="/login" element={<AuthPage mode="login" onAuth={setUser} />} />
            <Route path="/signup" element={<AuthPage mode="signup" onAuth={setUser} />} />
            <Route path="/how-it-works" element={<HowItWorks />} />
            <Route path="/about" element={<About />} />
            <Route path="/account" element={<AccountPage user={user} onDeleted={() => setUser(null)} />} />
          </Routes>
        </main>
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-rule py-4 font-mono text-xs text-ink-soft">
          <span>Final-year B.Tech project, KIIT University. Results are advisory.</span>
          <span className="text-accent">&gt; nothing you check is stored<span aria-hidden="true" className="caret" /></span>
        </footer>
      </div>
    </>
  )
}
