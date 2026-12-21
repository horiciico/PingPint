/** The length of a forbidden word (D-037). */
export const WORD_MIN = 2
export const WORD_MAX = 40

/**
 * A word as the forbidden-word list stores it and as matching compares it (D-037): without spaces
 * around it, without diacritics, lowercase. "Țigară " and "tigara" are the same word.
 */
export function normalizeWord(text: string): string {
  return text.trim().normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/** True when a normalized word is one run of letters or digits of an allowed length. */
export function isValidWord(word: string): boolean {
  return word.length >= WORD_MIN && word.length <= WORD_MAX && /^[\p{L}\p{N}]+$/u.test(word)
}

/** A word of the list, as the admin API sends it (C-015). */
export interface ForbiddenWord {
  id: string
  word: string
}
