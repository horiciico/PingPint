import type { FastifyReply } from 'fastify'
import type { z } from 'zod'
import { fieldProblems, type FixedCode } from './auth/errors.js'

/**
 * The body checked against a schema, or a 400 that names each bad field (`questions.0.text`).
 * Every message on a field in a schema is an error code; a body that is not an object has no field.
 */
export function parse<T extends z.ZodType>(schema: T, body: unknown, reply: FastifyReply): z.infer<T> | undefined {
  const result = schema.safeParse(body ?? {})
  if (result.success) return result.data
  const fields: Record<string, FixedCode> = {}
  for (const issue of result.error.issues) {
    const code = issue.path.length ? (issue.message as FixedCode) : 'invalid_fields'
    fields[issue.path.join('.') || 'body'] ??= code
  }
  reply.code(400).send(fieldProblems('invalid_fields', fields))
}
