# NammaVoice — Free-Tier Render Cloud Deployment Guide

NammaVoice supports **two** clean container topologies without altering the hackathon local stack:

1. **Hackathon Local Multi-Container Stack (`docker-compose.yml`)**: Runs PostgreSQL + Fastify API (`:4000`) + Nginx SPA frontend (`http://localhost:3000`) keylessly with zero `.env` setup.
2. **Free-Tier Render Single-Service Stack (`Dockerfile.render` + `render.yaml`)**: Builds `@nammavoice/shared-types`, `@nammavoice/validation`, the React frontend, and Fastify backend into a single web service serving same-origin SPA routes + `/api/v1/*` endpoints backed by managed Render PostgreSQL.

---

## Architecture on Render

```text
Browser (HTTPS)
   │
   ▼
Render TLS Reverse Proxy (X-Forwarded-Proto: https, X-Forwarded-For)
   │
   ▼
NammaVoice Web Service (Dockerfile.render · 0.0.0.0:$PORT)
   ├── /api/v1/*        → Fastify REST API, RBAC, Origin validation, Cookie auth
   └── /* (SPA /assets) → Compiled React bundle (frontend/dist) + SPA index fallback
   │
   ▼
Managed Render PostgreSQL (DATABASE_URL with automatic TLS)
   ├── SQL migrations 001–004 + idempotent seeds on boot
   └── Bounded (<= 5 MiB raw image) JPEG/PNG/WebP evidence in `complaint_evidence.content_base64`
```

---

## Option 1: One-Click Render Blueprint (`render.yaml`)

1. Push the repository (including `render.yaml` and `Dockerfile.render`) to GitHub.
2. In the **Render Dashboard**, click **New +** → **Blueprint**.
3. Connect the `techmuthal-cloud/NammaVoice` repository and select branch `main`.
4. Render reads `render.yaml` and provisions:
   - **PostgreSQL (`nammavoice-db`)** on the **`free`** plan (`region: singapore`).
   - **Web Service (`nammavoice`)** using **`./Dockerfile.render`** on the **`free`** plan (`region: singapore`), bound automatically to `DATABASE_URL` and a generated `SESSION_SECRET`.
5. Wait for the health/readiness check at `GET /api/v1/ready` to return HTTP `200` (`{"status":"ready","database":"connected"}`).

---

## Option 2: Manual Render Dashboard Setup

If creating services manually in the Render Dashboard (Free tier, zero paid add-ons):

1. **Create Free PostgreSQL**:
   - **Name**: `nammavoice-db`
   - **Database**: `nammavoice` | **User**: `nammavoice`
   - **Region**: `Singapore` (must match the Web Service region)
   - **Plan**: `Free`
2. **Create Free Web Service**:
   - **Runtime**: `Docker`
   - **Dockerfile Path**: `./Dockerfile.render`
   - **Docker Context**: `.`
   - **Region**: `Singapore`
   - **Plan**: `Free`
   - **Health Check Path**: `/api/v1/ready`
3. Add the environment variables listed below, then click **Deploy Web Service**.

---

## Environment Variables Reference

| Variable                            | Value on Render                          | Required     | Notes                                                                                           |
| ----------------------------------- | ---------------------------------------- | ------------ | ----------------------------------------------------------------------------------------------- |
| `NODE_ENV`                          | `production`                             | Yes          | Enables production rate limits & security headers                                               |
| `HOST`                              | `0.0.0.0`                                | Yes          | Binds container interface cleanly                                                               |
| `PORT`                              | _(Auto-injected by Render)_              | Auto         | Defaults to `10000` in `Dockerfile.render` if omitted                                           |
| `DATABASE_URL`                      | _(Internal Database URL from Render PG)_ | Yes          | SSL auto-enabled for non-local Postgres hosts                                                   |
| `DATABASE_SSL`                      | `auto` _(default)_                       | No           | `auto` enables TLS for remote DBs without breaking Docker Compose                               |
| `DATABASE_SSL_REJECT_UNAUTHORIZED`  | `false` _(default)_                      | No           | Set `true` only when providing a custom Postgres CA bundle                                      |
| `SESSION_SECRET`                    | _(Auto-generated 32+ chars)_             | Recommended  | HMAC signing key for guest & operator cookies                                                   |
| `SERVE_FRONTEND`                    | `true`                                   | Yes          | Serves `frontend/dist` and SPA routes from Fastify                                              |
| `FRONTEND_DIST_DIR`                 | `/app/frontend/dist`                     | Yes          | Compiled Vite bundle path inside `Dockerfile.render`                                            |
| `EVIDENCE_STORAGE`                  | `database`                               | Yes          | Stores bounded evidence (`<= 5 MiB` raw image) in PostgreSQL `content_base64` instead of disk   |
| `TRUST_PROXY`                       | `true`                                   | Yes          | Reads `X-Forwarded-Proto` & `X-Forwarded-For` behind Render proxy                               |
| `COOKIE_SECURE`                     | `auto` _(default)_                       | No           | Uses `Secure; HttpOnly; SameSite=Lax` on HTTPS / production                                     |
| `RENDER_EXTERNAL_URL`               | _(Auto-injected by Render)_              | Auto         | Automatically trusted in CORS & Public Origin validation                                        |
| `PUBLIC_ORIGIN`                     | _(Custom domain URL if attached)_        | No           | Add if using a custom domain (e.g. `https://voice.example.org`)                                 |
| `CORS_ORIGIN`                       | _(Only if cross-origin access needed)_   | No           | Same-origin deployment needs no extra CORS origins                                              |
| `ENABLE_DEMO_ADMIN`                 | `false`                                  | Default safe | Keeps all `/api/v1/admin/*` endpoints disabled (`403`) by default                               |
| `DEMO_ADMIN_TOKEN`                  | _(Unset by default)_                     | Optional     | Only set with `ENABLE_DEMO_ADMIN=true` (`>= 16` chars) if demo token login is explicitly wanted |
| `GEMINI_API_KEY` / `OPENAI_API_KEY` | _(Unset)_                                | No           | Optional; deterministic offline multilingual extraction works with zero AI keys                 |

---

## Administrative Access & Operator Provisioning on Render

All administrative APIs are **disabled (`403 ADMIN_DISABLED`) by default**.

To create an authenticated RBAC operator cleanly without enabling a static demo token:

1. Open the Render **Shell** tab for the `nammavoice` Web Service (or run locally with `DATABASE_URL` set to the External Database URL):
   ```sh
   node -e "/* use backend script when running via tsx/src or compile */"
   ```
   From a local clone connected to Render's External Database URL:
   ```sh
   DATABASE_URL="<render-external-database-url>" \
     pnpm --filter ./backend exec tsx src/scripts/provision-admin.ts ops_admin "<strong-password>" admin
   ```
2. Visit `https://<your-service>.onrender.com/admin` and sign in with Username + Password (issues a 12-hour `HttpOnly` cookie + `X-CSRF-Token`).

---

## Free-Tier Limitations & Behavior Notes

1. **Spin-Down Cold Starts**: Render free web services sleep after 15 minutes with no inbound traffic; the first request after sleep typically takes **30–50 seconds** to wake the container and pass `/api/v1/ready`.
2. **Managed Free PostgreSQL Lifecycle & Capacity**:
   - Render free-tier PostgreSQL databases expire/suspend per Render's free-tier retention policy (~30 days unless upgraded) and have a **1 GB** storage limit.
   - Because Render free web services have an **ephemeral filesystem**, NammaVoice defaults `EVIDENCE_STORAGE=database` on Render so validated citizen photo uploads (strictly bounded at `5 MiB` raw image, JPEG/PNG/WebP magic-byte verified, ownership + RBAC gated) persist in PostgreSQL (`complaint_evidence.content_base64`) across container restarts. Delete obsolete test complaints using Citizen **Delete record** (`DELETE /api/v1/complaints/:id`) to reclaim space.
3. **Speech Recognition**: Browser `Web Speech API` requires HTTPS in non-localhost environments — Render's automatic `https://*.onrender.com` certificate satisfies Chromium secure-context microphone requirements out of the box, with full editable text fallback preserved.
4. **Public Geocoding**: OpenStreetMap Nominatim lookups (`GET /api/v1/locations/search`, `POST /api/v1/locations/reverse`) gracefully fall back to NammaVoice's built-in Karnataka directory and manual landmark confirmation if Nominatim rate-limits or times out.

---

## Post-Deploy Verification Checklist

1. Readiness check returns HTTP `200` and `"database":"connected"`:
   ```sh
   curl -fsS https://<your-service>.onrender.com/api/v1/ready
   ```
2. SPA deep routes render React HTML while unknown API routes return JSON `404`:
   ```sh
   curl -I https://<your-service>.onrender.com/welcome
   curl -s https://<your-service>.onrender.com/api/v1/unknown
   ```
3. Admin endpoints remain locked by default:
   ```sh
   curl -i https://<your-service>.onrender.com/api/v1/admin/complaints
   # Expect HTTP 403 ADMIN_DISABLED
   ```
4. Test guest session (`POST /api/v1/session`), complaint submission, evidence upload, recovery code (`NVRC-...`), and deletion in the browser.
