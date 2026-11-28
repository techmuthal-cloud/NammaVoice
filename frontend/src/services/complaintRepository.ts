import type { ComplaintStatus } from '@/components/complaints/status'
import type { ComplaintDraft, ComplaintRecord } from '@/types/complaint'
import { apiFetch, ensureGuestSession } from './api/apiClient'
import { loadEvidenceFile } from './evidenceStorage'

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

const DEMO_ADMIN_TOKEN =
  (import.meta.env.VITE_DEMO_ADMIN_TOKEN as string | undefined) ??
  'nammavoice-demo-admin'

export class ApiComplaintRepository implements ComplaintRepository {
  async list(): Promise<ComplaintRecord[]> {
    await ensureGuestSession()
    const data = await apiFetch<{ complaints: ComplaintRecord[] }>(
      '/api/v1/complaints',
    )
    return data.complaints
  }

  async getById(id: string): Promise<ComplaintRecord | null> {
    await ensureGuestSession()
    try {
      const data = await apiFetch<{ complaint: ComplaintRecord }>(
        `/api/v1/complaints/${encodeURIComponent(id)}`,
      )
      return data.complaint
    } catch {
      return null
    }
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

    await ensureGuestSession()
    const payload = {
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
    }

    const res = await apiFetch<{ complaint: ComplaintRecord }>(
      '/api/v1/complaints',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': draft.id,
        },
        body: JSON.stringify(payload),
      },
    )

    if (draft.evidence?.id) {
      const file = await loadEvidenceFile(draft.evidence.id)
      if (file) {
        const form = new FormData()
        form.append('file', file)
        try {
          await fetch(
            `/api/v1/complaints/${encodeURIComponent(res.complaint.id)}/evidence`,
            {
              method: 'POST',
              credentials: 'include',
              body: form,
            },
          )
        } catch {
          // Evidence upload failure does not roll back the created complaint
        }
      }
    }

    return res.complaint
  }

  async updateStatus(
    id: string,
    status: ComplaintStatus,
    detail?: string,
  ): Promise<ComplaintRecord> {
    await apiFetch(
      `/api/v1/admin/complaints/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-demo-admin-token': DEMO_ADMIN_TOKEN,
        },
        body: JSON.stringify({ status, detail }),
      },
      false,
    )
    const updated = await this.getById(id)
    if (!updated) {
      throw new Error('Complaint updated but could not be reloaded.')
    }
    return updated
  }
}

export const complaintRepository: ComplaintRepository =
  new ApiComplaintRepository()
