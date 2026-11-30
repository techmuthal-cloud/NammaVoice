# Role-Based Access Control (RBAC)

All administrative permissions are enforced server-side in [backend/src/middleware/adminAuth.ts](../backend/src/middleware/adminAuth.ts). Client UI state never substitutes for backend authorization.

## Roles & Permissions

| Permission                                    | Citizen (Guest Session) | Officer          | Moderator | Admin |
| --------------------------------------------- | ----------------------- | ---------------- | --------- | ----- |
| Submit & view own complaints                  | ✓                       | —                | —         | —     |
| View cross-session complaints                 | —                       | Dept/City scoped | ✓         | ✓     |
| Access evidence files                         | Own                     | Dept/City scoped | ✓         | ✓     |
| Update complaint status & response            | —                       | ✓                | —         | ✓     |
| Assign department & service deadline          | —                       | —                | ✓         | ✓     |
| Escalate complaints                           | —                       | ✓                | ✓         | ✓     |
| Reopen resolved/closed complaint / Delete own | ✓                       | —                | —         | —     |
| Review audit logs                             | —                       | —                | ✓         | ✓     |
| Provision / disable operators                 | —                       | —                | —         | ✓     |

## Scope Enforcement

- **Citizens**: Bound to their anonymous HttpOnly `nv_session` cookie (`404` on cross-session reads).
- **Officers**: `assertComplaintScope` restricts reads, evidence access, status updates, and escalations to matching `departmentId` (`COALESCE(assigned_department, category_id)`) and `jurisdictionCity` when configured on the operator account.
- **Default Deny**: Missing permissions return `403 FORBIDDEN`; cross-scope officer actions return `403 SCOPE_FORBIDDEN`.
