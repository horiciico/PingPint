import { describe, expect, it } from 'vitest'
import { passwordProblem } from './auth.js'

describe('passwordProblem (D-023)', () => {
  it('accepts 8 characters with a capital and a number', () => {
    expect(passwordProblem('Abcdefg1')).toBeNull()
    expect(passwordProblem('Ștefan12')).toBeNull()
  })

  it.each([
    ['Abc1', /at least 8/],
    ['abcdefg1', /capital/],
    ['Abcdefgh', /number/],
    [`A1${'a'.repeat(71)}`, /too long/],
  ])('rejects %s', (password, message) => {
    expect(passwordProblem(password)).toMatch(message)
  })
})
