import { createContext, useContext } from 'react'
import { useTranslation } from '../hooks/useTranslation'

export const LangContext = createContext(null)

export function LangProvider({ children }) {
  const { t, lang, toggleLang, setLanguage } = useTranslation()
  return (
    <LangContext.Provider value={{ t, lang, toggleLang, setLanguage }}>
      <div className={lang === 'ta' ? 'lang-ta' : ''}>
        {children}
      </div>
    </LangContext.Provider>
  )
}

export function useLang() {
  const ctx = useContext(LangContext)
  if (!ctx) throw new Error('useLang must be used within LangProvider')
  return ctx
}
