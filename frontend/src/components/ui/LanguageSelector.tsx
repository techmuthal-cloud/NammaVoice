import { Select } from './Fields'
import { useLanguage } from '@/i18n/language'
import { languageNames, locales } from '@/i18n/messages'

export function LanguageSelector({ disabled }: { disabled?: boolean }) {
  const { locale, setLocale, t } = useLanguage()
  return (
    <Select
      lang={locale}
      labelLang={locale}
      label={t('language')}
      value={locale}
      disabled={disabled}
      onChange={(event) => {
        const nextLocale = locales.find((value) => value === event.target.value)
        if (nextLocale) setLocale(nextLocale)
      }}
    >
      {locales.map((value) => (
        <option key={value} value={value} lang={value}>
          {languageNames[value]}
        </option>
      ))}
    </Select>
  )
}
