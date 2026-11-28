import type { FastifyInstance } from 'fastify'
import type {
  AuthorityRecord,
  RoutingResolution,
} from '@nammavoice/shared-types'
import { resolveRoutingSchema } from '@nammavoice/validation'
import type { Database } from '../../database/client.js'
import { AppError } from '../../utils/errors.js'

interface AuthorityRow {
  id: string
  name: string
  department: string
  category_id: AuthorityRecord['categoryId']
  city: string | null
  state: string | null
  portal_url: string | null
  official_website: string | null
  verification_source: string | null
  verified_date: string | null
  verification_status: 'verified_portal' | 'candidate_unverified'
  notes: string | null
}

export function isSafeHttpsUrl(url: string | null | undefined): url is string {
  if (!url) return false
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export function normalizeCityName(raw?: string | null): string | null {
  if (!raw) return null
  const lower = raw.trim().toLowerCase()
  if (!lower) return null
  if (lower === 'bangalore' || lower === 'bengaluru' || lower === 'ಬೆಂಗಳೂರು') {
    return 'Bengaluru'
  }
  if (lower === 'mysore' || lower === 'mysuru' || lower === 'ಮೈಸೂರು') {
    return 'Mysuru'
  }
  return raw.trim()
}

export function normalizeStateName(raw?: string | null): string | null {
  if (!raw) return null
  const lower = raw.trim().toLowerCase()
  if (!lower) return null
  if (lower === 'karnataka' || lower === 'ka' || lower === 'ಕರ್ನಾಟಕ') {
    return 'Karnataka'
  }
  return raw.trim()
}

function mapAuthority(row: AuthorityRow): AuthorityRecord {
  const safeUrl = isSafeHttpsUrl(row.portal_url) ? row.portal_url : null
  return {
    id: row.id,
    name: row.name,
    department: row.department,
    categoryId: row.category_id,
    city: row.city,
    state: row.state,
    portalUrl: safeUrl,
    officialWebsite: isSafeHttpsUrl(row.official_website)
      ? row.official_website
      : safeUrl,
    verificationSource: row.verification_source,
    verifiedDate: row.verified_date,
    verificationStatus: safeUrl
      ? row.verification_status
      : 'candidate_unverified',
    notes: row.notes,
  }
}

export function registerRoutingRoutes(app: FastifyInstance, db: Database) {
  app.get('/api/v1/authorities', async () => {
    const res = await db.query<AuthorityRow>(
      `SELECT id, name, department, category_id, city, state, portal_url,
              official_website, verification_source, verified_date,
              verification_status, notes
       FROM authorities
       ORDER BY city ASC NULLS LAST, name ASC`,
    )
    return { authorities: res.rows.map(mapAuthority) }
  })

  app.post('/api/v1/routing/resolve', async (request) => {
    const parsed = resolveRoutingSchema.safeParse(request.body)
    if (!parsed.success) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Invalid routing query.',
        parsed.error.flatten(),
      )
    }

    const { category, jurisdictionStatus } = parsed.data
    const city = normalizeCityName(parsed.data.city)
    const state = normalizeStateName(parsed.data.state)

    // Fix: Never match city-specific verified rules when city or state is missing!
    if (!city || !state) {
      const resolution: RoutingResolution = {
        category,
        submissionMode: 'internal',
        verified: false,
        jurisdictionStatus: 'unknown',
        authority: null,
        candidates: [],
        safePortalUrl: null,
        reason:
          'City and state must be established before recommending a verified authority. Using internal NammaVoice tracking.',
      }
      return { routing: resolution }
    }

    // Strict exact city + state match first
    const exactRes = await db.query<
      AuthorityRow & { rule_submission_mode: 'internal' | 'assisted' }
    >(
      `SELECT a.*, r.submission_mode AS rule_submission_mode
       FROM routing_rules r
       JOIN authorities a ON a.id = r.authority_id
       WHERE r.category_id = $1
         AND LOWER(r.city) = LOWER($2)
         AND LOWER(r.state) = LOWER($3)
       ORDER BY r.priority ASC`,
      [category, city, state],
    )

    const candidates = exactRes.rows.map(mapAuthority)
    const primary = candidates[0] ?? null

    if (!primary) {
      const resolution: RoutingResolution = {
        category,
        submissionMode: 'internal',
        verified: false,
        jurisdictionStatus,
        authority: null,
        candidates: [],
        safePortalUrl: null,
        reason: `No verified ${category} authority mapping exists for ${city}, ${state}. Using internal NammaVoice tracking.`,
      }
      return { routing: resolution }
    }

    const verified =
      primary.verificationStatus === 'verified_portal' &&
      isSafeHttpsUrl(primary.portalUrl) &&
      jurisdictionStatus !== 'unknown'

    const resolution: RoutingResolution = {
      category,
      submissionMode: verified ? 'assisted' : 'internal',
      verified,
      jurisdictionStatus,
      authority: primary,
      candidates,
      safePortalUrl: verified ? primary.portalUrl : null,
      reason: verified
        ? candidates.length > 1
          ? `Matched ${candidates.length} candidate authorities for ${city}, ${state}; showing highest-priority verified portal for assisted submission.`
          : `Matched verified portal for ${city}, ${state} (${primary.name}) for assisted citizen submission.`
        : 'Jurisdiction is not confirmed or authority portal is unverified; using internal tracking.',
    }
    return { routing: resolution }
  })
}
