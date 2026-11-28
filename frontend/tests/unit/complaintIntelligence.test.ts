// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from 'vitest'
import { processComplaintText } from '@/services/complaintClassifier'
import { LocalComplaintRepository } from '@/services/complaintRepository'
import { advanceConversation } from '@/services/conversationEngine'
import { createEmptyDraft } from '@/store/useDraftStore'

describe('complaintClassifier', () => {
  it('classifies English and mixed-language pothole complaints and extracts landmark and duration', () => {
    const draft = createEmptyDraft('en-IN')
    const updated = processComplaintText(
      'There is a huge pothole on the road near Government School for 3 days',
      draft,
      'en-IN',
    )
    expect(updated.category).toBe('roads')
    expect(updated.categoryConfidence).toBe('high')
    expect(updated.landmark).toContain('Government School')
    expect(updated.reportedDuration).toContain('3 days')
    expect(updated.urgency).toBe('high')
  })

  it('recognizes Kannada garbage terms', () => {
    const draft = createEmptyDraft('kn-IN')
    const updated = processComplaintText('ಇಲ್ಲಿ ಕಸ ತುಂಬಿದೆ', draft, 'kn-IN')
    expect(updated.category).toBe('garbage')
  })

  it('flags emergency terms', () => {
    const draft = createEmptyDraft('en-IN')
    const updated = processComplaintText(
      'There is a live wire spark and electric shock hazard near the bus stop',
      draft,
      'en-IN',
    )
    expect(updated.urgency).toBe('emergency')
  })
})

describe('conversationEngine', () => {
  it('asks for a landmark when missing, then moves to ready_for_location', () => {
    const initial = createEmptyDraft('en-IN')
    const turn1 = advanceConversation(
      'There is a big pothole on the road',
      initial,
      'ask_issue',
      'en-IN',
    )
    expect(turn1.nextStep).toBe('ask_landmark')
    expect(turn1.assistantReply.toLowerCase()).toContain('landmark')

    const turn2 = advanceConversation(
      'Near the government school',
      turn1.draft,
      turn1.nextStep,
      'en-IN',
    )
    expect(turn2.nextStep).toBe('ready_for_location')
    expect(turn2.draft.landmark).toContain('government school')
  })

  it('returns emergency guidance for immediate danger', () => {
    const initial = createEmptyDraft('en-IN')
    const turn = advanceConversation(
      'There is a fire and gas leak near the market',
      initial,
      'ask_issue',
      'en-IN',
    )
    expect(turn.isEmergency).toBe(true)
    expect(turn.nextStep).toBe('emergency_notice')
    expect(turn.assistantReply).toContain('112')
  })
})

describe('LocalComplaintRepository', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('creates an internal record, prevents duplicate draft submission, and records status history', async () => {
    const repo = new LocalComplaintRepository()
    const draft = {
      ...createEmptyDraft('en-IN'),
      category: 'roads' as const,
      title: 'Deep pothole',
      description: 'Deep pothole near school',
      originalTranscript: 'Deep pothole near school',
      landmark: 'Government School',
      location: {
        mode: 'manual' as const,
        address: 'Main Road',
        landmark: 'Government School',
        confirmed: true,
      },
    }

    const first = await repo.createFromDraft(draft)
    const duplicate = await repo.createFromDraft(draft)
    expect(first.id).toBe(duplicate.id)
    expect(first.submissionMode).toBe('internal')
    expect(first.reference).toMatch(/^NV-/)

    const updated = await repo.updateStatus(first.id, 'inProgress')
    expect(updated.status).toBe('inProgress')
    expect(updated.statusHistory).toHaveLength(3)
  })
})
