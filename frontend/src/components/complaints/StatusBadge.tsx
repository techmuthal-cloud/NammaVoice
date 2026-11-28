import { useLanguage } from '@/i18n/language'
import { Badge } from '@/components/ui/Feedback'
import { statusTones, type ComplaintStatus } from './status'

export function StatusBadge({ status }: { status: ComplaintStatus }) {
  const { t, locale } = useLanguage()
  return (
    <Badge tone={statusTones[status]}>
      <span lang={locale}>{t(status)}</span>
    </Badge>
  )
}
