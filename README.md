# NammaVoice

**Your Voice, Your Rights.** A Scaler × Wispr Flow hackathon prototype to help people in India report civic infrastructure issues in their preferred language. The intended workflow converts a spoken or typed report into a reviewed complaint with a confirmed location and traceable status.

Phase 1 adds a design system and a development-only component showcase alongside the branded startup screen. Voice, maps, persistence, official submission and admin workflows are planned. See [milestones](docs/TASKS.md) and [architecture](docs/ARCHITECTURE.md).

## Run locally

Use Node.js 22.13+ on the 22.x line and pnpm 10.17.1.

```sh
pnpm install
pnpm --filter ./frontend dev
```

Open http://localhost:3000. Run `pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm build` from the repository root.

Open http://localhost:3000/dev/components on the machine running Vite to review the interactive showcase. In a Codex Cloud workspace, open that address in the shared Cloud browser. For access from your own browser, use an authenticated HTTP preview configured for port 3000. The production Docker image serves the root screen and returns 404 for the development showcase.

To run the component checks, stop any dev server on port 3000, run `pnpm --filter ./frontend exec playwright install chromium`, then run `pnpm test`. The test runner starts Vite. An installed Chromium can be used with `PLAYWRIGHT_CHROMIUM_EXECUTABLE`.

## Run with Docker

With Docker Engine and Compose v2, run `docker compose up --build` and open http://localhost:3000. Run `docker compose down` from another terminal to stop it. Stop the local Vite server before starting Compose to free port 3000. Both startup paths work without an .env file or credentials. Initial dependency downloads require registry access.

The foundation uses React, Vite, TypeScript and Tailwind CSS. See [technology choices](docs/TECH_STACK.md) for planned dependencies.
