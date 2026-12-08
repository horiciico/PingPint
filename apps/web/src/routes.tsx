import type { RouteObject } from 'react-router'
import { Layout } from './Layout'
import { Home } from './pages/Home'
import {
  Admin,
  EventResults,
  HostDashboard,
  HostGameControl,
  Login,
  NotFound,
  PlayerGame,
  ProjectionScreen,
  QuizEditor,
  Register,
} from './pages/pages'

export { navLinks } from './navLinks'

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/play/:code', element: <PlayerGame /> },
      { path: '/login', element: <Login /> },
      { path: '/register', element: <Register /> },
      { path: '/host', element: <HostDashboard /> },
      { path: '/host/quizzes/:id', element: <QuizEditor /> },
      { path: '/host/games/:id', element: <HostGameControl /> },
      { path: '/display/:code', element: <ProjectionScreen /> },
      { path: '/host/events/:id', element: <EventResults /> },
      { path: '/admin', element: <Admin /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]
