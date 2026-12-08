import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { useAuth } from './auth/context'
import { Icon } from './Icon'
import { navLinks } from './navLinks'
import { useTheme } from './theme'

function Brand() {
  return (
    <Link className="brand" to="/">
      <span className="brand-mark" aria-hidden="true">
        <Icon name="play" />
      </span>
      PingPint
    </Link>
  )
}

export function Layout() {
  const [open, setOpen] = useState(false)
  const [, toggleTheme] = useTheme()
  const { user, isLoading, logout } = useAuth()
  const navigate = useNavigate()
  const [logoutFailed, setLogoutFailed] = useState(false)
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

  async function signOut() {
    setOpen(false)
    setLogoutFailed(false)
    // Leave first, so a protected page does not send us to the login screen.
    await navigate('/')
    await logout().catch(() => setLogoutFailed(true))
  }

  // What this person may see. While we do not know yet, only the public pages.
  const links = navLinks.filter(({ group }) => {
    if (group === 'Host') return user !== null
    if (group === 'Platform') return user?.role === 'ADMIN'
    if (group === 'Account') return !isLoading && !user
    return true
  })
  const groups = [...new Set(links.map((l) => l.group))]

  const themeButton = (
    <button type="button" className="btn btn-ghost btn-icon" aria-label="Switch light or dark theme" onClick={toggleTheme}>
      <Icon name="sun" />
    </button>
  )

  return (
    <div className={open ? 'nav-open' : undefined}>
      <header className="topbar">
        <button
          ref={menuButton}
          type="button"
          className="btn btn-ghost btn-icon"
          aria-label="Open menu"
          aria-expanded={open}
          aria-controls="nav"
          onClick={() => setOpen((o) => !o)}
        >
          <Icon name="menu" />
        </button>
        <Brand />
        <div className="topbar-end">
          {themeButton}
          {user && (
            <>
              <span className="badge" title={user.email}>
                <span className="user-name">{user.name}</span>
              </span>
              <button type="button" className="btn btn-secondary" onClick={signOut}>
                Log out
              </button>
            </>
          )}
          {!user && !isLoading && (
            <>
              <Link className="btn btn-ghost" to="/login">
                Log in
              </Link>
              <Link className="btn btn-secondary" to="/register">
                Create account
              </Link>
            </>
          )}
        </div>
      </header>

      <div className="nav-scrim" onClick={() => setOpen(false)} />
      <nav ref={nav} className="nav" id="nav" aria-label="Main">
        <div className="nav-head">
          <Brand />
          <button type="button" className="btn btn-ghost btn-icon" aria-label="Close menu" onClick={() => setOpen(false)}>
            <Icon name="x" />
          </button>
        </div>
        {groups.map((group) => (
          <div key={group} className="nav-group">
            <div className="nav-label">{group}</div>
            {links
              .filter((l) => l.group === group)
              .map(({ to, title, icon }) => (
                <NavLink key={to} className="nav-link" to={to} end onClick={() => setOpen(false)}>
                  <Icon name={icon} />
                  {title}
                </NavLink>
              ))}
          </div>
        ))}
        {user && (
          <div className="nav-group">
            <div className="nav-label">Account</div>
            <div className="nav-user">
              {user.name}
              <span>{user.email}</span>
            </div>
            <button type="button" className="nav-link" onClick={signOut}>
              <Icon name="login" />
              Log out
            </button>
          </div>
        )}
      </nav>

      {logoutFailed && (
        <div className="alert banner" role="alert">
          Couldn't log out. Check your connection and try again.
        </div>
      )}

      <main className="page">
        <Outlet />
      </main>
    </div>
  )
}
