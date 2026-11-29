# NammaVoice — Final Data Integration and Functional Audit

## 1. Screen-to-Data-Source Mapping

| UI Screen                             | Primary Data Source & Store                              | Persistence / Backend Endpoint                                              |
| ------------------------------------- | -------------------------------------------------------- | --------------------------------------------------------------------------- |
| Welcome (`/welcome`)                  | `useSettingsStore` (`locale`, `hasCompletedOnboarding`)  | Browser `localStorage`                                                      |
| Home (`/`)                            | `useComplaintsStore` (`complaints`, `loading`, `error`)  | `GET /api/v1/complaints` (PostgreSQL via REST)                              |
| Voice Report (`/report`)              | `useVoiceEngine` + `useDraftStore`                       | Web Speech API + Zustand draft store (`localStorage`)                       |
| Extracted Information                 | `complaintClassifier` + `conversationEngine`             | Local deterministic intelligence + optional `/api/v1/ai/extract`            |
| Location (`/report/location`)         | Browser Geolocation + `InteractiveMap` + `useDraftStore` | `GET /api/v1/locations/search`, `POST /api/v1/locations/reverse`            |
| Evidence Uploader                     | `EvidenceUploader` + `evidenceStorage`                   | IndexedDB (`nv-evidence`) + `POST /api/v1/complaints/:id/evidence`          |
| Review (`/report/review`)             | `useDraftStore` + `complaintRepository`                  | `POST /api/v1/routing/resolve`, `POST /api/v1/complaints`                   |
| Success (`/report/success/:id`)       | `complaintRepository.getById(id)`                        | `GET /api/v1/complaints/:id`                                                |
| My Complaints (`/complaints`)         | `useComplaintsStore` (`complaints`, `loading`, `error`)  | `GET /api/v1/complaints`                                                    |
| Complaint Details (`/complaints/:id`) | `complaintRepository.getById(id)` + `evidenceStorage`    | `GET /api/v1/complaints/:id`, `GET /api/v1/complaints/:id/evidence`         |
| Map (`/map`)                          | Session-owned complaint coordinates                      | `GET /api/v1/complaints/map`                                                |
| Profile (`/profile`)                  | `useSettingsStore`                                       | Browser `localStorage`                                                      |
| Admin (`/admin`)                      | Protected admin endpoints (`x-demo-admin-token`)         | `GET /api/v1/admin/complaints`, `PATCH /api/v1/admin/complaints/:id/status` |

## 2. Data Processing Lifecycle

1. **Input Capture**: Citizen speaks (`SpeechRecognition` continuous mode) or types into the editable transcript on `ReportPage`.
2. **Intent & Extraction**: `splitComplaintAndConfirmation` + `resolveVoiceIntent` separate complaint content from commands; `processComplaintText` and `advanceConversation` extract `category`, `reportedDuration`, `urgency`, `landmark`, and `detectedLanguageLabel` into `useDraftStore`.
3. **Location & Evidence**: `LocationPage` resolves GPS coordinates or search results via `/api/v1/locations/reverse` and `/api/v1/locations/search`, stores evidence locally in IndexedDB, and marks `location.confirmed = true`.
4. **Submission & Idempotency**: `ReviewPage` calls `submitDraft` -> `ApiComplaintRepository.createFromDraft(draft)` sending `Idempotency-Key: draft.id` to `POST /api/v1/complaints`, followed by `uploadEvidence(complaint.id, evidence.id)` to `POST /api/v1/complaints/:id/evidence`.
5. **Tracking & Handoff**: `SuccessPage`, `ComplaintsPage`, `ComplaintDetailPage`, and `MapPage` read real session-owned records from PostgreSQL through the REST API. Internal tracking is clearly distinguished from official government submission.

## 3. Identified Defects & Implemented Fixes

- **P0 — Evidence Upload Silent Failure (`frontend/src/services/complaintRepository.ts`, `frontend/src/pages/ReviewPage.tsx`)**:
  - Added `uploadEvidence(complaintId, evidenceId)` checking `res.ok` and throwing `EvidenceUploadError` on HTTP or network errors.
  - Updated `ReviewPage` to catch `EvidenceUploadError` and offer a **Retry photo upload** action without re-creating a duplicate complaint.
  - Returned the updated `ComplaintRecord` with `evidence` metadata attached upon successful upload.
- **P1 — `getById()` Error Masking (`frontend/src/services/complaintRepository.ts`, `frontend/src/pages/ComplaintDetailPage.tsx`)**:
  - `getById()` now returns `null` only on HTTP `404` and re-throws network, authorization (`401`/`403`), and server (`5xx`) errors.
  - `ComplaintDetailPage` distinguishes loading, error-with-retry, and true not-found states, and localizes category and urgency badges.
- **P1 — Hardcoded English Labels (`frontend/src/pages/ComplaintsPage.tsx`, `frontend/src/i18n/messages.ts`)**:
  - Localized `Complaint map`, `Filter by category`, `All categories`, `Filter by status`, `All statuses`, `Location recorded`, and all category/status options across `en-IN`, `kn-IN`, and `hi-IN`.
- **P1 — Missing Home Loading/Error/Empty States (`frontend/src/pages/HomePage.tsx`)**:
  - Added `Skeleton` loading, `ErrorState` with retry, and `EmptyState` for the recent-complaints section without altering the Swiss-editorial grid.

## 4. Verification Results

- **Format Check (`pnpm format:check`)**: Passed.
- **Backend Tests (`pnpm --filter ./backend test`)**: `5` test files, `18/18` passed.
- **Frontend Unit Tests (`pnpm --filter ./frontend test:unit`)**: `6` test files, `19/19` passed (including `dataIntegration.test.ts` and `edgeCasesAndNetwork.test.ts`).
- **Typecheck & Lint (`pnpm typecheck`, `pnpm lint`)**: Passed (`0` warnings, `0` errors).
- **Production Build (`pnpm build`)**: Passed.
- **Playwright E2E & Accessibility (`pnpm test`)**: `13/13` passed.
- **Unslop Audit (`detect.mjs`)**: `0` findings across `60` files.

## 5. Remaining Limitations

- Physical device microphone recognition accuracy depends on browser vendor Web Speech API support and network conditions in real browsers (automated unit tests verify continuous lifecycle with mocked `SpeechRecognition`).
- Docker Compose + PostgreSQL 16 release smoke verification runs in GitHub Actions CI (`docker-release-smoke`).
