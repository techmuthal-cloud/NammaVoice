# Hackathon Submission Checklist (Scaler × Wispr Flow)

- [x] Public GitHub repository: https://github.com/techmuthal-cloud/NammaVoice
- [x] Working `docker-compose.yml` exposing citizen app on port `3000`
- [x] Keyless startup without `.env` or mandatory AI/Map/Auth API keys
- [x] `.env.example` with safe placeholders only (zero hardcoded credentials)
- [x] Production `/dev/components` showcase disabled (`import.meta.env.DEV` gate)
- [x] Admin APIs disabled by default (`ENABLE_DEMO_ADMIN=false`), protected by DB operator auth (`scrypt` + HttpOnly cookies + CSRF + RBAC) or explicit `DEMO_ADMIN_TOKEN`
- [x] Citizen-to-Admin-to-Citizen lifecycle, recovery (`NVRC-...`), reopening, deletion, assignment, escalation, and audit logging implemented & tested
- [x] Full documentation suite completed (`FINAL_RELEASE_REPORT.md`, `AUTHENTICATION.md`, `RBAC.md`, `PRIVACY_POLICY.md`, `DATA_RETENTION.md`, `MUNICIPAL_WORKFLOW.md`, `AUDIT_LOGGING.md`, `SECURITY_AUDIT.md`)
- [x] 3-minute demo script (`docs/DEMO_SCRIPT.md`) and 10-slide pitch deck (`docs/PITCH_DECK.md` + `docs/NammaVoice_Pitch_Deck.pdf`) ready
- [x] Real microphone base flow reported completed (`docs/MANUAL_VOICE_TEST.md`; per-browser WER matrix documented in `docs/VOICE_VALIDATION.md`)
- [ ] Manual human actions before deadline (Nov 30, 11:59 PM IST): record ≤3-minute demo video from `docs/DEMO_SCRIPT.md` and submit via hackathon portal
