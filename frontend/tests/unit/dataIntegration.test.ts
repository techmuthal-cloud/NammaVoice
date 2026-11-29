// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiRequestError } from '@/services/api/apiClient'
import {
  ApiComplaintRepository,
  EvidenceUploadError,
} from '@/services/complaintRepository'
import * as evidenceStorage from '@/services/evidenceStorage'
import { createEmptyDraft } from '@/store/useDraftStore'

describe('Data Integration Regression: ComplaintRepository getById & Evidence Upload', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('distinguishes 404 from network, authorization, and server errors in getById()', async () => {
    const repo = new ApiComplaintRepository()

    // 1. 404 -> returns null
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (url === '/api/v1/session') {
          return Promise.resolve(new Response('{}', { status: 200 }))
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({
              error: { code: 'NOT_FOUND', message: 'Missing' },
            }),
            { status: 404, headers: { 'Content-Type': 'application/json' } },
          ),
        )
      }),
    )
    expect(await repo.getById('missing-id')).toBeNull()

    // 2. 403 authorization error -> throws ApiRequestError
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (url === '/api/v1/session') {
          return Promise.resolve(new Response('{}', { status: 200 }))
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({
              error: { code: 'FORBIDDEN', message: 'Forbidden' },
            }),
            { status: 403, headers: { 'Content-Type': 'application/json' } },
          ),
        )
      }),
    )
    await expect(repo.getById('forbidden-id')).rejects.toBeInstanceOf(
      ApiRequestError,
    )

    // 3. 500 server error -> throws ApiRequestError
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (url === '/api/v1/session') {
          return Promise.resolve(new Response('{}', { status: 200 }))
        }
        return Promise.resolve(
          new Response(
            JSON.stringify({
              error: { code: 'SERVER_ERROR', message: 'Down' },
            }),
            { status: 500, headers: { 'Content-Type': 'application/json' } },
          ),
        )
      }),
    )
    await expect(repo.getById('err-id')).rejects.toBeInstanceOf(ApiRequestError)

    // 4. Network error -> throws TypeError
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (url === '/api/v1/session') {
          return Promise.resolve(new Response('{}', { status: 200 }))
        }
        return Promise.reject(new TypeError('Failed to fetch'))
      }),
    )
    await expect(repo.getById('net-id')).rejects.toThrow('Failed to fetch')
  })

  it('throws EvidenceUploadError on upload failure and retries without creating duplicate complaint', async () => {
    const repo = new ApiComplaintRepository()
    const file = new File(['pngbytes'], 'pothole.png', { type: 'image/png' })
    const saved = {
      id: 'ev-123',
      name: 'pothole.png',
      type: 'image/png',
      mimeType: 'image/png',
      size: file.size,
      createdAt: '2026-06-15T10:00:00.000Z',
    }
    vi.spyOn(evidenceStorage, 'loadEvidenceFile').mockResolvedValue(file)

    const draft = createEmptyDraft('en-IN')
    draft.category = 'roads'
    draft.title = 'Pothole near school'
    draft.description = 'Large pothole near Government School'
    draft.location = {
      mode: 'manual',
      address: '4th Cross',
      landmark: 'Government School',
      confirmed: true,
    }
    draft.evidence = saved

    const createdRecord = {
      id: 'cmp-123',
      reference: 'NV-2026-0001',
      category: 'roads',
      title: draft.title,
      description: draft.description,
      originalTranscript: '',
      preferredLanguage: 'en-IN',
      reportedDuration: '',
      urgency: 'medium',
      location: draft.location,
      evidence: null,
      status: 'created',
      submissionMode: 'internal',
      createdAt: '2026-06-15T10:00:00.000Z',
      updatedAt: '2026-06-15T10:00:00.000Z',
      statusHistory: [],
    }

    let createCalls = 0
    let uploadCalls = 0
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (url === '/api/v1/session') {
          return Promise.resolve(new Response('{}', { status: 200 }))
        }
        if (url === '/api/v1/complaints') {
          createCalls += 1
          return Promise.resolve(
            new Response(JSON.stringify({ complaint: createdRecord }), {
              status: 201,
              headers: { 'Content-Type': 'application/json' },
            }),
          )
        }
        if (url === '/api/v1/complaints/cmp-123/evidence') {
          uploadCalls += 1
          if (uploadCalls === 1) {
            return Promise.resolve(
              new Response(
                JSON.stringify({ error: { message: 'Storage unavailable' } }),
                {
                  status: 503,
                  headers: { 'Content-Type': 'application/json' },
                },
              ),
            )
          }
          return Promise.resolve(
            new Response(JSON.stringify({ evidence: saved }), {
              status: 201,
              headers: { 'Content-Type': 'application/json' },
            }),
          )
        }
        return Promise.resolve(new Response('{}', { status: 404 }))
      }),
    )

    await expect(repo.createFromDraft(draft)).rejects.toBeInstanceOf(
      EvidenceUploadError,
    )
    expect(createCalls).toBe(1)
    expect(uploadCalls).toBe(1)

    // Retry only the evidence upload — zero duplicate POST /api/v1/complaints calls
    const retried = await repo.uploadEvidence('cmp-123', saved.id)
    expect(retried?.id).toBe(saved.id)
    expect(createCalls).toBe(1)
    expect(uploadCalls).toBe(2)
  })
})
