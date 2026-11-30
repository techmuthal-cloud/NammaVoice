# NammaVoice — Final Release Report

## 1. Executive Summary

NammaVoice is a multilingual (`English`, `Kannada`, `Hindi`, and mixed speech), voice-first civic grievance prototype featuring keyless Docker Compose startup (`http://localhost:3000`), PostgreSQL 16 persistence, Swiss-editorial accessible UI (`WCAG 2 AA`), a dedicated local Operations Admin Portal (`http://localhost:3001`), RBAC & operator authentication, and deterministic NLP + OpenStreetMap/Nominatim geocoding fallbacks.

## 2. Final Feature Inventory

- **Citizen Portal (`:3000`)**: Continuous microphone listening with auto-reconnection & single-pass processing, multilingual extraction, editable transcript & voice confirmation commands, interactive MapLibre/Nominatim GPS & manual location confirmation, validated photo evidence (`<= 5 MiB`) with retry-without-duplication, one-time high-entropy recovery code (`NVRC-...`), reopened/appeal workflow, record deletion, and auto-syncing timeline.
- **Operations Admin Portal (`:3001` & `/admin`)**: Disabled by default in public Docker (`403 ADMIN_DISABLED`); supports both PostgreSQL-backed Operator Sign-In (`scrypt`, HttpOnly cookies, CSRF, `officer`/`moderator`/`admin` RBAC + audit logs) and explicit local `DEMO_ADMIN_TOKEN`, with full complaint inspection, evidence photo preview, department/queue assignment, escalation, status updates (`rejected` with explanation), and analytics.

## 3. Defects Resolved in Final Sprint

- Fixed critical commit `f5664d4` admin security regression by restoring `ENABLE_DEMO_ADMIN: 'false'` default and strict server-side `buildRequireOperator` authorization across all `/api/v1/admin/*` endpoints.
- Implemented missing database-backed operator authentication (`operators`, `operator_sessions`), CSRF protection, role/department RBAC, assignment/escalation endpoints, complaint recovery (`NVRC-...`), citizen record deletion, and reopening.
- Fixed evidence upload silent error handling (`EvidenceUploadError`), `getById()` HTTP 404 vs network/server error separation, citizen-admin evidence preview sync, and `429` rate-limit error masking.

## 4. Latest Verified Automated Test Results

- **Format Check (`pnpm format:check`)**: Passed.
- **Shared Packages (`pnpm --filter "./packages/*" build`)**: Passed.
- **Backend Typecheck & Build**: Passed.
- **Backend Vitest Suite (`pnpm --filter ./backend test`)**: `7` test files, `22/22` passed (AI, API, routing/location, security, E2E citizen-admin-citizen lifecycle, 12-check edge/time, and auth/RBAC/workflow/recovery). _(Note: runs against `pg-mem` and mocked `fetch` for offline determinism.)_
- **Frontend Typecheck & ESLint (`pnpm typecheck`, `pnpm lint`)**: Passed (`0` errors, `0` warnings).
- **Frontend Unit Tests (`pnpm --filter ./frontend test:unit`)**: `6` test files, `19/19` passed (`voiceEngine.test.ts` uses mocked `SpeechRecognition`; classifier tests evaluate text transcripts).
- **Frontend Production Build (`pnpm build`) & Unslop (`detect.mjs`)**: Passed with `0` deterministic UI findings across `61` files.
- **Playwright E2E & Accessibility (`pnpm test`)**: `13/13` passed (mocked REST backend, `AxeBuilder` WCAG 2 AA, 360px–1920px viewports).

## 5. Startup & Demo Security Instructions

- **Standard Keyless Citizen Stack**: `docker compose up --build` → open `http://localhost:3000` (no `.env` or API keys needed; admin routes locked by default).
- **Provision First Demo Operator (PostgreSQL)**:
  ```bash
  pnpm --filter ./backend exec tsx src/scripts/provision-admin.ts demo_admin MyStrongPass2026 admin
  ```
- **Local Multi-Portal Dev (`:3000` + `:3001`)**:
  ```bash
  ENABLE_DEMO_ADMIN=true DEMO_ADMIN_TOKEN=local-demo-token-2026 pnpm --filter ./backend dev
  pnpm dev        # Citizen portal on http://localhost:3000
  pnpm dev:admin  # Admin portal on http://localhost:3001
  ```

## 6. External Dependency Limitations & Finale Roadmap

- **Web Speech API & Nominatim**: Live voice capture requires browser Web Speech API support (Chromium recommended); live Nominatim search/reverse-geocoding gracefully falls back to the built-in Karnataka directory or manual entry if rate-limited or offline.
- **Remaining Human Tasks**: Physical-device microphone WER logging (`docs/VOICE_VALIDATION.md`), screen recording of the `<= 3 min` demo (`docs/DEMO_SCRIPT.md`), and final hackathon form submission.
- **Deferred to Finale**: OTP phone authentication, real municipal SSO/government portal API writes, PostGIS spatial clustering, automated SLA cron escalations, and production log aggregation.
