import type { RoutingResolution } from '@nammavoice/shared-types'
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Volume2,
} from '@/components/ui/Icon'
import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Alert, Badge, Card, PageHeader } from '@/components/ui/Feedback'
import { Input, Select, Textarea } from '@/components/ui/Fields'
import { useLanguage } from '@/i18n/language'
import type { Message } from '@/i18n/messages'
import { apiFetch } from '@/services/api/apiClient'
import {
  complaintRepository,
  EvidenceUploadError,
} from '@/services/complaintRepository'
import { loadEvidenceFile } from '@/services/evidenceStorage'
import { speakText, stopSpeaking } from '@/services/voiceService'
import { useComplaintsStore } from '@/store/useComplaintsStore'
import { useDraftStore } from '@/store/useDraftStore'
import {
  complaintCategories,
  urgencyLevels,
  type ComplaintCategory,
  type UrgencyLevel,
} from '@/types/complaint'

export function ReviewPage() {
  const { locale, t } = useLanguage()
  const navigate = useNavigate()
  const {
    draft,
    updateDraftFields,
    setCategory,
    setUrgency,
    updateLocation,
    resetDraft,
  } = useDraftStore()
  const { submitDraft, submitting } = useComplaintsStore()
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [pendingEvidenceRetry, setPendingEvidenceRetry] = useState<{
    complaintId: string
    evidenceId: string
  } | null>(null)
  const [retryingEvidence, setRetryingEvidence] = useState(false)
  const [submittedId, setSubmittedId] = useState<string | null>(null)
  const [evidenceUrl, setEvidenceUrl] = useState<string | null>(null)
  const [routing, setRouting] = useState<RoutingResolution | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let url: string | null = null
    let active = true
    if (draft.evidence?.id) {
      void loadEvidenceFile(draft.evidence.id).then((file) => {
        if (active && file) {
          url = URL.createObjectURL(file)
          setEvidenceUrl(url)
        }
      })
    }
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
      stopSpeaking()
    }
  }, [draft.evidence?.id])

  useEffect(() => {
    let active = true
    void apiFetch<{ routing: RoutingResolution }>(
      '/api/v1/routing/resolve',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: draft.category ?? 'other',
          city: draft.location.city,
          district: draft.location.district,
          state: draft.location.state,
          jurisdictionStatus: draft.location.jurisdictionStatus ?? 'unknown',
        }),
      },
      false,
    )
      .then((res) => {
        if (active) setRouting(res.routing)
      })
      .catch(() => {
        // Offline / API unavailable falls back cleanly to internal tracking notice
      })
    return () => {
      active = false
    }
  }, [
    draft.category,
    draft.location.city,
    draft.location.district,
    draft.location.state,
    draft.location.jurisdictionStatus,
  ])

  if (submittedId) {
    return <Navigate to={`/report/success/${submittedId}`} replace />
  }
  if (!draft.description.trim() && !draft.originalTranscript.trim()) {
    return <Navigate to="/report" replace />
  }
  if (!draft.location.confirmed) {
    return <Navigate to="/report/location" replace />
  }

  const buildPlainSummary = () => {
    return [
      `Category: ${draft.category ?? 'other'}`,
      `Title: ${draft.title}`,
      `Description: ${draft.description}`,
      draft.reportedDuration ? `Duration: ${draft.reportedDuration}` : null,
      `Location: ${draft.location.address}`,
      `Landmark: ${draft.location.landmark}`,
      draft.location.city ? `City: ${draft.location.city}` : null,
      draft.location.state ? `State: ${draft.location.state}` : null,
    ]
      .filter(Boolean)
      .join('\n')
  }

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainSummary())
      setCopied(true)
      setTimeout(() => setCopied(false), 3000)
    } catch {
      // ignore clipboard errors
    }
  }

  const handleDownloadSummary = () => {
    const blob = new Blob([buildPlainSummary()], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'nammavoice-complaint-summary.txt'
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleReadAloud = () => {
    const summary = `${draft.title}. ${draft.location.landmark || draft.location.address}.`
    speakText(summary, locale)
  }

  const handleConfirmSubmit = async () => {
    setSubmitError(null)
    setPendingEvidenceRetry(null)
    try {
      const normalizedDraft = {
        ...draft,
        category: draft.category ?? 'other',
        title: draft.title.trim() || draft.description.slice(0, 60).trim(),
      }
      const record = await submitDraft(normalizedDraft)
      setSubmittedId(record.id)
      resetDraft(locale)
    } catch (err) {
      if (err instanceof EvidenceUploadError) {
        setPendingEvidenceRetry({
          complaintId: err.complaintId,
          evidenceId: err.evidenceId,
        })
        setSubmitError(err.message)
      } else {
        setSubmitError(
          err instanceof Error ? err.message : 'Could not create complaint.',
        )
      }
    }
  }

  const handleRetryEvidenceUpload = async () => {
    if (!pendingEvidenceRetry) return
    setRetryingEvidence(true)
    setSubmitError(null)
    try {
      await complaintRepository.uploadEvidence(
        pendingEvidenceRetry.complaintId,
        pendingEvidenceRetry.evidenceId,
      )
      const targetId = pendingEvidenceRetry.complaintId
      setPendingEvidenceRetry(null)
      setSubmittedId(targetId)
      resetDraft(locale)
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Photo upload failed.',
      )
    } finally {
      setRetryingEvidence(false)
    }
  }

  return (
    <div lang={locale} className="space-y-6">
      <PageHeader title={t('reviewTitle')}>
        <p>{t('reviewSubtitle')}</p>
      </PageHeader>

      <Alert tone="neutral" title={t('internal')}>
        Confirming creates an internal NammaVoice tracking record. It does not
        automatically submit to a government department.
      </Alert>

      {pendingEvidenceRetry ? (
        <Alert tone="warning" title={t('evidenceUploadFailedTitle')}>
          <div className="space-y-3">
            <p>{t('evidenceUploadFailedDetail')}</p>
            {submitError && <p className="text-xs">{submitError}</p>}
            <Button
              variant="secondary"
              onClick={() => void handleRetryEvidenceUpload()}
              disabled={retryingEvidence}
            >
              {retryingEvidence ? t('processing') : t('retryEvidenceUploadBtn')}
            </Button>
          </div>
        </Alert>
      ) : (
        submitError && (
          <Alert tone="error" title={t('conversationError')}>
            {submitError}
          </Alert>
        )
      )}

      <div className="civic-grid items-start">
        <div className="civic-col-7 space-y-5">
          <Card className="space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge tone="neutral">{t('internal')}</Badge>
              <Button variant="ghost" onClick={handleReadAloud}>
                <Volume2 size={16} aria-hidden="true" />
                <span>{t('readAloud')}</span>
              </Button>
            </div>

            <Select
              label={t('categoryLabel')}
              value={draft.category ?? 'other'}
              onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
            >
              {complaintCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {t(`cat_${cat}` as Message)}
                </option>
              ))}
            </Select>

            <Input
              label="Title"
              value={draft.title}
              onChange={(e) => updateDraftFields({ title: e.target.value })}
            />

            <Textarea
              label="Description"
              value={draft.description}
              onChange={(e) =>
                updateDraftFields({ description: e.target.value })
              }
            />

            <Select
              label={t('urgencyLabel')}
              value={draft.urgency}
              onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
            >
              {urgencyLevels.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {t(`urg_${lvl}` as Message)}
                </option>
              ))}
            </Select>

            <Input
              label={t('addressLabel')}
              value={draft.location.address}
              onChange={(e) => updateLocation({ address: e.target.value })}
            />

            <Input
              label={t('landmarkLabel')}
              value={draft.location.landmark}
              onChange={(e) => updateLocation({ landmark: e.target.value })}
            />

            {evidenceUrl && (
              <div className="space-y-2">
                <strong className="text-sm">{t('evidence')}</strong>
                <img
                  src={evidenceUrl}
                  alt={t('photoPreview')}
                  className="max-h-56 rounded-lg border border-border object-contain"
                />
              </div>
            )}
          </Card>
        </div>

        <div className="civic-col-5 space-y-5">
          <Card className="space-y-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-primary">
                {t('authoritySectionTitle')}
              </h2>
              {routing?.verified && (
                <Badge tone="success">{t('verifiedPortalLabel')}</Badge>
              )}
            </div>
            <p className="text-sm text-muted">
              {routing?.reason ?? t('portalDisclaimer')}
            </p>

            {routing?.authority && (
              <p className="text-sm">
                <strong>{routing.authority.name}</strong> ·{' '}
                {routing.authority.department}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => void handleCopySummary()}
              >
                <Copy size={15} aria-hidden="true" />
                <span>{copied ? t('copiedNotice') : t('copySummaryBtn')}</span>
              </Button>
              <Button variant="outline" onClick={handleDownloadSummary}>
                <Download size={15} aria-hidden="true" />
                <span>{t('downloadSummaryBtn')}</span>
              </Button>
              {routing?.verified && routing.safePortalUrl && (
                <a
                  href={routing.safePortalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="ui-button"
                  data-variant="secondary"
                >
                  <span>{t('openOfficialPortalBtn')}</span>
                  <ExternalLink size={15} aria-hidden="true" />
                </a>
              )}
            </div>

            {routing?.verified && (
              <p className="text-xs text-muted">{t('portalDisclaimer')}</p>
            )}
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              variant="ghost"
              onClick={() => navigate('/report/location')}
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <span>{t('backToLocation')}</span>
            </Button>
            <Button
              onClick={handleConfirmSubmit}
              disabled={
                submitting || !draft.title.trim() || !draft.description.trim()
              }
            >
              <CheckCircle2 size={18} aria-hidden="true" />
              <span>
                {submitting ? t('processing') : t('confirmCreateBtn')}
              </span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
