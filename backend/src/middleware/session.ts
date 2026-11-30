import crypto from 'node:crypto'
import type { FastifyReply, FastifyRequest } from 'fastify'
import type { AppConfig } from '../config/env.js'
import type { Database } from '../database/client.js'
import { AppError } from '../utils/errors.js'

export const SESSION_COOKIE_NAME = 'nv_session'
const SESSION_TTL_DAYS = 30

declare module 'fastify' {
  interface FastifyRequest {
    guestSessionId?: string
  }
}

export function shouldUseSecureCookie(
  request: FastifyRequest,
  config: AppConfig,
): boolean {
  if (config.cookieSecure === 'true') return true
  if (config.cookieSecure === 'false') return false
  return request.protocol === 'https' || config.nodeEnv === 'production'
}

export function hashSessionToken(token: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(token).digest('hex')
}

export async function createOrRestoreGuestSession(
  request: FastifyRequest,
  reply: FastifyReply,
  db: Database,
  config: AppConfig,
): Promise<{ sessionId: string; expiresAt: string }> {
  const existingToken = request.cookies[SESSION_COOKIE_NAME]
  if (existingToken) {
    const tokenHash = hashSessionToken(existingToken, config.sessionSecret)
    const found = await db.query<{ id: string; expires_at: string }>(
      `SELECT id, expires_at FROM guest_sessions
       WHERE token_hash = $1 AND expires_at > NOW()`,
      [tokenHash],
    )
    const row = found.rows[0]
    if (row) {
      return {
        sessionId: row.id,
        expiresAt: new Date(row.expires_at).toISOString(),
      }
    }
  }

  const rawToken = crypto.randomBytes(32).toString('base64url')
  const tokenHash = hashSessionToken(rawToken, config.sessionSecret)
  const sessionId = crypto.randomUUID()
  const expiresAt = new Date(
    Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString()

  await db.query(
    `INSERT INTO guest_sessions (id, token_hash, expires_at)
     VALUES ($1, $2, $3)`,
    [sessionId, tokenHash, expiresAt],
  )

  reply.setCookie(SESSION_COOKIE_NAME, rawToken, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureCookie(request, config),
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60,
  })

  return { sessionId, expiresAt }
}

export function buildRequireGuestSession(db: Database, config: AppConfig) {
  return async function requireGuestSession(request: FastifyRequest) {
    const token = request.cookies[SESSION_COOKIE_NAME]
    if (!token) {
      throw new AppError(
        401,
        'SESSION_REQUIRED',
        'An active anonymous guest session is required.',
      )
    }
    const tokenHash = hashSessionToken(token, config.sessionSecret)
    const found = await db.query<{ id: string }>(
      `SELECT id FROM guest_sessions
       WHERE token_hash = $1 AND expires_at > NOW()`,
      [tokenHash],
    )
    const row = found.rows[0]
    if (!row) {
      throw new AppError(
        401,
        'SESSION_EXPIRED',
        'Your guest session has expired or is invalid. Please start a new session.',
      )
    }
    request.guestSessionId = row.id
  }
}
