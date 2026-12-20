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
