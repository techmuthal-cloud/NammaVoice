# Data Retention & Safe Deletion Policy

## Retention Schedule (Prototype Policy Configuration)

| Data Asset                                      | Storage Location             | Proposed Prototype Retention                            | Deletion / Cleanup Mechanism                                               |
| ----------------------------------------------- | ---------------------------- | ------------------------------------------------------- | -------------------------------------------------------------------------- |
| Guest sessions (`guest_sessions`)               | PostgreSQL                   | 30 days (`SESSION_TTL_DAYS = 30`)                       | Automatic expiration filter (`expires_at > NOW()`)                         |
| Operator sessions (`operator_sessions`)         | PostgreSQL                   | 12 hours (`OPERATOR_SESSION_HOURS = 12`)                | Immediate delete on logout / account disable                               |
| Citizen complaints & locations                  | PostgreSQL                   | Retained for session tracking unless deleted by citizen | Citizen `DELETE /api/v1/complaints/:id` cascade deletes location & history |
| Uploaded evidence images (`complaint_evidence`) | Non-public `UPLOAD_DIR` + DB | Tied to parent complaint                                | Unlinked from disk & removed via `DELETE /api/v1/complaints/:id`           |
| Security & workflow logs (`audit_logs`)         | PostgreSQL                   | Append-only audit history (no passwords/tokens/raw PII) | Dry-run / export before archival in finale phase                           |

## Safeguards

- Uploaded files are stored with random UUID keys outside static web roots and validated by magic bytes (JPEG, PNG, WebP) and `5 MiB` maximum size.
- Application development and CI never auto-delete existing user volumes (`pg_data`, `evidence_data`).
