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

const TRUSTED_OFFICIAL_HOSTS = new Set([
  'bbmp.gov.in',
  'bwssb.karnataka.gov.in',
  'bescom.karnataka.gov.in',
  'mysurucity.mrc.gov.in',
  'cescmysore.karnataka.gov.in',
])

export function isSafeOfficialPortalUrl(
  url: string | null | undefined,
): url is string {
  if (!url) return false
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') return false
    const host = parsed.hostname.toLowerCase()
    return (
      TRUSTED_OFFICIAL_HOSTS.has(host) ||
      host.endsWith('.gov.in') ||
      host.endsWith('.karnataka.gov.in')
    )
  } catch {
    return false
  }
}

export const isSafeHttpsUrl = isSafeOfficialPortalUrl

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
  const safeUrl = isSafeOfficialPortalUrl(row.portal_url)
    ? row.portal_url
    : null
  return {
    id: row.id,
    name: row.name,
    department: row.department,
    categoryId: row.category_id,
    city: row.city,
    state: row.state,
    portalUrl: safeUrl,
    officialWebsite: isSafeOfficialPortalUrl(row.official_website)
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

    // Require both city/state AND confirmed jurisdiction for verified assisted routing
    if (!city || !state || jurisdictionStatus !== 'confirmed') {
      const resolution: RoutingResolution = {
        category,
        submissionMode: 'internal',
        verified: false,
        jurisdictionStatus,
        authority: null,
        candidates: [],
        safePortalUrl: null,
        reason:
          'Confirmed city and state jurisdiction is required before recommending a verified authority. Using internal NammaVoice tracking.',
      }
      return { routing: resolution }
    }

    const exactRes = await db.query<
      AuthorityRow & {
        rule_submission_mode: 'internal' | 'assisted' | 'official'
        priority: number
      }
    >(
      `SELECT a.*, r.submission_mode AS rule_submission_mode, r.priority
       FROM routing_rules r
       JOIN authorities a ON a.id = r.authority_id
       WHERE r.category_id = $1
         AND LOWER(r.city) = LOWER($2)
         AND LOWER(r.state) = LOWER($3)
       ORDER BY r.priority ASC`,
      [category, city, state],
    )

    if (exactRes.rows.length === 0) {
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

    const topPriority = exactRes.rows[0]!.priority
    const topTied = exactRes.rows.filter((r) => r.priority === topPriority)
    const candidates = exactRes.rows.map(mapAuthority)

    // Ambiguous multiple equally plausible candidates -> do not guess; return internal tracking
    if (topTied.length > 1) {
      const resolution: RoutingResolution = {
        category,
        submissionMode: 'internal',
        verified: false,
        jurisdictionStatus,
        authority: null,
        candidates,
        safePortalUrl: null,
        reason: `Multiple plausible authorities matched for ${category} in ${city}, ${state}. Using internal tracking until jurisdiction is clarified.`,
      }
      return { routing: resolution }
    }

    const primaryRow = exactRes.rows[0]!
    const primary = candidates[0]!
    const configuredMode =
      primaryRow.rule_submission_mode === 'assisted' ? 'assisted' : 'internal'
    const verified =
      configuredMode === 'assisted' &&
      primary.verificationStatus === 'verified_portal' &&
      isSafeOfficialPortalUrl(primary.portalUrl)

    const resolution: RoutingResolution = {
      category,
      submissionMode: verified ? 'assisted' : 'internal',
      verified,
      jurisdictionStatus,
      authority: primary,
      candidates,
      safePortalUrl: verified ? primary.portalUrl : null,
      reason: verified
        ? `Matched verified portal for ${city}, ${state} (${primary.name}) for assisted citizen submission.`
        : 'Authority portal is unverified or configured for internal tracking only.',
    }
    return { routing: resolution }
  })
}
