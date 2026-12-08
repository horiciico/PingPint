import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { Icon } from './Icon'
import { navLinks } from './navLinks'
import { useTheme } from './theme'

const groups = [...new Set(navLinks.map((l) => l.group))]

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
          <Link className="btn btn-ghost" to="/login">
            Log in
          </Link>
          <Link className="btn btn-secondary" to="/register">
            Create account
          </Link>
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
            {navLinks
              .filter((l) => l.group === group)
              .map(({ to, title, icon }) => (
                <NavLink key={to} className="nav-link" to={to} end onClick={() => setOpen(false)}>
                  <Icon name={icon} />
                  {title}
                </NavLink>
              ))}
          </div>
        ))}
      </nav>

      <main className="page">
        <Outlet />
      </main>
    </div>
  )
}
