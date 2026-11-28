export const locales = ['en-IN', 'kn-IN', 'hi-IN'] as const
export type Locale = (typeof locales)[number]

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

export const complaintStatuses = [
  'created',
  'confirmed',
  'tracking',
  'submitted',
  'acknowledged',
  'inProgress',
  'resolved',
] as const

export type ComplaintStatus = (typeof complaintStatuses)[number]

export const submissionModes = ['internal', 'assisted', 'official'] as const
export type SubmissionMode = (typeof submissionModes)[number]

export type LocationMode = 'gps' | 'manual' | 'unavailable'

export interface LocationPayload {
  mode: LocationMode
  latitude?: number
  longitude?: number
  accuracy?: number
  address: string
  landmark: string
  city?: string
  district?: string
  state?: string
  confirmed: boolean
}

export interface EvidenceMetadata {
  id: string
  name: string
  type: string
  size: number
  createdAt: string
}

export interface StatusHistoryEntry {
  id: string
  status: ComplaintStatus
  timestamp: string
  detail?: string
  actorType?: 'citizen' | 'system' | 'demo_admin'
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
  location: LocationPayload
  evidence: EvidenceMetadata | null
  status: ComplaintStatus
  submissionMode: SubmissionMode
  statusHistory: StatusHistoryEntry[]
  createdAt: string
  updatedAt: string
}

export interface CreateComplaintRequest {
  draftId: string
  category: ComplaintCategory
  title: string
  description: string
  originalTranscript?: string
  preferredLanguage: Locale
  reportedDuration?: string
  urgency: UrgencyLevel
  location: LocationPayload
}

export interface AuthorityRecord {
  id: string
  name: string
  department: string
  categoryId: ComplaintCategory
  city: string | null
  state: string | null
  portalUrl: string | null
  verificationStatus: 'verified_portal' | 'candidate_unverified'
  notes: string | null
}

export interface RoutingResolution {
  category: ComplaintCategory
  submissionMode: SubmissionMode
  verified: boolean
  authority: AuthorityRecord | null
  reason: string
}

export interface AdminAnalytics {
  totalComplaints: number
  openComplaints: number
  resolvedComplaints: number
  byCategory: Record<string, number>
  byStatus: Record<string, number>
}

export interface ApiErrorResponse {
  error: {
    code: string
    message: string
    details?: unknown
  }
}
