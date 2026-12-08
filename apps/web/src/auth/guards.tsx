import { Link, Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from './context'

// These only decide what is shown. The server checks every protected request itself.
export function ProtectedRoute({ adminOnly = false }: { adminOnly?: boolean }) {
  const { user, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return (
      <div className="plain" role="status">
        <p>Loading…</p>
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  if (adminOnly && user.role !== 'ADMIN') {
    return (
      <div className="plain">
        <h1>Not allowed</h1>
        <p>This page is for administrators.</p>
        <p>
          <Link to="/host">Go to your dashboard</Link>
        </p>
      </div>
    )
  }
  return <Outlet />
}

export const AdminRoute = () => <ProtectedRoute adminOnly />
