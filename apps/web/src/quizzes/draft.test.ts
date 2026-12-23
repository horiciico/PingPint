import type { Quiz } from '@pingpint/shared'
import { describe, expect, it } from 'vitest'
import { fromQuiz, newQuestion, problemsOf, swap, toBody } from './draft'

const quiz: Quiz = {
  id: 'q1',
  title: 'Friday',
  description: null,
  review: 'APPROVED',
  reviewReason: null,
  createdAt: '2026-12-14T10:00:00.000Z',
  updatedAt: '2026-12-14T10:00:00.000Z',
  questions: [
    {
      id: 'a',
      position: 0,
      text: 'Capital?',
      timeLimitSec: 30,
      points: 2000,
      options: [
        { id: 'o1', position: 0, text: 'Rome', isCorrect: true },
        { id: 'o2', position: 1, text: 'Paris', isCorrect: false },
      ],
    },
  ],
}

describe('quiz draft', () => {
  it('turns a quiz from the server into a draft and back into what the server takes', () => {
    const draft = fromQuiz(quiz)
    expect(draft).toMatchObject({ title: 'Friday', description: '' })
    expect(draft.questions[0].key).toEqual(expect.any(String))
    expect(toBody(draft)).toEqual({
      title: 'Friday',
      description: '',
      questions: [
        {
          text: 'Capital?',
          timeLimitSec: 30,
          points: 2000,
          options: [
            { text: 'Rome', isCorrect: true },
            { text: 'Paris', isCorrect: false },
          ],
        },
      ],
    })
  })

  it('gives each question a key of its own', () => {
    const keys = [...fromQuiz({ ...quiz, questions: [...quiz.questions, ...quiz.questions] }).questions, newQuestion()].map(
      (question) => question.key,
    )
    expect(new Set(keys).size).toBe(3)
  })

  it('starts a new question with 4 empty answers, 20 seconds and 1000 points', () => {
    expect(toBody({ title: '', description: '', questions: [newQuestion()] }).questions[0]).toEqual({
      text: '',
      timeLimitSec: 20,
      points: 1000,
      options: Array.from({ length: 4 }, () => ({ text: '', isCorrect: false })),
    })
  })

  it('swaps two questions without touching the list it was given', () => {
    const list = ['a', 'b', 'c']
    expect(swap(list, 0, 1)).toEqual(['b', 'a', 'c'])
    expect(list).toEqual(['a', 'b', 'c'])
  })

  describe('what is unfinished', () => {
    const question = (text: string, options: [string, boolean][]) => ({
      ...newQuestion(),
      text,
      options: options.map(([text, isCorrect]) => ({ text, isCorrect })),
    })

    it('finds nothing in a finished question', () => {
      expect(problemsOf(question('Q?', [['a', true], ['b', false]]))).toEqual([])
    })

    it('finds a question without text, also when it is only spaces', () => {
      expect(problemsOf(question('  ', [['a', true], ['b', false]]))).toEqual([{ kind: 'text' }])
    })

    it('finds fewer than 2 answers', () => {
      expect(problemsOf(question('Q?', [['a', true]]))).toEqual([{ kind: 'few' }])
      expect(problemsOf(question('Q?', []))).toEqual([{ kind: 'few' }, { kind: 'correct' }])
    })

    it('counts the empty answers', () => {
      expect(problemsOf(question('Q?', [['a', true], [' ', false], ['', false]]))).toEqual([{ kind: 'empty', count: 2 }])
    })

    it('finds no correct answer', () => {
      expect(problemsOf(question('Q?', [['a', false], ['b', false]]))).toEqual([{ kind: 'correct' }])
    })

    it('lists everything at once, in this order', () => {
      expect(problemsOf(newQuestion())).toEqual([{ kind: 'text' }, { kind: 'empty', count: 4 }, { kind: 'correct' }])
    })
  })
})
