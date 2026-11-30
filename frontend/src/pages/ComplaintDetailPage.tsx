import { ArrowLeft } from '@/components/ui/Icon'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { StatusBadge } from '@/components/complaints/StatusBadge'
import { StatusTimeline } from '@/components/complaints/StatusTimeline'
import { LocationPreview } from '@/components/location/LocationPreview'
import { Button } from '@/components/ui/Button'
import {
  Alert,
  Badge,
  Card,
  ErrorState,
  PageHeader,
  Skeleton,
} from '@/components/ui/Feedback'
import { Input } from '@/components/ui/Fields'
import { useLanguage } from '@/i18n/language'
import type { Message } from '@/i18n/messages'
import { complaintRepository } from '@/services/complaintRepository'
import { loadEvidenceFile } from '@/services/evidenceStorage'
import type { ComplaintRecord } from '@/types/complaint'

export function ComplaintDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { locale, t } = useLanguage()
  const navigate = useNavigate()
  const [record, setRecord] = useState<ComplaintRecord | null>(null)
  const [loaded, setLoaded] = useState(!id)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [evidenceUrl, setEvidenceUrl] = useState<string | null>(null)
  const [retryTick, setRetryTick] = useState(0)
  const [reopenReason, setReopenReason] = useState('')
  const [actionError, setActionError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const handleRetry = useCallback(() => {
    setLoaded(false)
    setLoadError(null)
    setRetryTick((n) => n + 1)
  }, [])

  useEffect(() => {
    if (!id) return
    let active = true
    let objectUrl: string | null = null
    void complaintRepository
      .getById(id)
      .then((found) => {
        if (!active) return
        setRecord(found)
        setLoaded(true)
        if (found?.evidence?.id) {
          void loadEvidenceFile(found.evidence.id).then((file) => {
            if (active && file) {
              objectUrl = URL.createObjectURL(file)
              setEvidenceUrl(objectUrl)
            } else if (active && found.evidence?.id) {
              setEvidenceUrl(
                `/api/v1/complaints/${encodeURIComponent(found.id)}/evidence/${encodeURIComponent(found.evidence.id)}`,
              )
            }
          })
        }
      })
      .catch((err) => {
        if (!active) return
        setLoadError(
          err instanceof Error ? err.message : t('complaintLoadError'),
        )
        setLoaded(true)
      })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [id, retryTick, t])

  useEffect(() => {
    if (!id) return
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return
      void complaintRepository
        .getById(id)
        .then((fresh) => {
          if (fresh) setRecord(fresh)
        })
        .catch(() => {
          // Preserve visible record on transient background poll failure
        })
    }, 15000)
    return () => clearInterval(timer)
  }, [id])

  if (!loaded) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  if (loadError) {
    return (
      <ErrorState title={t('complaintLoadError')} onRetry={handleRetry}>
        <p>{loadError}</p>
      </ErrorState>
    )
  }

  if (loaded && !record) {
    return (
      <ErrorState
        title={t('complaintNotFound')}
        onRetry={() => navigate('/complaints')}
      >
        <p>{t('noComplaintsDetail')}</p>
      </ErrorState>
    )
  }

  if (!record) return null

  const latestAdminEntry = [...record.statusHistory]
    .reverse()
    .find((entry) => entry.actorType === 'demo_admin' && entry.detail)

  return (
    <div lang={locale} className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" onClick={() => navigate('/complaints')}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to complaints</span>
        </Button>
        <Button variant="outline" onClick={handleRetry}>
          <span>{t('retry')}</span>
        </Button>
      </div>

      <PageHeader title={record.title}>
        <p>{record.reference}</p>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={record.status} />
        <Badge tone="neutral">{t(record.submissionMode)}</Badge>
        <Badge tone="neutral">{t(`cat_${record.category}` as Message)}</Badge>
        <Badge tone="neutral">{t(`urg_${record.urgency}` as Message)}</Badge>
      </div>

      {latestAdminEntry && (
        <Card className="border-l-4 border-primary space-y-1 p-4 text-sm">
          <p className="font-semibold text-primary">
            Latest administrative response (Internal prototype status)
          </p>
          <p>{latestAdminEntry.detail}</p>
          <p className="text-xs text-muted">
            Updated {new Date(latestAdminEntry.timestamp).toLocaleString()} ·
            Not an official government portal status
          </p>
        </Card>
      )}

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

      {(record.assignedDepartment ||
        record.serviceDeadlineAt ||
        record.escalatedAt) && (
        <Card className="space-y-2 p-5 text-sm">
          <h2 className="text-base font-semibold text-primary">
            Workflow routing metadata
          </h2>
          {record.assignedDepartment && (
            <p>
              <strong>Assigned queue:</strong>{' '}
              {t(`cat_${record.assignedDepartment}` as Message)}
            </p>
          )}
          {record.serviceDeadlineAt && (
            <p>
              <strong>Proposed prototype service target:</strong>{' '}
              {new Date(record.serviceDeadlineAt).toLocaleString()} (internal
              target, not a statutory deadline)
            </p>
          )}
          {record.escalatedAt && (
            <p className="text-warning font-medium">
              Escalated on {new Date(record.escalatedAt).toLocaleString()}
            </p>
          )}
        </Card>
      )}

      {actionError && (
        <Alert tone="error" title={t('error')}>
          {actionError}
        </Alert>
      )}

      {(record.status === 'resolved' || record.status === 'closed') && (
        <Card className="space-y-3 p-5">
          <h2 className="text-base font-semibold text-primary">
            Reopen or appeal resolution
          </h2>
          <Input
            label="Reason for reopening"
            value={reopenReason}
            onChange={(e) => setReopenReason(e.target.value)}
            placeholder="Describe why the issue remains unresolved"
          />
          <Button
            variant="outline"
            disabled={reopenReason.trim().length < 5}
            onClick={() => {
              setActionError(null)
              void complaintRepository
                .reopen(record.id, reopenReason.trim())
                .then((updated) => {
                  setRecord(updated)
                  setReopenReason('')
                })
                .catch((err) => {
                  setActionError(
                    err instanceof Error
                      ? err.message
                      : 'Could not reopen complaint.',
                  )
                })
            }}
          >
            Reopen complaint
          </Button>
        </Card>
      )}

      <div className="flex justify-end">
        <Button
          variant="ghost"
          disabled={deleting}
          onClick={() => {
            setDeleting(true)
            setActionError(null)
            void complaintRepository
              .deleteOwned(record.id)
              .then(() => {
                navigate('/complaints')
              })
              .catch((err) => {
                setDeleting(false)
                setActionError(
                  err instanceof Error
                    ? err.message
                    : 'Could not delete complaint record.',
                )
              })
          }}
        >
          {deleting ? t('processing') : 'Delete my record'}
        </Button>
      </div>
    </div>
  )
}
