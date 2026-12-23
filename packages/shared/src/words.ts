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

/** A word of the list, as the admin API sends it (C-017). */
export interface ForbiddenWord {
  id: string
  word: string
}

/** The parts of a quiz that matching reads (D-037): title, description, questions and answers. */
export interface QuizText {
  title: string
  description: string | null
  questions: { text: string; options: { text: string }[] }[]
}

export function quizTexts(quiz: QuizText): string[] {
  const texts = [quiz.title]
  if (quiz.description) texts.push(quiz.description)
  for (const question of quiz.questions) texts.push(question.text, ...question.options.map((option) => option.text))
  return texts
}

/**
 * The listed words found in the texts (D-037): capitals and diacritics ignored, whole words only.
 * A word is a run of letters or digits, so a hyphen or an apostrophe ends it. Each match is
 * reported once, in the order found. `words` holds normalized words; a Set keeps the check fast.
 */
export function findForbidden(texts: readonly string[], words: ReadonlySet<string>): string[] {
  const found = new Set<string>()
  if (words.size === 0) return []
  for (const text of texts) {
    for (const [word] of normalizeWord(text).matchAll(/[\p{L}\p{N}]+/gu)) {
      if (words.has(word)) found.add(word)
    }
  }
  return [...found]
}
