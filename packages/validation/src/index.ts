import { z } from 'zod'
import {
  complaintCategories,
  complaintStatuses,
  locales,
  operatorRoles,
  urgencyLevels,
} from '@nammavoice/shared-types'

export const localeSchema = z.enum(locales)
export const complaintCategorySchema = z.enum(complaintCategories)
export const urgencySchema = z.enum(urgencyLevels)
export const complaintStatusSchema = z.enum(complaintStatuses)
export const jurisdictionStatusSchema = z.enum([
  'confirmed',
  'candidate',
  'unknown',
])

export const locationPayloadSchema = z
  .object({
    mode: z.enum(['gps', 'manual', 'map', 'unavailable']),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    accuracy: z.number().min(0).max(100000).optional(),
    address: z.string().trim().max(500).default(''),
    landmark: z.string().trim().max(250).default(''),
    city: z.string().trim().max(120).optional(),
    district: z.string().trim().max(120).optional(),
    state: z.string().trim().max(120).optional(),
    postalCode: z.string().trim().max(20).optional(),
    ward: z.string().trim().max(120).optional(),
    jurisdictionStatus: jurisdictionStatusSchema.optional().default('unknown'),
    confirmed: z.boolean(),
  })
  .refine(
    (loc) =>
      loc.address.length > 0 ||
      loc.landmark.length > 0 ||
      (loc.latitude !== undefined && loc.longitude !== undefined),
    {
      message:
        'At least an address, landmark, or valid GPS coordinates must be provided.',
    },
  )

export const createComplaintSchema = z.object({
  draftId: z.string().trim().min(1).max(120),
  category: complaintCategorySchema,
  title: z.string().trim().min(3).max(180),
  description: z.string().trim().min(3).max(4000),
  originalTranscript: z.string().trim().max(4000).optional().default(''),
  preferredLanguage: localeSchema,
  reportedDuration: z.string().trim().max(120).optional().default(''),
  urgency: urgencySchema,
  location: locationPayloadSchema,
})

export const updateStatusSchema = z.object({
  status: complaintStatusSchema,
  detail: z.string().trim().max(500).optional(),
})

export const resolveRoutingSchema = z.object({
  category: complaintCategorySchema,
  city: z.string().trim().max(120).optional(),
  district: z.string().trim().max(120).optional(),
  state: z.string().trim().max(120).optional(),
  jurisdictionStatus: jurisdictionStatusSchema.optional().default('unknown'),
})

export const locationSearchQuerySchema = z.object({
  q: z.string().trim().min(2).max(160),
})

export const reverseGeocodeSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
})

export const jurisdictionResolveSchema = z.object({
  address: z.string().trim().max(500).optional(),
  city: z.string().trim().max(120).optional(),
  district: z.string().trim().max(120).optional(),
  state: z.string().trim().max(120).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
})

export const listComplaintsQuerySchema = z.object({
  category: complaintCategorySchema.optional(),
  status: complaintStatusSchema.optional(),
  search: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
})

export const uuidParamSchema = z.object({
  id: z.string().uuid(),
})

export const operatorLoginSchema = z.object({
  username: z.string().trim().min(3).max(60),
  password: z.string().min(8).max(128),
})

export const createOperatorSchema = z.object({
  username: z.string().trim().min(3).max(60),
  displayName: z.string().trim().min(2).max(100),
  password: z.string().min(10).max(128),
  role: z.enum(operatorRoles),
  departmentId: complaintCategorySchema.optional().nullable(),
  jurisdictionCity: z.string().trim().max(120).optional().nullable(),
})

export const assignComplaintSchema = z.object({
  department: complaintCategorySchema,
  assignedOperatorId: z.string().uuid().optional().nullable(),
  serviceDeadlineHours: z.coerce.number().int().min(1).max(720).default(72),
  detail: z.string().trim().max(500).optional(),
})

export const escalateComplaintSchema = z.object({
  reason: z.string().trim().min(5).max(500),
})

export const recoverComplaintSchema = z.object({
  reference: z.string().trim().min(6).max(40),
  recoveryCode: z.string().trim().min(10).max(100),
})

export const reopenComplaintSchema = z.object({
  reason: z.string().trim().min(5).max(500),
})
