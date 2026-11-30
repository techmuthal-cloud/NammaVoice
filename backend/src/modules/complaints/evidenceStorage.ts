import fs from 'node:fs/promises'
import path from 'node:path'
import type { AppConfig } from '../../config/env.js'
import { AppError } from '../../utils/errors.js'

export interface StoredEvidenceSource {
  storage_key: string
  content_base64?: string | null
}

/**
 * Persists validated evidence bytes either as bounded base64 in PostgreSQL
 * (`database` mode, suitable for ephemeral cloud containers like Render) or on
 * local disk.
 */
export async function persistEvidenceBytes(
  buffer: Buffer,
  storageKey: string,
  config: AppConfig,
): Promise<string | null> {
  if (config.evidenceStorage === 'filesystem') {
    await fs.mkdir(config.uploadDir, { recursive: true })
    const safePath = path.join(
      path.resolve(config.uploadDir),
      path.basename(storageKey),
    )
    await fs.writeFile(safePath, buffer)
    return null
  }
  return buffer.toString('base64')
}

/**
 * Loads evidence bytes from PostgreSQL when present, falling back cleanly
 * to the configured local upload directory for legacy filesystem rows.
 */
export async function loadEvidenceBytes(
  row: StoredEvidenceSource,
  config: AppConfig,
): Promise<Buffer> {
  if (row.content_base64) {
    return Buffer.from(row.content_base64, 'base64')
  }

  const safePath = path.join(
    path.resolve(config.uploadDir),
    path.basename(row.storage_key),
  )
  try {
    return await fs.readFile(safePath)
  } catch (err) {
    const code = (err as { code?: string }).code
    if (code === 'ENOENT') {
      throw new AppError(404, 'NOT_FOUND', 'Evidence file not found.')
    }
    throw err
  }
}
