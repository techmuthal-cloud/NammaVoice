# NammaVoice — Continuous Voice Interaction Fix

## 1. Root Causes Identified

1. **`frontend/src/services/voiceService.ts`**: `recognition.continuous` was set to `false`, causing browser speech recognition to terminate after the first short pause.
2. **`frontend/src/hooks/useVoiceEngine.ts`**: `recognition.onend` unconditionally ended the listening session instead of checking whether the user still intended to keep listening.
3. **`frontend/src/pages/ReportPage.tsx`**: Complaint extraction and conversation advancement required manually clicking the **Send message** button after recording stopped.

## 2. Implemented Changes

### Continuous Recognition & Bounded Reconnect (`voiceService.ts`, `useVoiceEngine.ts`)

- Enabled `recognition.continuous = true` and `recognition.interimResults = true`.
- Added ref-synchronized state (`userWantsListeningRef`, `manualStopPendingRef`, `isSpeakingRef`, `resumeAfterSpeakRef`, `fatalErrorRef`, `finalTranscriptRef`, `interimRef`) to avoid stale closures.
- Added bounded exponential-backoff auto-restart (`MAX_RECONNECT_ATTEMPTS = 4`) when `onend` fires during an active listening session (e.g., natural 3–5s pauses), surfacing `isReconnecting` to the UI.
- Stopped retries immediately on fatal errors (`not-allowed`, `service-not-allowed`, `audio-capture`), manual stop, `reset()`, or unmount.
- Deduplicated consecutive final chunks while preserving accumulated transcript across restarts and displaying live interim text.
- On manual `stopListening()`, waits for trailing `onresult`/`onend` (with a bounded flush timeout) and invokes `onFinalTranscriptReady(completeText)` **exactly once**.

### Assistant Speech Self-Capture Prevention (`useVoiceEngine.ts`)

- When `speakResponse()` starts, active `SpeechRecognition` is aborted so TTS playback is never captured as citizen input.
- If `userWantsListeningRef.current` was `true`, recognition resumes cleanly after `onend`/`onerror` of TTS; it never reopens the microphone after an explicit manual stop.

### Automatic Processing, Confirmation Commands & Edit Workflow (`intentRegistry.ts`, `ReportPage.tsx`)

- Refactored `ReportPage` `handleSend` into `processTextInput(rawText)` shared by both automatic stop-processing and the manual **Send message** button.
- Added `splitComplaintAndConfirmation()` supporting Kannada (`ದೂರು ದಾಖಲಿಸಿ`, `ನನ್ನ ದೂರು ದಾಖಲಿಸಿ`, `ದೂರು ಸಲ್ಲಿಸಿ`, `ದೂರು ದೃಢೀಕರಿಸಿ`), English (`Register my complaint`, `Submit complaint`, `Submit my complaint`, `Confirm my complaint`), and Hindi (`मेरी शिकायत दर्ज करें`, `शिकायत दर्ज करें`) — processing complaint content first before evaluating confirmation navigation without bypassing location, emergency, consent, or idempotency safeguards.
- Added an accessible **Edit complaint** button alongside **Read aloud**, **Start over** (cancels active recognition, pending restarts, and resets draft), **Send message**, and **Continue to location**.
- Added localized voice states (`voiceListening`, `voiceContinueSpeaking`, `voiceReconnecting`, `voiceProcessingComplaint`, `voiceInfoReady`, `editComplaintBtn`, `voiceUnavailable`) in `en-IN`, `kn-IN`, and `hi-IN`.

## 3. Regression Test Coverage (`frontend/tests/unit/voiceEngine.test.ts`)

Using mocked `SpeechRecognition` and `speechSynthesis` with fake timers:

- `continuous = true` and `interimResults = true` configuration.
- Segment accumulation without duplication across unexpected `onend` restarts / pauses.
- Manual stop waiting for trailing final result and firing `onFinalTranscriptReady` exactly once.
- Permission denial (`not-allowed`) stopping retries cleanly, `reset()` ("Start over") clearing state, and unmount aborting active recognition.
- Assistant TTS suspension and non-reopening after manual stop.
- Kannada, Hindi, English, and mixed-language complaint + confirmation command splitting.

## 4. Browser Limitations

- Real microphone audio capture, acoustic noise handling, and vendor speech-to-text accuracy require physical device testing in Google Chrome; automated CI validates the state machine and DOM behavior with mocked `SpeechRecognition` events.
