import { newDb } from 'pg-mem'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildApp } from '../src/app.js'
import { loadConfig } from '../src/config/env.js'
import type { Database, QueryExecutor } from '../src/database/client.js'
import { runMigrationsAndSeeds } from '../src/database/migrate.js'
import { isSafeHttpsUrl } from '../src/modules/routing/routes.js'

function createInMemoryDb(): Database {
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

describe('Phase 6 routing, location, and map endpoints', () => {
  let db: Database
  let app: Awaited<ReturnType<typeof buildApp>>

  beforeAll(async () => {
    db = createInMemoryDb()
    await runMigrationsAndSeeds(db)
    app = await buildApp(
      db,
      loadConfig({
        NODE_ENV: 'test',
        ENABLE_DEMO_ADMIN: 'true',
        DEMO_ADMIN_TOKEN: 'test-admin-token',
      }),
    )
  })

  afterAll(async () => {
    await app.close()
    await db.close()
  })

  it('rejects missing city or state instead of matching Bengaluru rules', async () => {
    const missingCity = await app.inject({
      method: 'POST',
      url: '/api/v1/routing/resolve',
      payload: {
        category: 'roads',
        state: 'Karnataka',
        jurisdictionStatus: 'confirmed',
      },
    })
    expect(missingCity.statusCode).toBe(200)
    expect(missingCity.json().routing.submissionMode).toBe('internal')
    expect(missingCity.json().routing.verified).toBe(false)
    expect(missingCity.json().routing.authority).toBeNull()

    const missingState = await app.inject({
      method: 'POST',
      url: '/api/v1/routing/resolve',
      payload: {
        category: 'roads',
        city: 'Bengaluru',
        jurisdictionStatus: 'confirmed',
      },
    })
    expect(missingState.statusCode).toBe(200)
    expect(missingState.json().routing.submissionMode).toBe('internal')
    expect(missingState.json().routing.verified).toBe(false)
  })

  it('matches verified Bengaluru and Mysuru authorities when jurisdiction is confirmed', async () => {
    const mysuru = await app.inject({
      method: 'POST',
      url: '/api/v1/routing/resolve',
      payload: {
        category: 'roads',
        city: 'Mysore',
        state: 'Karnataka',
        jurisdictionStatus: 'confirmed',
      },
    })
    expect(mysuru.statusCode).toBe(200)
    expect(mysuru.json().routing.verified).toBe(true)
    expect(mysuru.json().routing.submissionMode).toBe('assisted')
    expect(mysuru.json().routing.authority.name).toContain('Mysuru')
    expect(mysuru.json().routing.safePortalUrl).toBe(
      'https://mysurucity.mrc.gov.in',
    )

    const unknownJurisdiction = await app.inject({
      method: 'POST',
      url: '/api/v1/routing/resolve',
      payload: {
        category: 'roads',
        city: 'Bengaluru',
        state: 'Karnataka',
        jurisdictionStatus: 'unknown',
      },
    })
    expect(unknownJurisdiction.json().routing.verified).toBe(false)
    expect(unknownJurisdiction.json().routing.submissionMode).toBe('internal')
  })

  it('validates safe HTTPS URLs and rejects unsafe schemes', () => {
    expect(isSafeHttpsUrl('https://bbmp.gov.in')).toBe(true)
    expect(isSafeHttpsUrl('javascript:alert(1)')).toBe(false)
    expect(isSafeHttpsUrl('http://insecure.example')).toBe(false)
  })

  it('handles location search, reverse geocoding, and owned complaint map access', async () => {
    const search = await app.inject({
      method: 'GET',
      url: '/api/v1/locations/search?q=Mysuru',
    })
    expect(search.statusCode).toBe(200)
    expect(search.json().results.length).toBeGreaterThanOrEqual(1)

    const reverse = await app.inject({
      method: 'POST',
      url: '/api/v1/locations/reverse',
      payload: { latitude: 12.3051, longitude: 76.6054 },
    })
    expect(reverse.statusCode).toBe(200)
    expect(reverse.json().location.city).toBe('Mysuru')

    const invalidReverse = await app.inject({
      method: 'POST',
      url: '/api/v1/locations/reverse',
      payload: { latitude: 999, longitude: 76.6 },
    })
    expect(invalidReverse.statusCode).toBe(400)

    const unauthMap = await app.inject({
      method: 'GET',
      url: '/api/v1/complaints/map',
    })
    expect(unauthMap.statusCode).toBe(401)

    const unauthAdminMap = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/map',
    })
    expect(unauthAdminMap.statusCode).toBe(401)
  })
})
