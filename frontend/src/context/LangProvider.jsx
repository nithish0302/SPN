import { LangContext } from './LangContext'
import { useTranslation } from '../hooks/useTranslation'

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
