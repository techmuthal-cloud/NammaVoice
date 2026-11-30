import crypto from 'node:crypto'
import type { FastifyRequest } from 'fastify'
import type { OperatorRole } from '@nammavoice/shared-types'
import type { AppConfig } from '../config/env.js'
import type { Database } from '../database/client.js'
import { AppError } from '../utils/errors.js'
import { hashSessionToken } from './session.js'

export const OPERATOR_COOKIE_NAME = 'nv_op_session'

export type AdminPermission =
  | 'complaints:read'
  | 'complaints:evidence'
  | 'complaints:update_status'
  | 'complaints:assign'
  | 'complaints:escalate'
  | 'complaints:moderate'
  | 'operators:manage'
  | 'audit:read'

const rolePermissions: Record<OperatorRole, readonly AdminPermission[]> = {
  officer: [
    'complaints:read',
    'complaints:evidence',
    'complaints:update_status',
    'complaints:escalate',
  ],
  moderator: [
    'complaints:read',
    'complaints:evidence',
    'complaints:assign',
    'complaints:escalate',
    'complaints:moderate',
    'audit:read',
  ],
  admin: [
    'complaints:read',
    'complaints:evidence',
    'complaints:update_status',
    'complaints:assign',
    'complaints:escalate',
    'complaints:moderate',
    'operators:manage',
    'audit:read',
  ],
}

export interface AuthenticatedOperator {
  id: string
  username: string
  displayName: string
  role: OperatorRole
  departmentId: string | null
  jurisdictionCity: string | null
  authMethod: 'session' | 'demo_token'
  csrfToken?: string
}

declare module 'fastify' {
  interface FastifyRequest {
    operator?: AuthenticatedOperator
  }
}

export function hasPermission(
  role: OperatorRole,
  permission: AdminPermission,
): boolean {
  return rolePermissions[role]?.includes(permission) ?? false
}

export function assertComplaintScope(
  operator: AuthenticatedOperator,
  complaint: {
    category_id: string
    city: string | null
    assigned_department?: string | null
  },
): void {
  if (operator.role === 'admin' || operator.role === 'moderator') {
    return
  }
  const effectiveDepartment =
    complaint.assigned_department ?? complaint.category_id
  if (operator.departmentId && effectiveDepartment !== operator.departmentId) {
    throw new AppError(
      403,
      'SCOPE_FORBIDDEN',
      'Operator is not authorized for this department.',
    )
  }
  if (
    operator.jurisdictionCity &&
    complaint.city &&
    complaint.city.toLowerCase() !== operator.jurisdictionCity.toLowerCase()
  ) {
    throw new AppError(
      403,
      'SCOPE_FORBIDDEN',
      'Operator is not authorized for this city jurisdiction.',
    )
  }
}

export function buildRequireOperator(
  db: Database,
  config: AppConfig,
  requiredPermission: AdminPermission,
) {
  return async function requireOperator(request: FastifyRequest) {
    // 1. Check HttpOnly operator session cookie first (DB-backed RBAC + CSRF)
    const sessionCookie = request.cookies[OPERATOR_COOKIE_NAME]
    if (sessionCookie) {
      const tokenHash = hashSessionToken(sessionCookie, config.sessionSecret)
      const found = await db.query<{
        operator_id: string
        username: string
        display_name: string
        role: OperatorRole
        department_id: string | null
        jurisdiction_city: string | null
        disabled: boolean
        csrf_token: string
      }>(
        `SELECT o.id AS operator_id, o.username, o.display_name, o.role,
                o.department_id, o.jurisdiction_city, o.disabled, s.csrf_token
         FROM operator_sessions s
         JOIN operators o ON o.id = s.operator_id
         WHERE s.token_hash = $1 AND s.expires_at > NOW()`,
        [tokenHash],
      )
      const row = found.rows[0]
      if (!row || row.disabled) {
        throw new AppError(
          401,
          'OPERATOR_UNAUTHORIZED',
          'Valid active operator session is required.',
        )
      }

      const method = request.method.toUpperCase()
      if (method !== 'GET' && method !== 'HEAD') {
        const csrfHeader = request.headers['x-csrf-token']
        if (
          typeof csrfHeader !== 'string' ||
          csrfHeader.length !== row.csrf_token.length ||
          !crypto.timingSafeEqual(
            Buffer.from(csrfHeader),
            Buffer.from(row.csrf_token),
          )
        ) {
          throw new AppError(
            403,
            'CSRF_INVALID',
            'Valid CSRF token is required for state-changing requests.',
          )
        }
      }

      if (!hasPermission(row.role, requiredPermission)) {
        throw new AppError(
          403,
          'FORBIDDEN',
          'Insufficient role permissions for this operation.',
        )
      }

      request.operator = {
        id: row.operator_id,
        username: row.username,
        displayName: row.display_name,
        role: row.role,
        departmentId: row.department_id,
        jurisdictionCity: row.jurisdiction_city,
        authMethod: 'session',
        csrfToken: row.csrf_token,
      }
      return
    }

    // 2. Fallback to explicitly enabled local DEMO_ADMIN_TOKEN header
    const headerToken = request.headers['x-demo-admin-token']
    if (config.enableDemoAdmin && config.demoAdminToken) {
      if (
        typeof headerToken === 'string' &&
        headerToken.length === config.demoAdminToken.length &&
        crypto.timingSafeEqual(
          Buffer.from(headerToken),
          Buffer.from(config.demoAdminToken),
        )
      ) {
        request.operator = {
          id: 'demo-admin-token',
          username: 'demo-admin',
          displayName: 'Demo Administrator (Local Token)',
          role: 'admin',
          departmentId: null,
          jurisdictionCity: null,
          authMethod: 'demo_token',
        }
        return
      }
      throw new AppError(
        401,
        'ADMIN_UNAUTHORIZED',
        'Valid demonstration admin token or operator sign-in is required.',
      )
    }

    throw new AppError(
      403,
      'ADMIN_DISABLED',
      'Administrative APIs require operator sign-in or explicit server demonstration configuration.',
    )
  }
}
