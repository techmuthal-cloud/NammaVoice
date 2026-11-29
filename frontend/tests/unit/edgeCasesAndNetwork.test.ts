// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { validatePhoto } from '@/components/evidence/validation'
import { apiFetch, ApiRequestError } from '@/services/api/apiClient'
import { processComplaintText } from '@/services/complaintClassifier'
import { advanceConversation } from '@/services/conversationEngine'
import { createEmptyDraft } from '@/store/useDraftStore'

describe('Frontend 12-Check Hardening: Boundaries, Null/Empty, Clock Freeze, Seeded IDs & Network Mocks', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-06-15T10:00:00.000Z'))
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('freezes the clock for newly created drafts', () => {
    const draft = createEmptyDraft('en-IN')
    expect(draft.updatedAt).toBe('2026-06-15T10:00:00.000Z')
  })

  it('handles empty and whitespace-only inputs without throwing and asks for clarification', () => {
    const draft = createEmptyDraft('en-IN')
    const classified = processComplaintText('   ', draft, 'en-IN')
    expect(classified.description).toBe('')
    expect(classified.category).toBeNull()

    const turn = advanceConversation('   ', draft, 'ask_issue', 'en-IN')
    expect(turn.nextStep).toBe('ask_clarification')
    expect(turn.assistantReply.length).toBeGreaterThan(0)
  })

  it('validates photo boundary sizes and invalid MIME types', async () => {
    const invalidMime = new File(['abc'], 'bad.gif', { type: 'image/gif' })
    expect(await validatePhoto(invalidMime)).toBe('invalidType')

    const zeroByte = new File([], 'empty.png', { type: 'image/png' })
    expect(await validatePhoto(zeroByte)).toBe('invalidImage')

    const overMax = new File(
      [new Uint8Array(5 * 1024 * 1024 + 1)],
      'too-big.jpg',
      {
        type: 'image/jpeg',
      },
    )
    expect(await validatePhoto(overMax)).toBe('invalidSize')
  })

  it('mocks the network (fetch) to verify unhappy HTTP and offline error behavior', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError('Failed to fetch')),
    )
    await expect(apiFetch('/api/v1/complaints')).rejects.toThrow(
      'Failed to fetch',
    )

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: {
              code: 'BAD_REQUEST',
              message: 'Invalid complaint payload',
            },
          }),
          { status: 400, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    )

    await expect(apiFetch('/api/v1/complaints')).rejects.toBeInstanceOf(
      ApiRequestError,
    )
  })
})
