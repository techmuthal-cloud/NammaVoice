# Incident Response & Credential Rotation Runbook

## 1. Suspected Token, Password, or Session Exposure

1. **Rotate Session Secret**: Update `SESSION_SECRET` in server environment and restart backend; all existing `nv_session` and `nv_op_session` HMAC hashes become invalid immediately.
2. **Disable Compromised Operator**: Call `PATCH /api/v1/admin/operators/:id/disable` (`{ "disabled": true }`) or run `UPDATE operators SET disabled = TRUE WHERE username = '...'`, which immediately revokes active sessions.
3. **Rotate Local Demo Admin Token**: Replace `DEMO_ADMIN_TOKEN` (>= 16 random chars) or set `ENABLE_DEMO_ADMIN=false` and restart the backend service.

## 2. Evidence / Privacy Incident

1. Stop public write endpoints if abused; inspect `audit_logs` (`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100`) — note `audit_logs` contains no passwords, session tokens, or recovery secrets.
2. Citizens can erase individual records at any time using **Complaint Details -> Delete my record** (`DELETE /api/v1/complaints/:id`), removing both database rows and files from `UPLOAD_DIR`.
