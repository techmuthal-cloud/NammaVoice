# Technology stack

React/Vite/TypeScript keep the citizen client independent of the API and support a future Android wrapper. Tailwind supplies styling and shadcn/ui will supply editable accessible primitives. Add Lucide, Motion, React Router, Zustand, MapLibre GL JS and Recharts when implementing icons, motion, navigation, draft state, maps and analytics respectively. Vite remains the approved frontend architecture.

Node.js/Fastify expose REST with OpenAPI and shared Zod validation. PostgreSQL/PostGIS provide transactional status changes and spatial duplicate queries. Browser Speech Recognition and Synthesis provide initial voice capability, with optional BHASHINI behind a server adapter. A provider-independent LLM adapter can fall back to deterministic extraction.

Use Vitest and React Testing Library for logic and UI, Fastify injection for API tests and Playwright for end-to-end coverage. pnpm manages workspaces, ESLint and Prettier keep checks reproducible, and GitHub Actions will run CI. Defer Firebase, Redis, BullMQ and object storage until a demonstrated requirement exists.
