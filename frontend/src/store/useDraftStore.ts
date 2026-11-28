import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Locale } from '@/i18n/messages'
import {
  advanceConversation,
  type ConversationStep,
} from '@/services/conversationEngine'
import type {
  ComplaintCategory,
  ComplaintDraft,
  ConversationMessage,
  EvidenceMetadata,
  LocationDraft,
  UrgencyLevel,
} from '@/types/complaint'

function createId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function createEmptyDraft(locale: Locale = 'en-IN'): ComplaintDraft {
  return {
    id: createId(),
    category: null,
    categoryConfidence: 'low',
    title: '',
    description: '',
    originalTranscript: '',
    preferredLanguage: locale,
    detectedLanguageLabel: '',
    reportedDuration: '',
    urgency: 'medium',
    landmark: '',
    location: {
      mode: 'unavailable',
      address: '',
      landmark: '',
      confirmed: false,
    },
    missingInfo: ['issue', 'landmark', 'location'],
    evidence: null,
    updatedAt: new Date().toISOString(),
  }
}

interface DraftState {
  draft: ComplaintDraft
  conversation: ConversationMessage[]
  conversationStep: ConversationStep
  isEmergency: boolean
  submitTurn: (
    text: string,
    locale: Locale,
  ) => { assistantReply: string; isEmergency: boolean }
  updateDraftFields: (
    patch: Partial<
      Pick<
        ComplaintDraft,
        | 'category'
        | 'title'
        | 'description'
        | 'reportedDuration'
        | 'urgency'
        | 'landmark'
      >
    >,
  ) => void
  setCategory: (category: ComplaintCategory) => void
  setUrgency: (urgency: UrgencyLevel) => void
  updateLocation: (patch: Partial<LocationDraft>) => void
  confirmLocation: () => void
  setEvidence: (evidence: EvidenceMetadata | null) => void
  resetDraft: (locale?: Locale) => void
}

export const useDraftStore = create<DraftState>()(
  persist(
    (set, get) => ({
      draft: createEmptyDraft('en-IN'),
      conversation: [],
      conversationStep: 'ask_issue',
      isEmergency: false,
      submitTurn: (text, locale) => {
        const trimmed = text.trim()
        const now = new Date().toISOString()
        const citizenMsg: ConversationMessage = {
          id: createId(),
          role: 'citizen',
          text: trimmed,
          lang: locale,
          timestamp: now,
        }
        const result = advanceConversation(
          trimmed,
          get().draft,
          get().conversationStep,
          locale,
        )
        const assistantMsg: ConversationMessage = {
          id: createId(),
          role: result.isEmergency ? 'system' : 'assistant',
          text: result.assistantReply,
          lang: locale,
          timestamp: new Date().toISOString(),
        }
        set((state) => ({
          draft: result.draft,
          conversationStep: result.nextStep,
          isEmergency: result.isEmergency,
          conversation: [...state.conversation, citizenMsg, assistantMsg],
        }))
        return {
          assistantReply: result.assistantReply,
          isEmergency: result.isEmergency,
        }
      },
      updateDraftFields: (patch) =>
        set((state) => ({
          draft: {
            ...state.draft,
            ...patch,
            location:
              patch.landmark !== undefined
                ? { ...state.draft.location, landmark: patch.landmark }
                : state.draft.location,
            updatedAt: new Date().toISOString(),
          },
        })),
      setCategory: (category) =>
        set((state) => ({
          draft: {
            ...state.draft,
            category,
            categoryConfidence: 'high',
            updatedAt: new Date().toISOString(),
          },
        })),
      setUrgency: (urgency) =>
        set((state) => ({
          draft: {
            ...state.draft,
            urgency,
            updatedAt: new Date().toISOString(),
          },
        })),
      updateLocation: (patch) =>
        set((state) => {
          const nextLocation: LocationDraft = {
            ...state.draft.location,
            ...patch,
          }
          return {
            draft: {
              ...state.draft,
              landmark:
                patch.landmark !== undefined
                  ? patch.landmark
                  : state.draft.landmark,
              location: nextLocation,
              updatedAt: new Date().toISOString(),
            },
          }
        }),
      confirmLocation: () =>
        set((state) => ({
          draft: {
            ...state.draft,
            location: {
              ...state.draft.location,
              confirmed: true,
            },
            missingInfo: state.draft.missingInfo.filter(
              (m) => m !== 'location',
            ),
            updatedAt: new Date().toISOString(),
          },
        })),
      setEvidence: (evidence) =>
        set((state) => ({
          draft: {
            ...state.draft,
            evidence,
            updatedAt: new Date().toISOString(),
          },
        })),
      resetDraft: (locale = 'en-IN') =>
        set({
          draft: createEmptyDraft(locale),
          conversation: [],
          conversationStep: 'ask_issue',
          isEmergency: false,
        }),
    }),
    {
      name: 'nammavoice:draft:v1',
    },
  ),
)
