import { LANGUAGES, type Language } from '@pingpint/shared'

export type { Language }
export const LANGUAGE_KEY = 'pp-lang'

const isLanguage = (value: string | null): value is Language => (LANGUAGES as readonly (string | null)[]).includes(value)

/**
 * The saved choice; else the first of the browser's languages that is Romanian or English;
 * else Romanian (D-029).
 */
export function pickLanguage(saved: string | null, preferred: readonly string[]): Language {
  if (isLanguage(saved)) return saved
  return preferred.map((tag) => tag.toLowerCase().split('-')[0]).find(isLanguage) ?? 'ro'
}

export function readLanguage(): Language {
  let saved = null
  try {
    saved = localStorage.getItem(LANGUAGE_KEY)
  } catch {
    // storage blocked: go by the browser
  }
  return pickLanguage(saved, navigator.languages)
}
