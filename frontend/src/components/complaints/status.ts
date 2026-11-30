import type { Tone } from '@/components/ui/Feedback'

export const statusTones = {
  created: 'neutral',
  confirmed: 'success',
  tracking: 'neutral',
  submitted: 'neutral',
  underReview: 'warning',
  assigned: 'neutral',
  acknowledged: 'success',
  inProgress: 'warning',
  resolved: 'success',
  closed: 'neutral',
  reopened: 'warning',
  rejected: 'error',
} as const satisfies Record<string, Tone>

export type ComplaintStatus = keyof typeof statusTones
export type SubmissionMode = 'internal' | 'official'
