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
  {
    label: 'Whitefield, Bengaluru, Karnataka',
    address: 'ITPL Main Road, Whitefield, Bengaluru, Karnataka 560066',
    landmark: 'Whitefield Hope Farm Junction',
    city: 'Bengaluru',
    district: 'Bengaluru Urban',
    state: 'Karnataka',
    postalCode: '560066',
    latitude: 12.9698,
    longitude: 77.75,
    jurisdictionStatus: 'candidate',
    source: 'local_karnataka_directory',
  },
  {
    label: 'Jayanagar, Bengaluru, Karnataka',
    address: '4th Block, Jayanagar, Bengaluru, Karnataka 560011',
    landmark: 'Jayanagar Shopping Complex',
    city: 'Bengaluru',
    district: 'Bengaluru Urban',
    state: 'Karnataka',
    postalCode: '560011',
    latitude: 12.9299,
    longitude: 77.5838,
    jurisdictionStatus: 'candidate',
    source: 'local_karnataka_directory',
  },
  {
    label: 'Malleswaram, Bengaluru, Karnataka',
    address: 'Sampige Road, Malleswaram, Bengaluru, Karnataka 560003',
    landmark: 'Malleswaram 8th Cross',
    city: 'Bengaluru',
    district: 'Bengaluru Urban',
    state: 'Karnataka',
    postalCode: '560003',
    latitude: 13.0031,
    longitude: 77.5643,
    jurisdictionStatus: 'candidate',
    source: 'local_karnataka_directory',
  },
  {
    label: 'Electronic City, Bengaluru, Karnataka',
    address: 'Hosur Road, Electronic City Phase 1, Bengaluru, Karnataka 560100',
    landmark: 'Electronic City Toll Gate',
    city: 'Bengaluru',
    district: 'Bengaluru Urban',
    state: 'Karnataka',
    postalCode: '560100',
    latitude: 12.8452,
    longitude: 77.6602,
    jurisdictionStatus: 'candidate',
    source: 'local_karnataka_directory',
  },
  {
    label: 'Hebbal, Bengaluru, Karnataka',
    address: 'Bellary Road, Hebbal, Bengaluru, Karnataka 560024',
    landmark: 'Hebbal Flyover',
    city: 'Bengaluru',
    district: 'Bengaluru Urban',
    state: 'Karnataka',
    postalCode: '560024',
    latitude: 13.0358,
    longitude: 77.597,
    jurisdictionStatus: 'candidate',
    source: 'local_karnataka_directory',
  },
  {
    label: 'Mangaluru, Dakshina Kannada, Karnataka',
    address: 'Hampankatta, Mangaluru, Karnataka 575001',
    landmark: 'Hampankatta Circle',
    city: 'Mangaluru',
    district: 'Dakshina Kannada',
    state: 'Karnataka',
    postalCode: '575001',
    latitude: 12.8698,
    longitude: 74.843,
    jurisdictionStatus: 'candidate',
    source: 'local_karnataka_directory',
  },
  {
    label: 'Hubballi, Dharwad, Karnataka',
    address: 'Lamington Road, Hubballi, Karnataka 580020',
    landmark: 'Channamma Circle',
    city: 'Hubballi',
    district: 'Dharwad',
    state: 'Karnataka',
    postalCode: '580020',
    latitude: 15.3647,
    longitude: 75.124,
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

interface NominatimResult {
  display_name?: string
  lat?: string
  lon?: string
  name?: string
  address?: {
    road?: string
    suburb?: string
    neighbourhood?: string
    city?: string
    town?: string
    village?: string
    state_district?: string
    county?: string
    state?: string
    postcode?: string
  }
}

async function searchNominatim(query: string): Promise<LocationSearchResult[]> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&countrycodes=in&q=${encodeURIComponent(query)}`
    const res = await fetch(url, {
      headers: { 'User-Agent': 'NammaVoice-Civic-Prototype/1.0' },
      signal: AbortSignal.timeout(3500),
    })
    if (!res.ok) return []
    const items = (await res.json()) as NominatimResult[]
    return items
      .filter((item) => item.lat && item.lon)
      .map((item) => {
        const addr = item.address ?? {}
        const city = addr.city || addr.town || addr.village || ''
        const district = addr.state_district || addr.county || city
        const state = addr.state || ''
        const landmark =
          item.name ||
          addr.neighbourhood ||
          addr.suburb ||
          addr.road ||
          city ||
          query
        return {
          label: item.display_name || `${landmark}, ${city}`,
          address:
            item.display_name ||
            [addr.road, addr.suburb, city, state].filter(Boolean).join(', '),
          landmark,
          city,
          district,
          state,
          postalCode: addr.postcode,
          latitude: Number(item.lat),
          longitude: Number(item.lon),
          jurisdictionStatus:
            city && state ? ('candidate' as const) : ('unknown' as const),
          source: 'nominatim' as const,
        }
      })
  } catch {
    return []
  }
}

async function reverseNominatim(lat: number, lng: number) {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${lat}&lon=${lng}`
    const res = await fetch(url, {
      headers: { 'User-Agent': 'NammaVoice-Civic-Prototype/1.0' },
      signal: AbortSignal.timeout(3500),
    })
    if (!res.ok) return null
    const data = (await res.json()) as NominatimResult
    const addr = data.address ?? {}
    const city = addr.city || addr.town || addr.village || ''
    const district = addr.state_district || addr.county || city
    const state = addr.state || ''
    const landmark =
      data.name || addr.neighbourhood || addr.suburb || addr.road || ''
    return {
      address:
        data.display_name ||
        [addr.road, addr.suburb, city, state].filter(Boolean).join(', '),
      landmark,
      city,
      district,
      state,
      postalCode: addr.postcode || '',
    }
  } catch {
    return null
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
      const localResults = localDirectory.filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.address.toLowerCase().includes(q) ||
          item.landmark.toLowerCase().includes(q) ||
          item.city.toLowerCase().includes(q),
      )
      if (localResults.length > 0 || config.nodeEnv === 'test') {
        return { results: localResults }
      }
      const remoteResults = await searchNominatim(parsed.data.q)
      return { results: remoteResults }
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
    const osm =
      config.nodeEnv === 'test'
        ? null
        : await reverseNominatim(latitude, longitude)

    const city = osm?.city || inferred?.city || ''
    const district = osm?.district || inferred?.district || ''
    const state = osm?.state || inferred?.state || ''

    return {
      location: {
        latitude,
        longitude,
        address: osm?.address ?? '',
        landmark: osm?.landmark ?? '',
        city,
        district,
        state,
        postalCode: osm?.postalCode ?? '',
        jurisdictionStatus:
          city && state ? ('candidate' as const) : ('unknown' as const),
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
