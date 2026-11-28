import { useCallback, useEffect, useRef, useState } from 'react'
import type { VoiceState } from '@/components/voice/VoiceButton'
import type { Locale } from '@/i18n/messages'
import {
  createSpeechRecognition,
  isSpeechRecognitionSupported,
  speakText,
  stopSpeaking,
  type SpeechRecognitionLike,
} from '@/services/voiceService'

export type VoiceErrorCode =
  | 'unsupported'
  | 'permission-denied'
  | 'no-speech'
  | 'audio-capture'
  | 'network'
  | 'unknown'

export function useVoiceEngine(locale: Locale, voicePlaybackEnabled: boolean) {
  const supported = isSpeechRecognitionSupported()
  const [state, setState] = useState<VoiceState>(
    supported ? 'idle' : 'disabled',
  )
  const [interim, setInterim] = useState('')
  const [finalTranscript, setFinalTranscript] = useState('')
  const [errorCode, setErrorCode] = useState<VoiceErrorCode | null>(
    supported ? null : 'unsupported',
  )

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const isSpeakingRef = useRef(false)

  const cleanup = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.onresult = null
      recognitionRef.current.onerror = null
      recognitionRef.current.onend = null
      try {
        recognitionRef.current.abort()
      } catch {
        // ignore cleanup abort errors
      }
      recognitionRef.current = null
    }
    stopSpeaking()
    isSpeakingRef.current = false
  }, [])

  useEffect(() => cleanup, [cleanup])

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop()
      } catch {
        // ignore stop errors
      }
    }
    setState((prev) => (prev === 'listening' ? 'processing' : prev))
  }, [])

  const startListening = useCallback(() => {
    if (!supported) {
      setState('disabled')
      setErrorCode('unsupported')
      return
    }
    if (isSpeakingRef.current) {
      stopSpeaking()
      isSpeakingRef.current = false
    }

    cleanup()
    const recognition = createSpeechRecognition(locale)
    if (!recognition) {
      setState('disabled')
      setErrorCode('unsupported')
      return
    }

    recognitionRef.current = recognition
    setErrorCode(null)
    setInterim('')
    setState('listening')

    recognition.onresult = (event) => {
      if (isSpeakingRef.current) return
      let interimText = ''
      let finalText = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i]
        if (!result) continue
        const transcript = result[0]?.transcript ?? ''
        if (result.isFinal) {
          finalText += transcript
        } else {
          interimText += transcript
        }
      }
      if (interimText) setInterim(interimText)
      if (finalText) {
        setFinalTranscript((prev) =>
          prev ? `${prev.trim()} ${finalText.trim()}` : finalText.trim(),
        )
        setInterim('')
      }
    }

    recognition.onerror = (event) => {
      const err = event.error
      if (err === 'not-allowed' || err === 'service-not-allowed') {
        setErrorCode('permission-denied')
      } else if (err === 'no-speech') {
        setErrorCode('no-speech')
      } else if (err === 'audio-capture') {
        setErrorCode('audio-capture')
      } else if (err === 'network') {
        setErrorCode('network')
      } else {
        setErrorCode('unknown')
      }
      setState('error')
    }

    recognition.onend = () => {
      recognitionRef.current = null
      setInterim('')
      setState((prev) => (prev === 'error' ? 'error' : 'idle'))
    }

    try {
      recognition.start()
    } catch {
      setErrorCode('unknown')
      setState('error')
    }
  }, [cleanup, locale, supported])

  const speakResponse = useCallback(
    (text: string) => {
      if (!voicePlaybackEnabled || !text.trim()) return
      // Stop active recognition so assistant audio is never recorded as citizen input
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort()
        } catch {
          // ignore
        }
        recognitionRef.current = null
      }
      isSpeakingRef.current = true
      setState('speaking')
      speakText(text, locale, {
        onStart: () => {
          isSpeakingRef.current = true
          setState('speaking')
        },
        onEnd: () => {
          isSpeakingRef.current = false
          setState(supported ? 'idle' : 'disabled')
        },
        onError: () => {
          isSpeakingRef.current = false
          setState(supported ? 'idle' : 'disabled')
        },
      })
    },
    [locale, supported, voicePlaybackEnabled],
  )

  return {
    supported,
    state,
    interim,
    finalTranscript,
    setFinalTranscript,
    errorCode,
    startListening,
    stopListening,
    speakResponse,
    cleanup,
  }
}
