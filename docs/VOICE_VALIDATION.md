# Real-World Voice Validation Plan & Results

## 1. Automated Classifier vs. Speech Recognition Separation

- **Classifier & Extraction Tests (`multilingualEval100.test.ts`, `complaintIntelligence.test.ts`, `multilingualEval.test.ts`)**: Run deterministically on text transcripts (`en-IN`, `kn-IN`, `hi-IN`, mixed speech).
- **Voice Engine State Machine Tests (`voiceEngine.test.ts`)**: Run in `jsdom` with mocked `SpeechRecognition` and `speechSynthesis` events verifying `continuous = true`, `interimResults = true`, bounded reconnection (`MAX_RECONNECT_ATTEMPTS = 4`), natural pause recovery, TTS self-capture suppression, manual-stop single-pass extraction, `not-allowed` handling, and command+complaint splitting.

## 2. Physical Device Test Matrix (Human Verification Required)

| Device / Browser       | Language / Condition                              | Status                       | Notes                                                                         |
| ---------------------- | ------------------------------------------------- | ---------------------------- | ----------------------------------------------------------------------------- |
| Windows Google Chrome  | English (`en-IN`) continuous 30–60s + pauses      | Pending explicit WER logging | Base microphone flow reported completed (`MANUAL_VOICE_TEST.md`)              |
| Windows Google Chrome  | Kannada (`kn-IN`) continuous + voice confirmation | Pending explicit WER logging | Test `"ನಮ್ಮ ಏರಿಯಾದಲ್ಲಿ ನಾಲ್ಕು ದಿನದಿಂದ ನೀರು ಬರ್ತಾ ಇಲ್ಲ. ದೂರು ದಾಖಲಿಸಿ"`         |
| Windows Google Chrome  | Hindi (`hi-IN`) continuous + correction           | Pending explicit WER logging | Test `"हमारे इलाके में तीन दिन से पानी नहीं आ रहा है। मेरी शिकायत दर्ज करें"` |
| Windows Microsoft Edge | Mixed (`Kannada + English`) + background noise    | Pending device test          | Compare latency and transcript accuracy                                       |
| Android Chrome         | Permission denial & degraded network fallback     | Pending device test          | Verify seamless typed fallback without lost draft                             |
