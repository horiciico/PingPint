/** The states of a game, in order (D-008). The server owns the transitions. */
export const GAME_PHASES = ['lobby', 'question', 'results', 'leaderboard', 'final'] as const

export type GamePhase = (typeof GAME_PHASES)[number]
export * from './auth.js'
export * from './errors.js'
export * from './language.js'
export * from './quiz.js'
export * from './admin.js'
export * from './words.js'
