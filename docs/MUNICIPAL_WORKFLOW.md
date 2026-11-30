# Municipal Grievance Workflow & Lifecycle

## Status Model & Validated Server-Side Transitions

All status changes are validated against `allowedTransitions` in [backend/src/modules/admin/routes.ts](../backend/src/modules/admin/routes.ts):

- `created` → `confirmed`, `tracking`, `underReview`, `acknowledged`
- `confirmed` → `tracking`, `underReview`, `assigned`, `acknowledged`
- `tracking` / `submitted` → `underReview`, `assigned`, `acknowledged`, `inProgress`, `resolved`, `rejected`
- `underReview` → `assigned`, `inProgress`, `resolved`, `rejected`
- `assigned` → `underReview`, `inProgress`, `resolved`, `rejected`
- `inProgress` → `resolved`, `closed`, `rejected`, `underReview`
- `resolved` → `closed`, `reopened`, `inProgress`
- `closed` → `reopened`
- `reopened` → `underReview`, `assigned`, `inProgress`, `resolved`
- `rejected` → requires a mandatory explanation (`detail >= 5` characters) visible to the citizen.

## Assignment, Deadlines & Escalation

- **Department & Queue Assignment (`PATCH /api/v1/admin/complaints/:id/assign`)**: Moderators/admins assign complaints to a category queue, optional operator ID, and a proposed internal service target (`serviceDeadlineHours`, default `72h`).
- **Escalation (`POST /api/v1/admin/complaints/:id/escalate`)**: Records `escalated_at` timestamp and appends the escalation reason to `complaint_status_history` and `audit_logs`.
- **Citizen Reopening (`POST /api/v1/complaints/:id/reopen`)**: Citizens can reopen `resolved` or `closed` complaints with an explicit reason (`>= 5` chars).

_Disclaimer: Service targets and assignments are internal prototype workflow tools and do not represent official statutory SLAs or government department assignments._
