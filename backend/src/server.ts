import { buildApp } from './app.js'
import { loadConfig } from './config/env.js'
import { createPgDatabase } from './database/client.js'
import { runMigrationsAndSeeds } from './database/migrate.js'

async function start() {
  const config = loadConfig()
  const db = createPgDatabase(config.databaseUrl)

  await runMigrationsAndSeeds(db)
  const app = await buildApp(db, config)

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
