import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import type { FastifyInstance } from 'fastify'
import type {
  AdminAnalytics,
  ComplaintStatus,
  StatusHistoryEntry,
} from '@nammavoice/shared-types'
import {
  assignComplaintSchema,
  escalateComplaintSchema,
  listComplaintsQuerySchema,
  updateStatusSchema,
  uuidParamSchema,
} from '@nammavoice/validation'
import type { AppConfig } from '../../config/env.js'
import type { Database } from '../../database/client.js'
import {
  assertComplaintScope,
  buildRequireOperator,
} from '../../middleware/adminAuth.js'
import { AppError } from '../../utils/errors.js'

const allowedTransitions: Record<ComplaintStatus, ComplaintStatus[]> = {
  created: ['confirmed', 'tracking', 'underReview', 'acknowledged'],
  confirmed: ['tracking', 'underReview', 'assigned', 'acknowledged'],
  tracking: [
    'underReview',
    'assigned',
    'acknowledged',
    'inProgress',
    'resolved',
    'rejected',
  ],
  submitted: [
    'underReview',
    'assigned',
    'tracking',
    'acknowledged',
    'inProgress',
    'resolved',
    'rejected',
  ],
  underReview: ['assigned', 'inProgress', 'resolved', 'rejected'],
  assigned: ['underReview', 'inProgress', 'resolved', 'rejected'],
  acknowledged: [
    'underReview',
    'assigned',
    'inProgress',
    'resolved',
    'rejected',
  ],
  inProgress: ['resolved', 'closed', 'rejected', 'underReview'],
  resolved: ['closed', 'reopened', 'inProgress'],
  closed: ['reopened'],
  reopened: ['underReview', 'assigned', 'inProgress', 'resolved'],
  rejected: ['reopened', 'underReview'],
}

export function registerAdminRoutes(
  app: FastifyInstance,
  db: Database,
  config: AppConfig,
) {
  const requireRead = buildRequireOperator(db, config, 'complaints:read')
  const requireEvidence = buildRequireOperator(
    db,
    config,
    'complaints:evidence',
  )
  const requireUpdateStatus = buildRequireOperator(
    db,
    config,
    'complaints:update_status',
  )
  const requireAssign = buildRequireOperator(db, config, 'complaints:assign')
  const requireEscalate = buildRequireOperator(
    db,
    config,
    'complaints:escalate',
  )
  const requireAuditRead = buildRequireOperator(db, config, 'audit:read')

  app.get(
    '/api/v1/admin/complaints',
    { preHandler: requireRead },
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

      const operator = request.operator!
      const conditions: string[] = ['1=1']
      const params: unknown[] = []
      let idx = 1

      if (operator.role === 'officer') {
        if (operator.departmentId) {
          conditions.push(
            `COALESCE(c.assigned_department, c.category_id) = $${idx}`,
          )
          params.push(operator.departmentId)
          idx += 1
        }
        if (operator.jurisdictionCity) {
          conditions.push(`LOWER(COALESCE(l.city, '')) = $${idx}`)
          params.push(operator.jurisdictionCity.toLowerCase())
          idx += 1
        }
      }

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
        description: string
        language: string
        reported_duration: string
        status: ComplaintStatus
        submission_mode: string
        urgency: string
        assigned_department: string | null
        assigned_operator_id: string | null
        service_deadline_at: string | Date | null
        escalated_at: string | Date | null
        created_at: string | Date
        address: string
        landmark: string
        city: string | null
        state: string | null
      }>(
        `SELECT c.id, c.reference_id, c.category_id, c.title, c.description,
                c.language, c.reported_duration, c.status,
                c.submission_mode, c.urgency, c.assigned_department,
                c.assigned_operator_id, c.service_deadline_at, c.escalated_at,
                c.created_at, l.address, l.landmark, l.city, l.state
         FROM complaints c
         JOIN complaint_locations l ON l.complaint_id = c.id
         WHERE ${conditions.join(' AND ')}
         ORDER BY c.created_at DESC
         LIMIT $${idx} OFFSET $${idx + 1}`,
        params,
      )

      const enriched = await Promise.all(
        res.rows.map(async (r) => {
          const evRes = await db.query<{
            id: string
            original_name: string
            mime_type: string
            size_bytes: number
            created_at: string | Date
          }>(
            `SELECT id, original_name, mime_type, size_bytes, created_at
             FROM complaint_evidence
             WHERE complaint_id = $1
             ORDER BY created_at DESC LIMIT 1`,
            [r.id],
          )
          const ev = evRes.rows[0]

          const histRes = await db.query<{
            status: ComplaintStatus
            detail: string | null
            actor_type: string
            created_at: string | Date
          }>(
            `SELECT status, detail, actor_type, created_at
             FROM complaint_status_history
             WHERE complaint_id = $1
             ORDER BY created_at DESC LIMIT 1`,
            [r.id],
          )
          const latestHist = histRes.rows[0]

          return {
            id: r.id,
            reference: r.reference_id,
            category: r.category_id,
            title: r.title,
            description: r.description,
            preferredLanguage: r.language,
            reportedDuration: r.reported_duration,
            status: r.status,
            submissionMode: r.submission_mode,
            urgency: r.urgency,
            assignedDepartment: r.assigned_department,
            assignedOperatorId: r.assigned_operator_id,
            serviceDeadlineAt: r.service_deadline_at
              ? r.service_deadline_at instanceof Date
                ? r.service_deadline_at.toISOString()
                : new Date(r.service_deadline_at).toISOString()
              : null,
            escalatedAt: r.escalated_at
              ? r.escalated_at instanceof Date
                ? r.escalated_at.toISOString()
                : new Date(r.escalated_at).toISOString()
              : null,
            location:
              [r.landmark, r.address, r.city, r.state]
                .filter(Boolean)
                .join(', ') || 'Location recorded',
            evidence: ev
              ? {
                  id: ev.id,
                  name: ev.original_name,
                  type: ev.mime_type,
                  size: ev.size_bytes,
                  createdAt:
                    ev.created_at instanceof Date
                      ? ev.created_at.toISOString()
                      : new Date(ev.created_at).toISOString(),
                }
              : null,
            latestResponse: latestHist?.detail ?? null,
            createdAt:
              r.created_at instanceof Date
                ? r.created_at.toISOString()
                : new Date(r.created_at).toISOString(),
          }
        }),
      )

      return {
        environment: 'demonstration_only',
        complaints: enriched,
      }
    },
  )

  app.get(
    '/api/v1/admin/complaints/:id',
    { preHandler: requireRead },
    async (request) => {
      const idParsed = uuidParamSchema.safeParse(request.params)
      if (!idParsed.success) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid complaint ID.')
      }
      const res = await db.query<{
        id: string
        reference_id: string
        category_id: string
        title: string
        description: string
        original_transcript: string
        language: string
        reported_duration: string
        status: ComplaintStatus
        submission_mode: string
        urgency: string
        assigned_department: string | null
        assigned_operator_id: string | null
        service_deadline_at: string | Date | null
        escalated_at: string | Date | null
        reopen_reason: string | null
        created_at: string | Date
        updated_at: string | Date
        mode: string
        latitude: number | null
        longitude: number | null
        accuracy_meters: number | null
        address: string
        landmark: string
        city: string | null
        district: string | null
        state: string | null
      }>(
        `SELECT c.id, c.reference_id, c.category_id, c.title, c.description,
                c.original_transcript, c.language, c.reported_duration, c.status,
                c.submission_mode, c.urgency, c.assigned_department,
                c.assigned_operator_id, c.service_deadline_at, c.escalated_at,
                c.reopen_reason, c.created_at, c.updated_at,
                l.mode, l.latitude, l.longitude, l.accuracy_meters,
                l.address, l.landmark, l.city, l.district, l.state
         FROM complaints c
         JOIN complaint_locations l ON l.complaint_id = c.id
         WHERE c.id = $1`,
        [idParsed.data.id],
      )
      const row = res.rows[0]
      if (!row) {
        throw new AppError(404, 'NOT_FOUND', 'Complaint record not found.')
      }
      assertComplaintScope(request.operator!, row)

      const histRes = await db.query<{
        id: string
        status: ComplaintStatus
        detail: string | null
        actor_type: 'citizen' | 'system' | 'demo_admin'
        created_at: string | Date
      }>(
        `SELECT id, status, detail, actor_type, created_at
         FROM complaint_status_history
         WHERE complaint_id = $1
         ORDER BY created_at ASC`,
        [row.id],
      )

      const evRes = await db.query<{
        id: string
        original_name: string
        mime_type: string
        size_bytes: number
        created_at: string | Date
      }>(
        `SELECT id, original_name, mime_type, size_bytes, created_at
         FROM complaint_evidence
         WHERE complaint_id = $1
         ORDER BY created_at DESC LIMIT 1`,
        [row.id],
      )
      const ev = evRes.rows[0]

      const statusHistory: StatusHistoryEntry[] = histRes.rows.map((h) => ({
        id: h.id,
        status: h.status,
        detail: h.detail ?? undefined,
        actorType: h.actor_type,
        timestamp:
          h.created_at instanceof Date
            ? h.created_at.toISOString()
            : new Date(h.created_at).toISOString(),
      }))

      return {
        environment: 'demonstration_only',
        complaint: {
          id: row.id,
          reference: row.reference_id,
          category: row.category_id,
          title: row.title,
          description: row.description,
          originalTranscript: row.original_transcript,
          preferredLanguage: row.language,
          reportedDuration: row.reported_duration,
          urgency: row.urgency,
          status: row.status,
          submissionMode: row.submission_mode,
          assignedDepartment: row.assigned_department,
          assignedOperatorId: row.assigned_operator_id,
          serviceDeadlineAt: row.service_deadline_at
            ? row.service_deadline_at instanceof Date
              ? row.service_deadline_at.toISOString()
              : new Date(row.service_deadline_at).toISOString()
            : null,
          escalatedAt: row.escalated_at
            ? row.escalated_at instanceof Date
              ? row.escalated_at.toISOString()
              : new Date(row.escalated_at).toISOString()
            : null,
          reopenReason: row.reopen_reason,
          location: {
            mode: row.mode,
            latitude: row.latitude ?? undefined,
            longitude: row.longitude ?? undefined,
            accuracy: row.accuracy_meters ?? undefined,
            address: row.address,
            landmark: row.landmark,
            city: row.city ?? undefined,
            district: row.district ?? undefined,
            state: row.state ?? undefined,
            confirmed: true,
          },
          evidence: ev
            ? {
                id: ev.id,
                name: ev.original_name,
                type: ev.mime_type,
                size: ev.size_bytes,
                createdAt:
                  ev.created_at instanceof Date
                    ? ev.created_at.toISOString()
                    : new Date(ev.created_at).toISOString(),
              }
            : null,
          statusHistory,
          createdAt:
            row.created_at instanceof Date
              ? row.created_at.toISOString()
              : new Date(row.created_at).toISOString(),
          updatedAt:
            row.updated_at instanceof Date
              ? row.updated_at.toISOString()
              : new Date(row.updated_at).toISOString(),
        },
      }
    },
  )

  app.get(
    '/api/v1/admin/complaints/:id/evidence/:evidenceId',
    { preHandler: requireEvidence },
    async (request, reply) => {
      const params = request.params as { id?: string; evidenceId?: string }
      const idCheck = uuidParamSchema.safeParse({ id: params.id })
      const evCheck = uuidParamSchema.safeParse({ id: params.evidenceId })
      if (!idCheck.success || !evCheck.success) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid identifier.')
      }

      const scopeRes = await db.query<{
        category_id: string
        assigned_department: string | null
        city: string | null
      }>(
        `SELECT c.category_id, c.assigned_department, l.city
         FROM complaints c
         JOIN complaint_locations l ON l.complaint_id = c.id
         WHERE c.id = $1`,
        [idCheck.data.id],
      )
      const scopeRow = scopeRes.rows[0]
      if (!scopeRow) {
        throw new AppError(404, 'NOT_FOUND', 'Complaint record not found.')
      }
      assertComplaintScope(request.operator!, scopeRow)

      const evRes = await db.query<{
        storage_key: string
        mime_type: string
      }>(
        `SELECT storage_key, mime_type
         FROM complaint_evidence
         WHERE complaint_id = $1 AND id = $2`,
        [idCheck.data.id, evCheck.data.id],
      )
      const row = evRes.rows[0]
      if (!row) {
        throw new AppError(404, 'NOT_FOUND', 'Evidence file not found.')
      }
      const safePath = path.join(
        path.resolve(config.uploadDir),
        path.basename(row.storage_key),
      )
      const data = await fs.readFile(safePath)

      await db.query(
        `INSERT INTO audit_logs (id, actor_type, actor_id, actor_role, action, target_id, metadata_json, created_at)
         VALUES ($1, 'operator', $2, $3, 'evidence_viewed', $4, $5, $6)`,
        [
          crypto.randomUUID(),
          request.operator!.id,
          request.operator!.role,
          idCheck.data.id,
          JSON.stringify({ evidenceId: evCheck.data.id }),
          new Date().toISOString(),
        ],
      )

      return reply.type(row.mime_type).send(data)
    },
  )

  app.patch(
    '/api/v1/admin/complaints/:id/assign',
    { preHandler: requireAssign },
    async (request) => {
      const idParsed = uuidParamSchema.safeParse(request.params)
      const bodyParsed = assignComplaintSchema.safeParse(request.body)
      if (!idParsed.success || !bodyParsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Invalid assignment payload.',
        )
      }
      const { id } = idParsed.data
      const { department, assignedOperatorId, serviceDeadlineHours, detail } =
        bodyParsed.data
      const operator = request.operator!

      const now = new Date()
      const deadlineAt = new Date(
        now.getTime() + serviceDeadlineHours * 60 * 60 * 1000,
      ).toISOString()
      const nowIso = now.toISOString()

      await db.transaction(async (tx) => {
        const existingRes = await tx.query<{
          id: string
          status: ComplaintStatus
        }>('SELECT id, status FROM complaints WHERE id = $1', [id])
        const existing = existingRes.rows[0]
        if (!existing) {
          throw new AppError(404, 'NOT_FOUND', 'Complaint record not found.')
        }

        await tx.query(
          `UPDATE complaints
           SET assigned_department = $1,
               assigned_operator_id = $2,
               service_deadline_at = $3,
               status = 'assigned',
               updated_at = $4
           WHERE id = $5`,
          [department, assignedOperatorId ?? null, deadlineAt, nowIso, id],
        )

        const note =
          detail ??
          `Assigned to ${department} queue (proposed prototype service target: ${serviceDeadlineHours}h; not a statutory deadline).`

        await tx.query(
          `INSERT INTO complaint_status_history (id, complaint_id, status, detail, actor_type, created_at)
           VALUES ($1, $2, 'assigned', $3, 'demo_admin', $4)`,
          [crypto.randomUUID(), id, note, nowIso],
        )

        await tx.query(
          `INSERT INTO audit_logs (id, actor_type, actor_id, actor_role, action, target_id, metadata_json, created_at)
           VALUES ($1, 'operator', $2, $3, 'complaint_assigned', $4, $5, $6)`,
          [
            crypto.randomUUID(),
            operator.id,
            operator.role,
            id,
            JSON.stringify({
              fromStatus: existing.status,
              department,
              assignedOperatorId: assignedOperatorId ?? null,
              serviceDeadlineAt: deadlineAt,
            }),
            nowIso,
          ],
        )
      })

      return {
        environment: 'demonstration_only',
        complaint: {
          id,
          status: 'assigned',
          assignedDepartment: department,
          assignedOperatorId: assignedOperatorId ?? null,
          serviceDeadlineAt: deadlineAt,
          updatedAt: nowIso,
        },
      }
    },
  )

  app.post(
    '/api/v1/admin/complaints/:id/escalate',
    { preHandler: requireEscalate },
    async (request) => {
      const idParsed = uuidParamSchema.safeParse(request.params)
      const bodyParsed = escalateComplaintSchema.safeParse(request.body)
      if (!idParsed.success || !bodyParsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Valid complaint ID and escalation reason are required.',
        )
      }

      const { id } = idParsed.data
      const { reason } = bodyParsed.data
      const operator = request.operator!
      const nowIso = new Date().toISOString()

      await db.transaction(async (tx) => {
        const res = await tx.query<{
          id: string
          status: ComplaintStatus
          category_id: string
          assigned_department: string | null
          city: string | null
        }>(
          `SELECT c.id, c.status, c.category_id, c.assigned_department, l.city
           FROM complaints c
           JOIN complaint_locations l ON l.complaint_id = c.id
           WHERE c.id = $1`,
          [id],
        )
        const existing = res.rows[0]
        if (!existing) {
          throw new AppError(404, 'NOT_FOUND', 'Complaint record not found.')
        }
        assertComplaintScope(operator, existing)

        await tx.query(
          'UPDATE complaints SET escalated_at = $1, updated_at = $1 WHERE id = $2',
          [nowIso, id],
        )

        await tx.query(
          `INSERT INTO complaint_status_history (id, complaint_id, status, detail, actor_type, created_at)
           VALUES ($1, $2, $3, $4, 'demo_admin', $5)`,
          [
            crypto.randomUUID(),
            id,
            existing.status,
            `Escalated: ${reason}`,
            nowIso,
          ],
        )

        await tx.query(
          `INSERT INTO audit_logs (id, actor_type, actor_id, actor_role, action, target_id, metadata_json, created_at)
           VALUES ($1, 'operator', $2, $3, 'complaint_escalated', $4, $5, $6)`,
          [
            crypto.randomUUID(),
            operator.id,
            operator.role,
            id,
            JSON.stringify({ reason, status: existing.status }),
            nowIso,
          ],
        )
      })

      return {
        environment: 'demonstration_only',
        escalatedAt: nowIso,
      }
    },
  )

  app.patch(
    '/api/v1/admin/complaints/:id/status',
    { preHandler: requireUpdateStatus },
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
      const operator = request.operator!

      if (nextStatus === 'rejected' && (!detail || detail.trim().length < 5)) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'A clear explanation (at least 5 characters) is required when rejecting a complaint.',
        )
      }

      const result = await db.transaction(async (tx) => {
        const existingRes = await tx.query<{
          id: string
          status: ComplaintStatus
          category_id: string
          assigned_department: string | null
          city: string | null
        }>(
          `SELECT c.id, c.status, c.category_id, c.assigned_department, l.city
           FROM complaints c
           JOIN complaint_locations l ON l.complaint_id = c.id
           WHERE c.id = $1`,
          [id],
        )
        const existing = existingRes.rows[0]
        if (!existing) {
          throw new AppError(404, 'NOT_FOUND', 'Complaint record not found.')
        }
        assertComplaintScope(operator, existing)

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
          `INSERT INTO audit_logs (id, actor_type, actor_id, actor_role, action, target_id, metadata_json, created_at)
           VALUES ($1, 'operator', $2, $3, 'status_update', $4, $5, $6)`,
          [
            crypto.randomUUID(),
            operator.id,
            operator.role,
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

  app.get('/api/v1/admin/analytics', { preHandler: requireRead }, async () => {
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
      if (row.status === 'resolved' || row.status === 'closed') {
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
  })

  app.get(
    '/api/v1/admin/audit-logs',
    { preHandler: requireAuditRead },
    async () => {
      const res = await db.query<{
        id: string
        actor_type: string
        actor_id: string | null
        actor_role: string | null
        action: string
        target_id: string | null
        metadata_json: string | null
        created_at: string | Date
      }>(
        `SELECT id, actor_type, actor_id, actor_role, action, target_id, metadata_json, created_at
         FROM audit_logs
         ORDER BY created_at DESC
         LIMIT 50`,
      )
      return {
        environment: 'demonstration_only',
        auditLogs: res.rows.map((r) => ({
          id: r.id,
          actorType: r.actor_type,
          actorId: r.actor_id,
          actorRole: r.actor_role,
          action: r.action,
          targetId: r.target_id,
          metadata: r.metadata_json ? JSON.parse(r.metadata_json) : null,
          createdAt:
            r.created_at instanceof Date
              ? r.created_at.toISOString()
              : new Date(r.created_at).toISOString(),
        })),
      }
    },
  )
}
