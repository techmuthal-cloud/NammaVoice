# Development milestones

## Phase 0 — Initialization

Plan: inspect the workspace and preserve existing files, write requirements and design, scaffold the workspace and frontend, configure Compose and Git, then record actual verification.

- [x] Create all 20 required files, scaffold five workspace projects and initialize local Git on main.
- [x] Verify standard and frozen installs, typecheck, lint, formatting and production build with Node 22.22.0 and pnpm 10.17.1. The final pnpm audit reported no known vulnerabilities.
- [x] Verify keyless Vite and Compose on port 3000. Chromium rendered the brand and tagline at 320 px and 1440 px without browser errors or horizontal overflow. The first Docker dependency download required a local build-only proxy CA override. Standard Compose startup then passed using the build cache.
- [ ] Recheck a fresh clone with plain Compose on a clean builder before submission (Phase 8).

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

## Pending milestones

| Phase                           | Priority and dependency                    | Tasks and exit condition                                                                             |
| ------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| 6 Maps and integrations         | P0 manual fallback, P1 providers; Phase 5  | Add MapLibre tiles and verified/assisted authority handoff. Verify denial and service failure paths. |
| 7 Testing and security          | P0, Phases 1–6                             | Run accessibility, security and end-to-end checks, then fix regressions.                             |
| 8 Docker, GitHub and deployment | P0 Compose and GitHub, P1 hosting; Phase 7 | Prove fresh-clone startup and CI. Publish after approval.                                            |
| 9 Demo and pitch                | P0, stable demo flow                       | Record a ≤3-minute demo and prepare the PDF pitch meeting the submission checklist.                  |
