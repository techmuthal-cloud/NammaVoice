# Phase 7 Voice & Multilingual Evaluation Report

## Automated Text Extraction Evaluation

- **30-example suite** (`frontend/tests/unit/multilingualEval.test.ts`): **Passed** (category accuracy ≥ 28/30, 100% duration and landmark extraction on tested cases, multi-turn Kannada+English conversation & `"three days, not four"` correction, controlled intent registry).
- **100-example suite** (`frontend/tests/unit/multilingualEval100.test.ts`): **Passed** (≥ 95/100 across 25 Kannada, 25 Hindi, 20 English, 20 mixed-language, and 10 emergency/adversarial prompt-injection cases).

## Speech Recognition Limitation

- Text extraction tests do **not** measure real-world microphone speech-to-text accuracy. Live microphone testing across `en-IN`, `kn-IN`, and `hi-IN` in Chrome/Edge remains a manual verification step.
