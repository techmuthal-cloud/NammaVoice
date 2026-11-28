import type { Locale } from '@/i18n/messages'

interface SpeechRecognitionAlternativeLike {
  transcript: string
}

interface SpeechRecognitionResultLike {
  isFinal: boolean
  0: SpeechRecognitionAlternativeLike
}

interface SpeechRecognitionEventLike {
  resultIndex: number
  results: ArrayLike<SpeechRecognitionResultLike>
}

interface SpeechRecognitionErrorEventLike {
  error: string
}

export interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

export interface VoiceCapabilities {
  recognitionSupported: boolean
  synthesisSupported: boolean
  providerName: 'web-speech-api' | 'none'
  remoteAudioNotice: string
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor
    webkitSpeechRecognition?: SpeechRecognitionConstructor
  }
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null
}

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  )
}

export function getVoiceCapabilities(): VoiceCapabilities {
  const recognitionSupported = isSpeechRecognitionSupported()
  const synthesisSupported = isSpeechSynthesisSupported()
  return {
    recognitionSupported,
    synthesisSupported,
    providerName: recognitionSupported ? 'web-speech-api' : 'none',
    remoteAudioNotice: recognitionSupported
      ? 'Browser speech recognition may send audio to your browser vendor speech service.'
      : 'Speech recognition is unavailable in this browser; typed input is active.',
  }
}

export function createSpeechRecognition(
  locale: Locale,
): SpeechRecognitionLike | null {
  const Ctor = getSpeechRecognitionConstructor()
  if (!Ctor) return null
  const recognition = new Ctor()
  recognition.lang = locale
  recognition.continuous = false
  recognition.interimResults = true
  return recognition
}

export function speakText(
  text: string,
  locale: Locale,
  callbacks?: {
    onStart?: () => void
    onEnd?: () => void
    onError?: () => void
  },
): boolean {
  if (!isSpeechSynthesisSupported() || !text.trim()) {
    callbacks?.onEnd?.()
    return false
  }

  try {
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = locale
    const voices = window.speechSynthesis.getVoices()
    const exact = voices.find(
      (v) => v.lang.toLowerCase() === locale.toLowerCase(),
    )
    const langPrefix = locale.split('-')[0]?.toLowerCase()
    const partial =
      exact ??
      voices.find((v) => v.lang.toLowerCase().startsWith(langPrefix ?? ''))
    if (partial) {
      utterance.voice = partial
    }
    utterance.onstart = () => callbacks?.onStart?.()
    utterance.onend = () => callbacks?.onEnd?.()
    utterance.onerror = () => callbacks?.onError?.()
    window.speechSynthesis.speak(utterance)
    return true
  } catch {
    callbacks?.onError?.()
    return false
  }
}

export function stopSpeaking(): void {
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel()
  }
}
