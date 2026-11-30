# Audit Logging Specification

## Recorded Events (`audit_logs`)

The backend appends immutable audit events to `audit_logs` (`actor_type`, `actor_id`, `actor_role`, `action`, `target_id`, `metadata_json`, `created_at`) for:

- `login_success`, `login_failed`, `logout`
- `operator_created`, `operator_disabled`, `operator_enabled`
- `complaint_assigned`, `complaint_escalated`, `status_update`
- `evidence_viewed` (triggered whenever an authorized operator accesses `GET /api/v1/admin/complaints/:id/evidence/:evidenceId`)
- `complaint_recovered`, `complaint_reopened`, `complaint_deleted_by_citizen`

## Log Redaction & Protection

- Fastify logger redacts `req.headers.cookie`, `req.headers["x-demo-admin-token"]`, `req.headers["x-csrf-token"]`, `req.body.password`, and `req.body.recoveryCode`.
- `audit_logs` never stores passwords, session tokens, CSRF tokens, recovery codes, or raw image bytes.
- Read access (`GET /api/v1/admin/audit-logs`) is restricted to `moderator` and `admin` roles; no update or delete endpoints exist on `audit_logs`.
