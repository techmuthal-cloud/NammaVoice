import { useEffect, useState, type ReactNode } from 'react'
import { LanguageContext } from './language'
import { locales, type Locale } from './messages'

const preferenceKey = 'nammavoice.locale.v1'

function readLocale(): Locale {
  try {
    return (
      locales.find(
        (locale) => locale === localStorage.getItem(preferenceKey),
      ) ?? 'en-IN'
    )
  } catch {
    return 'en-IN'
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState(readLocale)
  useEffect(() => {
    document.documentElement.lang = locale
    try {
      localStorage.setItem(preferenceKey, locale)
    } catch {
      // The in-memory selection still works when browser storage is disabled.
    }
  }, [locale])

  return (
    <LanguageContext value={{ locale, setLocale }}>{children}</LanguageContext>
  )
}
