import { describe, expect, it } from 'vitest'
import { QUIZ_LIMITS } from './quiz.js'
import { findForbidden, isValidWord, normalizeWord, quizTexts, WORD_MAX, WORD_MIN } from './words.js'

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

describe('findForbidden (D-037)', () => {
  const list = new Set(['tigara', 'casino', 'abc'])

  it('ignores capitals and diacritics', () => expect(findForbidden(['O ȚIGARĂ bună'], list)).toEqual(['tigara']))
  it('matches whole words only', () => expect(findForbidden(['casinoul, tigarale, abcd'], list)).toEqual([]))
  it('splits on hyphens and apostrophes', () => expect(findForbidden(["tigara-mea, d'casino"], list)).toEqual(['tigara', 'casino']))
  it('keeps digits inside a word', () => expect(findForbidden(['abc1 1abc'], list)).toEqual([]))
  it('reports each word once, in the order found', () => expect(findForbidden(['casino', 'Tigara casino'], list)).toEqual(['casino', 'tigara']))
  it('finds nothing in empty texts or with an empty list', () => {
    expect(findForbidden(['', '  '], list)).toEqual([])
    expect(findForbidden(['casino'], new Set())).toEqual([])
  })
  it('checks a maximum-size quiz against a list of 10,000 words in under 200 ms', () => {
    const big = new Set(Array.from({ length: 10_000 }, (_, i) => `word${i}x`))
    big.add('casino')
    const text = (n: number) => Array.from({ length: n }, (_, i) => `cuvânt${i}`).join(' ').slice(0, n)
    const quiz = {
      title: text(QUIZ_LIMITS.title),
      description: text(QUIZ_LIMITS.description),
      questions: Array.from({ length: QUIZ_LIMITS.questions }, () => ({
        text: text(QUIZ_LIMITS.questionText),
        options: Array.from({ length: QUIZ_LIMITS.options }, () => ({ text: text(QUIZ_LIMITS.optionText) })),
      })),
    }
    quiz.questions[99]!.options[3]!.text = 'a casino'
    const started = performance.now()
    const found = findForbidden(quizTexts(quiz), big)
    expect(performance.now() - started).toBeLessThan(200)
    expect(found).toEqual(['casino'])
  })
})

describe('quizTexts', () => {
  it('lists the title, description, questions and answers, skipping a missing description', () => {
    const q = { text: 'Q', options: [{ text: 'A' }, { text: 'B' }] }
    expect(quizTexts({ title: 'T', description: 'D', questions: [q] })).toEqual(['T', 'D', 'Q', 'A', 'B'])
    expect(quizTexts({ title: 'T', description: null, questions: [] })).toEqual(['T'])
  })
})
