import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { citizenNavigation } from '@/components/layout/citizen-navigation'
import { LanguageSelector } from '@/components/ui/LanguageSelector'
import { useLanguage } from '@/i18n/language'

export function CitizenLayout({ children }: { children: ReactNode }) {
  const { locale } = useLanguage()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  const activeHref = pathname.startsWith('/report')
    ? '/report'
    : pathname.startsWith('/complaints') || pathname.startsWith('/map')
      ? '/complaints'
      : pathname.startsWith('/profile') || pathname.startsWith('/admin')
        ? '/profile'
        : '/'

  const navigation = citizenNavigation(
    locale,
    {
      home: '/',
      report: '/report',
      complaints: '/complaints',
      profile: '/profile',
    },
    activeHref,
  )

  return (
    <AppShell
      navigation={navigation}
      languageControl={<LanguageSelector />}
      desktopHeader={
        <div className="flex w-full items-center justify-end gap-4">
          <LanguageSelector />
        </div>
      }
      onNavigate={(href) => navigate(href)}
    >
      {children}
    </AppShell>
  )
}
