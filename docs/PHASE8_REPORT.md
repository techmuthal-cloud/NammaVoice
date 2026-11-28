# Phase 8 Release Engineering Report

## GitHub Actions CI/CD Status

- **Run `46164931485`** (commit `f80e637`):
  - `quality-and-tests`: **PASSED** (frozen install, format, backend typecheck/build/Vitest 13/13, frontend typecheck/lint/Vitest 9/9, Vite build, Playwright E2E/a11y 13/13).
  - `docker-release-smoke`: **FAILED** at `Build and start Docker Compose stack (keyless, no .env)`.
- **Root Cause Identified & Fixed**:
  1. `packages/shared-types` and `packages/validation` exported `./src/index.ts` directly; Node 22 disables TypeScript type-stripping inside `node_modules/`, causing `node dist/server.js` inside `backend/Dockerfile` to fail when loading `@nammavoice/*` from `node_modules`. Added `tsconfig.json` and `build` scripts to both workspace packages and updated `frontend/Dockerfile`, `backend/Dockerfile`, and `.github/workflows/ci.yml` to compile `./packages/*` before building `backend` and `frontend`.
  2. Updated `docker-compose.yml` backend healthcheck to `http://127.0.0.1:4000/api/v1/health` (explicit IPv4).

## Remaining Blockers

1. Re-run `NammaVoice CI` on GitHub Actions after pushing the Docker/package build fix to verify `docker-release-smoke` passes end-to-end against real PostgreSQL 16.
2. Execute manual physical-microphone testing in Chrome/Edge (`docs/MANUAL_VOICE_TEST.md`).
