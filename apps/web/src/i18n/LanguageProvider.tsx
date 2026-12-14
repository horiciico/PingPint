import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { I18nContext } from './context'
import { en } from './en'
import { LANGUAGE_KEY, readLanguage, type Language } from './language'
import { ro } from './ro'

const messages = { en, ro }

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setCurrent] = useState<Language>(readLanguage)

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  const setLanguage = useCallback((next: Language) => {
    setCurrent(next)
    try {
      localStorage.setItem(LANGUAGE_KEY, next)
    } catch {
      // storage blocked: the choice lasts until reload
    }
  }, [])

  const value = useMemo(() => ({ language, setLanguage, t: messages[language] }), [language, setLanguage])

  return <I18nContext value={value}>{children}</I18nContext>
}
