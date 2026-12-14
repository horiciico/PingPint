import { describe, expect, it } from 'vitest'
import { passwordProblem } from './auth.js'

describe('passwordProblem (D-023)', () => {
  it('accepts 8 characters with a capital and a number', () => {
    expect(passwordProblem('Abcdefg1')).toBeNull()
    expect(passwordProblem('Ștefan12')).toBeNull()
  })

  it.each([
    ['Abc1', 'password_too_short'],
    ['abcdefg1', 'password_no_capital'],
    ['Abcdefgh', 'password_no_number'],
    [`A1${'a'.repeat(71)}`, 'password_too_long'],
  ])('rejects %s', (password, code) => {
    expect(passwordProblem(password)).toBe(code)
  })
})
