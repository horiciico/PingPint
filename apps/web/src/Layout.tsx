import { NavLink, Outlet } from 'react-router'
import { navLinks } from './navLinks'

export function Layout() {
  return (
    <>
      <nav>
        <ul>
          {navLinks.map(({ to, title }) => (
            <li key={to}>
              <NavLink to={to} end>
                {title}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <main>
        <Outlet />
      </main>
    </>
  )
}
