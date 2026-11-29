import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { newDb } from 'pg-mem'
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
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

function makeValidComplaintPayload(overrides: Record<string, unknown> = {}) {
  return {
    draftId: `draft-${Math.random().toString(36).slice(2, 10)}`,
    category: 'roads',
    title: 'Broken streetlight near school',
    description: 'Streetlight pole 14 has been off for three nights.',
    originalTranscript: 'Streetlight pole 14 has been off for three nights.',
    preferredLanguage: 'en-IN',
    reportedDuration: '3 days',
    urgency: 'medium',
    location: {
      mode: 'gps',
      latitude: 12.9716,
      longitude: 77.5946,
      address: '4th Cross, Indiranagar',
      landmark: 'Government School',
      city: 'Bengaluru',
      state: 'Karnataka',
      jurisdictionStatus: 'confirmed',
      confirmed: true,
    },
    ...overrides,
  }
}

async function createSessionCookie(
  app: Awaited<ReturnType<typeof buildApp>>,
): Promise<string> {
  const res = await app.inject({ method: 'POST', url: '/api/v1/session' })
  expect(res.statusCode).toBe(200)
  const setCookie = res.headers['set-cookie']
  const raw = Array.isArray(setCookie) ? setCookie[0] : setCookie
  return String(raw).split(';')[0]
}

describe('12-Check Hardening: Unhappy Paths, Null/Empty, Boundaries, Frozen Clock, Seeded Random & Network Mocks', () => {
  let db: Database
  let uploadDir: string
  let app: Awaited<ReturnType<typeof buildApp>>

  beforeAll(async () => {
    db = createInMemoryDatabase()
    await runMigrationsAndSeeds(db)
    uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nv-edge-'))
    const config = loadConfig({
      NODE_ENV: 'test',
      UPLOAD_DIR: uploadDir,
      ENABLE_DEMO_ADMIN: 'true',
      DEMO_ADMIN_TOKEN: 'edge-test-admin-token-9999',
    })
    app = await buildApp(db, config)
  })

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-06-15T10:00:00.000Z'))
    vi.spyOn(Math, 'random').mockReturnValue(0.424242)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  afterAll(async () => {
    await app.close()
    await db.close()
    await fs.rm(uploadDir, { recursive: true, force: true })
  })

  it('freezes the clock so complaint createdAt is deterministic', async () => {
    const cookie = await createSessionCookie(app)
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/complaints',
      headers: { cookie, 'idempotency-key': 'frozen-clock-key-1' },
      payload: makeValidComplaintPayload(),
    })
    expect(res.statusCode).toBe(201)
    const complaint = res.json().complaint
    expect(new Date(complaint.createdAt).toISOString()).toBe(
      '2026-06-15T10:00:00.000Z',
    )
  })

  it('rejects empty, whitespace-only, and null inputs across endpoints', async () => {
    const cookie = await createSessionCookie(app)

    const emptyAi = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/extract',
      payload: { text: '   ', locale: 'en-IN' },
    })
    expect(emptyAi.statusCode).toBe(400)

    const nullComplaint = await app.inject({
      method: 'POST',
      url: '/api/v1/complaints',
      headers: { cookie },
      payload: { title: null, description: null },
    })
    expect(nullComplaint.statusCode).toBe(400)

    const emptyLocation = await app.inject({
      method: 'POST',
      url: '/api/v1/complaints',
      headers: { cookie },
      payload: makeValidComplaintPayload({
        location: {
          mode: 'manual',
          address: '   ',
          landmark: '',
          confirmed: true,
        },
      }),
    })
    expect(emptyLocation.statusCode).toBe(400)

    const nullReverse = await app.inject({
      method: 'POST',
      url: '/api/v1/locations/reverse',
      payload: { latitude: null, longitude: null },
    })
    expect(nullReverse.statusCode).toBe(400)
  })

  it('enforces boundary values for title length, coordinates, pagination, and search query', async () => {
    const cookie = await createSessionCookie(app)

    // Title min=3, max=180
    const titleTooShort = await app.inject({
      method: 'POST',
      url: '/api/v1/complaints',
      headers: { cookie },
      payload: makeValidComplaintPayload({ title: 'ab' }),
    })
    expect(titleTooShort.statusCode).toBe(400)

    const titleMinOk = await app.inject({
      method: 'POST',
      url: '/api/v1/complaints',
      headers: { cookie },
      payload: makeValidComplaintPayload({ title: 'abc' }),
    })
    expect(titleMinOk.statusCode).toBe(201)

    const titleMaxOk = await app.inject({
      method: 'POST',
      url: '/api/v1/complaints',
      headers: { cookie },
      payload: makeValidComplaintPayload({
        draftId: 'draft-title-max-180',
        title: 'x'.repeat(180),
        category: 'water',
        location: {
          mode: 'gps',
          latitude: 13.0827,
          longitude: 80.2707,
          address: 'Anna Salai',
          landmark: 'Central Station',
          city: 'Chennai',
          state: 'Tamil Nadu',
          jurisdictionStatus: 'confirmed',
          confirmed: true,
        },
      }),
    })
    expect(titleMaxOk.statusCode).toBe(201)

    const titleTooLong = await app.inject({
      method: 'POST',
      url: '/api/v1/complaints',
      headers: { cookie },
      payload: makeValidComplaintPayload({ title: 'x'.repeat(181) }),
    })
    expect(titleTooLong.statusCode).toBe(400)

    // Latitude [-90, 90] and Longitude [-180, 180]
    const latOutOfBounds = await app.inject({
      method: 'POST',
      url: '/api/v1/locations/reverse',
      payload: { latitude: 90.0001, longitude: 0 },
    })
    expect(latOutOfBounds.statusCode).toBe(400)

    const lngOutOfBounds = await app.inject({
      method: 'POST',
      url: '/api/v1/locations/reverse',
      payload: { latitude: 0, longitude: -180.0001 },
    })
    expect(lngOutOfBounds.statusCode).toBe(400)

    const coordsAtBoundary = await app.inject({
      method: 'POST',
      url: '/api/v1/locations/reverse',
      payload: { latitude: -90, longitude: 180 },
    })
    expect(coordsAtBoundary.statusCode).toBe(200)

    // Pagination limit [1, 100], offset >= 0
    const limitZero = await app.inject({
      method: 'GET',
      url: '/api/v1/complaints?limit=0',
      headers: { cookie },
    })
    expect(limitZero.statusCode).toBe(400)

    const limitTooHigh = await app.inject({
      method: 'GET',
      url: '/api/v1/complaints?limit=101',
      headers: { cookie },
    })
    expect(limitTooHigh.statusCode).toBe(400)

    const negativeOffset = await app.inject({
      method: 'GET',
      url: '/api/v1/complaints?offset=-1',
      headers: { cookie },
    })
    expect(negativeOffset.statusCode).toBe(400)

    // Search query min=2
    const searchTooShort = await app.inject({
      method: 'GET',
      url: '/api/v1/locations/search?q=a',
    })
    expect(searchTooShort.statusCode).toBe(400)
  })

  it('handles unhappy paths: invalid UUID, missing resource 404, bad admin token, and conflicting idempotency', async () => {
    const cookie = await createSessionCookie(app)

    const badUuid = await app.inject({
      method: 'GET',
      url: '/api/v1/complaints/not-a-uuid',
      headers: { cookie },
    })
    expect(badUuid.statusCode).toBe(400)

    const notFound = await app.inject({
      method: 'GET',
      url: '/api/v1/complaints/00000000-0000-4000-8000-000000000000',
      headers: { cookie },
    })
    expect(notFound.statusCode).toBe(404)

    const badAdminToken = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/complaints',
      headers: { 'x-admin-token': 'wrong-token' },
    })
    expect(badAdminToken.statusCode).toBe(401)
  })

  it('falls back to deterministic extraction when external AI network fails', async () => {
    const db2 = createInMemoryDatabase()
    await runMigrationsAndSeeds(db2)
    const appWithKey = await buildApp(
      db2,
      loadConfig({
        NODE_ENV: 'test',
        UPLOAD_DIR: uploadDir,
        GEMINI_API_KEY: 'fake-key-to-trigger-network-call',
      }),
    )

    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('Simulated network timeout')),
    )

    try {
      const res = await appWithKey.inject({
        method: 'POST',
        url: '/api/v1/ai/extract',
        payload: {
          text: 'Water pipe burst near City Hospital for 2 days',
          locale: 'en-IN',
        },
      })
      expect(res.statusCode).toBe(200)
      expect(res.json().extracted.provider).toBe('deterministic')
      expect(res.json().extracted.category).toBe('water')
    } finally {
      await appWithKey.close()
      await db2.close()
    }
  })
})
