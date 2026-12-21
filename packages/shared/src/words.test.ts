import { describe, expect, it } from 'vitest'
import { isValidWord, normalizeWord, WORD_MAX, WORD_MIN } from './words.js'

describe('normalizeWord (D-037)', () => {
  it.each([
    ['Casino', 'casino'],
    ['  casino  ', 'casino'],
    ['Țigară', 'tigara'],
    ['ȘCOALĂ', 'scoala'],
    ['ţigară', 'tigara'], // the cedilla forms older keyboards give
    ['îmbrăcăminte', 'imbracaminte'],
    ['Crème', 'creme'],
  ])('%s is stored as %s', (text, word) => expect(normalizeWord(text)).toBe(word))

  it('keeps spaces inside, for the check to refuse', () => expect(normalizeWord('Two Words')).toBe('two words'))
})

describe('isValidWord (D-037)', () => {
  it.each(['ab', 'casino', 'bet365', '123', 'a'.repeat(WORD_MAX)])('accepts %s', (word) => expect(isValidWord(word)).toBe(true))

  it.each([
    ['', 'empty'],
    ['a'.repeat(WORD_MIN - 1), 'too short'],
    ['a'.repeat(WORD_MAX + 1), 'too long'],
    ['two words', 'a space'],
    ['well-known', 'a hyphen'],
    ['what?', 'punctuation'],
    ['a\nb', 'a new line'],
  ])('refuses %j: %s', (word) => expect(isValidWord(word)).toBe(false))
})
