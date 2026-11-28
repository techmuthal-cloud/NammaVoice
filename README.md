# NammaVoice — Your Voice, Your Rights

A multilingual, voice-first civic assistance platform for India (built for the Scaler × Wispr Flow hackathon).

## Features Implemented (Phases 0–5)

- **Multilingual Onboarding & UI**: Full English (`en-IN`), Kannada (`kn-IN`), and Hindi (`hi-IN`) localization with bundled local fonts (`Inter`, `Noto Sans Kannada`, `Noto Sans Devanagari`).
- **Voice & Text Reporting**: Browser Web Speech API + SpeechSynthesis with microphone permission/unsupported fallbacks, typed input, controlled voice intent registry (`intentRegistry.ts`), and zero-key deterministic + optional backend AI extraction (`POST /api/v1/ai/extract`).
- **Mixed-Language Intelligence**: Handles English, Kannada, Hindi, and mixed expressions (e.g., `"ನಮ್ಮ area ಅಲ್ಲಿ four days ಇಂದ water supply ಇಲ್ಲ."`) with duration corrections and emergency guidance (`112`).
- **Full-Stack Persistence**: Fastify REST API (`/api/v1/*`), PostgreSQL migrations & seeds (`backend/migrations/001_init.sql`), anonymous HttpOnly guest sessions, idempotent complaint creation, ownership isolation, and demonstration admin dashboard (`/admin`).

## Quick Start (Zero-Key)

### Docker Compose

```bash
docker compose up --build
```

Open **http://localhost:3000** (no `.env` file or API keys required).

### Local Development

```bash
pnpm install
pnpm --filter ./backend dev
pnpm dev
```

## Verification Commands

- `pnpm format:check`
- `pnpm typecheck` & `pnpm lint`
- `pnpm --filter ./backend test` (5/5 Vitest + `pg-mem` API & AI tests)
- `pnpm --filter ./frontend test:unit` (8/8 Vitest tests including 30-example multilingual eval)
- `pnpm test` (13/13 Playwright component, E2E, responsive, and axe accessibility tests)
- `pnpm build`
