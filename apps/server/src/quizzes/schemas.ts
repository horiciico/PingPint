import { POINTS, QUIZ_LIMITS, TIME_LIMIT } from '@pingpint/shared'
import { z } from 'zod'

// Each message is an error code; parse.ts adds the English. There are upper limits only:
// an unfinished quiz, with empty texts or no correct answer, is saved as it is (D-030).

const text = (max: number, tooLong: string) =>
  z
    .string('invalid_fields')
    .trim()
    .max(max, tooLong)
    // PostgreSQL cannot store this character.
    .refine((value) => !value.includes('\u0000'), 'invalid_fields')

const flag = z.boolean('invalid_fields').default(false)

const whole = ({ min, max, default: fallback }: { min: number; max: number; default: number }, code: string) =>
  z.int(code).min(min, code).max(max, code).default(fallback)

const option = z.object(
  { text: text(QUIZ_LIMITS.optionText, 'option_text_too_long').default(''), isCorrect: flag },
  'invalid_fields',
)

const question = z.object(
  {
    text: text(QUIZ_LIMITS.questionText, 'question_text_too_long').default(''),
    timeLimitSec: whole(TIME_LIMIT, 'time_limit_invalid'),
    points: whole(POINTS, 'points_invalid'),
    options: z
      .array(option, 'invalid_fields')
      .max(QUIZ_LIMITS.options, 'too_many_options')
      .refine((options) => options.filter((o) => o.isCorrect).length <= 1, 'more_than_one_correct')
      .default([]),
  },
  'invalid_fields',
)

export const newQuizSchema = z.object({
  title: text(QUIZ_LIMITS.title, 'title_too_long').default(''),
  description: text(QUIZ_LIMITS.description, 'description_too_long')
    .nullish()
    .transform((value) => value || null),
})

/** A save replaces the whole quiz, so the questions must be sent, even as an empty list. */
export const quizSchema = newQuizSchema.extend({
  questions: z.array(question, 'invalid_fields').max(QUIZ_LIMITS.questions, 'too_many_questions'),
})
