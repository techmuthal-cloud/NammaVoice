import type { ComplaintStatus } from '@/components/complaints/status'
import type { ComplaintDraft, ComplaintRecord } from '@/types/complaint'

export interface ComplaintRepository {
  list(): Promise<ComplaintRecord[]>
  getById(id: string): Promise<ComplaintRecord | null>
  createFromDraft(draft: ComplaintDraft): Promise<ComplaintRecord>
  updateStatus(
    id: string,
    status: ComplaintStatus,
    detail?: string,
  ): Promise<ComplaintRecord>
}

const STORAGE_KEY = 'nammavoice:complaints:v1'

function readRecords(): ComplaintRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as ComplaintRecord[]) : []
  } catch {
    return []
  }
}

function writeRecords(records: ComplaintRecord[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records))
}

function generateReference(existingCount: number): string {
  const year = new Date().getFullYear()
  const seq = String(existingCount + 1).padStart(4, '0')
  const suffix = Math.random().toString(36).slice(2, 5).toUpperCase()
  return `NV-${year}-${seq}-${suffix}`
}

export class LocalComplaintRepository implements ComplaintRepository {
  async list(): Promise<ComplaintRecord[]> {
    return readRecords().sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
  }

  async getById(id: string): Promise<ComplaintRecord | null> {
    const records = readRecords()
    return records.find((r) => r.id === id || r.reference === id) ?? null
  }

  async createFromDraft(draft: ComplaintDraft): Promise<ComplaintRecord> {
    if (!draft.category || !draft.title.trim() || !draft.description.trim()) {
      throw new Error(
        'Complaint category, title, and description are required.',
      )
    }
    if (!draft.location.confirmed) {
      throw new Error('Location must be confirmed before creating a record.')
    }

    const records = readRecords()
    const duplicate = records.find((r) => r.draftId === draft.id)
    if (duplicate) {
      return duplicate
    }

    const now = new Date().toISOString()
    const id =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `nv-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

    const record: ComplaintRecord = {
      id,
      reference: generateReference(records.length),
      draftId: draft.id,
      category: draft.category,
      title: draft.title.trim(),
      description: draft.description.trim(),
      originalTranscript: draft.originalTranscript.trim(),
      preferredLanguage: draft.preferredLanguage,
      reportedDuration: draft.reportedDuration.trim(),
      urgency: draft.urgency,
      location: {
        ...draft.location,
        landmark: draft.location.landmark.trim() || draft.landmark.trim(),
      },
      evidence: draft.evidence,
      status: 'tracking',
      submissionMode: 'internal',
      statusHistory: [
        {
          id: `${id}-created`,
          status: 'created',
          timestamp: now,
          detail: 'Draft confirmed by citizen.',
        },
        {
          id: `${id}-tracking`,
          status: 'tracking',
          timestamp: now,
          detail:
            'Stored locally as an internal NammaVoice tracking record. Not automatically submitted to a government portal.',
        },
      ],
      createdAt: now,
      updatedAt: now,
    }

    writeRecords([record, ...records])
    return record
  }

  async updateStatus(
    id: string,
    status: ComplaintStatus,
    detail?: string,
  ): Promise<ComplaintRecord> {
    const records = readRecords()
    const index = records.findIndex((r) => r.id === id)
    const existing = records[index]
    if (index === -1 || !existing) {
      throw new Error('Complaint record not found.')
    }
    const now = new Date().toISOString()
    const updated: ComplaintRecord = {
      ...existing,
      status,
      updatedAt: now,
      statusHistory: [
        ...existing.statusHistory,
        {
          id: `${existing.id}-${Date.now()}`,
          status,
          timestamp: now,
          detail: detail?.trim() || 'Updated in demonstration admin view.',
        },
      ],
    }
    const next = [...records]
    next[index] = updated
    writeRecords(next)
    return updated
  }
}

export const complaintRepository: ComplaintRepository =
  new LocalComplaintRepository()
