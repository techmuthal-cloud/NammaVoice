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

export function createPgDatabase(connectionString: string): Database {
  const pool = new Pool({ connectionString })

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
