import { describe, expect, it } from 'vitest'
import { en } from './en'
import { ro } from './ro'

describe('counts in the two languages', () => {
  it('counts questions', () => {
    expect([0, 1, 2, 12, 19, 20, 101, 119].map(en.dashboard.questions)).toEqual([
      '0 questions',
      '1 question',
      '2 questions',
      '12 questions',
      '19 questions',
      '20 questions',
      '101 questions',
      '119 questions',
    ])
    expect([0, 1, 2, 12, 19, 20, 101, 119].map(ro.dashboard.questions)).toEqual([
      '0 întrebări',
      '1 întrebare',
      '2 întrebări',
      '12 întrebări',
      '19 întrebări',
      '20 de întrebări',
      '101 întrebări',
      '119 întrebări',
    ])
  })

  it('counts users', () => {
    expect([0, 1, 2, 12, 20, 24].map(en.admin.count)).toEqual(['0 users', '1 user', '2 users', '12 users', '20 users', '24 users'])
    expect([0, 1, 2, 12, 20, 24].map(ro.admin.count)).toEqual([
      '0 utilizatori',
      '1 utilizator',
      '2 utilizatori',
      '12 utilizatori',
      '20 de utilizatori',
      '24 de utilizatori',
    ])
  })

  it('counts empty answers', () => {
    expect([en.editor.answersEmpty(1), en.editor.answersEmpty(3)]).toEqual(['One answer is empty.', '3 answers are empty.'])
    expect([ro.editor.answersEmpty(1), ro.editor.answersEmpty(3)]).toEqual(['Un răspuns este gol.', '3 răspunsuri sunt goale.'])
  })
})
