import { create } from 'zustand'
import type { ComplaintStatus } from '@/components/complaints/status'
import { complaintRepository } from '@/services/complaintRepository'
import type { ComplaintDraft, ComplaintRecord } from '@/types/complaint'

interface ComplaintsState {
  complaints: ComplaintRecord[]
  loading: boolean
  submitting: boolean
  error: string | null
  loadComplaints: () => Promise<void>
  submitDraft: (draft: ComplaintDraft) => Promise<ComplaintRecord>
  updateComplaintStatus: (
    id: string,
    status: ComplaintStatus,
    detail?: string,
  ) => Promise<ComplaintRecord>
}

export const useComplaintsStore = create<ComplaintsState>((set, get) => ({
  complaints: [],
  loading: false,
  submitting: false,
  error: null,
  loadComplaints: async () => {
    set({ loading: true, error: null })
    try {
      const records = await complaintRepository.list()
      set({ complaints: records, loading: false })
    } catch (err) {
      set({
        loading: false,
        error:
          err instanceof Error
            ? err.message
            : 'Could not load complaint records.',
      })
    }
  },
  submitDraft: async (draft) => {
    if (get().submitting) {
      const existing = await complaintRepository.getById(draft.id)
      if (existing) return existing
      throw new Error('Submission is already in progress.')
    }
    set({ submitting: true, error: null })
    try {
      const created = await complaintRepository.createFromDraft(draft)
      const records = await complaintRepository.list()
      set({ complaints: records, submitting: false })
      return created
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not create complaint.'
      set({ submitting: false, error: message })
      throw err
    }
  },
  updateComplaintStatus: async (id, status, detail) => {
    set({ error: null })
    try {
      const updated = await complaintRepository.updateStatus(id, status, detail)
      const records = await complaintRepository.list()
      set({ complaints: records })
      return updated
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not update status.'
      set({ error: message })
      throw err
    }
  },
}))
