import { ArrowLeft } from '@/components/ui/Icon'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { StatusBadge } from '@/components/complaints/StatusBadge'
import { StatusTimeline } from '@/components/complaints/StatusTimeline'
import { LocationPreview } from '@/components/location/LocationPreview'
import { Button } from '@/components/ui/Button'
import { Badge, Card, ErrorState, PageHeader } from '@/components/ui/Feedback'
import { useLanguage } from '@/i18n/language'
import { complaintRepository } from '@/services/complaintRepository'
import { loadEvidenceFile } from '@/services/evidenceStorage'
import type { ComplaintRecord } from '@/types/complaint'

export function ComplaintDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { locale, t } = useLanguage()
  const navigate = useNavigate()
  const [record, setRecord] = useState<ComplaintRecord | null>(null)
  const [loaded, setLoaded] = useState(!id)
  const [evidenceUrl, setEvidenceUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let active = true
    let objectUrl: string | null = null
    void complaintRepository.getById(id).then((found) => {
      if (!active) return
      setRecord(found)
      setLoaded(true)
      if (found?.evidence?.id) {
        void loadEvidenceFile(found.evidence.id).then((file) => {
          if (active && file) {
            objectUrl = URL.createObjectURL(file)
            setEvidenceUrl(objectUrl)
          }
        })
      }
    })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [id])

  if (loaded && !record) {
    return (
      <ErrorState
        title="Complaint not found"
        onRetry={() => navigate('/complaints')}
      >
        <p>This complaint reference was not found in local storage.</p>
      </ErrorState>
    )
  }

  if (!record) return null

  return (
    <div lang={locale} className="mx-auto max-w-2xl space-y-6">
      <Button variant="ghost" onClick={() => navigate('/complaints')}>
        <ArrowLeft size={16} aria-hidden="true" />
        <span>Back to complaints</span>
      </Button>

      <PageHeader title={record.title}>
        <p>{record.reference}</p>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={record.status} />
        <Badge tone="neutral">{t(record.submissionMode)}</Badge>
        <Badge tone="neutral">Category: {record.category}</Badge>
        <Badge tone="neutral">Urgency: {record.urgency}</Badge>
      </div>

      <Card className="space-y-3 p-5 text-sm">
        <h2 className="text-base font-semibold text-primary">Description</h2>
        <p className="whitespace-pre-wrap">{record.description}</p>
        {record.reportedDuration && (
          <p>
            <strong>Reported duration:</strong> {record.reportedDuration}
          </p>
        )}
        {record.originalTranscript && (
          <div className="rounded-lg bg-muted/10 p-3">
            <strong>Original transcript</strong>
            <p className="mt-1 whitespace-pre-wrap">
              {record.originalTranscript}
            </p>
          </div>
        )}
      </Card>

      <LocationPreview
        address={record.location.address || undefined}
        landmark={record.location.landmark || undefined}
        status={
          record.location.mode === 'map' ? 'manual' : record.location.mode
        }
      />

      {evidenceUrl && (
        <Card className="space-y-2 p-5">
          <h2 className="text-base font-semibold text-primary">
            Photo evidence
          </h2>
          <img
            src={evidenceUrl}
            alt="Complaint evidence"
            className="max-h-64 rounded-lg border border-border object-contain"
          />
        </Card>
      )}

      <Card className="space-y-4 p-5">
        <h2 className="text-base font-semibold text-primary">Status history</h2>
        <StatusTimeline
          label="Complaint status history"
          events={record.statusHistory}
        />
      </Card>
    </div>
  )
}
