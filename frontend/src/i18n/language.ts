import { createContext, useContext } from 'react'
import { translate, type Locale, type Message } from './messages'

export interface LanguagePreference {
  locale: Locale
  setLocale: (locale: Locale) => void
}

export const LanguageContext = createContext<LanguagePreference>({
  locale: 'en-IN',
  setLocale: () => {},
})

export function useLanguage() {
  const preference = useContext(LanguageContext)
  return {
    ...preference,
    message: (key: Message) => translate(preference.locale, key),
    t: (key: Message) => translate(preference.locale, key).text,
  }
}
