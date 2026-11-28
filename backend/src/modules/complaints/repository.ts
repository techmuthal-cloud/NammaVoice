import crypto from 'node:crypto'
import type {
  ComplaintCategory,
  ComplaintRecord,
  ComplaintStatus,
  CreateComplaintRequest,
  EvidenceMetadata,
  Locale,
  StatusHistoryEntry,
  SubmissionMode,
  UrgencyLevel,
} from '@nammavoice/shared-types'
import type { Database, QueryExecutor } from '../../database/client.js'
import { AppError } from '../../utils/errors.js'

interface ComplaintRow {
  id: string
  reference_id: string
  draft_id: string
  session_id: string
  idempotency_key: string
  payload_hash: string
  category_id: ComplaintCategory
  title: string
  description: string
  original_transcript: string
  language: Locale
  urgency: UrgencyLevel
  status: ComplaintStatus
  submission_mode: SubmissionMode
  reported_duration: string
  created_at: string | Date
  updated_at: string | Date
  loc_mode: 'gps' | 'manual' | 'unavailable'
  latitude: number | null
  longitude: number | null
  accuracy_meters: number | null
  address: string
  landmark: string
  city: string | null
  district: string | null
  state: string | null
  postal_code: string | null
  ward: string | null
  jurisdiction_status: 'confirmed' | 'candidate' | 'unknown' | null
}

interface HistoryRow {
  id: string
  status: ComplaintStatus
  detail: string | null
  actor_type: 'citizen' | 'system' | 'demo_admin'
  created_at: string | Date
}

interface EvidenceRow {
  id: string
  original_name: string
  storage_key: string
  mime_type: string
  size_bytes: number
  created_at: string | Date
}

function toIso(value: string | Date): string {
  return value instanceof Date
    ? value.toISOString()
    : new Date(value).toISOString()
}

function computePayloadHash(payload: CreateComplaintRequest): string {
  const canonical = JSON.stringify({
    category: payload.category,
    title: payload.title,
    description: payload.description,
    originalTranscript: payload.originalTranscript ?? '',
    preferredLanguage: payload.preferredLanguage,
    reportedDuration: payload.reportedDuration ?? '',
    urgency: payload.urgency,
    location: payload.location,
  })
  return crypto.createHash('sha256').update(canonical).digest('hex')
}

function generateReferenceId(): string {
  const year = new Date().getUTCFullYear()
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase()
  return `NV-${year}-${rand}`
}

async function hydrateRecord(
  executor: QueryExecutor,
  row: ComplaintRow,
): Promise<ComplaintRecord> {
  const historyRes = await executor.query<HistoryRow>(
    `SELECT id, status, detail, actor_type, created_at
     FROM complaint_status_history
     WHERE complaint_id = $1
     ORDER BY created_at ASC`,
    [row.id],
  )
  const evRes = await executor.query<EvidenceRow>(
    `SELECT id, original_name, storage_key, mime_type, size_bytes, created_at
     FROM complaint_evidence
     WHERE complaint_id = $1
     ORDER BY created_at DESC
     LIMIT 1`,
    [row.id],
  )
  const ev = evRes.rows[0]
  const evidence: EvidenceMetadata | null = ev
    ? {
        id: ev.id,
        name: ev.original_name,
        type: ev.mime_type,
        size: ev.size_bytes,
        createdAt: toIso(ev.created_at),
      }
    : null

  const statusHistory: StatusHistoryEntry[] = historyRes.rows.map((h) => ({
    id: h.id,
    status: h.status,
    timestamp: toIso(h.created_at),
    detail: h.detail ?? undefined,
    actorType: h.actor_type,
  }))

  return {
    id: row.id,
    reference: row.reference_id,
    draftId: row.idempotency_key,
    category: row.category_id,
    title: row.title,
    description: row.description,
    originalTranscript: row.original_transcript,
    preferredLanguage: row.language,
    reportedDuration: row.reported_duration,
    urgency: row.urgency,
    location: {
      mode: row.loc_mode,
      latitude: row.latitude ?? undefined,
      longitude: row.longitude ?? undefined,
      accuracy: row.accuracy_meters ?? undefined,
      address: row.address,
      landmark: row.landmark,
      city: row.city ?? undefined,
      district: row.district ?? undefined,
      state: row.state ?? undefined,
      postalCode: row.postal_code ?? undefined,
      ward: row.ward ?? undefined,
      jurisdictionStatus: row.jurisdiction_status ?? 'unknown',
      confirmed: true,
    },
    evidence,
    status: row.status,
    submissionMode: row.submission_mode,
    statusHistory,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  }
}

export class ComplaintRepository {
  constructor(private readonly db: Database) {}

  async create(
    sessionId: string,
    idempotencyKey: string,
    payload: CreateComplaintRequest,
  ): Promise<{ record: ComplaintRecord; created: boolean }> {
    const payloadHash = computePayloadHash(payload)

    return this.db.transaction(async (tx) => {
      const existingRes = await tx.query<ComplaintRow>(
        `SELECT c.*, c.idempotency_key AS draft_id,
                l.mode AS loc_mode, l.latitude, l.longitude, l.accuracy_meters,
                l.address, l.landmark, l.city, l.district, l.state,
                l.postal_code, l.ward, l.jurisdiction_status
         FROM complaints c
         JOIN complaint_locations l ON l.complaint_id = c.id
         WHERE c.session_id = $1 AND c.idempotency_key = $2`,
        [sessionId, idempotencyKey],
      )
      const existing = existingRes.rows[0]
      if (existing) {
        if (existing.payload_hash !== payloadHash) {
          throw new AppError(
            409,
            'IDEMPOTENCY_CONFLICT',
            'Idempotency key was already used with a different complaint payload.',
          )
        }
        return { record: await hydrateRecord(tx, existing), created: false }
      }

      const id = crypto.randomUUID()
      const referenceId = generateReferenceId()
      const now = new Date().toISOString()

      await tx.query(
        `INSERT INTO complaints (
          id, reference_id, session_id, idempotency_key, payload_hash,
          category_id, title, description, original_transcript, language,
          urgency, status, submission_mode, reported_duration, created_at, updated_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'tracking','internal',$12,$13,$13)`,
        [
          id,
          referenceId,
          sessionId,
          idempotencyKey,
          payloadHash,
          payload.category,
          payload.title,
          payload.description,
          payload.originalTranscript ?? '',
          payload.preferredLanguage,
          payload.urgency,
          payload.reportedDuration ?? '',
          now,
        ],
      )

      await tx.query(
        `INSERT INTO complaint_locations (
          id, complaint_id, mode, latitude, longitude, accuracy_meters,
          address, landmark, city, district, state, postal_code, ward, jurisdiction_status
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [
          crypto.randomUUID(),
          id,
          payload.location.mode,
          payload.location.latitude ?? null,
          payload.location.longitude ?? null,
          payload.location.accuracy ?? null,
          payload.location.address,
          payload.location.landmark,
          payload.location.city ?? null,
          payload.location.district ?? null,
          payload.location.state ?? null,
          payload.location.postalCode ?? null,
          payload.location.ward ?? null,
          payload.location.jurisdictionStatus ?? 'unknown',
        ],
      )

      await tx.query(
        `INSERT INTO complaint_status_history (id, complaint_id, status, detail, actor_type, created_at)
         VALUES ($1,$2,'created','Draft confirmed by citizen.','citizen',$3),
                ($4,$2,'tracking','Stored as an internal NammaVoice tracking record. Not automatically submitted to a government portal.','system',$3)`,
        [crypto.randomUUID(), id, now, crypto.randomUUID()],
      )

      const insertedRes = await tx.query<ComplaintRow>(
        `SELECT c.*, c.idempotency_key AS draft_id,
                l.mode AS loc_mode, l.latitude, l.longitude, l.accuracy_meters,
                l.address, l.landmark, l.city, l.district, l.state,
                l.postal_code, l.ward, l.jurisdiction_status
         FROM complaints c
         JOIN complaint_locations l ON l.complaint_id = c.id
         WHERE c.id = $1`,
        [id],
      )
      const inserted = insertedRes.rows[0]
      if (!inserted) {
        throw new Error('Failed to load created complaint.')
      }
      return { record: await hydrateRecord(tx, inserted), created: true }
    })
  }

  async listForSession(
    sessionId: string,
    filters: {
      category?: ComplaintCategory
      status?: ComplaintStatus
      limit: number
      offset: number
    },
  ): Promise<ComplaintRecord[]> {
    const conditions = ['c.session_id = $1']
    const params: unknown[] = [sessionId]
    let idx = 2

    if (filters.category) {
      conditions.push(`c.category_id = $${idx}`)
      params.push(filters.category)
      idx += 1
    }
    if (filters.status) {
      conditions.push(`c.status = $${idx}`)
      params.push(filters.status)
      idx += 1
    }

    params.push(filters.limit, filters.offset)

    const res = await this.db.query<ComplaintRow>(
      `SELECT c.*, c.idempotency_key AS draft_id,
              l.mode AS loc_mode, l.latitude, l.longitude, l.accuracy_meters,
              l.address, l.landmark, l.city, l.district, l.state
       FROM complaints c
       JOIN complaint_locations l ON l.complaint_id = c.id
       WHERE ${conditions.join(' AND ')}
       ORDER BY c.created_at DESC
       LIMIT $${idx} OFFSET $${idx + 1}`,
      params,
    )

    return Promise.all(res.rows.map((row) => hydrateRecord(this.db, row)))
  }

  async getOwnedById(
    sessionId: string,
    complaintId: string,
  ): Promise<ComplaintRecord | null> {
    const res = await this.db.query<ComplaintRow>(
      `SELECT c.*, c.idempotency_key AS draft_id,
              l.mode AS loc_mode, l.latitude, l.longitude, l.accuracy_meters,
              l.address, l.landmark, l.city, l.district, l.state
       FROM complaints c
       JOIN complaint_locations l ON l.complaint_id = c.id
       WHERE c.id = $1 AND c.session_id = $2`,
      [complaintId, sessionId],
    )
    const row = res.rows[0]
    if (!row) return null
    return hydrateRecord(this.db, row)
  }

  async saveEvidence(
    sessionId: string,
    complaintId: string,
    meta: {
      id: string
      originalName: string
      storageKey: string
      mimeType: string
      sizeBytes: number
    },
  ): Promise<EvidenceMetadata> {
    const owned = await this.getOwnedById(sessionId, complaintId)
    if (!owned) {
      throw new AppError(404, 'NOT_FOUND', 'Complaint record not found.')
    }
    const now = new Date().toISOString()
    await this.db.query(
      `INSERT INTO complaint_evidence (id, complaint_id, session_id, original_name, storage_key, mime_type, size_bytes, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        meta.id,
        complaintId,
        sessionId,
        meta.originalName,
        meta.storageKey,
        meta.mimeType,
        meta.sizeBytes,
        now,
      ],
    )
    return {
      id: meta.id,
      name: meta.originalName,
      type: meta.mimeType,
      size: meta.sizeBytes,
      createdAt: now,
    }
  }

  async getOwnedEvidence(
    sessionId: string,
    complaintId: string,
    evidenceId: string,
  ): Promise<EvidenceRow | null> {
    const res = await this.db.query<EvidenceRow>(
      `SELECT id, original_name, storage_key, mime_type, size_bytes, created_at
       FROM complaint_evidence
       WHERE id = $1 AND complaint_id = $2 AND session_id = $3`,
      [evidenceId, complaintId, sessionId],
    )
    return res.rows[0] ?? null
  }
}
