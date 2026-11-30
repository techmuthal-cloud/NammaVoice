# NammaVoice — Your Voice, Your Rights

A multilingual, voice-first civic assistance platform for India (built for the **Scaler × Wispr Flow — India Runs on Voice** hackathon).

## Problem & Solution

Indian citizens often struggle with complex, English-heavy government portals when reporting potholes, garbage, water supply, drainage, or streetlight issues. NammaVoice lets citizens speak or type naturally in **English (`en-IN`)**, **Kannada (`kn-IN`)**, **Hindi (`hi-IN`)**, or mixed expressions, extracts structured complaint details, confirms location on an interactive map or manual fallback, and provides transparent internal tracking plus verified assisted portal handoffs.

## Architecture

- **Frontend (`frontend/`)**: React 19, Vite, TypeScript, Tailwind CSS, Zustand, MapLibre GL JS (OpenStreetMap tiles with manual fallback), bundled `Inter`, `Noto Sans Kannada`, and `Noto Sans Devanagari` fonts, served via unprivileged Nginx on port `3000`.
- **Backend (`backend/`)**: Node.js, Fastify v5, TypeScript, Zod validation, OpenAPI (`/api/v1/docs`), HttpOnly anonymous guest sessions, rate limiting, Helmet CSP, and zero-key deterministic AI extraction fallback (`POST /api/v1/ai/extract`).
- **Database**: PostgreSQL 16 with versioned SQL migrations (`backend/migrations/001_init.sql`, `002_phase6_locations_authorities.sql`) and idempotent seeds (`backend/seeds/`).

## One-Command Keyless Startup (Docker Compose)

No `.env` file or external API keys are required.

```bash
git clone https://github.com/techmuthal-cloud/NammaVoice.git
cd NammaVoice
docker compose up --build
```

Open **http://localhost:3000** in your browser.

## Local Development (Without Docker)

```bash
pnpm install
# Start backend (add ENABLE_DEMO_ADMIN=true DEMO_ADMIN_TOKEN=<16+ chars> to test Admin portal)
pnpm --filter ./backend dev
# Citizen portal on http://localhost:3000
pnpm dev
# Optional separate Admin portal on http://localhost:3001
pnpm dev:admin
```

## Testing

- `pnpm format:check` — Prettier formatting check
- `pnpm typecheck` & `pnpm lint` — TypeScript + ESLint (`--max-warnings 0`)
- `pnpm --filter ./backend test` — Backend API, security, routing & AI tests
- `pnpm --filter ./frontend test:unit` — Classifier, conversation & 100-example multilingual evaluation
- `pnpm test` — Playwright component, `axe-core` accessibility & E2E tests
- `node tests/release-smoke.mjs` — Full-stack Docker + PostgreSQL release smoke test

## Security & Prototype Limitations

- **Demo Admin**: Disabled by default (`ENABLE_DEMO_ADMIN=false`). Requires explicit server-side `DEMO_ADMIN_TOKEN` (≥16 chars) to enable locally.
- **Government Handoff**: Supports **Internal tracking** and **Assisted official submission** (copyable/downloadable summary + verified `https://` municipal links in [docs/AUTHORITY_DIRECTORY.md](docs/AUTHORITY_DIRECTORY.md)). Direct government API submission is disabled; NammaVoice never fabricates official acknowledgement numbers.
- **Voice & AI**: Browser Web Speech API may send audio to browser vendor services. When no `OPENAI_API_KEY` or `GEMINI_API_KEY` is configured, deterministic local extraction is used.

## Documentation

- [docs/TASKS.md](docs/TASKS.md) · [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md)
- [docs/AUTHORITY_DIRECTORY.md](docs/AUTHORITY_DIRECTORY.md) · [docs/SECURITY_AUDIT.md](docs/SECURITY_AUDIT.md) · [docs/QA_REPORT.md](docs/QA_REPORT.md)
- [docs/CI_CD.md](docs/CI_CD.md) · [docs/MANUAL_VOICE_TEST.md](docs/MANUAL_VOICE_TEST.md) · [docs/END_TO_END_VERIFICATION.md](docs/END_TO_END_VERIFICATION.md) · [docs/HACKATHON_SUBMISSION_CHECKLIST.md](docs/HACKATHON_SUBMISSION_CHECKLIST.md)
