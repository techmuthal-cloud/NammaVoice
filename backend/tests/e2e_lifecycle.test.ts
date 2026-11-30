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

function buildMultipartPng(filename: string) {
  const boundary = '----nvBoundary123456'
  const pngHeader = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  ])
  const preamble = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: image/png\r\n\r\n`,
    'utf8',
  )
  const epilogue = Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8')
  return {
    boundary,
    body: Buffer.concat([preamble, pngHeader, epilogue]),
  }
}

describe('End-to-End Citizen-to-Admin-to-Citizen Grievance Lifecycle', () => {
  let db: Database
  let uploadDir: string
  let app: Awaited<ReturnType<typeof buildApp>>
  const adminToken = 'e2e-operator-secret-token-2026'

  beforeAll(async () => {
    db = createInMemoryDatabase()
    await runMigrationsAndSeeds(db)
    uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nv-lifecycle-'))
    app = await buildApp(
      db,
      loadConfig({
        NODE_ENV: 'test',
        UPLOAD_DIR: uploadDir,
        ENABLE_DEMO_ADMIN: 'true',
        DEMO_ADMIN_TOKEN: adminToken,
      }),
    )
  })

  afterAll(async () => {
    await app.close()
    await db.close()
    await fs.rm(uploadDir, { recursive: true, force: true })
  })

  it('executes complete geotagged complaint + evidence + admin response + citizen sync + isolation flow', async () => {
    // 1. Create citizen Session A & Session B
    const sessA = await app.inject({ method: 'POST', url: '/api/v1/session' })
    expect(sessA.statusCode).toBe(200)
    const cookieA = String(sessA.headers['set-cookie']).split(';')[0]

    const sessB = await app.inject({ method: 'POST', url: '/api/v1/session' })
    expect(sessB.statusCode).toBe(200)
    const cookieB = String(sessB.headers['set-cookie']).split(';')[0]

    // 2. Submit geotagged complaint with Idempotency-Key
    const payload = {
      draftId: 'e2e-draft-001',
      category: 'water',
      title: 'Burst main water pipe near school',
      description: 'Drinking water line leaking continuously for 4 days.',
      originalTranscript:
        'Drinking water line leaking continuously for 4 days.',
      preferredLanguage: 'en-IN',
      reportedDuration: '4 days',
      urgency: 'high',
      location: {
        mode: 'gps',
        latitude: 12.9784,
        longitude: 77.6408,
        accuracy: 15,
        address: '100 Feet Road, Indiranagar',
        landmark: 'Government Primary School',
        city: 'Bengaluru',
        district: 'Bengaluru Urban',
        state: 'Karnataka',
        jurisdictionStatus: 'confirmed',
        confirmed: true,
      },
    }

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/complaints',
      headers: { cookie: cookieA, 'idempotency-key': payload.draftId },
      payload,
    })
    expect(createRes.statusCode).toBe(201)
    const created = createRes.json().complaint
    expect(created.reference).toMatch(/^NV-/)

    // 3. Attach valid PNG evidence
    const multipart = buildMultipartPng('leak.png')
    const evUpload = await app.inject({
      method: 'POST',
      url: `/api/v1/complaints/${created.id}/evidence`,
      headers: {
        cookie: cookieA,
        'content-type': `multipart/form-data; boundary=${multipart.boundary}`,
      },
      payload: multipart.body,
    })
    expect(evUpload.statusCode).toBe(201)
    const evidence = evUpload.json().evidence
    expect(evidence.type).toBe('image/png')

    // 4. Reject unauthorized admin access (missing / wrong token)
    const unauthAdmin = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/complaints',
    })
    expect(unauthAdmin.statusCode).toBe(401)

    const unauthPatch = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/complaints/${created.id}/status`,
      payload: { status: 'inProgress', detail: 'Should fail' },
    })
    expect(unauthPatch.statusCode).toBe(401)

    // 5. Retrieve complaint & evidence as authorized administrator
    const adminList = await app.inject({
      method: 'GET',
      url: `/api/v1/admin/complaints?search=${encodeURIComponent(created.reference)}`,
      headers: { 'x-demo-admin-token': adminToken },
    })
    expect(adminList.statusCode).toBe(200)
    const adminItems = adminList.json().complaints
    expect(adminItems).toHaveLength(1)
    expect(adminItems[0].description).toBe(payload.description)
    expect(adminItems[0].evidence.id).toBe(evidence.id)

    const adminDetail = await app.inject({
      method: 'GET',
      url: `/api/v1/admin/complaints/${created.id}`,
      headers: { 'x-demo-admin-token': adminToken },
    })
    expect(adminDetail.statusCode).toBe(200)
    expect(adminDetail.json().complaint.reference).toBe(created.reference)

    const adminEvidence = await app.inject({
      method: 'GET',
      url: `/api/v1/admin/complaints/${created.id}/evidence/${evidence.id}`,
      headers: { 'x-demo-admin-token': adminToken },
    })
    expect(adminEvidence.statusCode).toBe(200)
    expect(adminEvidence.headers['content-type']).toContain('image/png')

    // 6. Admin updates status and records an administrative response
    const updateRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/complaints/${created.id}/status`,
      headers: { 'x-demo-admin-token': adminToken },
      payload: {
        status: 'inProgress',
        detail: 'BWSSB repair crew assigned; inspection scheduled.',
      },
    })
    expect(updateRes.statusCode).toBe(200)
    expect(updateRes.json().complaint.status).toBe('inProgress')

    // 7. Original citizen Session A retrieves updated complaint & status history
    const citizenView = await app.inject({
      method: 'GET',
      url: `/api/v1/complaints/${created.id}`,
      headers: { cookie: cookieA },
    })
    expect(citizenView.statusCode).toBe(200)
    const synced = citizenView.json().complaint
    expect(synced.status).toBe('inProgress')
    const adminHistory = synced.statusHistory.find(
      (h: { actorType?: string }) => h.actorType === 'demo_admin',
    )
    expect(adminHistory).toBeDefined()
    expect(adminHistory.detail).toBe(
      'BWSSB repair crew assigned; inspection scheduled.',
    )

    // 8. Reject cross-session access from Session B (IDOR prevention)
    const crossComplaint = await app.inject({
      method: 'GET',
      url: `/api/v1/complaints/${created.id}`,
      headers: { cookie: cookieB },
    })
    expect(crossComplaint.statusCode).toBe(404)

    const crossEvidence = await app.inject({
      method: 'GET',
      url: `/api/v1/complaints/${created.id}/evidence/${evidence.id}`,
      headers: { cookie: cookieB },
    })
    expect(crossEvidence.statusCode).toBe(404)
  })
})
