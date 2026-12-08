import type { IconName } from './Icon'

/** The pages of the site, with an example address for the pages that take a parameter. */
export const navLinks: { to: string; title: string; group: string; icon: IconName }[] = [
  { to: '/', title: 'Home', group: 'Play', icon: 'home' },
  { to: '/play/ABC123', title: 'Player game', group: 'Play', icon: 'play' },
  { to: '/display/ABC123', title: 'Projection screen', group: 'Play', icon: 'screen' },
  { to: '/host', title: 'Host dashboard', group: 'Host', icon: 'host' },
  { to: '/host/quizzes/1', title: 'Quiz editor', group: 'Host', icon: 'edit' },
  { to: '/host/games/1', title: 'Host game control', group: 'Host', icon: 'play' },
  { to: '/host/events/1', title: 'Event results', group: 'Host', icon: 'list' },
  { to: '/login', title: 'Log in', group: 'Account', icon: 'login' },
  { to: '/register', title: 'Create account', group: 'Account', icon: 'user' },
  { to: '/admin', title: 'Admin', group: 'Platform', icon: 'shield' },
]
