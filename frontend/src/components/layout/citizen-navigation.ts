import { House, Mic, ClipboardList, UserRound } from '@/components/ui/Icon'
import { translate, type Locale } from '@/i18n/messages'
import type { NavigationItem } from './AppShell'

export function citizenNavigation(
  locale: Locale,
  destinations: Partial<
    Record<'home' | 'report' | 'complaints' | 'profile', string>
  >,
  activeHref?: string,
): NavigationItem[] {
  const entries = [
    { key: 'home', icon: House },
    { key: 'report', icon: Mic },
    { key: 'complaints', icon: ClipboardList },
    { key: 'profile', icon: UserRound },
  ] as const
  return entries.flatMap(({ key, icon }) => {
    const href = destinations[key]
    if (!href) return []
    const label = translate(locale, key)
    return [
      {
        href,
        label: label.text,
        lang: label.lang,
        icon,
        active: href === activeHref,
      },
    ]
  })
}
