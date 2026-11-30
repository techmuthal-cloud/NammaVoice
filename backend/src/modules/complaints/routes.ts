import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import type { FastifyInstance } from 'fastify'
import {
  createComplaintSchema,
  listComplaintsQuerySchema,
  recoverComplaintSchema,
  reopenComplaintSchema,
  uuidParamSchema,
} from '@nammavoice/validation'
import type { AppConfig } from '../../config/env.js'
import type { Database } from '../../database/client.js'
import { buildRequireGuestSession } from '../../middleware/session.js'
import { AppError } from '../../utils/errors.js'
import { ComplaintRepository } from './repository.js'

const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024

function detectImageMime(buffer: Buffer): string | null {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'image/jpeg'
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png'
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp'
  }
  return null
}

export function registerComplaintRoutes(
  app: FastifyInstance,
  db: Database,
  config: AppConfig,
) {
  const repo = new ComplaintRepository(db)
  const requireGuestSession = buildRequireGuestSession(db, config)

  app.post(
    '/api/v1/complaints',
    { preHandler: requireGuestSession },
    async (request, reply) => {
      const parsed = createComplaintSchema.safeParse(request.body)
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Invalid complaint payload.',
          parsed.error.flatten(),
        )
      }
      const headerKey = request.headers['idempotency-key']
      const idempotencyKey =
        typeof headerKey === 'string' && headerKey.trim().length > 0
          ? headerKey.trim()
          : parsed.data.draftId

      const { record, created, recoveryCode } = await repo.create(
        request.guestSessionId!,
        idempotencyKey,
        parsed.data,
      )
      return reply.status(created ? 201 : 200).send({
        complaint: record,
        ...(recoveryCode ? { recoveryCode } : {}),
      })
    },
  )

  app.get(
    '/api/v1/complaints',
    { preHandler: requireGuestSession },
    async (request) => {
      const parsed = listComplaintsQuerySchema.safeParse(request.query)
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Invalid query parameters.',
          parsed.error.flatten(),
        )
      }
      const complaints = await repo.listForSession(
        request.guestSessionId!,
        parsed.data,
      )
      return { complaints }
    },
  )

  app.get(
    '/api/v1/complaints/:id',
    { preHandler: requireGuestSession },
    async (request) => {
      const parsed = uuidParamSchema.safeParse(request.params)
      if (!parsed.success) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid complaint ID.')
      }
      const complaint = await repo.getOwnedById(
        request.guestSessionId!,
        parsed.data.id,
      )
      if (!complaint) {
        throw new AppError(404, 'NOT_FOUND', 'Complaint record not found.')
      }
      return { complaint }
    },
  )

  app.get(
    '/api/v1/complaints/:id/history',
    { preHandler: requireGuestSession },
    async (request) => {
      const parsed = uuidParamSchema.safeParse(request.params)
      if (!parsed.success) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid complaint ID.')
      }
      const complaint = await repo.getOwnedById(
        request.guestSessionId!,
        parsed.data.id,
      )
      if (!complaint) {
        throw new AppError(404, 'NOT_FOUND', 'Complaint record not found.')
      }
      return { history: complaint.statusHistory }
    },
  )

  app.post(
    '/api/v1/complaints/:id/evidence',
    { preHandler: requireGuestSession },
    async (request, reply) => {
      const parsed = uuidParamSchema.safeParse(request.params)
      if (!parsed.success) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid complaint ID.')
      }
      const file = await request.file()
      if (!file) {
        throw new AppError(400, 'VALIDATION_ERROR', 'No photo file uploaded.')
      }
      const buffer = await file.toBuffer()
      if (buffer.length === 0 || buffer.length > MAX_EVIDENCE_BYTES) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Evidence image must be between 1 byte and 5 MiB.',
        )
      }
      const detectedMime = detectImageMime(buffer)
      if (!detectedMime) {
        throw new AppError(
          415,
          'UNSUPPORTED_MEDIA',
          'Only JPEG, PNG, and WebP images are supported.',
        )
      }

      const evidenceId = crypto.randomUUID()
      const ext =
        detectedMime === 'image/jpeg'
          ? 'jpg'
          : detectedMime === 'image/png'
            ? 'png'
            : 'webp'
      const storageKey = `${evidenceId}.${ext}`
      await fs.mkdir(config.uploadDir, { recursive: true })
      const safePath = path.join(path.resolve(config.uploadDir), storageKey)
      await fs.writeFile(safePath, buffer)

      const metadata = await repo.saveEvidence(
        request.guestSessionId!,
        parsed.data.id,
        {
          id: evidenceId,
          originalName: path.basename(file.filename || storageKey),
          storageKey,
          mimeType: detectedMime,
          sizeBytes: buffer.length,
        },
      )

      return reply.status(201).send({ evidence: metadata })
    },
  )

  app.get(
    '/api/v1/complaints/:id/evidence/:evidenceId',
    { preHandler: requireGuestSession },
    async (request, reply) => {
      const params = request.params as { id?: string; evidenceId?: string }
      const idCheck = uuidParamSchema.safeParse({ id: params.id })
      const evCheck = uuidParamSchema.safeParse({ id: params.evidenceId })
      if (!idCheck.success || !evCheck.success) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid identifier.')
      }
      const row = await repo.getOwnedEvidence(
        request.guestSessionId!,
        idCheck.data.id,
        evCheck.data.id,
      )
      if (!row) {
        throw new AppError(404, 'NOT_FOUND', 'Evidence file not found.')
      }
      const safePath = path.join(
        path.resolve(config.uploadDir),
        path.basename(row.storage_key),
      )
      const data = await fs.readFile(safePath)
      return reply.type(row.mime_type).send(data)
    },
  )

  app.post(
    '/api/v1/complaints/recover',
    {
      preHandler: requireGuestSession,
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (request) => {
      const parsed = recoverComplaintSchema.safeParse(request.body)
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Valid reference ID and recovery code are required.',
        )
      }
      const recovered = await repo.recoverByCode(
        request.guestSessionId!,
        parsed.data.reference,
        parsed.data.recoveryCode,
      )
      if (!recovered) {
        throw new AppError(
          404,
          'RECOVERY_FAILED',
          'No complaint matched the supplied reference ID and recovery credential.',
        )
      }
      return { complaint: recovered }
    },
  )

  app.post(
    '/api/v1/complaints/:id/reopen',
    { preHandler: requireGuestSession },
    async (request) => {
      const idCheck = uuidParamSchema.safeParse(request.params)
      const bodyCheck = reopenComplaintSchema.safeParse(request.body)
      if (!idCheck.success || !bodyCheck.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Valid complaint ID and reopening reason are required.',
        )
      }
      const complaint = await repo.reopenOwned(
        request.guestSessionId!,
        idCheck.data.id,
        bodyCheck.data.reason,
      )
      return { complaint }
    },
  )

  app.delete(
    '/api/v1/complaints/:id',
    { preHandler: requireGuestSession },
    async (request) => {
      const idCheck = uuidParamSchema.safeParse(request.params)
      if (!idCheck.success) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid complaint ID.')
      }
      const result = await repo.deleteOwned(
        request.guestSessionId!,
        idCheck.data.id,
      )
      if (!result.deleted) {
        throw new AppError(404, 'NOT_FOUND', 'Complaint record not found.')
      }
      for (const key of result.evidenceStorageKeys) {
        const safePath = path.join(
          path.resolve(config.uploadDir),
          path.basename(key),
        )
        await fs.unlink(safePath).catch(() => undefined)
      }
      return { status: 'deleted', id: idCheck.data.id }
    },
  )
}
