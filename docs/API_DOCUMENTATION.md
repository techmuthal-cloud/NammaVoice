# Planned REST API

Use /api/v1 under Fastify. Validate path, query and body with Zod and mirror schemas in OpenAPI. Error shape is `{ error: { code, message, requestId, fields? } }`. Use 400 for malformed input, 401/403 for access failures, 404 for missing or inaccessible citizen resources, 409 for conflicts and 429 for throttling.

| Method and path                    | Request                                                                                     | Response                                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| GET /health                        | None                                                                                        | 200 with service status                                                                 |
| POST /interpret                    | transcript, locale, optional draft                                                          | 200 with category, extracted fields, missing fields and processing mode                 |
| POST /complaints                   | description, category ID, confirmed location, optional evidence IDs; Idempotency-Key header | 201 with persisted complaint and internal reference; repeat returns the original result |
| GET /complaints                    | Optional cursor and status                                                                  | 200 with owned summaries and next cursor                                                |
| GET /complaints/:id                | Complaint UUID                                                                              | 200 with details, submission mode and timeline                                          |
| POST /complaints/:id/evidence      | Multipart image within size limit                                                           | 201 with evidence metadata                                                              |
| GET /admin/complaints              | Optional status, category and cursor                                                        | 200 with authorized search results                                                      |
| PATCH /admin/complaints/:id/status | Next status and expected current status                                                     | 200 with updated complaint and appended event                                           |

Authenticate citizens for owned resources and require the admin role on admin routes. Bind idempotency keys to actor and request payload. Keep implementation deferred to backend and integration milestones.
