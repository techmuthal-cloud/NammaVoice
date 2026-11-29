import type { FastifyInstance } from 'fastify'
import type {
  JurisdictionStatus,
  LocationSearchResult,
} from '@nammavoice/shared-types'
import {
  jurisdictionResolveSchema,
  locationSearchQuerySchema,
  reverseGeocodeSchema,
} from '@nammavoice/validation'
import type { AppConfig } from '../../config/env.js'
import type { Database } from '../../database/client.js'
import { buildRequireGuestSession } from '../../middleware/session.js'
import { AppError } from '../../utils/errors.js'
import { normalizeCityName, normalizeStateName } from '../routing/routes.js'

const localDirectory: LocationSearchResult[] = [
  {
    label: 'Indiranagar, Bengaluru, Karnataka',
    address: '100 Feet Road, Indiranagar, Bengaluru, Karnataka 560038',
    landmark: 'Indiranagar Metro Station',
    city: 'Bengaluru',
    district: 'Bengaluru Urban',
    state: 'Karnataka',
    postalCode: '560038',
    latitude: 12.9784,
    longitude: 77.6408,
    jurisdictionStatus: 'candidate',
    source: 'local_karnataka_directory',
  },
  {
    label: 'Koramangala, Bengaluru, Karnataka',
    address: '80 Feet Road, Koramangala, Bengaluru, Karnataka 560034',
    landmark: 'Koramangala Water Tank',
    city: 'Bengaluru',
    district: 'Bengaluru Urban',
    state: 'Karnataka',
    postalCode: '560034',
    latitude: 12.9352,
    longitude: 77.6245,
    jurisdictionStatus: 'candidate',
    source: 'local_karnataka_directory',
  },
  {
    label: 'Vijayanagar / Bogadi, Mysuru, Karnataka',
    address: 'Bogadi Road, Mysuru, Karnataka 570026',
    landmark: 'Bogadi Ring Road',
    city: 'Mysuru',
    district: 'Mysuru',
    state: 'Karnataka',
    postalCode: '570026',
    latitude: 12.3051,
    longitude: 76.6054,
    jurisdictionStatus: 'candidate',
    source: 'local_karnataka_directory',
  },
  {
    label: 'Kuvempunagar, Mysuru, Karnataka',
    address: 'Udayaravi Road, Kuvempunagar, Mysuru, Karnataka 570023',
    landmark: 'Kuvempunagar Complex',
    city: 'Mysuru',
    district: 'Mysuru',
    state: 'Karnataka',
    postalCode: '570023',
    latitude: 12.2889,
    longitude: 76.6258,
    jurisdictionStatus: 'candidate',
    source: 'local_karnataka_directory',
  },
]

function inferKarnatakaCityFromCoords(
  lat: number,
  lng: number,
): { city: string; district: string; state: string } | null {
  if (lat >= 12.75 && lat <= 13.2 && lng >= 77.35 && lng <= 77.85) {
    return {
      city: 'Bengaluru',
      district: 'Bengaluru Urban',
      state: 'Karnataka',
    }
  }
  if (lat >= 12.2 && lat <= 12.42 && lng >= 76.52 && lng <= 76.75) {
    return { city: 'Mysuru', district: 'Mysuru', state: 'Karnataka' }
  }
  return null
}

function inferFromText(text: string): {
  city: string
  district: string
  state: string
  jurisdictionStatus: JurisdictionStatus
} {
  const lower = text.toLowerCase()
  if (
    lower.includes('bengaluru') ||
    lower.includes('bangalore') ||
    lower.includes('ಬೆಂಗಳೂರು') ||
    lower.includes('indiranagar') ||
    lower.includes('koramangala')
  ) {
    return {
      city: 'Bengaluru',
      district: 'Bengaluru Urban',
      state: 'Karnataka',
      jurisdictionStatus: 'candidate',
    }
  }
  if (
    lower.includes('mysuru') ||
    lower.includes('mysore') ||
    lower.includes('ಮೈಸೂರು') ||
    lower.includes('bogadi') ||
    lower.includes('kuvempunagar')
  ) {
    return {
      city: 'Mysuru',
      district: 'Mysuru',
      state: 'Karnataka',
      jurisdictionStatus: 'candidate',
    }
  }
  return {
    city: '',
    district: '',
    state: '',
    jurisdictionStatus: 'unknown',
  }
}

export function registerLocationRoutes(
  app: FastifyInstance,
  db: Database,
  config: AppConfig,
) {
  const requireGuestSession = buildRequireGuestSession(db, config)

  app.get(
    '/api/v1/locations/search',
    {
      config: {
        rateLimit: { max: 30, timeWindow: '1 minute' },
      },
    },
    async (request) => {
      const parsed = locationSearchQuerySchema.safeParse(request.query)
      if (!parsed.success) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Search query must be at least 2 characters.',
          parsed.error.flatten(),
        )
      }
      const q = parsed.data.q.toLowerCase()
      const results = localDirectory.filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.address.toLowerCase().includes(q) ||
          item.landmark.toLowerCase().includes(q) ||
          item.city.toLowerCase().includes(q),
      )
      return { results }
    },
  )

  app.post('/api/v1/locations/reverse', async (request) => {
    const parsed = reverseGeocodeSchema.safeParse(request.body)
    if (!parsed.success) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Invalid geographic coordinates.',
        parsed.error.flatten(),
      )
    }
    const { latitude, longitude } = parsed.data
    const inferred = inferKarnatakaCityFromCoords(latitude, longitude)

    return {
      location: {
        latitude,
        longitude,
        city: inferred?.city ?? '',
        district: inferred?.district ?? '',
        state: inferred?.state ?? '',
        jurisdictionStatus: inferred
          ? ('candidate' as const)
          : ('unknown' as const),
      },
    }
  })

  app.post('/api/v1/locations/jurisdiction', async (request) => {
    const parsed = jurisdictionResolveSchema.safeParse(request.body)
    if (!parsed.success) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Invalid jurisdiction input.',
        parsed.error.flatten(),
      )
    }
    const normCity = normalizeCityName(parsed.data.city)
    const normState = normalizeStateName(parsed.data.state)

    if (normCity && normState) {
      return {
        jurisdiction: {
          city: normCity,
          district: parsed.data.district ?? normCity,
          state: normState,
          jurisdictionStatus: 'confirmed' as const,
        },
      }
    }

    if (parsed.data.address) {
      const textInferred = inferFromText(parsed.data.address)
      if (textInferred.city) {
        return { jurisdiction: textInferred }
      }
    }

    if (
      parsed.data.latitude !== undefined &&
      parsed.data.longitude !== undefined
    ) {
      const coordInferred = inferKarnatakaCityFromCoords(
        parsed.data.latitude,
        parsed.data.longitude,
      )
      if (coordInferred) {
        return {
          jurisdiction: {
            ...coordInferred,
            jurisdictionStatus: 'candidate' as const,
          },
        }
      }
    }

    return {
      jurisdiction: {
        city: normCity ?? '',
        district: parsed.data.district ?? '',
        state: normState ?? '',
        jurisdictionStatus: 'unknown' as const,
      },
    }
  })

  app.get(
    '/api/v1/complaints/map',
    { preHandler: requireGuestSession },
    async (request) => {
      const res = await db.query<{
        id: string
        reference_id: string
        category_id: string
        title: string
        status: string
        created_at: string | Date
        mode: string
        latitude: number | null
        longitude: number | null
        address: string
        landmark: string
        city: string | null
        state: string | null
      }>(
        `SELECT c.id, c.reference_id, c.category_id, c.title, c.status, c.created_at,
                l.mode, l.latitude, l.longitude, l.address, l.landmark, l.city, l.state
         FROM complaints c
         JOIN complaint_locations l ON l.complaint_id = c.id
         WHERE c.session_id = $1
         ORDER BY c.created_at DESC`,
        [request.guestSessionId!],
      )

      return {
        items: res.rows.map((r) => ({
          id: r.id,
          reference: r.reference_id,
          category: r.category_id,
          title: r.title,
          status: r.status,
          createdAt:
            r.created_at instanceof Date
              ? r.created_at.toISOString()
              : new Date(r.created_at).toISOString(),
          location: {
            mode: r.mode,
            latitude: r.latitude ?? undefined,
            longitude: r.longitude ?? undefined,
            address: r.address,
            landmark: r.landmark,
            city: r.city ?? undefined,
            state: r.state ?? undefined,
          },
        })),
      }
    },
  )

  app.get('/api/v1/admin/map', async (request) => {
    if (!config.enableDemoAdmin) {
      throw new AppError(403, 'ADMIN_DISABLED', 'Admin map is disabled.')
    }
    if (
      config.demoAdminToken &&
      request.headers['x-demo-admin-token'] !== config.demoAdminToken
    ) {
      throw new AppError(
        401,
        'ADMIN_UNAUTHORIZED',
        'Valid admin token is required.',
      )
    }
    const res = await db.query<{
      id: string
      reference_id: string
      category_id: string
      status: string
      latitude: number | null
      longitude: number | null
      city: string | null
    }>(
      `SELECT c.id, c.reference_id, c.category_id, c.status,
              l.latitude, l.longitude, l.city
       FROM complaints c
       JOIN complaint_locations l ON l.complaint_id = c.id
       WHERE l.latitude IS NOT NULL AND l.longitude IS NOT NULL`,
    )
    return {
      environment: 'demonstration_only',
      markers: res.rows,
    }
  })
}
