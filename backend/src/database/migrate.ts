import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Database } from './client.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const migrationsDir = path.resolve(__dirname, '../../migrations')
const seedsDir = path.resolve(__dirname, '../../seeds')

export async function runMigrationsAndSeeds(db: Database): Promise<void> {
  await db.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)

  const migrationFiles = (await fs.readdir(migrationsDir))
    .filter((f) => f.endsWith('.sql'))
    .sort()

  for (const file of migrationFiles) {
    const existing = await db.query<{ version: string }>(
      'SELECT version FROM schema_migrations WHERE version = $1',
      [file],
    )
    if (existing.rows.length > 0) continue

    const sql = await fs.readFile(path.join(migrationsDir, file), 'utf8')
    await db.transaction(async (tx) => {
      await tx.query(sql)
      await tx.query('INSERT INTO schema_migrations (version) VALUES ($1)', [
        file,
      ])
    })
  }

  const seedFiles = (await fs.readdir(seedsDir))
    .filter((f) => f.endsWith('.sql'))
    .sort()

  for (const file of seedFiles) {
    const sql = await fs.readFile(path.join(seedsDir, file), 'utf8')
    await db.query(sql)
  }
}
