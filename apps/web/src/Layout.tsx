import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { RefreshPendingContext, usePendingReviews } from './admin/pending'
import { useAuth } from './auth/context'
import { ConfirmDialog } from './components/ConfirmDialog'
import { useI18n } from './i18n/context'
import { Icon } from './Icon'
import { navLinks } from './navLinks'
import { Banned } from './pages/Banned'
import { useTheme } from './theme'
import { UnsavedContext } from './unsaved'

function Brand() {
  return (
    <Link className="brand" to="/">
      <img className="brand-mark" src="/favicon.png" alt="" width="26" height="26" />
      <span className="brand-name">PingPint</span>
    </Link>
  )
}

const LANGUAGES = [
  { code: 'ro', name: 'Română' },
  { code: 'en', name: 'English' },
] as const

// Design DS-010: docs/design/mocks/DS-010.language-toggle.html. Each name stays in its own language.
function LanguageToggle() {
  const { language, setLanguage, t } = useI18n()
  return (
    <div className="lang" role="group" aria-label={t.language}>
      {LANGUAGES.map(({ code, name }) => (
        <button key={code} type="button" lang={code} aria-label={name} aria-pressed={language === code} onClick={() => setLanguage(code)}>
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  )
}

export function Layout() {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [, toggleTheme] = useTheme()
  const { user, isLoading, logout } = useAuth()
  const navigate = useNavigate()
  const pending = usePendingReviews(user?.role === 'ADMIN' ? user.id : null)
  const [logoutFailed, setLogoutFailed] = useState(false)
  const unsaved = useRef(false)
  const [asking, setAsking] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const nav = useRef<HTMLElement>(null)
  const wasOpen = useRef(false)

  useEffect(() => {
    if (open) nav.current?.querySelector('a')?.focus()
    else if (wasOpen.current) menuButton.current?.focus()
    wasOpen.current = open
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  /** Logs out, after asking when the open page has changes that are not saved. */
  function signOut() {
    setOpen(false)
    if (unsaved.current) setAsking(true)
    else void leave()
  }

  async function leave() {
    setLogoutFailed(false)
    // Signed-in people cannot open the landing page, so log out first, then go there.
    try {
      await logout()
    } catch {
      setLogoutFailed(true)
      return
    }
    await navigate('/', { replace: true })
  }

  // The drawer is only for signed-in people; visitors use the top bar (D-022).
  const links = navLinks.filter(({ group }) => {
    if (group === 'Platform') return user?.role === 'ADMIN'
    // Log in and Create account are for visitors.
    return group !== 'Account'
  })
  const groups = [...new Set(links.map((l) => l.group))]

  const themeButton = (
    <button type="button" className="btn btn-ghost btn-icon" aria-label={t.nav.theme} onClick={toggleTheme}>
      <Icon name="sun" />
    </button>
  )

  // A banned user sees the top bar's preferences and the banned screen at every address: no menu, no links (D-036).
  if (user?.ban) {
    return (
      <div>
        <header className="topbar">
          <span className="brand">
            <img className="brand-mark" src="/favicon.png" alt="" width="26" height="26" />
            <span className="brand-name">PingPint</span>
          </span>
          <div className="topbar-end">
            <LanguageToggle />
            {themeButton}
          </div>
        </header>
        <main className="page banned-page">
          <Banned />
        </main>
      </div>
    )
  }

  return (
    <div className={user ? (open ? 'has-nav nav-open' : 'has-nav') : undefined}>
      <header className="topbar">
        {user && (
          <button
            ref={menuButton}
            type="button"
            className="btn btn-ghost btn-icon"
            aria-label={t.nav.open}
            aria-expanded={open}
            aria-controls="nav"
            onClick={() => setOpen((o) => !o)}
          >
            <Icon name="menu" />
          </button>
        )}
        <Brand />
        <div className="topbar-end">
          <LanguageToggle />
          {themeButton}
          {user && (
            <>
              <span className="badge" title={user.email}>
                <span className="user-name">{user.name}</span>
              </span>
              <button type="button" className="btn btn-secondary" onClick={signOut}>
                {t.nav.logOut}
              </button>
            </>
          )}
          {!user && !isLoading && (
            <>
              <Link className="btn btn-ghost" to="/login">
                {t.nav.logIn}
              </Link>
              <Link className="btn btn-secondary" to="/register">
                {t.pages.register}
              </Link>
            </>
          )}
        </div>
      </header>

      {user && (
        <>
        <div className="nav-scrim" onClick={() => setOpen(false)} />
        <nav ref={nav} className="nav" id="nav" aria-label={t.nav.main}>
          <div className="nav-head">
            <Brand />
            <button type="button" className="btn btn-ghost btn-icon" aria-label={t.nav.close} onClick={() => setOpen(false)}>
              <Icon name="x" />
            </button>
          </div>
          {groups.map((group) => (
            <div key={group} className="nav-group">
              <div className="nav-label">{t.nav.groups[group]}</div>
              {links
                .filter((l) => l.group === group)
                .map(({ to, key, icon }) => (
                  <NavLink key={to} className={key === 'adminReview' ? 'nav-link has-mark' : 'nav-link'} to={to} end onClick={() => setOpen(false)}>
                    <Icon name={icon} />
                    {t.pages[key]}
                    {key === 'adminReview' && pending.count > 0 && (
                      <>
                        <span className="nav-mark" aria-hidden="true">
                          {pending.count > 9 ? '9+' : pending.count}
                        </span>
                        <span className="sr"> {t.admin.pendingWaiting(pending.count)}</span>
                      </>
                    )}
                  </NavLink>
                ))}
            </div>
          ))}
          <div className="nav-group">
            <div className="nav-label">{t.nav.groups.Account}</div>
            <div className="nav-user">
              {user.name}
              <span>{user.email}</span>
            </div>
            <button type="button" className="nav-link" onClick={signOut}>
              <Icon name="login" />
              {t.nav.logOut}
            </button>
          </div>
        </nav>
        </>
      )}

      {logoutFailed && (
        <div className="alert banner" role="alert">
          {t.nav.logOutFailed}
        </div>
      )}

      {asking && (
        <ConfirmDialog
          title={t.unsaved.logOutTitle}
          text={t.unsaved.text}
          cancel={t.unsaved.keep}
          confirm={t.nav.logOut}
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false)
            unsaved.current = false // the page may now be left (QuizEditor)
            void leave()
          }}
        />
      )}

      <main className="page">
        <UnsavedContext value={unsaved}>
          <RefreshPendingContext value={pending.refresh}>
            <Outlet />
          </RefreshPendingContext>
        </UnsavedContext>
      </main>
    </div>
  )
}
