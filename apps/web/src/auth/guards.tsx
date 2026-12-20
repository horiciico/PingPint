import type { PublicUser } from '@pingpint/shared'
import { Link, Navigate, Outlet, useLocation } from 'react-router'
import { useI18n } from '../i18n/context'
import { useAuth } from './context'

// These only decide what is shown. The server checks every protected request itself.
export function ProtectedRoute({ adminOnly = false }: { adminOnly?: boolean }) {
  const { user, isLoading } = useAuth()
  const location = useLocation()
  const { t } = useI18n()

  if (isLoading) {
    return (
      <div className="plain" role="status">
        <p>{t.guard.loading}</p>
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (adminOnly && user.role !== 'ADMIN') {
    return (
      <div className="plain">
        <h1>{t.guard.notAllowed}</h1>
        <p>{t.guard.adminsOnly}</p>
        <p>
          <Link to="/host">{t.guard.toDashboard}</Link>
        </p>
      </div>
    )
  }
  return <Outlet />
}

/** Where a signed-in person starts. */
export const homeOf = (user: PublicUser) => (user.role === 'ADMIN' ? '/admin' : '/host')

/** The landing page is for visitors. While we still ask who is signed in, it is shown. */
export function VisitorsOnly() {
  const { user } = useAuth()
  return user ? <Navigate to={homeOf(user)} replace /> : <Outlet />
}

export const AdminRoute = () => <ProtectedRoute adminOnly />
