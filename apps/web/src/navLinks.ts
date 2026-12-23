import type { Messages } from './i18n/en'
import type { IconName } from './Icon'

/** The pages of the site, with an example address for the pages that take a parameter. */
export const navLinks: { to: string; key: keyof Messages['pages']; group: keyof Messages['nav']['groups']; icon: IconName }[] = [
  { to: '/play/ABC123', key: 'player', group: 'Play', icon: 'play' },
  { to: '/display/ABC123', key: 'display', group: 'Play', icon: 'screen' },
  { to: '/host', key: 'host', group: 'Host', icon: 'host' },
  { to: '/host/games/1', key: 'game', group: 'Host', icon: 'play' },
  { to: '/host/events/1', key: 'event', group: 'Host', icon: 'list' },
  { to: '/login', key: 'login', group: 'Account', icon: 'login' },
  { to: '/register', key: 'register', group: 'Account', icon: 'user' },
  { to: '/admin', key: 'adminDashboard', group: 'Platform', icon: 'grid' },
  { to: '/admin/users', key: 'adminUsers', group: 'Platform', icon: 'user' },
  { to: '/admin/words', key: 'adminWords', group: 'Platform', icon: 'tag' },
  { to: '/admin/review', key: 'adminReview', group: 'Platform', icon: 'list' },
]
