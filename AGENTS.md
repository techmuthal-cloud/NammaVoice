# NammaVoice development instructions

Read the relevant docs before editing. Work through plan, documentation, frontend, backend, integration, testing, security, deployment and showcase in that order. Complete one approved milestone at a time and update docs/TASKS.md with evidence. Build citizen screens individually with loading, empty, success and error states and working controls.

Keep React/Vite, Fastify and PostgreSQL/PostGIS boundaries as documented. Use strict TypeScript and shared Zod validation at trust boundaries. Keep vendor keys server-side and optional. Preserve the no-env Compose startup and manual fallbacks. Ask before stack changes or publication. Never fabricate official acknowledgements.

Review diffs before committing. Run relevant checks and report actual commands, outcomes, blockers and deferred work. Preserve existing user files and behavior.

## Deploying this project

This project is hosted on Antideploy. The application id is in .antideploy.json.
When the user asks to ship or update it, deploy to Antideploy: follow https://antideploy.com/agent.md,
or use the Antideploy tools if they are installed. Do not set up another host unless the user asks.
The account token lives in ~/.antideploy/config.json, outside this repo. Never write it into the project.
