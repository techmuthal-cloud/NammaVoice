# NammaVoice — 10-Slide Hackathon Pitch Deck

---

## Slide 1 — Title & Mission

**NammaVoice — Your Voice, Your Rights**

- Multilingual Voice-First Civic Grievance Prototype (`English · ಕನ್ನಡ · हिन्दी`)
- **Theme**: India Runs on Voice (Scaler × Wispr Flow Hackathon)
- Zero-login anonymous citizen reporting + PostgreSQL-backed municipal operations portal.

---

## Slide 2 — The Problem

- Municipal grievance portals rely on complex multi-page forms primarily in English.
- Non-English, voice-first, and low-literacy citizens face high friction reporting basic civic failures (water supply outages, potholes, garbage, drainage, streetlights).
- Citizens lack clear tracking feedback and safe cross-device privacy guarantees.

---

## Slide 3 — The Solution: NammaVoice

- Citizens speak naturally in Kannada, Hindi, English, or code-mixed speech (`"ನಮ್ಮ area ಅಲ್ಲಿ four days ಇಂದ water supply ಇಲ್ಲ"`).
- Continuous voice capture extracts **category, duration, urgency, landmark, and language** automatically and guides missing details without imposing a long form.
- Confirmed complaints generate a Reference ID (`NV-YYYY-...`) plus a private hashed Recovery Code (`NVRC-...`) and link to verified municipal authorities.

---

## Slide 4 — Target Users

- **Citizens**: Urban and semi-urban residents across Karnataka and India comfortable speaking Kannada, Hindi, or English without wanting OTP/app barriers.
- **Field Officers & Moderators**: Municipal triage staff using department-scoped views (`water`, `roads`, `garbage`, etc.) on the dedicated Operations Portal.
- **Civil Society & Administrators**: Reviewing aggregate open/resolved metrics, incident maps, and immutable audit trails.

---

## Slide 5 — Addressable Civic Opportunity

- Local municipal service delivery across Tier-1, Tier-2, and Tier-3 Indian cities spans road maintenance, water supply, sanitation, drainage, and street lighting.
- Multilingual voice capture lowers reporting friction across India's linguistically diverse population while preserving an immediate, accessible typed fallback on low-bandwidth or unsupported devices.
- _(Post-hackathon finale scope includes ward-level municipal directory expansion and Bhashini ASR integration.)_

---

## Slide 6 — Working End-to-End Prototype

- **Citizen Portal (`:3000`)**: Welcome onboarding → Continuous voice report → Automated extraction & edit → GPS / Nominatim location + validated photo evidence → Review & assisted authority handoff → Live status & response timeline.
- **Admin Operations Portal (`:3001`)**: `scrypt` operator authentication / `DEMO_ADMIN_TOKEN` → Queue filters & map → Evidence photo viewer → Department assignment (`72h` target), escalation, rejection with reason, status updates → Auto-sync back to citizen timeline.
- **Verification**: `22/22` backend security/RBAC/lifecycle tests, `19/19` frontend unit tests, and `13/13` Playwright E2E & WCAG 2 AA checks passing.

---

## Slide 7 — Architecture & Technical Dependencies

- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS, Zustand, MapLibre GL JS, bundled `Inter`, `Noto Sans Kannada`, and `Noto Sans Devanagari` fonts, Nginx unprivileged container.
- **Backend**: Node.js, Fastify v5, TypeScript, Zod validation, `crypto.scryptSync` + HttpOnly cookies + CSRF protection, Pino structured redacted logging.
- **Database**: PostgreSQL 16 with versioned SQL migrations (`001`–`003`) & idempotent seeds.

---

## Slide 8 — Zero-Key Cost & Outage Fallbacks

- **One-Command Keyless Startup**: `docker compose up --build` runs cleanly on port `3000` with **zero paid API keys or `.env` files required**.
- **NLP Extraction**: `POST /api/v1/ai/extract` runs deterministic multilingual extraction locally when no `GEMINI_API_KEY` or `OPENAI_API_KEY` is provided.
- **Maps & Geocoding**: Built-in Karnataka local directory + manual address/landmark fallback keeps location confirmation 100% functional even if OpenStreetMap Nominatim is rate-limited or offline.
- **Voice Fallback**: Full keyboard transcript editing and manual control remain active if Web Speech permissions are denied or unsupported.

---

## Slide 9 — Security, Privacy & Launch Strategy

- **Security by Default**: Admin APIs disabled (`403`) in public Docker startup; RBAC (`officer`, `moderator`, `admin`), department scope, magic-byte upload checks (`<= 5 MiB`), SHA-256 recovery credentials, and citizen `DELETE` rights.
- **Phase 1 (Current Prototype)**: Local pilot testing with Bengaluru/Mysuru verified authority links and community stakeholder validation.
- **Phase 2 (Finale Roadmap)**: OTP phone verification, PostGIS spatial clustering, real municipal API integrations, automated SLA cron escalations, and Bhashini ASR/TTS models.

---

## Slide 10 — Impact & Call to Action

- Turns a multi-minute English bureaucratic form into a ~30-second voice conversation in the citizen's own language.
- Creates accountability through transparent internal status history, citizen appeal/reopen flows, and immutable audit logs.
- **Repository**: `https://github.com/techmuthal-cloud/NammaVoice`
