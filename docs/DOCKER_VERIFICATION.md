# Docker & PostgreSQL Verification Log

## Configuration

- `docker-compose.yml`: 3 services (`postgres:16-alpine`, `backend`, `frontend` on `3000:3000`) with named volumes `pg_data` and `evidence_data`, `ENABLE_DEMO_ADMIN: 'false'`, and zero mandatory `.env` or API keys.
- `frontend/Dockerfile`: Compiles `./packages/*` and `@nammavoice/frontend`, serves via unprivileged Nginx (`nginxinc/nginx-unprivileged:stable-alpine`) on port `3000`.
- `backend/Dockerfile`: Compiles `./packages/*` and `@nammavoice/backend`, copies `backend/node_modules`, `migrations/`, `seeds/`, and runs as non-root `USER node`.

## Verification Results

- **GitHub Actions (`ubuntu-latest`) — Run [`46167287254`](https://github.com/techmuthal-cloud/NammaVoice/actions/runs/46167287254) (commit `0bbffa6f8413d63e918bb9e75fbe973de47bbf88`)**: **PASSED**
  - Keyless `docker compose up --build -d` succeeded without `.env` or API keys.
  - Real PostgreSQL 16 initialized, ran `001_init.sql` + `002_phase6_locations_authorities.sql`, and seeded categories/authorities.
  - `tests/release-smoke.mjs` verified SPA routes, `/api/v1/ready`, guest session ownership, idempotency (`200`/`409`), disabled demo admin (`403`), and persistence across `docker compose restart`.
- **Local Windows Host**: `docker` and `psql` are not installed locally; full Docker verification was executed via the GitHub Actions Linux runner.
