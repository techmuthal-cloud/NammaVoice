import type { Tone } from '@/components/ui/Feedback'

export const statusTones = {
  created: 'neutral',
  confirmed: 'success',
  tracking: 'neutral',
  submitted: 'neutral',
  acknowledged: 'success',
  inProgress: 'warning',
  resolved: 'success',
} as const satisfies Record<string, Tone>

export type ComplaintStatus = keyof typeof statusTones
export type SubmissionMode = 'internal' | 'official'
