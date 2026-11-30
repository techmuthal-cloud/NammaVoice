# NammaVoice Security Audit

## Security Architecture & Verified Controls

1. **Zero Public Admin Exposure by Default (`backend/src/config/env.ts`, `docker-compose.yml`)**:
   - `ENABLE_DEMO_ADMIN` defaults to `'false'` in production and public Docker Compose deployments (`403 ADMIN_DISABLED`).
   - Every `/api/v1/admin/*` route (complaints, detail, evidence, assign, escalate, status update, analytics, map, operators, audit logs) enforces `buildRequireOperator` server-side authorization.
2. **Database-Backed Operator Authentication & RBAC (`auth/password.ts`, `auth/routes.ts`, `middleware/adminAuth.ts`)**:
   - Passwords hashed with Node `crypto.scryptSync` (`N = 16384`, random salt) and `timingSafeEqual`.
   - Sessions stored hashed in `operator_sessions` (`HttpOnly`, `SameSite=Lax`, `Secure` in production, 12h TTL) with `x-csrf-token` validation on mutations and `/admin/auth/login` rate limiting (`10` req/min).
   - Strict role permissions (`officer`, `moderator`, `admin`) + `assertComplaintScope` department/jurisdiction enforcement for `officer` accounts.
3. **Citizen Anonymity, Recovery & Privacy Controls (`complaints/repository.ts`, `complaints/routes.ts`)**:
   - HttpOnly `nv_session` isolates citizen reads/uploads (`404` on cross-session IDOR).
   - High-entropy `NVRC-...` recovery credential stored as SHA-256 hash; Reference ID alone never exposes private data.
   - Citizen record deletion (`DELETE /api/v1/complaints/:id`) removes DB records and unlinks evidence files from non-public `UPLOAD_DIR`.
4. **Input, Upload, Routing & Log Safety**:
   - Magic-byte upload validation (JPEG/PNG/WebP <= 5 MiB), UUID storage keys, confirmed-jurisdiction & HTTPS allowlist routing (`isSafeOfficialPortalUrl`), Helmet CSP, Fastify `bodyLimit: 1 MiB`, and Pino redaction of cookies/tokens/passwords/recovery codes.

## Dependency Audit Status

- Prior `pnpm audit --audit-level=high` findings (`tinypool` in Vitest dev runner, `@fastify/static` in Swagger UI docs, `zod` <4.6.6 mitigated by 1 MiB body limit and strict max string lengths) carry documented risk acceptance pending post-hackathon major Zod v4 workspace migration.
