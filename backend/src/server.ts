import { buildApp } from './app.js'
import { loadConfig } from './config/env.js'
import {
  createPgDatabase,
  type Database,
  type QueryExecutor,
} from './database/client.js'
import { runMigrationsAndSeeds } from './database/migrate.js'

async function createDevInMemoryDatabase(): Promise<Database> {
  const { newDb } = await import('pg-mem')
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

async function start() {
  const config = loadConfig()
  const useInMemory =
    process.env.USE_IN_MEMORY_DB === 'true' && config.nodeEnv !== 'production'
  const db = useInMemory
    ? await createDevInMemoryDatabase()
    : createPgDatabase(config.databaseUrl, {
        sslMode: config.databaseSsl,
        rejectUnauthorized: config.databaseSslRejectUnauthorized,
      })

  await runMigrationsAndSeeds(db)
  const app = await buildApp(db, config)
  if (config.nodeEnv === 'production' && config.usesDefaultSessionSecret) {
    app.log.warn(
      'SESSION_SECRET is not set; using fallback signing key. Set SESSION_SECRET in managed cloud deployments.',
    )
  }

  const shutdown = async () => {
    await app.close()
    await db.close()
    process.exit(0)
  }

  process.on('SIGINT', () => void shutdown())
  process.on('SIGTERM', () => void shutdown())

  await app.listen({ port: config.port, host: config.host })
}

void start()
