/** The pages of the site, with an example address for the pages that take a parameter. */
export const navLinks: { to: string; title: string }[] = [
  { to: '/', title: 'Home' },
  { to: '/play/ABC123', title: 'Player game' },
  { to: '/login', title: 'Log in' },
  { to: '/register', title: 'Create account' },
  { to: '/host', title: 'Host dashboard' },
  { to: '/host/quizzes/1', title: 'Quiz editor' },
  { to: '/host/games/1', title: 'Host game control' },
  { to: '/display/ABC123', title: 'Projection screen' },
  { to: '/host/events/1', title: 'Event results' },
  { to: '/admin', title: 'Admin' },
]
