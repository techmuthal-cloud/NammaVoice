import { ArrowRight, RotateCcw, Send } from 'lucide-react'
import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Alert, Badge, Card, PageHeader } from '@/components/ui/Feedback'
import { Select, Textarea } from '@/components/ui/Fields'
import { ConversationBubble } from '@/components/voice/ConversationBubble'
import { TranscriptPanel } from '@/components/voice/TranscriptPanel'
import { VoiceButton } from '@/components/voice/VoiceButton'
import { VoiceWaveform } from '@/components/voice/VoiceWaveform'
import { useVoiceEngine } from '@/hooks/useVoiceEngine'
import { useLanguage } from '@/i18n/language'
import { LOCAL_PROCESSOR_LABEL } from '@/services/complaintClassifier'
import { useDraftStore } from '@/store/useDraftStore'
import { useSettingsStore } from '@/store/useSettingsStore'
import { complaintCategories, type ComplaintCategory } from '@/types/complaint'

const categoryLabels: Record<ComplaintCategory, string> = {
  roads: 'Roads & potholes',
  garbage: 'Garbage & sanitation',
  water: 'Water supply',
  drainage: 'Drainage',
  electricity: 'Electricity',
  streetlights: 'Streetlights',
  transport: 'Public transport',
  facilities: 'Public facilities',
  environment: 'Environment',
  other: 'Other',
}

export function ReportPage() {
  const { locale } = useLanguage()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const voicePlaybackEnabled = useSettingsStore((s) => s.voicePlaybackEnabled)

  const {
    draft,
    conversation,
    isEmergency,
    submitTurn,
    setCategory,
    resetDraft,
  } = useDraftStore()

  const {
    supported,
    state,
    interim,
    finalTranscript: typedInput,
    setFinalTranscript: setTypedInput,
    errorCode,
    startListening,
    stopListening,
    speakResponse,
  } = useVoiceEngine(locale, voicePlaybackEnabled)

  useEffect(() => {
    if (searchParams.get('autostart') === '1' && supported) {
      startListening()
    }
    // Run only when initial autostart query param is present
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSend = () => {
    const text = typedInput.trim()
    if (!text) return
    const result = submitTurn(text, locale)
    setTypedInput('')
    speakResponse(result.assistantReply)
  }

  const canProceed =
    draft.description.trim().length > 0 ||
    draft.originalTranscript.trim().length > 0

  return (
    <div lang={locale} className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Report an issue">
        <p>Speak or type your civic problem. Ask one detail at a time.</p>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="neutral">{LOCAL_PROCESSOR_LABEL}</Badge>
        {draft.category && (
          <Badge tone="success">
            Category: {categoryLabels[draft.category]}
          </Badge>
        )}
      </div>

      {!supported && (
        <Alert tone="warning" title="Speech recognition unavailable">
          Your browser does not support Web Speech recognition. Please use the
          text input below to describe your complaint.
        </Alert>
      )}

      {errorCode === 'permission-denied' && (
        <Alert tone="error" title="Microphone permission denied">
          Microphone access was denied. You can allow it in browser settings or
          type your complaint below.
        </Alert>
      )}

      {errorCode &&
        errorCode !== 'permission-denied' &&
        errorCode !== 'unsupported' && (
          <Alert tone="warning" title="Voice capture did not complete">
            Could not capture audio ({errorCode}). Try speaking again or type
            below.
          </Alert>
        )}

      {isEmergency && (
        <Alert tone="error" title="Emergency guidance">
          If someone is in immediate danger, call 112 (Emergency), 108
          (Ambulance), or 101 (Fire) immediately. NammaVoice is a civic tracking
          prototype, not an emergency service.
        </Alert>
      )}

      <Card className="flex flex-col items-center gap-4 p-6">
        <VoiceButton
          state={state}
          onStart={startListening}
          onStop={stopListening}
        />
        <VoiceWaveform
          state={
            state === 'listening'
              ? 'active'
              : state === 'processing'
                ? 'processing'
                : 'idle'
          }
          label="Voice activity indicator"
        />
      </Card>

      <TranscriptPanel
        text={typedInput}
        interim={interim}
        lang={locale}
        onChange={setTypedInput}
        onRetry={() => {
          setTypedInput('')
        }}
      />

      <Card className="space-y-4 p-5">
        <Textarea
          label="Describe or edit your message"
          value={typedInput}
          onChange={(e) => setTypedInput(e.target.value)}
          placeholder="Example: There is a deep pothole near the government school for 3 days."
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button
            variant="ghost"
            onClick={() => {
              resetDraft(locale)
              setTypedInput('')
            }}
          >
            <RotateCcw size={16} aria-hidden="true" />
            <span>Start over</span>
          </Button>
          <Button onClick={handleSend} disabled={!typedInput.trim()}>
            <Send size={16} aria-hidden="true" />
            <span>Send message</span>
          </Button>
        </div>
      </Card>

      {conversation.length > 0 && (
        <section aria-label="Conversation history" className="space-y-3">
          {conversation.map((msg) => (
            <ConversationBubble key={msg.id} role={msg.role} lang={msg.lang}>
              <p>{msg.text}</p>
            </ConversationBubble>
          ))}
        </section>
      )}

      {canProceed && (
        <Card className="space-y-4 p-5">
          <h2 className="text-lg font-semibold text-primary">
            Extracted complaint summary
          </h2>
          <Select
            label="Category"
            value={draft.category ?? 'other'}
            onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
          >
            {complaintCategories.map((cat) => (
              <option key={cat} value={cat}>
                {categoryLabels[cat]}
              </option>
            ))}
          </Select>
          {draft.landmark && (
            <p className="text-sm">
              <strong>Landmark:</strong> {draft.landmark}
            </p>
          )}
          {draft.reportedDuration && (
            <p className="text-sm">
              <strong>Reported duration:</strong> {draft.reportedDuration}
            </p>
          )}
          <div className="flex justify-end">
            <Button onClick={() => navigate('/report/location')}>
              <span>Continue to location</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </div>
        </Card>
      )}
    </div>
  )
}
