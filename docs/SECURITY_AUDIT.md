# Phase 7 Security Audit

## Security Fixes Implemented

1. **Removed Hardcoded Admin Credentials**: Removed `ENABLE_DEMO_ADMIN: 'true'` and `DEMO_ADMIN_TOKEN: nammavoice-demo-admin` from `docker-compose.yml`, `.env.example`, `backend/src/config/env.ts`, `frontend/src/pages/AdminPage.tsx`, and `frontend/src/services/complaintRepository.ts`. Demo admin is now disabled by default (`403 ADMIN_DISABLED`) and requires an explicit server-side `DEMO_ADMIN_TOKEN` (>= 16 chars) entered in memory by the operator.
2. **Confirmed Jurisdiction & Ambiguous Routing Guard**: `POST /api/v1/routing/resolve` requires `jurisdictionStatus === 'confirmed'` and refuses to pick an arbitrary authority when multiple top-priority candidates tie.
3. **Trusted Official Domain Allowlist**: `isSafeOfficialPortalUrl` validates both `https:` and approved official domains (`*.gov.in`, `*.karnataka.gov.in`, and listed municipal hosts).
4. **Content Security Policy**: Enabled Helmet CSP in `backend/src/app.ts` allowing `'self'`, `https://tile.openstreetmap.org`, `blob:`, and `data:`.

## Verified Security Controls (`backend/tests/security.test.ts`)

- **IDOR Prevention**: Cross-session reads on `/api/v1/complaints/:id`, `/history`, `/evidence/:evidenceId`, and `/complaints/map` are rejected with `404` / `401`.
- **File Upload Security**: Magic-byte validation rejects fake `.jpg` HTML/script payloads (`415`), path-traversal filenames are neutralized to UUIDs, and max size is enforced at 5 MiB.
- **Secret Scan**: Zero hardcoded tokens or API keys found in `backend/src`, `frontend/src`, `docker-compose.yml`, or `.env.example`.

## `pnpm audit --audit-level=high` Findings

- `tinypool` (2 critical, via `backend>vitest>tinypool`): dev-only test runner dependency; not shipped in production runtime.
- `@fastify/static` (1 high, via `@fastify/swagger-ui`): static asset server for `/api/v1/docs`.
- `zod` (1 high, `<4.6.6` in `backend>zod`): mitigated by Fastify `bodyLimit: 1 MiB` and bounded string lengths; upgrade to Zod v4 deferred to avoid breaking workspace schemas before submission.
