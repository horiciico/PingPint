import { BAN_DAYS, isValidWord, normalizeWord, REASON_MAX } from '@pingpint/shared'
import { z } from 'zod'

// The message is an error code; parse.ts adds the English.
export const usersQuerySchema = z.object({
  // A whole number from 1, as the query string gives it.
  page: z
    .string('invalid_fields')
    .regex(/^[1-9]\d{0,8}$/, 'invalid_fields')
    .transform(Number)
    .optional(),
})

/** The roles an admin can give (D-031). */
export const roleSchema = z.object({ role: z.enum(['ADMIN', 'HOST'], 'role_invalid') })

/** Why an admin deletes a quiz (D-034): free text, which the owner is emailed. */
export const reasonSchema = z.object({
  reason: z.string('reason_invalid').trim().min(1, 'reason_invalid').max(REASON_MAX, 'reason_invalid'),
})

/** A ban (D-036): a reason, and 1, 7 or 30 days; no days means until an admin lifts it. */
export const banSchema = reasonSchema.extend({
  days: z
    .number('days_invalid')
    .refine((days) => (BAN_DAYS as readonly number[]).includes(days), 'days_invalid')
    .nullish(),
})

/** A forbidden word (D-037): normalized, then one run of letters or digits of 2 to 40 characters. */
export const wordSchema = z.object({
  word: z
    .string('word_invalid')
    .transform(normalizeWord)
    .refine(isValidWord, 'word_invalid'),
})

/** An admin's decision on a quiz in review (D-039): rejecting needs a reason, approving ignores one. */
export const decisionSchema = z
  .object({ decision: z.enum(['APPROVED', 'REJECTED'], 'decision_invalid'), reason: z.unknown().optional() })
  .superRefine((input, ctx) => {
    if (input.decision === 'REJECTED' && !reasonSchema.shape.reason.safeParse(input.reason).success) {
      ctx.addIssue({ code: 'custom', path: ['reason'], message: 'reason_invalid' })
    }
  })
  .transform((input) =>
    input.decision === 'APPROVED'
      ? { decision: 'APPROVED' as const }
      : { decision: 'REJECTED' as const, reason: reasonSchema.shape.reason.parse(input.reason) },
  )
