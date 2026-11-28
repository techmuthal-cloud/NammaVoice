# Docker & PostgreSQL Verification Log

## Configuration

- `docker-compose.yml`: 3 services (`postgres:16-alpine`, `backend`, `frontend` on `3000:3000`) with named volumes `pg_data` and `evidence_data`, `ENABLE_DEMO_ADMIN: 'false'`, and zero mandatory `.env` or API keys.
- `frontend/Dockerfile`: Compiles `./packages/*` and `@nammavoice/frontend`, serves via unprivileged Nginx (`nginxinc/nginx-unprivileged:stable-alpine`) on port `3000`.
- `backend/Dockerfile`: Compiles `./packages/*` and `@nammavoice/backend`, copies `backend/node_modules`, `migrations/`, `seeds/`, and runs as non-root `USER node`.

## Verification Status

- **Local Windows Host**: `docker` and `psql` are not installed; local Docker execution is **BLOCKED**.
- **GitHub Actions (`ubuntu-latest`)**:
  - Run `46164931485`: `docker compose config -q` **PASSED**; `docker compose up --build -d` **FAILED** due to `.ts` exports in `packages/*`.
  - **Fix applied**: Compiled `packages/shared-types` and `packages/validation` to `dist/*.js` + `dist/*.d.ts`. Pending next CI run verification.
