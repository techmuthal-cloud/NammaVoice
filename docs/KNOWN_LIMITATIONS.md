# Known Limitations & Release Checklist

## Genuine Product Limitations

1. **Browser Speech Recognition**: Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) availability and accuracy vary by browser, OS, accent, and background noise, and may send audio to the browser vendor's speech service. Typed input remains available at all times.
2. **Zero-Key AI & BHASHINI**: Without optional `OPENAI_API_KEY`, `GEMINI_API_KEY`, or authorized BHASHINI credentials, NammaVoice uses deterministic local multilingual extraction and browser speech APIs.
3. **Government Portal Handoff**: Official URLs in `docs/AUTHORITY_DIRECTORY.md` are municipal root domains (`bbmp.gov.in`, `mysurucity.mrc.gov.in`, etc.) for assisted handoff; direct government API submission is disabled and no official acknowledgement numbers are fabricated.
4. **Demo Admin**: Disabled by default (`ENABLE_DEMO_ADMIN=false`); requires explicit server-side `DEMO_ADMIN_TOKEN` (≥ 16 chars).
5. **Local Host Tooling**: `docker` and `psql` are not installed on the local Windows machine; full Docker + PostgreSQL 16 verification was executed on GitHub Actions `ubuntu-latest` ([Run 46167287254](https://github.com/techmuthal-cloud/NammaVoice/actions/runs/46167287254)).

## Phase 8 Checklist Status

- [x] GitHub Actions CI (`quality-and-tests` + `docker-release-smoke`) passed on clean checkout (`0bbffa6f8413d63e918bb9e75fbe973de47bbf88`)
- [x] Real PostgreSQL 16 migrations, seeds, and container-restart persistence verified
- [x] Keyless startup without `.env` or API keys verified
- [x] Manual physical-microphone testing: user-reported completion (`docs/MANUAL_VOICE_TEST.md`)
