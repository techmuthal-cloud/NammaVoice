import { Pool, type PoolClient, type QueryResultRow } from 'pg'

export interface QueryExecutor {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[],
  ): Promise<{ rows: T[]; rowCount: number | null }>
}

export interface Database extends QueryExecutor {
  transaction<T>(fn: (tx: QueryExecutor) => Promise<T>): Promise<T>
  close(): Promise<void>
}

export interface PgDatabaseOptions {
  sslMode?: 'auto' | 'true' | 'false'
  rejectUnauthorized?: boolean
}

const LOCAL_DB_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '::1',
  'postgres',
  'db',
])

export function resolvePgSsl(
  connectionString: string,
  options: PgDatabaseOptions = {},
): { rejectUnauthorized: boolean } | undefined {
  const mode = options.sslMode ?? 'auto'
  if (mode === 'false') return undefined

  const rejectUnauthorized = options.rejectUnauthorized ?? false
  if (mode === 'true') {
    return { rejectUnauthorized }
  }

  try {
    const parsed = new URL(connectionString)
    const host = parsed.hostname.toLowerCase()
    const sslParam = parsed.searchParams.get('sslmode')?.toLowerCase()
    if (sslParam === 'disable') return undefined
    if (
      sslParam === 'require' ||
      sslParam === 'verify-ca' ||
      sslParam === 'verify-full'
    ) {
      return { rejectUnauthorized }
    }
    return LOCAL_DB_HOSTS.has(host) ? undefined : { rejectUnauthorized }
  } catch {
    return undefined
  }
}

export function createPgDatabase(
  connectionString: string,
  options: PgDatabaseOptions = {},
): Database {
  const ssl = resolvePgSsl(connectionString, options)
  const pool = new Pool({
    connectionString,
    ...(ssl ? { ssl } : {}),
  })

  return {
    async query<T extends QueryResultRow = QueryResultRow>(
      text: string,
      params?: unknown[],
    ) {
      const result = await pool.query<T>(text, params)
      return { rows: result.rows, rowCount: result.rowCount }
    },
    async transaction<T>(fn: (tx: QueryExecutor) => Promise<T>): Promise<T> {
      const client: PoolClient = await pool.connect()
      try {
        await client.query('BEGIN')
        const tx: QueryExecutor = {
          async query<R extends QueryResultRow = QueryResultRow>(
            text: string,
            params?: unknown[],
          ) {
            const res = await client.query<R>(text, params)
            return { rows: res.rows, rowCount: res.rowCount }
          },
        }
        const value = await fn(tx)
        await client.query('COMMIT')
        return value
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
