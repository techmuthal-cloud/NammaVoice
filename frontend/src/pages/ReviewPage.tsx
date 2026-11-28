import { ArrowLeft, CheckCircle2, Volume2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Alert, Badge, Card, PageHeader } from '@/components/ui/Feedback'
import { Input, Select, Textarea } from '@/components/ui/Fields'
import { useLanguage } from '@/i18n/language'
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
  const { locale } = useLanguage()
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
  const [submittedId, setSubmittedId] = useState<string | null>(null)
  const [evidenceUrl, setEvidenceUrl] = useState<string | null>(null)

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

  if (submittedId) {
    return <Navigate to={`/report/success/${submittedId}`} replace />
  }
  if (!draft.description.trim() && !draft.originalTranscript.trim()) {
    return <Navigate to="/report" replace />
  }
  if (!draft.location.confirmed) {
    return <Navigate to="/report/location" replace />
  }

  const handleReadAloud = () => {
    const summary = `Complaint title: ${draft.title}. Category: ${draft.category ?? 'other'}. Location: ${draft.location.landmark || draft.location.address}.`
    speakText(summary, locale)
  }

  const handleConfirmSubmit = async () => {
    setSubmitError(null)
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
      setSubmitError(
        err instanceof Error ? err.message : 'Could not create complaint.',
      )
    }
  }

  return (
    <div lang={locale} className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="Review your complaint">
        <p>Edit any detail before creating your NammaVoice record.</p>
      </PageHeader>

      <Alert tone="neutral" title="Internal prototype record">
        Confirming creates an internal NammaVoice tracking record on this
        device. It does not automatically submit to a government department.
      </Alert>

      {submitError && (
        <Alert tone="error" title="Could not save complaint">
          {submitError}
        </Alert>
      )}

      <Card className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge tone="neutral">Submission mode: Internal tracking</Badge>
          <Button variant="ghost" onClick={handleReadAloud}>
            <Volume2 size={16} aria-hidden="true" />
            <span>Read summary aloud</span>
          </Button>
        </div>

        <Select
          label="Category"
          value={draft.category ?? 'other'}
          onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
        >
          {complaintCategories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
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
          onChange={(e) => updateDraftFields({ description: e.target.value })}
        />

        <Select
          label="Urgency"
          value={draft.urgency}
          onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
        >
          {urgencyLevels.map((lvl) => (
            <option key={lvl} value={lvl}>
              {lvl}
            </option>
          ))}
        </Select>

        <Input
          label="Address"
          value={draft.location.address}
          onChange={(e) => updateLocation({ address: e.target.value })}
        />

        <Input
          label="Landmark"
          value={draft.location.landmark}
          onChange={(e) => updateLocation({ landmark: e.target.value })}
        />

        {draft.originalTranscript && (
          <div className="rounded-lg bg-muted/10 p-3 text-sm">
            <strong>Original transcript:</strong>
            <p className="mt-1 whitespace-pre-wrap">
              {draft.originalTranscript}
            </p>
          </div>
        )}

        {evidenceUrl && (
          <div className="space-y-2">
            <strong className="text-sm">Photo evidence</strong>
            <img
              src={evidenceUrl}
              alt="Selected complaint evidence"
              className="max-h-56 rounded-lg border border-border object-contain"
            />
          </div>
        )}
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={() => navigate('/report/location')}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span>Back to location</span>
        </Button>
        <Button
          onClick={handleConfirmSubmit}
          disabled={
            submitting || !draft.title.trim() || !draft.description.trim()
          }
        >
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>
            {submitting ? 'Creating record…' : 'Confirm & create complaint'}
          </span>
        </Button>
      </div>
    </div>
  )
}
