// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useVoiceEngine } from '@/hooks/useVoiceEngine'
import { splitComplaintAndConfirmation } from '@/services/intentRegistry'

class MockSpeechRecognition {
  static instances: MockSpeechRecognition[] = []
  lang = 'en-IN'
  continuous = false
  interimResults = false
  onresult: ((event: unknown) => void) | null = null
  onerror: ((event: { error: string }) => void) | null = null
  onend: (() => void) | null = null
  started = false
  stopped = false
  aborted = false

  constructor() {
    MockSpeechRecognition.instances.push(this)
  }

  start() {
    this.started = true
  }

  stop() {
    this.stopped = true
  }

  abort() {
    this.aborted = true
  }

  emitResult(transcript: string, isFinal: boolean) {
    this.onresult?.({
      resultIndex: 0,
      results: [{ isFinal, 0: { transcript } }],
    })
  }

  emitError(error: string) {
    this.onerror?.({ error })
  }

  emitEnd() {
    this.onend?.()
  }
}

describe('Continuous Voice Engine & Multilingual Command Regression Tests', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    MockSpeechRecognition.instances = []
    ;(window as unknown as Record<string, unknown>).SpeechRecognition =
      MockSpeechRecognition
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    delete (window as unknown as Record<string, unknown>).SpeechRecognition
    delete (window as unknown as Record<string, unknown>).speechSynthesis
    delete (window as unknown as Record<string, unknown>)
      .SpeechSynthesisUtterance
  })

  it('configures continuous=true and interimResults=true, accumulates segments across unexpected restarts, and auto-processes once on manual stop', () => {
    const onReady = vi.fn()
    const { result } = renderHook(() =>
      useVoiceEngine('en-IN', false, {
        onFinalTranscriptReady: onReady,
        restartDelayMs: 200,
        stopFlushTimeoutMs: 300,
      }),
    )

    act(() => {
      result.current.startListening()
    })

    const first = MockSpeechRecognition.instances[0]!
    expect(first.continuous).toBe(true)
    expect(first.interimResults).toBe(true)
    expect(result.current.state).toBe('listening')

    // Interim + first final segment
    act(() => {
      first.emitResult('There is no water', false)
    })
    expect(result.current.interim).toBe('There is no water')

    act(() => {
      first.emitResult('There is no water supply in our street', true)
    })
    expect(result.current.finalTranscript).toBe(
      'There is no water supply in our street',
    )

    // Natural 4s pause -> browser fires onend unexpectedly -> engine reconnects & preserves transcript
    act(() => {
      first.emitEnd()
    })
    expect(result.current.isReconnecting).toBe(true)

    act(() => {
      vi.advanceTimersByTime(250)
    })
    const second = MockSpeechRecognition.instances[1]!
    expect(second).toBeDefined()
    expect(result.current.state).toBe('listening')

    // Second segment after restart (and duplicate chunk check)
    act(() => {
      second.emitResult('for the past four days near Government School', true)
    })
    expect(result.current.finalTranscript).toBe(
      'There is no water supply in our street for the past four days near Government School',
    )

    // Manual stop -> waits for trailing final result before firing onReady exactly once
    act(() => {
      result.current.stopListening()
    })
    expect(second.stopped).toBe(true)
    expect(onReady).not.toHaveBeenCalled()

    act(() => {
      second.emitResult('thank you', true)
      second.emitEnd()
    })
    expect(onReady).toHaveBeenCalledTimes(1)
    expect(onReady).toHaveBeenCalledWith(
      'There is no water supply in our street for the past four days near Government School thank you',
    )
    expect(result.current.state).toBe('idle')
  })

  it('stops retries on permission denial and resets cleanly on Start over', () => {
    const onReady = vi.fn()
    const { result, unmount } = renderHook(() =>
      useVoiceEngine('kn-IN', false, { onFinalTranscriptReady: onReady }),
    )

    act(() => {
      result.current.startListening()
    })
    const inst = MockSpeechRecognition.instances[0]!

    act(() => {
      inst.emitError('not-allowed')
      inst.emitEnd()
      vi.advanceTimersByTime(5000)
    })
    expect(result.current.errorCode).toBe('permission-denied')
    expect(result.current.state).toBe('error')
    expect(MockSpeechRecognition.instances).toHaveLength(1)

    // Reset clears error & transcript
    act(() => {
      result.current.reset()
    })
    expect(result.current.errorCode).toBeNull()
    expect(result.current.finalTranscript).toBe('')
    expect(result.current.state).toBe('idle')

    // Navigation / unmount stops active recognition
    act(() => {
      result.current.startListening()
    })
    const inst2 = MockSpeechRecognition.instances[1]!
    unmount()
    expect(inst2.aborted).toBe(true)
  })

  it('suspends recognition during assistant TTS and never reopens after manual stop', () => {
    let capturedUtterance: {
      onstart?: () => void
      onend?: () => void
    } | null = null

    ;(window as unknown as Record<string, unknown>).SpeechSynthesisUtterance =
      class {
        lang = ''
        onstart?: () => void
        onend?: () => void
        onerror?: () => void
      }
    ;(window as unknown as Record<string, unknown>).speechSynthesis = {
      cancel: vi.fn(),
      getVoices: vi.fn(() => []),
      speak: vi.fn((u) => {
        capturedUtterance = u
        u.onstart?.()
      }),
    }

    const { result } = renderHook(() => useVoiceEngine('en-IN', true))

    act(() => {
      result.current.startListening()
    })
    const rec1 = MockSpeechRecognition.instances[0]!

    // Speak while listening -> aborts mic, resumes after TTS ends
    act(() => {
      result.current.speakResponse('Please share the nearest landmark.')
    })
    expect(rec1.aborted).toBe(true)
    expect(result.current.state).toBe('speaking')

    act(() => {
      capturedUtterance?.onend?.()
    })
    expect(MockSpeechRecognition.instances).toHaveLength(2)
    expect(result.current.state).toBe('listening')

    // Manual stop -> speak -> must NOT reopen microphone
    act(() => {
      result.current.stopListening()
      MockSpeechRecognition.instances[1]!.emitEnd()
    })
    act(() => {
      result.current.speakResponse('Summary read aloud.')
      capturedUtterance?.onend?.()
    })
    expect(MockSpeechRecognition.instances).toHaveLength(2)
    expect(result.current.state).toBe('idle')
  })

  it('splits complaint content and confirmation commands in Kannada, Hindi, English, and mixed speech', () => {
    expect(
      splitComplaintAndConfirmation(
        'ನಮ್ಮ area ಅಲ್ಲಿ four days ಇಂದ water supply ಇಲ್ಲ. ದೂರು ದಾಖಲಿಸಿ',
      ),
    ).toEqual({
      complaintText: 'ನಮ್ಮ area ಅಲ್ಲಿ four days ಇಂದ water supply ಇಲ್ಲ',
      hasConfirmation: true,
    })

    expect(
      splitComplaintAndConfirmation(
        'हमारे इलाके में तीन दिन से पानी नहीं आ रहा है। मेरी शिकायत दर्ज करें',
      ),
    ).toEqual({
      complaintText: 'हमारे इलाके में तीन दिन से पानी नहीं आ रहा है।',
      hasConfirmation: true,
    })

    expect(
      splitComplaintAndConfirmation(
        'Large pothole near school. Register my complaint',
      ),
    ).toEqual({
      complaintText: 'Large pothole near school',
      hasConfirmation: true,
    })
  })
})
