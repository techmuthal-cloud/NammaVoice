# Operator Authentication Architecture

## Overview

NammaVoice supports database-backed local operator authentication in PostgreSQL without requiring external identity providers (such as Firebase, Clerk, or OTP gateways). Citizen reporting remains anonymous and keyless on port `3000`.

## Implemented Controls (`backend/src/modules/auth/`)

- **Password Hashing (`password.ts`)**: Uses Node.js `crypto.scryptSync` (`N = 16384`, 64-byte key, 16-byte per-user random salt) and `crypto.timingSafeEqual` verification. Plaintext passwords are never logged or stored.
- **Sessions & Cookies (`routes.ts`, `adminAuth.ts`)**: Successful login creates a row in `operator_sessions` with a SHA-256 HMAC token hash (`nv_op_session`), `HttpOnly`, `SameSite=Lax`, `Secure` in production, 12-hour TTL, and a per-session `csrfToken`.
- **CSRF Protection**: State-changing operator requests (`POST`, `PATCH`, `DELETE`) using cookie authentication require a matching `x-csrf-token` header validated with `timingSafeEqual`.
- **Rate Limiting & Generic Errors**: `/api/v1/admin/auth/login` is limited to `10` requests per minute. Bad passwords and disabled accounts both return HTTP `401` with `"Invalid operator credentials."`.
- **Default Production Safety**: In `docker-compose.yml` and default environment config, `ENABLE_DEMO_ADMIN` defaults to `'false'`. Without an authenticated operator session or explicitly configured `ENABLE_DEMO_ADMIN=true` + `DEMO_ADMIN_TOKEN` (>= 16 chars), admin APIs return `403 ADMIN_DISABLED`.

## Provisioning the First Local Demo Operator

```bash
pnpm --filter ./backend exec tsx src/scripts/provision-admin.ts <username> <password-min-10-chars> admin "Demo Administrator"
```

_Disclaimer: Locally authenticated operator accounts are demonstration roles and do not verify official government employment._
