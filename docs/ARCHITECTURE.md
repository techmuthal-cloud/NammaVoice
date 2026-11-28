# Architecture

The React client owns presentation, language preferences and editable draft state. Browser adapters isolate speech, location and maps. Fastify will own validation, complaint creation, ownership and status changes. Shared-types holds API contracts and validation holds Zod schemas shared across client and API. Keep vendor credentials and raw provider responses on the server.

Flow: speech or text → editable transcript → validated extraction and clarification → confirmed location and review → transactional save in PostgreSQL/PostGIS → internal reference and status timeline. Duplicate checks use category, time and spatial distance. Authority routing uses jurisdiction and configured capability. Verified official integrations run through separate adapters and store independently evidenced submission events.

Phase 0 ships one static frontend service. Later Compose deployments add an API and local database while retaining keyless startup.
