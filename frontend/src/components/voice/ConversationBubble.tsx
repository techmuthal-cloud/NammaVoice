import { AudioLines, User, Info, TriangleAlert } from '@/components/ui/Icon'
import type { ReactNode } from 'react'
import { useLanguage } from '@/i18n/language'

const icons = {
  citizen: User,
  assistant: AudioLines,
  system: Info,
  conversationError: TriangleAlert,
}
export type ConversationRole = keyof typeof icons

export function ConversationBubble({
  role,
  lang,
  children,
}: {
  role: ConversationRole
  lang?: string
  children: ReactNode
}) {
  const { t, locale } = useLanguage()
  const Icon = icons[role]
  return (
    <div className="conversation" data-role={role}>
      <span className="conversation-icon">
        <Icon size={16} aria-hidden="true" />
      </span>
      <div>
        <strong lang={locale}>{t(role)}</strong>
        <div lang={lang}>{children}</div>
      </div>
    </div>
  )
}
