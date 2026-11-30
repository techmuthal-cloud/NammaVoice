# Development milestones

## Phase 0 — Initialization

Plan: inspect the workspace and preserve existing files, write requirements and design, scaffold the workspace and frontend, configure Compose and Git, then record actual verification.

- [x] Create all 20 required files, scaffold five workspace projects and initialize local Git on main.
- [x] Verify standard and frozen installs, typecheck, lint, formatting and production build with Node 22.22.0 and pnpm 10.17.1. The final pnpm audit reported no known vulnerabilities.
- [x] Verify keyless Vite and Compose on port 3000. Chromium rendered the brand and tagline at 320 px and 1440 px without browser errors or horizontal overflow. The first Docker dependency download required a local build-only proxy CA override. Standard Compose startup then passed using the build cache.
- [x] Recheck a fresh clone with plain Compose on a clean builder before submission (verified in GitHub Actions `ubuntu-latest` clean checkout [Run `46167287254`](https://github.com/techmuthal-cloud/NammaVoice/actions/runs/46167287254)).

## Phase 1 — Design system and reusable components (14/14)

- [x] Centralize the brand, semantic colour, spacing and layout tokens.
- [x] Bundle Inter, Noto Sans Kannada and Noto Sans Devanagari and verify their browser rendering.
- [x] Implement reusable controls, overlays, feedback and layout primitives.
- [x] Add the full and compact NammaVoice lockups.
- [x] Add six microphone states and simulated waveform states.
- [x] Add editable transcripts and conversation roles.
- [x] Add complaint cards, submission labels and data-driven status timeline.
- [x] Add the responsive app shell with configurable navigation.
- [x] Add location preview, local photo validation and shared locale preference with English fallback.
- [x] Create the interactive development showcase at `/dev/components`.
- [x] Pass 12 Playwright checks, including axe checks for default and modal states, keyboard focus, and layouts at 360, 390, 768, 1024 and 1440 px.
- [x] Pass frozen install, typecheck, lint, formatting and production build.
- [x] Verify keyless production Docker starts on port 3000. The root served HTTP 200 and the gallery returned 404. Registry downloads used the workspace proxy CA, followed by a standard cached Compose run.
- [x] Update the design, acceptance criteria, and developer startup instructions.

## Phase 2 & 3 — Citizen screens, local intelligence and state (Completed)

- [x] Wired React Router routes (`/`, `/welcome`, `/report`, `/report/location`, `/report/review`, `/report/success/:id`, `/complaints`, `/complaints/:id`, `/map`, `/profile`, `/admin`) inside `CitizenLayout` while preserving `/dev/components` in dev mode.
- [x] Implemented Zustand stores (`useSettingsStore`, `useDraftStore`, `useComplaintsStore`), `LocalComplaintRepository` (localStorage), and `evidenceStorage` (IndexedDB).
- [x] Implemented browser Web Speech recognition + SpeechSynthesis hook (`useVoiceEngine`) with permission/unsupported fallbacks and deterministic local complaint classifier + conversation state machine (`complaintClassifier`, `conversationEngine`).
- [x] Verified `pnpm format:check`, `pnpm typecheck`, `pnpm lint`, `pnpm --filter ./frontend test:unit` (6/6 Vitest tests), `pnpm build`, and `pnpm test` (13/13 Playwright tests including E2E citizen/admin flow).

## Phase 4 — Backend, database and REST API (Completed)

- [x] Added shared types (`packages/shared-types`) and Zod schemas (`packages/validation`).
- [x] Implemented Fastify backend (`backend/src/`) with `/api/v1/health`, `/api/v1/ready`, `/api/v1/session`, `/api/v1/categories`, `/api/v1/complaints`, `/api/v1/complaints/:id`, `/api/v1/complaints/:id/history`, `/api/v1/complaints/:id/evidence`, `/api/v1/authorities`, `/api/v1/routing/resolve`, `/api/v1/admin/complaints`, `/api/v1/admin/complaints/:id/status`, `/api/v1/admin/analytics`, and OpenAPI docs at `/api/v1/docs`.
- [x] Implemented PostgreSQL SQL migrations (`backend/migrations/001_init.sql`) and idempotent seeds (`backend/seeds/001_seed.sql`) for guest sessions, complaints, categories, locations, status history, evidence, authorities, routing rules, audit logs, and notifications.
- [x] Integrated frontend `ApiComplaintRepository` (`frontend/src/services/complaintRepository.ts`), Vite `/api` proxy, Nginx `/api/` reverse proxy, `backend/Dockerfile`, and full-stack `docker-compose.yml` (postgres, backend, frontend on port 3000).
- [x] Verified `pnpm --filter ./backend typecheck`, `pnpm --filter ./backend test` (3/3 Vitest + `pg-mem` integration tests), `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm --filter ./frontend test:unit` (5/5), `pnpm build`, and `pnpm test` (13/13 Playwright tests). Docker Compose execution remains unverified on this host (`docker` CLI not installed).

## Phase 5 — Advanced voice AI, localization & product design (Completed)

- [x] Audited before-redesign screenshots and refined Home, Report, Location, Review, Success, Complaints, and Profile layouts to eliminate duplicate controls/textareas and generic card clutter.
- [x] Completed `en-IN`, `kn-IN`, and `hi-IN` localization across citizen navigation, labels, categories, urgency levels, statuses, and guided conversation replies.
- [x] Implemented mixed-language (`Kannada + English`, `Hindi + English`) extraction, duration correction (`"three days, not four"`), prompt-injection sanitization, and a controlled voice intent registry (`intentRegistry.ts`).
- [x] Added backend-only `POST /api/v1/ai/extract` with Zod-validated optional LLM support and zero-key deterministic fallback.
- [x] Verified 30-example multilingual evaluation (`multilingualEval.test.ts`), 8/8 frontend unit tests, 5/5 backend integration tests, 13/13 Playwright E2E + axe accessibility + responsive tests, and production build.

## Phase 6 — Maps, location intelligence & verified integrations (Completed)

- [x] Fixed critical routing defect in `backend/src/modules/routing/routes.ts`: city-specific rules no longer match when `city`, `state`, or `jurisdictionStatus` is missing/unknown; enforced `https://` URL safety validation.
- [x] Added migration `backend/migrations/002_phase6_locations_authorities.sql` and seed `backend/seeds/002_phase6_authorities.sql` covering verified Bengaluru and Mysuru authorities (`docs/AUTHORITY_DIRECTORY.md`).
- [x] Added `GET /api/v1/locations/search`, `POST /api/v1/locations/reverse`, `POST /api/v1/locations/jurisdiction`, `GET /api/v1/complaints/map` (session-owned), and `GET /api/v1/admin/map` (token-protected).
- [x] Integrated lazy-loaded MapLibre GL JS (`InteractiveMap.tsx`) with OpenStreetMap raster tiles and manual/WebGL-failure fallback across `LocationPage.tsx` and `MapPage.tsx`.
- [x] Added verified assisted portal handoff, copyable/downloadable complaint summary (`ReviewPage.tsx`), location voice intents (`intentRegistry.ts`), and full `en-IN`/`kn-IN`/`hi-IN` localization.
- [x] Verified `pnpm --filter ./backend test` (9/9 Vitest tests), `pnpm --filter ./frontend test:unit` (8/8), `pnpm test` (13/13 Playwright E2E + axe + responsive), `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, and `pnpm build`.

## Phase 7 — Testing, debugging, security & optimization (Completed)

- [x] Removed hardcoded demo admin credentials from `docker-compose.yml`, `.env.example`, backend config, and frontend bundle; demo admin now disabled by default (`403 ADMIN_DISABLED`).
- [x] Hardened `backend/src/modules/routing/routes.ts` to require `jurisdictionStatus === 'confirmed'`, refuse ambiguous multi-candidate ties, and enforce trusted official `.gov.in` domains.
- [x] Enabled restrictive Helmet CSP headers and added `backend/tests/security.test.ts` (IDOR, magic-byte file upload, path traversal, SQLi, admin auth).
- [x] Expanded multilingual evaluation to 100 examples (`frontend/tests/unit/multilingualEval100.test.ts`) and verified 13/13 backend tests, 9/9 frontend unit tests, 13/13 Playwright E2E/a11y/responsive tests, and `pnpm build`.
- [x] Created `docs/QA_REPORT.md`, `docs/SECURITY_AUDIT.md`, `docs/BUG_REGISTER.md`, `docs/PERFORMANCE_REPORT.md`, `docs/VOICE_EVALUATION.md`, and `docs/KNOWN_LIMITATIONS.md`.
- [x] Live Docker Compose + PostgreSQL execution verified in CI ([Run `46167287254`](https://github.com/techmuthal-cloud/NammaVoice/actions/runs/46167287254)); manual microphone testing reported completed by user (`docs/MANUAL_VOICE_TEST.md`).

## Phase 8 — Docker, GitHub CI/CD & release engineering (Completed)

- [x] Audited and fixed `frontend/Dockerfile` (added missing `COPY packages/ packages/` for workspace build) and `backend/Dockerfile` (copied `backend/node_modules`, set non-root `USER node`, writable evidence directory).
- [x] Added `frontend` healthcheck to `docker-compose.yml` and created `tests/release-smoke.mjs` for real PostgreSQL + Nginx + Fastify persistence verification.
- [x] Created `.github/workflows/ci.yml` with `quality-and-tests` and `docker-release-smoke` jobs on `ubuntu-latest`.
- [x] Updated `README.md`, `docs/CI_CD.md`, `docs/MANUAL_VOICE_TEST.md`, and `docs/HACKATHON_SUBMISSION_CHECKLIST.md`.
- [x] Verified GitHub Actions CI + Docker Compose run on `main` ([Run `46167287254`](https://github.com/techmuthal-cloud/NammaVoice/actions/runs/46167287254), commit `0bbffa6f8413d63e918bb9e75fbe973de47bbf88`): both `quality-and-tests` and `docker-release-smoke` (keyless startup, real PostgreSQL 16, container restart persistence) **PASSED**.
- [x] Completed final security, RBAC & municipal workflow release sprint ([docs/FINAL_RELEASE_REPORT.md](docs/FINAL_RELEASE_REPORT.md)): restored default-disabled admin (`ENABLE_DEMO_ADMIN=false`), added PostgreSQL `operators`/`operator_sessions` auth (`scrypt`, HttpOnly cookies, CSRF), RBAC (`officer`, `moderator`, `admin`), high-entropy recovery codes (`NVRC-...`), citizen deletion/reopening, municipal assignment/escalation, audit logging, `22/22` backend tests, `19/19` unit tests, `13/13` Playwright tests, `0` Unslop findings, 3-min demo script & 10-slide PDF pitch deck.
- [x] Manual physical-microphone testing reported completed by user (`docs/MANUAL_VOICE_TEST.md`; per-language transcript details pending optional log entry).

## Pending milestones

| Phase            | Priority and dependency | Tasks and exit condition                                                            |
| ---------------- | ----------------------- | ----------------------------------------------------------------------------------- |
| 9 Demo and pitch | P0, stable demo flow    | Record a ≤3-minute demo and prepare the PDF pitch meeting the submission checklist. |
