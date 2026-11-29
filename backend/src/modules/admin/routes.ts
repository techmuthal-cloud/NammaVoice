import crypto from 'node:crypto'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import type { AdminAnalytics, ComplaintStatus } from '@nammavoice/shared-types'
import {
  listComplaintsQuerySchema,
  updateStatusSchema,
  uuidParamSchema,
} from '@nammavoice/validation'
import type { AppConfig } from '../../config/env.js'
import type { Database } from '../../database/client.js'
import { AppError } from '../../utils/errors.js'

const allowedTransitions: Record<ComplaintStatus, ComplaintStatus[]> = {
  created: ['confirmed', 'tracking'],
  confirmed: ['tracking', 'acknowledged', 'inProgress'],
  tracking: ['acknowledged', 'inProgress', 'resolved'],
  submitted: ['acknowledged', 'inProgress', 'resolved'],
  acknowledged: ['inProgress', 'resolved'],
  inProgress: ['resolved', 'tracking'],
  resolved: ['inProgress'],
}

function buildAdminGuard(config: AppConfig) {
  return async function requireDemoAdmin(request: FastifyRequest) {
    if (!config.enableDemoAdmin) {
      throw new AppError(
        403,
        'ADMIN_DISABLED',
        'Admin endpoints are disabled in this environment.',
      )
    }
    if (config.demoAdminToken) {
      const token = request.headers['x-demo-admin-token']
      if (typeof token !== 'string' || token !== config.demoAdminToken) {
        throw new AppError(
          401,
          'ADMIN_UNAUTHORIZED',
          'Valid admin token is required.',
        )
      }
    }
  }
}

export function registerAdminRoutes(
  app: FastifyInstance,
  db: Database,
  config: AppConfig,
) {
  const requireDemoAdmin = buildAdminGuard(config)

  app.get(
    '/api/v1/admin/complaints',
    { preHandler: requireDemoAdmin },
    async (request) => {
      const parsed = listComplaintsQuerySchema.safeParse(request.query)
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Invalid admin query parameters.',
          parsed.error.flatten(),
        )
      }

      const conditions: string[] = ['1=1']
      const params: unknown[] = []
      let idx = 1

      if (parsed.data.category) {
        conditions.push(`c.category_id = $${idx}`)
        params.push(parsed.data.category)
        idx += 1
      }
      if (parsed.data.status) {
        conditions.push(`c.status = $${idx}`)
        params.push(parsed.data.status)
        idx += 1
      }
      if (parsed.data.search) {
        conditions.push(
          `(LOWER(c.reference_id) LIKE $${idx} OR LOWER(c.title) LIKE $${idx} OR LOWER(l.landmark) LIKE $${idx})`,
        )
        params.push(`%${parsed.data.search.toLowerCase()}%`)
        idx += 1
      }

      params.push(parsed.data.limit, parsed.data.offset)

      const res = await db.query<{
        id: string
        reference_id: string
        category_id: string
        title: string
        status: ComplaintStatus
        submission_mode: string
        urgency: string
        created_at: string | Date
        address: string
        landmark: string
      }>(
        `SELECT c.id, c.reference_id, c.category_id, c.title, c.status,
                c.submission_mode, c.urgency, c.created_at,
                l.address, l.landmark
         FROM complaints c
         JOIN complaint_locations l ON l.complaint_id = c.id
         WHERE ${conditions.join(' AND ')}
         ORDER BY c.created_at DESC
         LIMIT $${idx} OFFSET $${idx + 1}`,
        params,
      )

      return {
        environment: 'demonstration_only',
        complaints: res.rows.map((r) => ({
          id: r.id,
          reference: r.reference_id,
          category: r.category_id,
          title: r.title,
          status: r.status,
          submissionMode: r.submission_mode,
          urgency: r.urgency,
          location: r.landmark || r.address || 'Location recorded',
          createdAt:
            r.created_at instanceof Date
              ? r.created_at.toISOString()
              : new Date(r.created_at).toISOString(),
        })),
      }
    },
  )

  app.patch(
    '/api/v1/admin/complaints/:id/status',
    { preHandler: requireDemoAdmin },
    async (request) => {
      const idParsed = uuidParamSchema.safeParse(request.params)
      if (!idParsed.success) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid complaint ID.')
      }
      const bodyParsed = updateStatusSchema.safeParse(request.body)
      if (!bodyParsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Invalid status update payload.',
          bodyParsed.error.flatten(),
        )
      }

      const { id } = idParsed.data
      const { status: nextStatus, detail } = bodyParsed.data

      const result = await db.transaction(async (tx) => {
        const existingRes = await tx.query<{
          id: string
          status: ComplaintStatus
        }>('SELECT id, status FROM complaints WHERE id = $1', [id])
        const existing = existingRes.rows[0]
        if (!existing) {
          throw new AppError(404, 'NOT_FOUND', 'Complaint record not found.')
        }

        const allowed = allowedTransitions[existing.status] ?? []
        if (existing.status !== nextStatus && !allowed.includes(nextStatus)) {
          throw new AppError(
            409,
            'INVALID_TRANSITION',
            `Cannot transition status from ${existing.status} to ${nextStatus}.`,
          )
        }

        const now = new Date().toISOString()
        await tx.query(
          'UPDATE complaints SET status = $1, updated_at = $2 WHERE id = $3',
          [nextStatus, now, id],
        )

        const historyDetail =
          detail ??
          'Updated in demonstration admin view (not an official government action).'
        await tx.query(
          `INSERT INTO complaint_status_history (id, complaint_id, status, detail, actor_type, created_at)
           VALUES ($1, $2, $3, $4, 'demo_admin', $5)`,
          [crypto.randomUUID(), id, nextStatus, historyDetail, now],
        )

        await tx.query(
          `INSERT INTO audit_logs (id, actor_type, action, target_id, metadata_json, created_at)
           VALUES ($1, 'demo_admin', 'status_update', $2, $3, $4)`,
          [
            crypto.randomUUID(),
            id,
            JSON.stringify({ from: existing.status, to: nextStatus }),
            now,
          ],
        )

        return { id, status: nextStatus, updatedAt: now }
      })

      return {
        environment: 'demonstration_only',
        complaint: result,
      }
    },
  )

  app.get(
    '/api/v1/admin/analytics',
    { preHandler: requireDemoAdmin },
    async () => {
      const rowsRes = await db.query<{
        category_id: string
        status: ComplaintStatus
      }>('SELECT category_id, status FROM complaints')

      const byCategory: Record<string, number> = {}
      const byStatus: Record<string, number> = {}
      let resolvedComplaints = 0

      for (const row of rowsRes.rows) {
        byCategory[row.category_id] = (byCategory[row.category_id] ?? 0) + 1
        byStatus[row.status] = (byStatus[row.status] ?? 0) + 1
        if (row.status === 'resolved') {
          resolvedComplaints += 1
        }
      }

      const totalComplaints = rowsRes.rows.length
      const analytics: AdminAnalytics = {
        totalComplaints,
        openComplaints: totalComplaints - resolvedComplaints,
        resolvedComplaints,
        byCategory,
        byStatus,
      }

      return {
        environment: 'demonstration_only',
        analytics,
      }
    },
  )
}
