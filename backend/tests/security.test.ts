import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { newDb } from 'pg-mem'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildApp } from '../src/app.js'
import { loadConfig } from '../src/config/env.js'
import type { Database, QueryExecutor } from '../src/database/client.js'
import { runMigrationsAndSeeds } from '../src/database/migrate.js'
import { isSafeOfficialPortalUrl } from '../src/modules/routing/routes.js'

function createDb(): Database {
  const mem = newDb({ autoCreateForeignKeyIndices: true })
  const pg = mem.adapters.createPg()
  const pool = new pg.Pool()
  return {
    async query(text, params) {
      const res = await pool.query(text, params)
      return { rows: res.rows, rowCount: res.rowCount }
    },
    async transaction<T>(fn: (tx: QueryExecutor) => Promise<T>) {
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        const tx: QueryExecutor = {
          async query(text, params) {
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

describe('Phase 7 Security, Access Control, Upload, and Routing Regression Tests', () => {
  let db: Database
  let uploadDir: string
  let defaultApp: Awaited<ReturnType<typeof buildApp>>
  let adminEnabledApp: Awaited<ReturnType<typeof buildApp>>

  beforeAll(async () => {
    db = createDb()
    await runMigrationsAndSeeds(db)
    uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nv-sec-'))
    defaultApp = await buildApp(
      db,
      loadConfig({
        NODE_ENV: 'test',
        UPLOAD_DIR: uploadDir,
        ENABLE_DEMO_ADMIN: 'false',
      }),
    )
    adminEnabledApp = await buildApp(
      db,
      loadConfig({
        NODE_ENV: 'test',
        UPLOAD_DIR: uploadDir,
        ENABLE_DEMO_ADMIN: 'true',
        DEMO_ADMIN_TOKEN: 'strong-local-test-token-1234',
      }),
    )
  })

  afterAll(async () => {
    await defaultApp.close()
    await adminEnabledApp.close()
    await db.close()
    await fs.rm(uploadDir, { recursive: true, force: true })
  })

  it('disables admin endpoints when ENABLE_DEMO_ADMIN=false', async () => {
    const res = await defaultApp.inject({
      method: 'GET',
      url: '/api/v1/admin/complaints',
    })
    expect(res.statusCode).toBe(403)
    expect(res.json().error.code).toBe('ADMIN_DISABLED')

    const mapRes = await defaultApp.inject({
      method: 'GET',
      url: '/api/v1/admin/map',
    })
    expect(mapRes.statusCode).toBe(403)
  })

  it('requires confirmed jurisdiction and rejects candidate/ambiguous routing', async () => {
    const candidate = await defaultApp.inject({
      method: 'POST',
      url: '/api/v1/routing/resolve',
      payload: {
        category: 'roads',
        city: 'Bengaluru',
        state: 'Karnataka',
        jurisdictionStatus: 'candidate',
      },
    })
    expect(candidate.statusCode).toBe(200)
    expect(candidate.json().routing.verified).toBe(false)
    expect(candidate.json().routing.submissionMode).toBe('internal')
  })

  it('rejects untrusted external portal domains even over HTTPS', () => {
    expect(isSafeOfficialPortalUrl('https://bbmp.gov.in')).toBe(true)
    expect(isSafeOfficialPortalUrl('https://mysurucity.mrc.gov.in')).toBe(true)
    expect(isSafeOfficialPortalUrl('https://evil-phishing.example.com')).toBe(
      false,
    )
    expect(isSafeOfficialPortalUrl('javascript:alert(1)')).toBe(false)
  })

  it('prevents cross-session IDOR on complaint, history, and evidence endpoints and validates file signatures', async () => {
    const sessA = await defaultApp.inject({
      method: 'POST',
      url: '/api/v1/session',
    })
    const cookieA = sessA.headers['set-cookie'] as string

    const sessB = await defaultApp.inject({
      method: 'POST',
      url: '/api/v1/session',
    })
    const cookieB = sessB.headers['set-cookie'] as string

    const created = await defaultApp.inject({
      method: 'POST',
      url: '/api/v1/complaints',
      headers: { cookie: cookieA, 'idempotency-key': 'sec-1' },
      payload: {
        draftId: 'sec-1',
        category: 'roads',
        title: "'; DROP TABLE complaints; --",
        description: '<script>alert(1)</script> Pothole near school',
        preferredLanguage: 'en-IN',
        urgency: 'medium',
        location: {
          mode: 'manual',
          address: '4th Cross',
          landmark: 'School',
          confirmed: true,
        },
      },
    })
    expect(created.statusCode).toBe(201)
    const complaintId = created.json().complaint.id as string

    // Session B cannot read Session A's complaint or history
    const bComplaint = await defaultApp.inject({
      method: 'GET',
      url: `/api/v1/complaints/${complaintId}`,
      headers: { cookie: cookieB },
    })
    expect(bComplaint.statusCode).toBe(404)

    const bHistory = await defaultApp.inject({
      method: 'GET',
      url: `/api/v1/complaints/${complaintId}/history`,
      headers: { cookie: cookieB },
    })
    expect(bHistory.statusCode).toBe(404)

    // Reject fake image (.jpg with HTML/script payload)
    const boundary = '----nvboundary'
    const fakeBody = Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="../../evil.jpg"\r\nContent-Type: image/jpeg\r\n\r\n<script>alert(1)</script>\r\n--${boundary}--\r\n`,
    )
    const fakeUpload = await defaultApp.inject({
      method: 'POST',
      url: `/api/v1/complaints/${complaintId}/evidence`,
      headers: {
        cookie: cookieA,
        'content-type': `multipart/form-data; boundary=${boundary}`,
      },
      payload: fakeBody,
    })
    expect(fakeUpload.statusCode).toBe(415)

    // Accept valid PNG magic bytes and enforce ownership on retrieval
    const pngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ])
    const validBody = Buffer.concat([
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="../../photo.png"\r\nContent-Type: image/png\r\n\r\n`,
      ),
      pngBytes,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ])
    const validUpload = await defaultApp.inject({
      method: 'POST',
      url: `/api/v1/complaints/${complaintId}/evidence`,
      headers: {
        cookie: cookieA,
        'content-type': `multipart/form-data; boundary=${boundary}`,
      },
      payload: validBody,
    })
    expect(validUpload.statusCode).toBe(201)
    const evidenceId = validUpload.json().evidence.id as string

    const ownerFetch = await defaultApp.inject({
      method: 'GET',
      url: `/api/v1/complaints/${complaintId}/evidence/${evidenceId}`,
      headers: { cookie: cookieA },
    })
    expect(ownerFetch.statusCode).toBe(200)

    const crossFetch = await defaultApp.inject({
      method: 'GET',
      url: `/api/v1/complaints/${complaintId}/evidence/${evidenceId}`,
      headers: { cookie: cookieB },
    })
    expect(crossFetch.statusCode).toBe(404)
  })
})
