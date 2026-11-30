import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { newDb } from 'pg-mem'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildApp } from '../src/app.js'
import { loadConfig } from '../src/config/env.js'
import type { Database, QueryExecutor } from '../src/database/client.js'
import { runMigrationsAndSeeds } from '../src/database/migrate.js'
import { hashPassword } from '../src/modules/auth/password.js'

function createInMemoryDatabase(): Database {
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

describe('Security, Operator Auth, RBAC, Municipal Workflow, Recovery & Privacy Tests', () => {
  let db: Database
  let uploadDir: string
  let app: Awaited<ReturnType<typeof buildApp>>

  const adminId = crypto.randomUUID()
  const officerId = crypto.randomUUID()
  const moderatorId = crypto.randomUUID()
  const disabledId = crypto.randomUUID()

  beforeAll(async () => {
    db = createInMemoryDatabase()
    await runMigrationsAndSeeds(db)
    uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nv-rbac-'))
    app = await buildApp(
      db,
      loadConfig({
        NODE_ENV: 'test',
        UPLOAD_DIR: uploadDir,
      }),
    )

    const now = new Date().toISOString()
    await db.query(
      `INSERT INTO operators (id, username, display_name, password_hash, role, department_id, jurisdiction_city, disabled, created_at, updated_at)
       VALUES
         ($1, 'admin_user', 'Demo Admin', $2, 'admin', NULL, NULL, FALSE, $3, $3),
         ($4, 'water_officer', 'Water Officer', $2, 'officer', 'water', 'Bengaluru', FALSE, $3, $3),
         ($5, 'mod_user', 'Moderator', $2, 'moderator', NULL, NULL, FALSE, $3, $3),
         ($6, 'locked_user', 'Disabled User', $2, 'officer', 'roads', 'Bengaluru', TRUE, $3, $3)`,
      [
        adminId,
        hashPassword('StrongOperatorPass!2026'),
        now,
        officerId,
        moderatorId,
        disabledId,
      ],
    )
  })

  afterAll(async () => {
    await app.close()
    await db.close()
    await fs.rm(uploadDir, { recursive: true, force: true })
  })

  it('enforces scrypt login, generic error on bad password/disabled user, CSRF on mutations, and logout', async () => {
    const badPass = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/auth/login',
      payload: { username: 'admin_user', password: 'WrongPassword123' },
    })
    expect(badPass.statusCode).toBe(401)
    expect(badPass.json().error.message).toBe('Invalid operator credentials.')

    const disabledLogin = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/auth/login',
      payload: { username: 'locked_user', password: 'StrongOperatorPass!2026' },
    })
    expect(disabledLogin.statusCode).toBe(401)
    expect(disabledLogin.json().error.message).toBe(
      'Invalid operator credentials.',
    )

    const loginOk = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/auth/login',
      payload: { username: 'admin_user', password: 'StrongOperatorPass!2026' },
    })
    expect(loginOk.statusCode).toBe(200)
    const opCookie = String(loginOk.headers['set-cookie']).split(';')[0]
    const csrfToken = loginOk.json().csrfToken as string
    expect(csrfToken).toBeTruthy()

    // Mutation without CSRF header fails 403 CSRF_INVALID
    const missingCsrf = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/operators',
      headers: { cookie: opCookie },
      payload: {
        username: 'new_op',
        displayName: 'New Op',
        password: 'AnotherStrongPass!2026',
        role: 'officer',
      },
    })
    expect(missingCsrf.statusCode).toBe(403)
    expect(missingCsrf.json().error.code).toBe('CSRF_INVALID')

    // Logout with CSRF invalidates cookie
    const logoutOk = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/auth/logout',
      headers: { cookie: opCookie, 'x-csrf-token': csrfToken },
    })
    expect(logoutOk.statusCode).toBe(200)

    const afterLogout = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/auth/me',
      headers: { cookie: opCookie },
    })
    expect(afterLogout.statusCode).toBe(401)
  })

  it('enforces RBAC permissions, department scope, municipal assignment/escalation, and audit logs', async () => {
    const sessA = await app.inject({ method: 'POST', url: '/api/v1/session' })
    const cookieA = String(sessA.headers['set-cookie']).split(';')[0]

    const roadComplaintRes = await app.inject({
      method: 'POST',
      url: '/api/v1/complaints',
      headers: { cookie: cookieA, 'idempotency-key': 'rbac-road-1' },
      payload: {
        draftId: 'rbac-road-1',
        category: 'roads',
        title: 'Road pothole in Indiranagar',
        description: 'Large road pothole near bus stand.',
        preferredLanguage: 'en-IN',
        urgency: 'high',
        location: {
          mode: 'manual',
          address: '100 Feet Rd',
          landmark: 'Bus stand',
          city: 'Bengaluru',
          state: 'Karnataka',
          jurisdictionStatus: 'confirmed',
          confirmed: true,
        },
      },
    })
    expect(roadComplaintRes.statusCode).toBe(201)
    const roadId = roadComplaintRes.json().complaint.id

    // Officer scoped to 'water' cannot inspect or modify 'roads' complaint or read audit logs
    const offLogin = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/auth/login',
      payload: {
        username: 'water_officer',
        password: 'StrongOperatorPass!2026',
      },
    })
    const offCookie = String(offLogin.headers['set-cookie']).split(';')[0]
    const offCsrf = offLogin.json().csrfToken as string

    const offDetail = await app.inject({
      method: 'GET',
      url: `/api/v1/admin/complaints/${roadId}`,
      headers: { cookie: offCookie },
    })
    expect(offDetail.statusCode).toBe(403)
    expect(offDetail.json().error.code).toBe('SCOPE_FORBIDDEN')

    const offAudit = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/audit-logs',
      headers: { cookie: offCookie },
    })
    expect(offAudit.statusCode).toBe(403)

    // Moderator can assign to 'water' queue & read audit logs, but cannot manage operator accounts
    const modLogin = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/auth/login',
      payload: { username: 'mod_user', password: 'StrongOperatorPass!2026' },
    })
    const modCookie = String(modLogin.headers['set-cookie']).split(';')[0]
    const modCsrf = modLogin.json().csrfToken as string

    const modCreateOp = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/operators',
      headers: { cookie: modCookie, 'x-csrf-token': modCsrf },
      payload: {
        username: 'unauth_op',
        displayName: 'Should Fail',
        password: 'AnotherStrongPass!2026',
        role: 'officer',
      },
    })
    expect(modCreateOp.statusCode).toBe(403)

    const assignRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/complaints/${roadId}/assign`,
      headers: { cookie: modCookie, 'x-csrf-token': modCsrf },
      payload: { department: 'water', serviceDeadlineHours: 48 },
    })
    expect(assignRes.statusCode).toBe(200)
    expect(assignRes.json().complaint.assignedDepartment).toBe('water')

    // Now the 'water' officer CAN escalate and reject/resolve after assignment
    const offEscalate = await app.inject({
      method: 'POST',
      url: `/api/v1/admin/complaints/${roadId}/escalate`,
      headers: { cookie: offCookie, 'x-csrf-token': offCsrf },
      payload: { reason: 'Near school crossing, immediate attention required' },
    })
    expect(offEscalate.statusCode).toBe(200)

    const rejectNoDetail = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/complaints/${roadId}/status`,
      headers: { cookie: offCookie, 'x-csrf-token': offCsrf },
      payload: { status: 'rejected' },
    })
    expect(rejectNoDetail.statusCode).toBe(400)

    const modAudit = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/audit-logs',
      headers: { cookie: modCookie },
    })
    expect(modAudit.statusCode).toBe(200)
    expect(
      modAudit
        .json()
        .auditLogs.some(
          (l: { action: string }) => l.action === 'complaint_escalated',
        ),
    ).toBe(true)
  })

  it('supports high-entropy complaint recovery, citizen reopen after resolution, and privacy record deletion', async () => {
    const sessA = await app.inject({ method: 'POST', url: '/api/v1/session' })
    const cookieA = String(sessA.headers['set-cookie']).split(';')[0]
    const sessB = await app.inject({ method: 'POST', url: '/api/v1/session' })
    const cookieB = String(sessB.headers['set-cookie']).split(';')[0]

    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/complaints',
      headers: { cookie: cookieA, 'idempotency-key': 'recover-1' },
      payload: {
        draftId: 'recover-1',
        category: 'garbage',
        title: 'Overflowing bin near market',
        description: 'Garbage has piled up for 5 days.',
        preferredLanguage: 'en-IN',
        urgency: 'medium',
        location: {
          mode: 'manual',
          address: 'Market Rd',
          landmark: 'KR Market',
          city: 'Bengaluru',
          state: 'Karnataka',
          jurisdictionStatus: 'confirmed',
          confirmed: true,
        },
      },
    })
    expect(createRes.statusCode).toBe(201)
    const { complaint, recoveryCode } = createRes.json()
    expect(recoveryCode).toMatch(/^NVRC-/)

    // Reference ID alone with wrong recovery code fails 404
    const badRec = await app.inject({
      method: 'POST',
      url: '/api/v1/complaints/recover',
      headers: { cookie: cookieB },
      payload: {
        reference: complaint.reference,
        recoveryCode: 'WRONG-CODE-1234',
      },
    })
    expect(badRec.statusCode).toBe(404)

    // Correct recovery code transfers access to Session B
    const okRec = await app.inject({
      method: 'POST',
      url: '/api/v1/complaints/recover',
      headers: { cookie: cookieB },
      payload: { reference: complaint.reference, recoveryCode },
    })
    expect(okRec.statusCode).toBe(200)

    // Admin resolves, then citizen (Session B) reopens with reason, then deletes record
    const adminLogin = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/auth/login',
      payload: { username: 'admin_user', password: 'StrongOperatorPass!2026' },
    })
    const adminCookie = String(adminLogin.headers['set-cookie']).split(';')[0]
    const adminCsrf = adminLogin.json().csrfToken as string

    const resUpdate = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/complaints/${complaint.id}/status`,
      headers: { cookie: adminCookie, 'x-csrf-token': adminCsrf },
      payload: { status: 'resolved', detail: 'Cleared bin' },
    })
    expect(resUpdate.statusCode).toBe(200)

    const reopenRes = await app.inject({
      method: 'POST',
      url: `/api/v1/complaints/${complaint.id}/reopen`,
      headers: { cookie: cookieB },
      payload: { reason: 'Garbage remains behind the stall' },
    })
    expect(reopenRes.statusCode).toBe(200)
    expect(reopenRes.json().complaint.status).toBe('reopened')

    const delRes = await app.inject({
      method: 'DELETE',
      url: `/api/v1/complaints/${complaint.id}`,
      headers: { cookie: cookieB },
    })
    expect(delRes.statusCode).toBe(200)

    const afterDel = await app.inject({
      method: 'GET',
      url: `/api/v1/complaints/${complaint.id}`,
      headers: { cookie: cookieB },
    })
    expect(afterDel.statusCode).toBe(404)
  })
})
