import { MapPin, ShieldCheck } from '@/components/ui/Icon'
import { useLanguage } from '@/i18n/language'
import { Card } from '@/components/ui/Feedback'
import { StatusBadge } from './StatusBadge'
import type { ComplaintStatus, SubmissionMode } from './status'

export interface ComplaintSummary {
  reference: string
  category: string
  title: string
  location: string
  createdAt: string
  status: ComplaintStatus
  submissionMode: SubmissionMode
}

export function ComplaintCard({
  complaint,
  demonstration,
}: {
  complaint: ComplaintSummary
  demonstration?: boolean
}) {
  const { locale, t } = useLanguage()
  return (
    <Card>
      <article className="complaint-card">
        <div className="complaint-meta">
          <span>
            {complaint.reference} · {complaint.category}
          </span>
          <StatusBadge status={complaint.status} />
        </div>
        <h3>{complaint.title}</h3>
        <p>
          <MapPin size={16} aria-hidden="true" />
          {complaint.location}
        </p>
        <time dateTime={complaint.createdAt}>
          {new Intl.DateTimeFormat(locale, {
            dateStyle: 'medium',
            timeZone: 'Asia/Kolkata',
          }).format(new Date(complaint.createdAt))}
        </time>
        <div className="complaint-mode" lang={locale}>
          {complaint.submissionMode === 'official' && (
            <ShieldCheck size={17} aria-hidden="true" />
          )}
          {t(complaint.submissionMode)}
        </div>
        {demonstration && <small lang="en-IN">Example record</small>}
      </article>
    </Card>
  )
}
