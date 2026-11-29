import type { ComponentProps, ReactNode } from 'react'
import type { LucideIcon } from '@/components/ui/Icon'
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
  onNavigate,
}: {
  items: readonly NavigationItem[]
  className: string
  onNavigate?: (href: string) => void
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
          onClick={
            onNavigate && !href.startsWith('#')
              ? (event) => {
                  event.preventDefault()
                  onNavigate(href)
                }
              : undefined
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
  onNavigate,
}: {
  items: readonly NavigationItem[]
  onNavigate?: (href: string) => void
}) {
  return (
    <Navigation
      items={items}
      className="app-bottom-nav"
      onNavigate={onNavigate}
    />
  )
}

export function DesktopSidebar({
  items,
  children,
  onNavigate,
}: {
  items: readonly NavigationItem[]
  children?: ReactNode
  onNavigate?: (href: string) => void
}) {
  return (
    <aside className="app-sidebar">
      <NammaVoiceLogo />
      {children}
      <Navigation
        items={items}
        className="app-side-nav"
        onNavigate={onNavigate}
      />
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
  onNavigate,
  children,
}: {
  navigation: readonly NavigationItem[]
  languageControl?: ReactNode
  desktopHeader?: ReactNode
  sidebarContent?: ReactNode
  onNavigate?: (href: string) => void
  children: ReactNode
}) {
  const { t } = useLanguage()
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        {t('skip')}
      </a>
      <MobileHeader>{languageControl}</MobileHeader>
      <DesktopSidebar items={navigation} onNavigate={onNavigate}>
        {sidebarContent}
      </DesktopSidebar>
      <div className="app-main">
        <DesktopHeader>{desktopHeader}</DesktopHeader>
        <PageContainer>{children}</PageContainer>
      </div>
      <BottomNavigation items={navigation} onNavigate={onNavigate} />
    </div>
  )
}
