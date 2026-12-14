import { createContext, use } from 'react'
import type { Messages } from './en'
import type { Language } from './language'

export interface I18n {
  language: Language
  setLanguage: (language: Language) => void
  t: Messages
}

export const I18nContext = createContext<I18n | null>(null)

export function useI18n() {
  const i18n = use(I18nContext)
  if (!i18n) throw new Error('useI18n needs a LanguageProvider')
  return i18n
}
