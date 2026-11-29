import { ArrowRight, RotateCcw, Send } from '@/components/ui/Icon'
import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Alert, PageHeader } from '@/components/ui/Feedback'
import { Select, Textarea } from '@/components/ui/Fields'
import { ConversationBubble } from '@/components/voice/ConversationBubble'
import { VoiceButton } from '@/components/voice/VoiceButton'
import { VoiceWaveform } from '@/components/voice/VoiceWaveform'
import { useVoiceEngine } from '@/hooks/useVoiceEngine'
import { useLanguage } from '@/i18n/language'
import { languageNames, type Message } from '@/i18n/messages'
import { resolveVoiceIntent } from '@/services/intentRegistry'
import { getVoiceCapabilities, stopSpeaking } from '@/services/voiceService'
import { useDraftStore } from '@/store/useDraftStore'
import { useSettingsStore } from '@/store/useSettingsStore'
import { complaintCategories, type ComplaintCategory } from '@/types/complaint'

export function ReportPage() {
  const { locale, setLocale, t } = useLanguage()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const voicePlaybackEnabled = useSettingsStore((s) => s.voicePlaybackEnabled)
  const capabilities = getVoiceCapabilities()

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

    const intent = resolveVoiceIntent(text)
    setTypedInput('')

    switch (intent.type) {
      case 'stop_speaking':
        stopSpeaking()
        return
      case 'change_language':
        setLocale(intent.locale)
        return
      case 'change_location':
      case 'use_current_location':
      case 'enter_address_manually':
      case 'search_landmark':
        navigate('/report/location')
        return
      case 'confirm_location':
      case 'which_department':
      case 'open_portal':
        if (draft.location.confirmed) {
          navigate('/report/review')
        } else if (draft.description) {
          navigate('/report/location')
        }
        return
      case 'show_complaints':
      case 'check_status':
        navigate('/complaints')
        return
      case 'read_summary':
        if (draft.description) {
          speakResponse(draft.description)
        }
        return
      case 'confirm_complaint':
        if (draft.location.confirmed) {
          navigate('/report/review')
        } else if (draft.description) {
          navigate('/report/location')
        }
        return
      case 'cancel_report':
        resetDraft(locale)
        return
      case 'switch_to_text':
        stopListening()
        return
      case 'complaint_input': {
        const result = submitTurn(intent.text, locale)
        speakResponse(result.assistantReply)
      }
    }
  }

  const canProceed =
    draft.description.trim().length > 0 ||
    draft.originalTranscript.trim().length > 0

  return (
    <div lang={locale} className="space-y-6">
      <PageHeader title={t('reportTitle')}>
        <p>{t('reportSubtitle')}</p>
      </PageHeader>

      {!supported && (
        <Alert tone="warning" title={t('disabled')}>
          {capabilities.remoteAudioNotice}
        </Alert>
      )}

      {errorCode === 'permission-denied' && (
        <Alert tone="error" title={t('error')}>
          Microphone access was denied. Allow microphone access in browser
          settings or type your complaint below.
        </Alert>
      )}

      {errorCode &&
        errorCode !== 'permission-denied' &&
        errorCode !== 'unsupported' && (
          <Alert tone="warning" title={t('error')}>
            Could not capture audio ({errorCode}). Try speaking again or type
            below.
          </Alert>
        )}

      {isEmergency && (
        <Alert tone="error" title={t('urg_emergency')}>
          If someone is in immediate danger, call 112 (Emergency), 108
          (Ambulance), or 101 (Fire) immediately. NammaVoice is a civic tracking
          prototype, not an emergency service.
        </Alert>
      )}

      <div className="civic-grid">
        <div className="civic-col-5 space-y-6">
          <div className="civic-panel flex flex-col items-center justify-center gap-4 text-center">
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
              label={t(state)}
            />
            <p className="text-sm text-muted">
              {capabilities.remoteAudioNotice}
            </p>
          </div>

          {canProceed && (
            <div className="civic-panel space-y-4">
              <h2 className="text-base font-semibold text-primary">
                {t('extractedInfo')}
              </h2>

              <dl className="grid gap-3 border-y border-border py-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-sm text-muted">{t('categoryLabel')}</dt>
                  <dd className="font-semibold text-primary">
                    {draft.category
                      ? t(`cat_${draft.category}` as Message)
                      : t('notYetConfirmed')}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-muted">{t('durationLabel')}</dt>
                  <dd className="font-semibold">
                    {draft.reportedDuration || t('notYetConfirmed')}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-muted">{t('landmarkLabel')}</dt>
                  <dd className="font-semibold">
                    {draft.landmark || t('notYetConfirmed')}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-muted">
                    {t('detectedLangLabel')}
                  </dt>
                  <dd className="font-semibold">
                    {draft.detectedLanguageLabel || languageNames[locale]}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-muted">{t('location')}</dt>
                  <dd className="font-semibold">
                    {draft.location.confirmed
                      ? t('confirmed')
                      : t('confirmationRequired')}
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-muted">{t('urgencyLabel')}</dt>
                  <dd className="font-semibold">
                    {t(`urg_${draft.urgency}` as Message)}
                  </dd>
                </div>
              </dl>

              <Select
                label={t('categoryLabel')}
                value={draft.category ?? 'other'}
                onChange={(e) =>
                  setCategory(e.target.value as ComplaintCategory)
                }
              >
                {complaintCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {t(`cat_${cat}` as Message)}
                  </option>
                ))}
              </Select>

              <Button
                className="w-full"
                onClick={() => navigate('/report/location')}
              >
                <span>{t('continueLocation')}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>

        <div className="civic-col-7 space-y-6">
          <div className="civic-panel space-y-4">
            <Textarea
              label={t('transcript')}
              value={typedInput}
              onChange={(e) => setTypedInput(e.target.value)}
              placeholder={t('transcriptEmpty')}
            />
            {interim && (
              <p aria-live="polite" className="text-sm text-muted">
                {t('interim')}: {interim}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                variant="ghost"
                onClick={() => {
                  resetDraft(locale)
                  setTypedInput('')
                }}
              >
                <RotateCcw size={16} aria-hidden="true" />
                <span>{t('startOver')}</span>
              </Button>
              <Button onClick={handleSend} disabled={!typedInput.trim()}>
                <Send size={16} aria-hidden="true" />
                <span>{t('sendMessage')}</span>
              </Button>
            </div>
          </div>

          {conversation.length > 0 && (
            <section aria-label="Conversation" className="space-y-3">
              {conversation.map((msg) => (
                <ConversationBubble
                  key={msg.id}
                  role={msg.role}
                  lang={msg.lang}
                >
                  <p>{msg.text}</p>
                </ConversationBubble>
              ))}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
