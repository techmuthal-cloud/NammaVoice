import type { ComplaintStatus } from '@/components/complaints/status'
import type {
  ComplaintDraft,
  ComplaintRecord,
  EvidenceMetadata,
} from '@/types/complaint'
import { apiFetch, ApiRequestError, ensureGuestSession } from './api/apiClient'
import { loadEvidenceFile } from './evidenceStorage'

export class EvidenceUploadError extends Error {
  readonly complaintId: string
  readonly evidenceId: string
  readonly status?: number

  constructor(
    complaintId: string,
    evidenceId: string,
    message: string,
    status?: number,
  ) {
    super(message)
    this.name = 'EvidenceUploadError'
    this.complaintId = complaintId
    this.evidenceId = evidenceId
    this.status = status
  }
}

export interface ComplaintRepository {
  list(): Promise<ComplaintRecord[]>
  getById(id: string): Promise<ComplaintRecord | null>
  createFromDraft(draft: ComplaintDraft): Promise<ComplaintRecord>
  uploadEvidence(
    complaintId: string,
    evidenceId: string,
  ): Promise<EvidenceMetadata | null>
  recoverByCode(
    reference: string,
    recoveryCode: string,
  ): Promise<ComplaintRecord>
  reopen(id: string, reason: string): Promise<ComplaintRecord>
  deleteOwned(id: string): Promise<void>
  updateStatus(
    id: string,
    status: ComplaintStatus,
    detail?: string,
  ): Promise<ComplaintRecord>
}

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
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 404) {
        return null
      }
      throw err
    }
  }

  async uploadEvidence(
    complaintId: string,
    evidenceId: string,
  ): Promise<EvidenceMetadata | null> {
    const file = await loadEvidenceFile(evidenceId)
    if (!file) return null

    const form = new FormData()
    form.append('file', file)

    let res: Response
    try {
      res = await fetch(
        `/api/v1/complaints/${encodeURIComponent(complaintId)}/evidence`,
        {
          method: 'POST',
          credentials: 'include',
          body: form,
        },
      )
    } catch (err) {
      throw new EvidenceUploadError(
        complaintId,
        evidenceId,
        err instanceof Error
          ? err.message
          : 'Network error while uploading photo evidence.',
      )
    }

    if (!res.ok) {
      let message = `Photo upload failed (${res.status}).`
      try {
        const parsed = (await res.json()) as { error?: { message?: string } }
        if (parsed.error?.message) message = parsed.error.message
      } catch {
        // keep default message
      }
      throw new EvidenceUploadError(
        complaintId,
        evidenceId,
        message,
        res.status,
      )
    }

    try {
      const parsed = (await res.json()) as { evidence?: EvidenceMetadata }
      return parsed.evidence ?? null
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

    const res = await apiFetch<{
      complaint: ComplaintRecord
      recoveryCode?: string
    }>('/api/v1/complaints', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': draft.id,
      },
      body: JSON.stringify(payload),
    })

    if (res.recoveryCode && typeof window !== 'undefined') {
      window.sessionStorage.setItem(
        `nv_recovery_${res.complaint.id}`,
        res.recoveryCode,
      )
    }

    if (draft.evidence?.id) {
      const uploaded = await this.uploadEvidence(
        res.complaint.id,
        draft.evidence.id,
      )
      if (uploaded) {
        return {
          ...res.complaint,
          evidence: uploaded,
          ...(res.recoveryCode ? { recoveryCode: res.recoveryCode } : {}),
        }
      }
    }

    return {
      ...res.complaint,
      ...(res.recoveryCode ? { recoveryCode: res.recoveryCode } : {}),
    }
  }

  async recoverByCode(
    reference: string,
    recoveryCode: string,
  ): Promise<ComplaintRecord> {
    await ensureGuestSession()
    const data = await apiFetch<{ complaint: ComplaintRecord }>(
      '/api/v1/complaints/recover',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reference, recoveryCode }),
      },
    )
    return data.complaint
  }

  async reopen(id: string, reason: string): Promise<ComplaintRecord> {
    await ensureGuestSession()
    const data = await apiFetch<{ complaint: ComplaintRecord }>(
      `/api/v1/complaints/${encodeURIComponent(id)}/reopen`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      },
    )
    return data.complaint
  }

  async deleteOwned(id: string): Promise<void> {
    await ensureGuestSession()
    await apiFetch(`/api/v1/complaints/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  }

  async updateStatus(
    id: string,
    status: ComplaintStatus,
    detail?: string,
    adminToken?: string,
  ): Promise<ComplaintRecord> {
    if (!adminToken) {
      throw new Error('Demonstration admin token is required.')
    }
    await apiFetch(
      `/api/v1/admin/complaints/${encodeURIComponent(id)}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-demo-admin-token': adminToken,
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
