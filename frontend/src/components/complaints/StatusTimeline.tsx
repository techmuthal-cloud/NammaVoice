import { useLanguage } from '@/i18n/language'
import { StatusBadge } from './StatusBadge'
import type { ComplaintStatus } from './status'

interface TimelineEvent {
  id: string
  status: ComplaintStatus
  timestamp: string
  detail?: string
}

export function StatusTimeline({
  label,
  events,
}: {
  label: string
  events: readonly TimelineEvent[]
}) {
  const { locale } = useLanguage()
  const formatter = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  })
  return (
    <ol aria-label={label} className="status-timeline">
      {events.map((event) => (
        <li key={event.id}>
          <StatusBadge status={event.status} />
          <time dateTime={event.timestamp}>
            {formatter.format(new Date(event.timestamp))}
          </time>
          {event.detail && <p>{event.detail}</p>}
        </li>
      ))}
    </ol>
  )
}
