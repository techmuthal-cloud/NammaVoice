/* global process, console */
import crypto from 'node:crypto'
import type { OperatorRole } from '@nammavoice/shared-types'
import { loadConfig } from '../config/env.js'
import { createPgDatabase } from '../database/client.js'
import { runMigrationsAndSeeds } from '../database/migrate.js'
import { hashPassword } from '../modules/auth/password.js'

async function main() {
  const [username, password, roleArg = 'admin', displayNameArg] =
    process.argv.slice(2)
  if (!username || !password || password.length < 10) {
    console.error(
      'Usage: tsx src/scripts/provision-admin.ts <username> <password (min 10 chars)> [officer|moderator|admin] [displayName]',
    )
    process.exit(1)
  }

  const role: OperatorRole =
    roleArg === 'officer' || roleArg === 'moderator' ? roleArg : 'admin'
  const displayName = displayNameArg ?? `Demo ${role} (${username})`

  const config = loadConfig()
  const db = createPgDatabase(config.databaseUrl)
  try {
    await runMigrationsAndSeeds(db)
    const id = crypto.randomUUID()
    const now = new Date().toISOString()
    await db.query(
      `INSERT INTO operators (id, username, display_name, password_hash, role, disabled, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, FALSE, $6, $6)
       ON CONFLICT (username) DO UPDATE SET
         password_hash = EXCLUDED.password_hash,
         role = EXCLUDED.role,
         disabled = FALSE,
         updated_at = EXCLUDED.updated_at`,
      [id, username, displayName, hashPassword(password), role, now],
    )
    console.log(
      `Provisioned demo ${role} operator "${username}" (note: demonstration role only).`,
    )
  } finally {
    await db.close()
  }
}

void main()
