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
  'underReview',
  'assigned',
  'acknowledged',
  'inProgress',
  'resolved',
  'closed',
  'reopened',
  'rejected',
] as const

export type ComplaintStatus = (typeof complaintStatuses)[number]

export const operatorRoles = ['officer', 'moderator', 'admin'] as const
export type OperatorRole = (typeof operatorRoles)[number]

export interface OperatorProfile {
  id: string
  username: string
  displayName: string
  role: OperatorRole
  departmentId?: string | null
  jurisdictionCity?: string | null
  disabled: boolean
  isDemoOperator: true
}

export const submissionModes = ['internal', 'assisted', 'official'] as const
export type SubmissionMode = (typeof submissionModes)[number]

export type LocationMode = 'gps' | 'manual' | 'map' | 'unavailable'
export type JurisdictionStatus = 'confirmed' | 'candidate' | 'unknown'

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
  postalCode?: string
  ward?: string
  jurisdictionStatus?: JurisdictionStatus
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
  assignedDepartment?: string | null
  assignedOperatorId?: string | null
  serviceDeadlineAt?: string | null
  escalatedAt?: string | null
  reopenReason?: string | null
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
  officialWebsite?: string | null
  verificationSource?: string | null
  verifiedDate?: string | null
  verificationStatus: 'verified_portal' | 'candidate_unverified'
  notes: string | null
}

export interface RoutingResolution {
  category: ComplaintCategory
  submissionMode: SubmissionMode
  verified: boolean
  jurisdictionStatus: JurisdictionStatus
  authority: AuthorityRecord | null
  candidates: AuthorityRecord[]
  safePortalUrl: string | null
  reason: string
}

export interface LocationSearchResult {
  label: string
  address: string
  landmark: string
  city: string
  district: string
  state: string
  postalCode?: string
  latitude: number
  longitude: number
  jurisdictionStatus: JurisdictionStatus
  source: 'nominatim' | 'local_karnataka_directory'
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
