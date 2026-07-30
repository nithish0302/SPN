import { useState, useCallback } from 'react'
import { translations } from '../i18n/translations'

export function useTranslation() {
  const [lang, setLang] = useState(() => localStorage.getItem('spntex_lang') || 'en')

  const t = useCallback((key) => {
    return translations[lang]?.[key] ?? key
  }, [lang])

  const toggleLang = useCallback(() => {
    const newLang = lang === 'en' ? 'ta' : 'en'
    localStorage.setItem('spntex_lang', newLang)
    setLang(newLang)
  }, [lang])

  const setLanguage = useCallback((newLang) => {
    localStorage.setItem('spntex_lang', newLang)
    setLang(newLang)
  }, [])

  return { t, lang, toggleLang, setLanguage }
}
