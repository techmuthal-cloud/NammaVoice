import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { newDb } from 'pg-mem'
import { buildApp } from '../src/app.js'
import { loadConfig } from '../src/config/env.js'
import type { Database, QueryExecutor } from '../src/database/client.js'

function createMemDb(): Database {
  const mem = newDb()
  const pg = mem.adapters.createPg()
  const pool = new pg.Pool()
  return {
    async query(text, params) {
      const res = await pool.query(text, params)
      return { rows: res.rows, rowCount: res.rowCount }
    },
    async transaction<T>(fn: (tx: QueryExecutor) => Promise<T>) {
      return fn(this)
    },
    async close() {
      await pool.end()
    },
  }
}

describe('POST /api/v1/ai/extract (keyless fallback & safety)', () => {
  let db: Database
  let app: Awaited<ReturnType<typeof buildApp>>

  beforeAll(async () => {
    db = createMemDb()
    app = await buildApp(db, loadConfig({ NODE_ENV: 'test' }))
  })

  afterAll(async () => {
    await app.close()
    await db.close()
  })

  it('extracts Kannada+English complaint deterministically without API keys', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/extract',
      payload: {
        text: 'ನಮ್ಮ area ಅಲ್ಲಿ four days ಇಂದ water supply ಇಲ್ಲ. Government school ಹತ್ತಿರ.',
        locale: 'kn-IN',
      },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json().extracted
    expect(body.provider).toBe('deterministic')
    expect(body.category).toBe('water')
    expect(body.reportedDuration).toBe('4 days')
    expect(body.landmark).toContain('Government school')
    expect(body.detectedLanguageLabel).toBe('Kannada + English')
  })

  it('rejects empty extraction requests', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/ai/extract',
      payload: { text: '' },
    })
    expect(res.statusCode).toBe(400)
  })
})
