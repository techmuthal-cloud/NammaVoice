import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { newDb } from 'pg-mem'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildApp } from '../src/app.js'
import { loadConfig } from '../src/config/env.js'
import type { Database, QueryExecutor } from '../src/database/client.js'
import { runMigrationsAndSeeds } from '../src/database/migrate.js'

function createInMemoryDatabase(): Database {
  const mem = newDb({ autoCreateForeignKeyIndices: true })
  const pg = mem.adapters.createPg()
  const pool = new pg.Pool()

  return {
    async query(text: string, params?: unknown[]) {
      const res = await pool.query(text, params)
      return { rows: res.rows, rowCount: res.rowCount }
    },
    async transaction<T>(fn: (tx: QueryExecutor) => Promise<T>): Promise<T> {
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        const tx: QueryExecutor = {
          async query(text: string, params?: unknown[]) {
            const res = await client.query(text, params)
            return { rows: res.rows, rowCount: res.rowCount }
          },
        }
        const out = await fn(tx)
        await client.query('COMMIT')
        return out
      } catch (err) {
        await client.query('ROLLBACK')
        throw err
      } finally {
        client.release()
      }
    },
    async close() {
      await pool.end()
    },
  }
}

describe('NammaVoice Phase 4 Backend API', () => {
  let db: Database
  let uploadDir: string
  let app: Awaited<ReturnType<typeof buildApp>>

  beforeAll(async () => {
    db = createInMemoryDatabase()
    await runMigrationsAndSeeds(db)
    uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nv-evidence-'))
    const config = loadConfig({
      NODE_ENV: 'test',
      UPLOAD_DIR: uploadDir,
      ENABLE_DEMO_ADMIN: 'true',
      DEMO_ADMIN_TOKEN: 'test-admin-token',
    })
    app = await buildApp(db, config)
  })

  afterAll(async () => {
    await app.close()
    await db.close()
    await fs.rm(uploadDir, { recursive: true, force: true })
  })

  it('serves health, readiness, categories, and authorities', async () => {
    const health = await app.inject({ method: 'GET', url: '/api/v1/health' })
    expect(health.statusCode).toBe(200)
    expect(health.json().status).toBe('ok')

    const ready = await app.inject({ method: 'GET', url: '/api/v1/ready' })
    expect(ready.statusCode).toBe(200)
    expect(ready.json().database).toBe('connected')

    const cats = await app.inject({ method: 'GET', url: '/api/v1/categories' })
    expect(cats.statusCode).toBe(200)
    expect(cats.json().categories).toHaveLength(10)

    const auths = await app.inject({
      method: 'GET',
      url: '/api/v1/authorities',
    })
    expect(auths.statusCode).toBe(200)
    expect(auths.json().authorities.length).toBeGreaterThanOrEqual(4)
  })

  it('enforces guest sessions, idempotency, conflict detection, and ownership isolation', async () => {
    // Reject unauthenticated complaint creation
    const unauth = await app.inject({
      method: 'POST',
      url: '/api/v1/complaints',
      payload: {},
    })
    expect(unauth.statusCode).toBe(401)

    // Create session A
    const sessA = await app.inject({ method: 'POST', url: '/api/v1/session' })
    expect(sessA.statusCode).toBe(200)
    const cookieA = sessA.headers['set-cookie'] as string

    const payload = {
      draftId: 'draft-1',
      category: 'roads',
      title: 'Deep pothole near school',
      description: 'Deep pothole on 4th cross road near school.',
      originalTranscript: 'Deep pothole on 4th cross road near school.',
      preferredLanguage: 'en-IN',
      reportedDuration: '3 days',
      urgency: 'high',
      location: {
        mode: 'manual',
        address: '4th Cross, Indiranagar',
        landmark: 'Government Primary School',
        confirmed: true,
      },
    }

    // Create complaint
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/complaints',
      headers: {
        cookie: cookieA,
        'idempotency-key': 'idem-1',
      },
      payload,
    })
    expect(created.statusCode).toBe(201)
    const complaintId = created.json().complaint.id as string
    expect(created.json().complaint.submissionMode).toBe('internal')
    expect(created.json().complaint.statusHistory).toHaveLength(2)

    // Repeat identical submission -> 200 with same ID
    const repeat = await app.inject({
      method: 'POST',
      url: '/api/v1/complaints',
      headers: {
        cookie: cookieA,
        'idempotency-key': 'idem-1',
      },
      payload,
    })
    expect(repeat.statusCode).toBe(200)
    expect(repeat.json().complaint.id).toBe(complaintId)

    // Reuse same idempotency key with different payload -> 409 Conflict
    const conflict = await app.inject({
      method: 'POST',
      url: '/api/v1/complaints',
      headers: {
        cookie: cookieA,
        'idempotency-key': 'idem-1',
      },
      payload: { ...payload, title: 'Different title' },
    })
    expect(conflict.statusCode).toBe(409)
    expect(conflict.json().error.code).toBe('IDEMPOTENCY_CONFLICT')

    // Session B cannot access Session A's complaint
    const sessB = await app.inject({ method: 'POST', url: '/api/v1/session' })
    const cookieB = sessB.headers['set-cookie'] as string
    const crossRead = await app.inject({
      method: 'GET',
      url: `/api/v1/complaints/${complaintId}`,
      headers: { cookie: cookieB },
    })
    expect(crossRead.statusCode).toBe(404)

    // Admin requires token, validates transitions, and updates analytics
    const unauthAdmin = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/complaints',
    })
    expect(unauthAdmin.statusCode).toBe(401)

    const statusUpdate = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/complaints/${complaintId}/status`,
      headers: { 'x-demo-admin-token': 'test-admin-token' },
      payload: { status: 'inProgress', detail: 'Inspection scheduled' },
    })
    expect(statusUpdate.statusCode).toBe(200)
    expect(statusUpdate.json().complaint.status).toBe('inProgress')

    const history = await app.inject({
      method: 'GET',
      url: `/api/v1/complaints/${complaintId}/history`,
      headers: { cookie: cookieA },
    })
    expect(history.statusCode).toBe(200)
    expect(history.json().history).toHaveLength(3)

    const analytics = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/analytics',
      headers: { 'x-demo-admin-token': 'test-admin-token' },
    })
    expect(analytics.statusCode).toBe(200)
    expect(analytics.json().analytics.totalComplaints).toBe(1)
    expect(analytics.json().analytics.openComplaints).toBe(1)
  })

  it('resolves authority routing honestly (assisted vs internal)', async () => {
    const matched = await app.inject({
      method: 'POST',
      url: '/api/v1/routing/resolve',
      payload: {
        category: 'roads',
        city: 'Bengaluru',
        state: 'Karnataka',
        jurisdictionStatus: 'confirmed',
      },
    })
    expect(matched.statusCode).toBe(200)
    expect(matched.json().routing.submissionMode).toBe('assisted')
    expect(matched.json().routing.verified).toBe(true)

    const unmatched = await app.inject({
      method: 'POST',
      url: '/api/v1/routing/resolve',
      payload: { category: 'environment', city: 'UnknownCity' },
    })
    expect(unmatched.statusCode).toBe(200)
    expect(unmatched.json().routing.submissionMode).toBe('internal')
    expect(unmatched.json().routing.verified).toBe(false)
  })
})
