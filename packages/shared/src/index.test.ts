import { describe, expect, it } from 'vitest'
import { GAME_PHASES } from './index.js'

describe('GAME_PHASES', () => {
  it('lists the game states in order (D-008)', () => {
    expect(GAME_PHASES).toEqual(['lobby', 'question', 'results', 'leaderboard', 'final'])
  })
})
