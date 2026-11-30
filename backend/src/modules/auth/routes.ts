import crypto from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import type { OperatorRole } from '@nammavoice/shared-types'
import {
  createOperatorSchema,
  operatorLoginSchema,
  uuidParamSchema,
} from '@nammavoice/validation'
import type { AppConfig } from '../../config/env.js'
import type { Database } from '../../database/client.js'
import {
  buildRequireOperator,
  OPERATOR_COOKIE_NAME,
} from '../../middleware/adminAuth.js'
import {
  hashSessionToken,
  shouldUseSecureCookie,
} from '../../middleware/session.js'
import { AppError } from '../../utils/errors.js'
import { hashPassword, verifyPassword } from './password.js'

const OPERATOR_SESSION_HOURS = 12

export function registerAuthRoutes(
  app: FastifyInstance,
  db: Database,
  config: AppConfig,
) {
  const requireAnyOperator = buildRequireOperator(db, config, 'complaints:read')
  const requireAdminRole = buildRequireOperator(db, config, 'operators:manage')

  app.post(
    '/api/v1/admin/auth/login',
    {
      config: {
        rateLimit: { max: 10, timeWindow: '1 minute' },
      },
    },
    async (request, reply) => {
      const parsed = operatorLoginSchema.safeParse(request.body)
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Username and password are required.',
        )
      }

      const { username, password } = parsed.data
      const res = await db.query<{
        id: string
        username: string
        display_name: string
        password_hash: string
        role: OperatorRole
        department_id: string | null
        jurisdiction_city: string | null
        disabled: boolean
      }>(
        `SELECT id, username, display_name, password_hash, role,
                department_id, jurisdiction_city, disabled
         FROM operators
         WHERE LOWER(username) = LOWER($1)`,
        [username],
      )

      const op = res.rows[0]
      if (!op || op.disabled || !verifyPassword(password, op.password_hash)) {
        await db.query(
          `INSERT INTO audit_logs (id, actor_type, actor_id, actor_role, action, metadata_json, created_at)
           VALUES ($1, 'operator', $2, 'unknown', 'login_failed', $3, $4)`,
          [
            crypto.randomUUID(),
            op?.id ?? 'unknown',
            JSON.stringify({ username }),
            new Date().toISOString(),
          ],
        )
        throw new AppError(401, 'AUTH_FAILED', 'Invalid operator credentials.')
      }

      const rawToken = crypto.randomBytes(32).toString('base64url')
      const tokenHash = hashSessionToken(rawToken, config.sessionSecret)
      const csrfToken = crypto.randomBytes(24).toString('base64url')
      const expiresAt = new Date(
        Date.now() + OPERATOR_SESSION_HOURS * 60 * 60 * 1000,
      ).toISOString()

      await db.query(
        `INSERT INTO operator_sessions (id, operator_id, token_hash, csrf_token, expires_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [crypto.randomUUID(), op.id, tokenHash, csrfToken, expiresAt],
      )

      await db.query(
        `INSERT INTO audit_logs (id, actor_type, actor_id, actor_role, action, target_id, metadata_json, created_at)
         VALUES ($1, 'operator', $2, $3, 'login_success', $2, $4, $5)`,
        [
          crypto.randomUUID(),
          op.id,
          op.role,
          JSON.stringify({ username: op.username }),
          new Date().toISOString(),
        ],
      )

      reply.setCookie(OPERATOR_COOKIE_NAME, rawToken, {
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        secure: shouldUseSecureCookie(request, config),
        maxAge: OPERATOR_SESSION_HOURS * 60 * 60,
      })

      return {
        operator: {
          id: op.id,
          username: op.username,
          displayName: op.display_name,
          role: op.role,
          departmentId: op.department_id,
          jurisdictionCity: op.jurisdiction_city,
          disabled: op.disabled,
          isDemoOperator: true as const,
        },
        csrfToken,
      }
    },
  )

  app.get(
    '/api/v1/admin/auth/me',
    { preHandler: requireAnyOperator },
    async (request) => {
      return {
        operator: {
          id: request.operator!.id,
          username: request.operator!.username,
          displayName: request.operator!.displayName,
          role: request.operator!.role,
          departmentId: request.operator!.departmentId,
          jurisdictionCity: request.operator!.jurisdictionCity,
          disabled: false,
          isDemoOperator: true as const,
        },
        csrfToken: request.operator!.csrfToken ?? null,
      }
    },
  )

  app.post(
    '/api/v1/admin/auth/logout',
    { preHandler: requireAnyOperator },
    async (request, reply) => {
      const cookie = request.cookies[OPERATOR_COOKIE_NAME]
      if (cookie) {
        const tokenHash = hashSessionToken(cookie, config.sessionSecret)
        await db.query('DELETE FROM operator_sessions WHERE token_hash = $1', [
          tokenHash,
        ])
      }
      reply.clearCookie(OPERATOR_COOKIE_NAME, {
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        secure: shouldUseSecureCookie(request, config),
      })
      await db.query(
        `INSERT INTO audit_logs (id, actor_type, actor_id, actor_role, action, target_id, created_at)
         VALUES ($1, 'operator', $2, $3, 'logout', $2, $4)`,
        [
          crypto.randomUUID(),
          request.operator!.id,
          request.operator!.role,
          new Date().toISOString(),
        ],
      )
      return { status: 'logged_out' }
    },
  )

  app.get(
    '/api/v1/admin/operators',
    { preHandler: requireAdminRole },
    async () => {
      const res = await db.query<{
        id: string
        username: string
        display_name: string
        role: OperatorRole
        department_id: string | null
        jurisdiction_city: string | null
        disabled: boolean
        created_at: string | Date
      }>(
        `SELECT id, username, display_name, role, department_id, jurisdiction_city, disabled, created_at
         FROM operators
         ORDER BY created_at DESC`,
      )
      return {
        operators: res.rows.map((r) => ({
          id: r.id,
          username: r.username,
          displayName: r.display_name,
          role: r.role,
          departmentId: r.department_id,
          jurisdictionCity: r.jurisdiction_city,
          disabled: r.disabled,
          isDemoOperator: true as const,
        })),
      }
    },
  )

  app.post(
    '/api/v1/admin/operators',
    { preHandler: requireAdminRole },
    async (request, reply) => {
      const parsed = createOperatorSchema.safeParse(request.body)
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Invalid operator account payload.',
          parsed.error.flatten(),
        )
      }
      const {
        username,
        displayName,
        password,
        role,
        departmentId,
        jurisdictionCity,
      } = parsed.data

      const existing = await db.query<{ id: string }>(
        'SELECT id FROM operators WHERE LOWER(username) = LOWER($1)',
        [username],
      )
      if (existing.rows.length > 0) {
        throw new AppError(
          409,
          'DUPLICATE_USERNAME',
          'Username already exists.',
        )
      }

      const id = crypto.randomUUID()
      const now = new Date().toISOString()
      await db.query(
        `INSERT INTO operators (
          id, username, display_name, password_hash, role,
          department_id, jurisdiction_city, disabled, created_at, updated_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,FALSE,$8,$8)`,
        [
          id,
          username,
          displayName,
          hashPassword(password),
          role,
          departmentId ?? null,
          jurisdictionCity ?? null,
          now,
        ],
      )

      await db.query(
        `INSERT INTO audit_logs (id, actor_type, actor_id, actor_role, action, target_id, metadata_json, created_at)
         VALUES ($1, 'operator', $2, $3, 'operator_created', $4, $5, $6)`,
        [
          crypto.randomUUID(),
          request.operator!.id,
          request.operator!.role,
          id,
          JSON.stringify({ username, role }),
          now,
        ],
      )

      return reply.status(201).send({
        operator: {
          id,
          username,
          displayName,
          role,
          departmentId: departmentId ?? null,
          jurisdictionCity: jurisdictionCity ?? null,
          disabled: false,
          isDemoOperator: true as const,
        },
      })
    },
  )

  app.patch(
    '/api/v1/admin/operators/:id/disable',
    { preHandler: requireAdminRole },
    async (request) => {
      const idParsed = uuidParamSchema.safeParse(request.params)
      if (!idParsed.success) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid operator ID.')
      }
      const body = (request.body as { disabled?: boolean }) ?? {}
      const disabled = Boolean(body.disabled)
      await db.query(
        'UPDATE operators SET disabled = $1, updated_at = $2 WHERE id = $3',
        [disabled, new Date().toISOString(), idParsed.data.id],
      )
      if (disabled) {
        await db.query('DELETE FROM operator_sessions WHERE operator_id = $1', [
          idParsed.data.id,
        ])
      }
      await db.query(
        `INSERT INTO audit_logs (id, actor_type, actor_id, actor_role, action, target_id, metadata_json, created_at)
         VALUES ($1, 'operator', $2, $3, $4, $5, $6, $7)`,
        [
          crypto.randomUUID(),
          request.operator!.id,
          request.operator!.role,
          disabled ? 'operator_disabled' : 'operator_enabled',
          idParsed.data.id,
          JSON.stringify({ disabled }),
          new Date().toISOString(),
        ],
      )
      return { id: idParsed.data.id, disabled }
    },
  )
}
