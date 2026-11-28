# Hackathon Submission Checklist (Scaler × Wispr Flow)

- [x] Public GitHub repository: https://github.com/techmuthal-cloud/NammaVoice
- [x] Working `docker-compose.yml` exposing citizen app on port `3000`
- [x] Keyless startup without `.env` or mandatory AI/Map/Auth API keys
- [x] `.env.example` with safe placeholders only
- [x] Production `/dev/components` showcase disabled (`import.meta.env.DEV` gate)
- [x] Demo admin disabled by default (`ENABLE_DEMO_ADMIN=false`)
- [x] Automated CI workflow (`.github/workflows/ci.yml`) with real Docker Compose + PostgreSQL smoke test
- [ ] Real microphone manual verification (requires physical mic & browser)
- [ ] Phase 9: ≤3-minute demo video & PDF pitch deck (due Nov 30, 2026, 11:59 PM IST)
