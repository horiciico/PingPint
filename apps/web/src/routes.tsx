import type { RouteObject } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import { AdminRoute, ProtectedRoute, VisitorsOnly } from './auth/guards'
import { LanguageProvider } from './i18n/LanguageProvider'
import { Layout } from './Layout'
import { CheckEmail } from './pages/CheckEmail'
import { ForgotPassword } from './pages/ForgotPassword'
import { Admin } from './pages/Admin'
import { AdminDashboard } from './pages/AdminDashboard'
import { AdminQuiz } from './pages/AdminQuiz'
import { AdminReview } from './pages/AdminReview'
import { AdminWords } from './pages/AdminWords'
import { AdminUserQuizzes } from './pages/AdminUserQuizzes'
import { Dashboard } from './pages/Dashboard'
import { Home } from './pages/Home'
import { Login } from './pages/Login'
import {
  EventResults,
  HostGameControl,
  NotFound,
  PlayerGame,
  ProjectionScreen,
} from './pages/pages'
import { QuizEditor } from './pages/QuizEditor'
import { Register } from './pages/Register'
import { ResetPassword } from './pages/ResetPassword'
import { Verify } from './pages/Verify'

export { navLinks } from './navLinks'

export const routes: RouteObject[] = [
  {
    element: (
      <LanguageProvider>
        <AuthProvider>
          <Layout />
        </AuthProvider>
      </LanguageProvider>
    ),
    children: [
      // Public: playing never needs an account (D-023).
      // The landing page is only for visitors; signed-in people go to their dashboard.
      { element: <VisitorsOnly />, children: [{ path: '/', element: <Home /> }] },
      { path: '/play/:code', element: <PlayerGame /> },
      { path: '/display/:code', element: <ProjectionScreen /> },
      { path: '/login', element: <Login /> },
      { path: '/register', element: <Register /> },
      { path: '/check-email', element: <CheckEmail /> },
      { path: '/verify', element: <Verify /> },
      { path: '/forgot-password', element: <ForgotPassword /> },
      { path: '/reset-password', element: <ResetPassword /> },
      {
        element: <ProtectedRoute />,
        children: [
          { path: '/host', element: <Dashboard /> },
          { path: '/host/quizzes/:id', element: <QuizEditor /> },
          { path: '/host/games/:id', element: <HostGameControl /> },
          { path: '/host/events/:id', element: <EventResults /> },
          { path: '/host/*', element: <NotFound /> },
        ],
      },
      {
        element: <AdminRoute />,
        children: [
          { path: '/admin', element: <AdminDashboard /> },
          { path: '/admin/users', element: <Admin /> },
          { path: '/admin/users/:id', element: <AdminUserQuizzes /> },
          { path: '/admin/quizzes/:id', element: <AdminQuiz /> },
          { path: '/admin/words', element: <AdminWords /> },
          { path: '/admin/review', element: <AdminReview /> },
          { path: '/admin/*', element: <NotFound /> },
        ],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
]
