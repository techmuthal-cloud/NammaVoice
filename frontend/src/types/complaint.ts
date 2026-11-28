import type {
  ComplaintStatus,
  SubmissionMode,
} from '@/components/complaints/status'
import type { Locale } from '@/i18n/messages'

export const complaintCategories = [
  'roads',
  'garbage',
  'water',
  'drainage',
  'electricity',
  'streetlights',
  'transport',
  'facilities',
  'environment',
  'other',
] as const

export type ComplaintCategory = (typeof complaintCategories)[number]

export const urgencyLevels = ['low', 'medium', 'high', 'emergency'] as const
export type UrgencyLevel = (typeof urgencyLevels)[number]

export interface LocationDraft {
  mode: 'gps' | 'manual' | 'unavailable'
  latitude?: number
  longitude?: number
  accuracy?: number
  address: string
  landmark: string
  confirmed: boolean
}

export interface EvidenceMetadata {
  id: string
  name: string
  type: string
  size: number
  createdAt: string
}

export interface ComplaintDraft {
  id: string
  category: ComplaintCategory | null
  categoryConfidence: 'high' | 'medium' | 'low'
  title: string
  description: string
  originalTranscript: string
  preferredLanguage: Locale
  detectedLanguageLabel: string
  reportedDuration: string
  urgency: UrgencyLevel
  landmark: string
  location: LocationDraft
  missingInfo: Array<'issue' | 'landmark' | 'location'>
  evidence: EvidenceMetadata | null
  updatedAt: string
}

export interface ConversationMessage {
  id: string
  role: 'citizen' | 'assistant' | 'system' | 'conversationError'
  text: string
  lang: Locale
  timestamp: string
}

export interface StatusHistoryEntry {
  id: string
  status: ComplaintStatus
  timestamp: string
  detail?: string
}

export interface ComplaintRecord {
  id: string
  reference: string
  draftId: string
  category: ComplaintCategory
  title: string
  description: string
  originalTranscript: string
  preferredLanguage: Locale
  reportedDuration: string
  urgency: UrgencyLevel
  location: LocationDraft
  evidence: EvidenceMetadata | null
  status: ComplaintStatus
  submissionMode: SubmissionMode
  statusHistory: StatusHistoryEntry[]
  createdAt: string
  updatedAt: string
}
