import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card, SectionHeader } from '@/components/ui/Feedback'
import { Select } from '@/components/ui/Fields'
import {
  VoiceButton,
  voiceStates,
  type VoiceState,
} from '@/components/voice/VoiceButton'
import { VoiceWaveform } from '@/components/voice/VoiceWaveform'
import { TranscriptPanel } from '@/components/voice/TranscriptPanel'
import { ConversationBubble } from '@/components/voice/ConversationBubble'

const sampleText = 'There is a deep pothole near the bus stop on 8th Main.'
const stateLabels: Record<VoiceState, string> = {
  idle: 'Idle',
  listening: 'Listening',
  processing: 'Processing',
  speaking: 'Speaking',
  error: 'Error',
  disabled: 'Disabled',
}

export function VoiceExamples() {
  const [voice, setVoice] = useState<VoiceState>('idle')
  const [text, setText] = useState('')
  const waveform =
    voice === 'listening' || voice === 'speaking'
      ? 'active'
      : voice === 'processing'
        ? 'processing'
        : 'idle'

  return (
    <section id="report" aria-labelledby="voice-heading">
      <SectionHeader id="voice-heading" title="Voice controls">
        <p>Simulated states for reviewing the voice interaction.</p>
      </SectionHeader>
      <div className="gallery-grid voice-examples">
        <Card className="voice-example">
          <Select
            label="Preview state"
            value={voice}
            onChange={(event) => {
              const state = voiceStates.find(
                (value) => value === event.target.value,
              )
              if (state) setVoice(state)
            }}
          >
            {voiceStates.map((state) => (
              <option key={state} value={state}>
                {stateLabels[state]}
              </option>
            ))}
          </Select>
          <div className="voice-demo-stage">
            <VoiceButton
              state={voice}
              onStart={() => setVoice('listening')}
              onStop={() => {
                setVoice('processing')
                setText(sampleText)
              }}
            />
            <VoiceWaveform state={waveform} label="Simulated sound waveform" />
          </div>
        </Card>
        <div className="gallery-stack">
          <TranscriptPanel
            text={text}
            lang="en-IN"
            interim={
              voice === 'listening' ? 'There is a deep pothole…' : undefined
            }
            onChange={setText}
            onRetry={() => {
              setText('')
              setVoice('idle')
            }}
          />
          <Card className="gallery-stack">
            <h3 className="gallery-card-title">Conversation</h3>
            <ConversationBubble role="citizen" lang="kn-IN">
              ಬಸ್ ನಿಲ್ದಾಣದ ಹತ್ತಿರ ರಸ್ತೆಯಲ್ಲಿ ಗುಂಡಿ ಇದೆ.
            </ConversationBubble>
            <ConversationBubble role="assistant" lang="hi-IN">
              क्या आप पास की कोई पहचान वाली जगह बता सकते हैं?
            </ConversationBubble>
            <ConversationBubble role="system" lang="en-IN">
              You can edit the transcript before continuing.
            </ConversationBubble>
            <ConversationBubble role="conversationError" lang="en-IN">
              Microphone unavailable. You can type instead.
            </ConversationBubble>
            {voice === 'processing' && (
              <Button variant="secondary" onClick={() => setVoice('speaking')}>
                Preview assistant response
              </Button>
            )}
          </Card>
        </div>
      </div>
    </section>
  )
}
