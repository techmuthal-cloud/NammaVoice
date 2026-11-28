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
  verification_status: 'verified_portal' | 'candidate_unverified'
  notes: string | null
}

function mapAuthority(row: AuthorityRow): AuthorityRecord {
  return {
    id: row.id,
    name: row.name,
    department: row.department,
    categoryId: row.category_id,
    city: row.city,
    state: row.state,
    portalUrl: row.portal_url,
    verificationStatus: row.verification_status,
    notes: row.notes,
  }
}

export function registerRoutingRoutes(app: FastifyInstance, db: Database) {
  app.get('/api/v1/authorities', async () => {
    const res = await db.query<AuthorityRow>(
      `SELECT id, name, department, category_id, city, state, portal_url, verification_status, notes
       FROM authorities
       ORDER BY name ASC`,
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

    const { category, city, state } = parsed.data
    const res = await db.query<
      AuthorityRow & { rule_submission_mode: 'internal' | 'assisted' }
    >(
      `SELECT a.*, r.submission_mode AS rule_submission_mode
       FROM routing_rules r
       JOIN authorities a ON a.id = r.authority_id
       WHERE r.category_id = $1
         AND ($2::text IS NULL OR LOWER(r.city) = LOWER($2) OR r.city IS NULL)
         AND ($3::text IS NULL OR LOWER(r.state) = LOWER($3) OR r.state IS NULL)
       ORDER BY r.priority ASC
       LIMIT 1`,
      [category, city ?? null, state ?? null],
    )

    const match = res.rows[0]
    if (!match) {
      const resolution: RoutingResolution = {
        category,
        submissionMode: 'internal',
        verified: false,
        authority: null,
        reason:
          'No verified jurisdiction mapping found for this category and location. Using internal NammaVoice tracking.',
      }
      return { routing: resolution }
    }

    const authority = mapAuthority(match)
    const verified = authority.verificationStatus === 'verified_portal'
    const resolution: RoutingResolution = {
      category,
      submissionMode: verified ? 'assisted' : 'internal',
      verified,
      authority,
      reason: verified
        ? 'Matched a verified municipal portal for assisted citizen submission.'
        : 'Matched an unverified candidate authority; keeping internal tracking.',
    }
    return { routing: resolution }
  })
}
