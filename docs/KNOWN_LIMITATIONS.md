# Known Limitations & Release Checklist (Phase 7)

## Known Limitations

1. **Docker & Live PostgreSQL**: Verified on GitHub Actions `ubuntu-latest` ([Run 46166566814](https://github.com/techmuthal-cloud/NammaVoice/actions/runs/46166566814)); `docker` and `psql` are not installed on the local Windows development machine.
2. **Real Microphone & BHASHINI**: Browser Web Speech API accuracy in noisy environments is unverified; BHASHINI is not configured without credentials.
3. **Government Portal Handoff**: Official URLs in `docs/AUTHORITY_DIRECTORY.md` are municipal root domains (`bbmp.gov.in`, `mysurucity.mrc.gov.in`, etc.) for assisted handoff; direct government API submission is disabled.
4. **Demo Admin**: Disabled by default; requires server-side `ENABLE_DEMO_ADMIN=true` and `DEMO_ADMIN_TOKEN` (>= 16 chars).

## Phase 7 Checklist Status

- [x] Complete repository audit & secret scan (0 hardcoded secrets)
- [x] Hardcoded admin credentials removed & admin disabled by default
- [x] Jurisdiction routing & trusted official domain fixes verified
- [x] Cross-session IDOR, API validation, and photo upload security tests passed (13/13 backend tests)
- [x] 30-example & 100-example multilingual evaluations passed (9/9 frontend unit tests)
- [x] Map failure, manual location fallback, network recovery & E2E tests passed (13/13 Playwright tests)
- [x] Accessibility (`axe-core`) & responsive checks (`320px`–`1920px`) passed
- [x] `pnpm audit` executed and findings documented
- [ ] Real PostgreSQL + Docker Compose execution (blocked on host without Docker; carry to Phase 8)
- [ ] Real microphone manual testing (requires physical browser + mic)
