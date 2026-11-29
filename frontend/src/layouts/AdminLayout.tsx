import type { ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AppShell, type NavigationItem } from '@/components/layout/AppShell'
import { ShieldCheck } from '@/components/ui/Icon'
import { LanguageSelector } from '@/components/ui/LanguageSelector'

export function AdminLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()

  const navigation: NavigationItem[] = [
    {
      label: 'Operations Dashboard',
      href: '/',
      icon: ShieldCheck,
      active: pathname === '/' || pathname.startsWith('/admin'),
    },
  ]

  return (
    <AppShell
      navigation={navigation}
      languageControl={<LanguageSelector />}
      desktopHeader={
        <div className="flex w-full items-center justify-end gap-4">
          <a
            href="http://localhost:3000"
            target="_blank"
            rel="noreferrer"
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Citizen Portal (:3000)
          </a>
          <LanguageSelector />
        </div>
      }
      onNavigate={(href) => navigate(href)}
    >
      {children}
    </AppShell>
  )
}
