# GitHub Actions CI/CD Pipeline

Workflow: `.github/workflows/ci.yml`

## Triggers

- `push` to `main`
- `pull_request` to `main`

## Jobs

1. **`quality-and-tests`**:
   - Frozen dependency install (`pnpm install --frozen-lockfile`)
   - `pnpm format:check`, `pnpm --filter ./backend typecheck`, `pnpm --filter ./backend build`, `pnpm --filter ./backend test`
   - `pnpm typecheck`, `pnpm lint`, `pnpm --filter ./frontend test:unit`, `pnpm build`
   - Playwright Chromium E2E, responsive, and `axe-core` accessibility tests (`pnpm test`)
2. **`docker-release-smoke`** (runs on `ubuntu-latest` after `quality-and-tests`):
   - `docker compose config -q`
   - `docker compose up --build -d` (keyless, no `.env` file)
   - Polls `http://localhost:3000/api/v1/ready` until PostgreSQL 16 + Fastify + Nginx are healthy
   - Executes `node tests/release-smoke.mjs` against real PostgreSQL
   - Restarts containers (`docker compose restart`) and verifies complaint persistence (`node tests/release-smoke.mjs --verify-id persisted`)
   - Cleans up isolated test volumes (`docker compose down -v`)
