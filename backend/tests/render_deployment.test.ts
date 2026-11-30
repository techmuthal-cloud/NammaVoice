import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { newDb } from 'pg-mem'
import { buildApp } from '../src/app.js'
import { loadConfig } from '../src/config/env.js'
import {
  resolvePgSsl,
  type Database,
  type QueryExecutor,
} from '../src/database/client.js'
import { runMigrationsAndSeeds } from '../src/database/migrate.js'

const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49,
  0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06,
  0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44,
  0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00, 0x05, 0x00, 0x01, 0x0d,
  0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42,
  0x60, 0x82,
])

async function createMemDb(): Promise<Database> {
  const mem = newDb({ autoCreateForeignKeyIndices: true })
  const pg = mem.adapters.createPg()
  const pool = new pg.Pool()
  return {
    async query(text, params) {
      const res = await pool.query(text, params)
      return { rows: res.rows, rowCount: res.rowCount }
    },
    async transaction<T>(fn: (tx: QueryExecutor) => Promise<T>): Promise<T> {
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

describe('Render Single-Service Deployment, Proxy Security & DB Evidence Storage', () => {
  let db: Database
  let app: Awaited<ReturnType<typeof buildApp>>
  let tempDistDir: string

  beforeAll(async () => {
    db = await createMemDb()
    await runMigrationsAndSeeds(db)

    tempDistDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nv-render-dist-'))
    await fs.mkdir(path.join(tempDistDir, 'assets'), { recursive: true })
    await fs.writeFile(
      path.join(tempDistDir, 'index.html'),
      '<!doctype html><html><head><title>NammaVoice SPA</title></head><body><div id="root"></div></body></html>',
    )
    await fs.writeFile(
      path.join(tempDistDir, 'assets', 'app-abc123.js'),
      'console.log("nammavoice-bundle");',
    )

    const config = loadConfig({
      NODE_ENV: 'production',
      SERVE_FRONTEND: 'true',
      FRONTEND_DIST_DIR: tempDistDir,
      EVIDENCE_STORAGE: 'database',
      TRUST_PROXY: 'true',
      RENDER_EXTERNAL_URL: 'https://nammavoice.onrender.com',
      ENABLE_DEMO_ADMIN: 'false',
      APP_URL: 'https://nammavoice.antideploy.app',
      SESSION_SECRET: 'render-test-session-secret-0123456789',
    })
    app = await buildApp(db, config)
  })

  afterAll(async () => {
    await app.close()
    await db.close()
    await fs.rm(tempDistDir, { recursive: true, force: true })
  })

  it('resolves managed Postgres SSL automatically without breaking local Docker Compose hosts', () => {
    expect(
      resolvePgSsl(
        'postgresql://nammavoice:nammavoice@postgres:5432/nammavoice',
      ),
    ).toBeUndefined()
    expect(
      resolvePgSsl(
        'postgresql://nammavoice:nammavoice@localhost:5432/nammavoice',
      ),
    ).toBeUndefined()
    expect(
      resolvePgSsl(
        'postgresql://user:pass@dpg-xyz123-a.singapore-postgres.render.com/nammavoice',
      ),
    ).toEqual({ rejectUnauthorized: false })
    expect(
      resolvePgSsl(
        'postgresql://user:pass@dpg-xyz123-a.render.com/nammavoice?sslmode=disable',
      ),
    ).toBeUndefined()
  })

  it('serves React SPA routes and static bundles while preserving JSON 404 for unknown API paths', async () => {
    const rootRes = await app.inject({ method: 'GET', url: '/' })
    expect(rootRes.statusCode).toBe(200)
    expect(rootRes.headers['content-type']).toContain('text/html')
    expect(rootRes.body).toContain('NammaVoice SPA')

    const spaRoute = await app.inject({
      method: 'GET',
      url: '/report/location',
    })
    expect(spaRoute.statusCode).toBe(200)
    expect(spaRoute.body).toContain('NammaVoice SPA')

    const assetRes = await app.inject({
      method: 'GET',
      url: '/assets/app-abc123.js',
    })
    expect(assetRes.statusCode).toBe(200)
    expect(assetRes.headers['content-type']).toContain('application/javascript')
    expect(assetRes.headers['cache-control']).toContain('immutable')

    const missingAsset = await app.inject({
      method: 'GET',
      url: '/assets/missing.js',
    })
    expect(missingAsset.statusCode).toBe(404)
    expect(missingAsset.json().error.code).toBe('ASSET_NOT_FOUND')

    const missingApi = await app.inject({
      method: 'GET',
      url: '/api/v1/does-not-exist',
    })
    expect(missingApi.statusCode).toBe(404)
    expect(missingApi.headers['content-type']).toContain('application/json')
    expect(missingApi.json().error.code).toBe('NOT_FOUND')

    const ready = await app.inject({ method: 'GET', url: '/api/v1/ready' })
    expect(ready.statusCode).toBe(200)
    expect(ready.json()).toEqual({ status: 'ready', database: 'connected' })
  })

  it('enforces reverse-proxy Secure cookies, rejects spoofed Origin on mutations, and keeps admin locked by default', async () => {
    const blockedOrigin = await app.inject({
      method: 'POST',
      url: '/api/v1/session',
      headers: {
        origin: 'https://attacker.example',
        host: 'nammavoice.onrender.com',
        'x-forwarded-proto': 'https',
      },
    })
    expect(blockedOrigin.statusCode).toBe(403)
    expect(blockedOrigin.json().error.code).toBe('ORIGIN_FORBIDDEN')

    const allowedSession = await app.inject({
      method: 'POST',
      url: '/api/v1/session',
      headers: {
        origin: 'https://nammavoice.onrender.com',
        host: 'nammavoice.onrender.com',
        'x-forwarded-proto': 'https',
      },
    })
    expect(allowedSession.statusCode).toBe(200)
    const cookieHeader = String(allowedSession.headers['set-cookie'])
    expect(cookieHeader).toContain('nv_session=')
    expect(cookieHeader).toContain('HttpOnly')
    expect(cookieHeader).toContain('Secure')
    expect(cookieHeader).toContain('SameSite=Lax')

    const adminLocked = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/complaints',
    })
    expect(adminLocked.statusCode).toBe(403)
    expect(adminLocked.json().error.code).toBe('ADMIN_DISABLED')

    const antideployOrigin = await app.inject({
      method: 'POST',
      url: '/api/v1/session',
      headers: {
        origin: 'https://nammavoice.antideploy.app',
        host: 'nammavoice.antideploy.app',
        'x-forwarded-proto': 'https',
      },
    })
    expect(antideployOrigin.statusCode).toBe(200)
  })

  it('persists and serves bounded evidence bytes from PostgreSQL without ephemeral disk files', async () => {
    const sessRes = await app.inject({ method: 'POST', url: '/api/v1/session' })
    const rawSetCookie = String(sessRes.headers['set-cookie'])
    const cookie = rawSetCookie.split(';')[0] ?? ''

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/complaints',
      headers: { cookie, 'idempotency-key': 'render-db-ev-1' },
      payload: {
        draftId: 'render-db-ev-1',
        category: 'roads',
        title: 'Database evidence persistence check',
        description: 'Testing DB-backed evidence upload for cloud deploys.',
        preferredLanguage: 'en-IN',
        urgency: 'medium',
        location: {
          mode: 'manual',
          address: 'Indiranagar, Bengaluru',
          landmark: 'CMH Road',
          city: 'Bengaluru',
          state: 'Karnataka',
          confirmed: true,
        },
      },
    })
    expect(createRes.statusCode).toBe(201)
    const complaintId = createRes.json().complaint.id as string

    const boundary = '----RenderEvidenceBoundary'
    const multipartBody = Buffer.concat([
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="pothole.png"\r\nContent-Type: image/png\r\n\r\n`,
      ),
      VALID_PNG,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ])

    const uploadRes = await app.inject({
      method: 'POST',
      url: `/api/v1/complaints/${complaintId}/evidence`,
      headers: {
        cookie,
        'content-type': `multipart/form-data; boundary=${boundary}`,
      },
      payload: multipartBody,
    })
    expect(uploadRes.statusCode).toBe(201)
    const evidenceId = uploadRes.json().evidence.id as string

    const fetched = await app.inject({
      method: 'GET',
      url: `/api/v1/complaints/${complaintId}/evidence/${evidenceId}`,
      headers: { cookie },
    })
    expect(fetched.statusCode).toBe(200)
    expect(fetched.headers['content-type']).toContain('image/png')
    expect(Buffer.compare(fetched.rawPayload, VALID_PNG)).toBe(0)

    const delRes = await app.inject({
      method: 'DELETE',
      url: `/api/v1/complaints/${complaintId}`,
      headers: { cookie },
    })
    expect(delRes.statusCode).toBe(200)
  })
})
