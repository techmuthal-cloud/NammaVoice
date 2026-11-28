import type { ComponentProps, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { NammaVoiceLogo } from '@/components/brand/NammaVoiceLogo'
import { useLanguage } from '@/i18n/language'
import { cn } from '@/lib/utils'

export interface NavigationItem {
  href: string
  label: string
  icon: LucideIcon
  active?: boolean
  lang?: string
}

export function MobileHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="app-mobile-header">
      <NammaVoiceLogo variant="compact" />
      {children}
    </header>
  )
}

export function DesktopHeader({ children }: { children?: ReactNode }) {
  return <header className="app-desktop-header">{children}</header>
}

function Navigation({
  items,
  className,
}: {
  items: readonly NavigationItem[]
  className: string
}) {
  const { t } = useLanguage()
  return (
    <nav aria-label={t('navigation')} className={className}>
      {items.map(({ href, label, icon: Icon, active, lang }) => (
        <a
          key={href}
          href={href}
          lang={lang}
          aria-current={
            active ? (href.startsWith('#') ? 'location' : 'page') : undefined
          }
        >
          <Icon size={19} aria-hidden="true" />
          <span>{label}</span>
        </a>
      ))}
    </nav>
  )
}

export function BottomNavigation({
  items,
}: {
  items: readonly NavigationItem[]
}) {
  return <Navigation items={items} className="app-bottom-nav" />
}

export function DesktopSidebar({
  items,
  children,
}: {
  items: readonly NavigationItem[]
  children?: ReactNode
}) {
  return (
    <aside className="app-sidebar">
      <NammaVoiceLogo />
      {children}
      <Navigation items={items} className="app-side-nav" />
    </aside>
  )
}

export function ResponsiveContainer({
  className,
  ...props
}: ComponentProps<'div'>) {
  return <div {...props} className={cn('responsive-container', className)} />
}

export function PageContainer({ children }: { children: ReactNode }) {
  return (
    <main className="app-page" id="main-content" tabIndex={-1}>
      <ResponsiveContainer>{children}</ResponsiveContainer>
    </main>
  )
}

export function AppShell({
  navigation,
  languageControl,
  desktopHeader,
  sidebarContent,
  children,
}: {
  navigation: readonly NavigationItem[]
  languageControl?: ReactNode
  desktopHeader?: ReactNode
  sidebarContent?: ReactNode
  children: ReactNode
}) {
  const { t } = useLanguage()
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        {t('skip')}
      </a>
      <MobileHeader>{languageControl}</MobileHeader>
      <DesktopSidebar items={navigation}>{sidebarContent}</DesktopSidebar>
      <div className="app-main">
        <DesktopHeader>{desktopHeader}</DesktopHeader>
        <PageContainer>{children}</PageContainer>
      </div>
      <BottomNavigation items={navigation} />
    </div>
  )
}
