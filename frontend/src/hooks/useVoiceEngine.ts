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

export interface UseVoiceEngineOptions {
  onFinalTranscriptReady?: (completeTranscript: string) => void
  restartDelayMs?: number
  stopFlushTimeoutMs?: number
}

const MAX_RECONNECT_ATTEMPTS = 4

export function useVoiceEngine(
  locale: Locale,
  voicePlaybackEnabled: boolean,
  options: UseVoiceEngineOptions = {},
) {
  const supported = isSpeechRecognitionSupported()
  const [state, setState] = useState<VoiceState>(
    supported ? 'idle' : 'disabled',
  )
  const [interim, setInterim] = useState('')
  const [finalTranscript, setFinalTranscriptState] = useState('')
  const [errorCode, setErrorCode] = useState<VoiceErrorCode | null>(
    supported ? null : 'unsupported',
  )
  const [isReconnecting, setIsReconnecting] = useState(false)

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const userWantsListeningRef = useRef(false)
  const manualStopPendingRef = useRef(false)
  const isSpeakingRef = useRef(false)
  const resumeAfterSpeakRef = useRef(false)
  const fatalErrorRef = useRef(false)
  const restartAttemptsRef = useRef(0)
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const stopFlushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const finalTranscriptRef = useRef('')
  const interimRef = useRef('')
  const lastFinalChunkRef = useRef('')
  const onFinalReadyRef = useRef(options.onFinalTranscriptReady)
  const startRecognitionRef = useRef<() => void>(() => {})

  useEffect(() => {
    onFinalReadyRef.current = options.onFinalTranscriptReady
  }, [options.onFinalTranscriptReady])

  const restartDelayMs = options.restartDelayMs ?? 250
  const stopFlushTimeoutMs = options.stopFlushTimeoutMs ?? 400

  const setFinalTranscript = useCallback(
    (next: string | ((prev: string) => string)) => {
      const resolved =
        typeof next === 'function' ? next(finalTranscriptRef.current) : next
      finalTranscriptRef.current = resolved
      setFinalTranscriptState(resolved)
    },
    [],
  )

  const clearTimers = useCallback(() => {
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current)
      restartTimerRef.current = null
    }
    if (stopFlushTimerRef.current) {
      clearTimeout(stopFlushTimerRef.current)
      stopFlushTimerRef.current = null
    }
  }, [])

  const detachRecognition = useCallback((abortInstance = true) => {
    const active = recognitionRef.current
    if (!active) return
    active.onresult = null
    active.onerror = null
    active.onend = null
    if (abortInstance) {
      try {
        active.abort()
      } catch {
        // ignore abort errors
      }
    }
    recognitionRef.current = null
  }, [])

  const cleanup = useCallback(() => {
    userWantsListeningRef.current = false
    manualStopPendingRef.current = false
    resumeAfterSpeakRef.current = false
    clearTimers()
    detachRecognition(true)
    stopSpeaking()
    isSpeakingRef.current = false
  }, [clearTimers, detachRecognition])

  useEffect(() => cleanup, [cleanup])

  const finalizeStoppedTranscript = useCallback(() => {
    if (!manualStopPendingRef.current) return
    manualStopPendingRef.current = false
    clearTimers()
    setIsReconnecting(false)

    const merged = [
      finalTranscriptRef.current.trim(),
      interimRef.current.trim(),
    ]
      .filter(Boolean)
      .join(' ')
      .trim()

    interimRef.current = ''
    setInterim('')
    setState(supported ? 'idle' : 'disabled')

    if (merged) {
      finalTranscriptRef.current = merged
      setFinalTranscriptState(merged)
      onFinalReadyRef.current?.(merged)
    }
  }, [clearTimers, supported])

  const startRecognitionInstance = useCallback(() => {
    if (!supported) {
      setState('disabled')
      setErrorCode('unsupported')
      return
    }
    if (recognitionRef.current || isSpeakingRef.current) {
      return
    }

    const recognition = createSpeechRecognition(locale)
    if (!recognition) {
      setState('disabled')
      setErrorCode('unsupported')
      return
    }

    recognitionRef.current = recognition
    fatalErrorRef.current = false
    setErrorCode(null)
    setState('listening')

    recognition.onresult = (event) => {
      if (isSpeakingRef.current) return
      let interimText = ''
      let finalChunk = ''
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i]
        if (!result) continue
        const transcript = (result[0]?.transcript ?? '').trim()
        if (!transcript) continue
        if (result.isFinal) {
          if (transcript !== lastFinalChunkRef.current) {
            lastFinalChunkRef.current = transcript
            finalChunk = finalChunk ? `${finalChunk} ${transcript}` : transcript
          }
        } else {
          interimText = interimText
            ? `${interimText} ${transcript}`
            : transcript
        }
      }

      if (finalChunk) {
        restartAttemptsRef.current = 0
        setIsReconnecting(false)
        setFinalTranscript((prev) =>
          prev.trim() ? `${prev.trim()} ${finalChunk}` : finalChunk,
        )
        interimRef.current = ''
        setInterim('')
      } else if (interimText) {
        interimRef.current = interimText
        setInterim(interimText)
      }
    }

    recognition.onerror = (event) => {
      const err = event.error
      if (err === 'not-allowed' || err === 'service-not-allowed') {
        fatalErrorRef.current = true
        userWantsListeningRef.current = false
        manualStopPendingRef.current = false
        clearTimers()
        setErrorCode('permission-denied')
        setIsReconnecting(false)
        setState('error')
        return
      }
      if (err === 'audio-capture') {
        fatalErrorRef.current = true
        userWantsListeningRef.current = false
        manualStopPendingRef.current = false
        clearTimers()
        setErrorCode('audio-capture')
        setIsReconnecting(false)
        setState('error')
        return
      }
      if (err === 'no-speech') {
        // Natural pause: allow onend to restart if user still wants to listen
        return
      }
      if (err === 'network') {
        setErrorCode('network')
        if (restartAttemptsRef.current >= MAX_RECONNECT_ATTEMPTS) {
          fatalErrorRef.current = true
          userWantsListeningRef.current = false
          setIsReconnecting(false)
          setState('error')
        }
        return
      }
      setErrorCode('unknown')
    }

    recognition.onend = () => {
      recognitionRef.current = null

      if (manualStopPendingRef.current) {
        finalizeStoppedTranscript()
        return
      }

      if (
        userWantsListeningRef.current &&
        !isSpeakingRef.current &&
        !fatalErrorRef.current
      ) {
        if (restartAttemptsRef.current < MAX_RECONNECT_ATTEMPTS) {
          const attempt = restartAttemptsRef.current
          restartAttemptsRef.current += 1
          setIsReconnecting(true)
          const delay = restartDelayMs * Math.pow(2, attempt)
          restartTimerRef.current = setTimeout(() => {
            restartTimerRef.current = null
            if (
              userWantsListeningRef.current &&
              !manualStopPendingRef.current &&
              !isSpeakingRef.current &&
              !fatalErrorRef.current
            ) {
              startRecognitionRef.current()
            }
          }, delay)
          return
        }
        userWantsListeningRef.current = false
        setIsReconnecting(false)
        setState('error')
        return
      }

      setIsReconnecting(false)
      if (!isSpeakingRef.current) {
        setState(
          fatalErrorRef.current ? 'error' : supported ? 'idle' : 'disabled',
        )
      }
    }

    try {
      recognition.start()
    } catch {
      recognitionRef.current = null
      fatalErrorRef.current = true
      userWantsListeningRef.current = false
      setIsReconnecting(false)
      setErrorCode('unknown')
      setState('error')
    }
  }, [
    clearTimers,
    finalizeStoppedTranscript,
    locale,
    restartDelayMs,
    setFinalTranscript,
    supported,
  ])

  useEffect(() => {
    startRecognitionRef.current = startRecognitionInstance
  }, [startRecognitionInstance])

  const startListening = useCallback(() => {
    if (!supported) {
      setState('disabled')
      setErrorCode('unsupported')
      return
    }
    if (userWantsListeningRef.current && recognitionRef.current) {
      return
    }
    if (isSpeakingRef.current) {
      stopSpeaking()
      isSpeakingRef.current = false
    }

    clearTimers()
    detachRecognition(true)
    userWantsListeningRef.current = true
    manualStopPendingRef.current = false
    resumeAfterSpeakRef.current = false
    fatalErrorRef.current = false
    restartAttemptsRef.current = 0
    lastFinalChunkRef.current = ''
    interimRef.current = ''
    setInterim('')
    setIsReconnecting(false)
    startRecognitionInstance()
  }, [clearTimers, detachRecognition, startRecognitionInstance, supported])

  const stopListening = useCallback(() => {
    userWantsListeningRef.current = false
    resumeAfterSpeakRef.current = false
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current)
      restartTimerRef.current = null
    }
    setIsReconnecting(false)

    if (recognitionRef.current) {
      manualStopPendingRef.current = true
      setState('processing')
      try {
        recognitionRef.current.stop()
      } catch {
        finalizeStoppedTranscript()
        return
      }
      stopFlushTimerRef.current = setTimeout(() => {
        finalizeStoppedTranscript()
      }, stopFlushTimeoutMs)
    } else {
      manualStopPendingRef.current = true
      finalizeStoppedTranscript()
    }
  }, [finalizeStoppedTranscript, stopFlushTimeoutMs])

  const reset = useCallback(() => {
    cleanup()
    lastFinalChunkRef.current = ''
    interimRef.current = ''
    setInterim('')
    setFinalTranscript('')
    setErrorCode(supported ? null : 'unsupported')
    setIsReconnecting(false)
    setState(supported ? 'idle' : 'disabled')
  }, [cleanup, setFinalTranscript, supported])

  const speakResponse = useCallback(
    (text: string) => {
      if (!voicePlaybackEnabled || !text.trim()) return
      if (userWantsListeningRef.current) {
        resumeAfterSpeakRef.current = true
      }
      detachRecognition(true)
      isSpeakingRef.current = true
      setState('speaking')

      const handleSpeechDone = () => {
        isSpeakingRef.current = false
        if (resumeAfterSpeakRef.current && userWantsListeningRef.current) {
          resumeAfterSpeakRef.current = false
          startRecognitionInstance()
        } else {
          resumeAfterSpeakRef.current = false
          setState(supported ? 'idle' : 'disabled')
        }
      }

      speakText(text, locale, {
        onStart: () => {
          isSpeakingRef.current = true
          setState('speaking')
        },
        onEnd: handleSpeechDone,
        onError: handleSpeechDone,
      })
    },
    [
      detachRecognition,
      locale,
      startRecognitionInstance,
      supported,
      voicePlaybackEnabled,
    ],
  )

  return {
    supported,
    state,
    isReconnecting,
    interim,
    finalTranscript,
    setFinalTranscript,
    errorCode,
    startListening,
    stopListening,
    speakResponse,
    reset,
    cleanup,
  }
}
