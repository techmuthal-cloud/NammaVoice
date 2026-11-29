import {
  LoaderCircle,
  Mic,
  MicOff,
  Square,
  Volume2,
} from '@/components/ui/Icon'
import { motion, useReducedMotion } from 'motion/react'
import { useLanguage } from '@/i18n/language'

export const voiceStates = [
  'idle',
  'listening',
  'processing',
  'speaking',
  'error',
  'disabled',
] as const
export type VoiceState = (typeof voiceStates)[number]

const icons = {
  idle: Mic,
  listening: Square,
  processing: LoaderCircle,
  speaking: Volume2,
  error: Mic,
  disabled: MicOff,
}

export function VoiceButton({
  state,
  onStart,
  onStop,
}: {
  state: VoiceState
  onStart: () => void
  onStop: () => void
}) {
  const { t, locale } = useLanguage()
  const reduced = useReducedMotion()
  const Icon = icons[state]
  const unavailable =
    state === 'processing' || state === 'speaking' || state === 'disabled'
  const listening = state === 'listening'
  return (
    <div lang={locale} className="voice-control" data-state={state}>
      <div className="voice-rings">
        {listening && (
          <motion.span
            className="voice-pulse"
            aria-hidden="true"
            animate={
              reduced
                ? undefined
                : { scale: [1, 1.11, 1], opacity: [0.9, 0.35, 0.9] }
            }
            transition={{ duration: 2.4, repeat: Infinity }}
          />
        )}
        <button
          type="button"
          disabled={unavailable}
          aria-label={t(state)}
          className="voice-button"
          onClick={listening ? onStop : onStart}
        >
          <Icon size={34} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </div>
      <strong role="status">{t(state)}</strong>
    </div>
  )
}
