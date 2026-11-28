import assert from 'node:assert/strict'
import fs from 'node:fs/promises'

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000'

async function main() {
  const verifyIndex = process.argv.indexOf('--verify-id')
  const stateFile = process.env.SMOKE_STATE_FILE ?? '/tmp/nv-smoke-state.json'

  if (verifyIndex !== -1) {
    const raw = await fs.readFile(stateFile, 'utf8')
    const saved = JSON.parse(raw) as { complaintId: string; cookie: string }
    const res = await fetch(`${BASE_URL}/api/v1/complaints/${saved.complaintId}`, {
      headers: { cookie: saved.cookie },
    })
    assert.equal(res.status, 200, 'Persisted complaint must survive restart')
    const data = (await res.json()) as { complaint: { id: string } }
    assert.equal(data.complaint.id, saved.complaintId)
    console.log('PERSISTENCE_VERIFIED:', saved.complaintId)
    return
  }

  // 1. Frontend root & nested SPA routes return 200
  for (const route of ['/', '/welcome', '/report', '/complaints', '/map']) {
    const res = await fetch(`${BASE_URL}${route}`)
    assert.equal(res.status, 200, `Expected 200 on ${route}`)
    const html = await res.text()
    assert.ok(html.includes('NammaVoice'), `Expected NammaVoice HTML on ${route}`)
  }

  // 2. Health & PostgreSQL readiness via Nginx reverse proxy
  const health = await fetch(`${BASE_URL}/api/v1/health`)
  assert.equal(health.status, 200)
  const ready = await fetch(`${BASE_URL}/api/v1/ready`)
  assert.equal(ready.status, 200)
  const readyJson = (await ready.json()) as { database: string }
  assert.equal(readyJson.database, 'connected')

  // 3. Seeded categories
  const cats = await fetch(`${BASE_URL}/api/v1/categories`)
  assert.equal(cats.status, 200)
  const catsJson = (await cats.json()) as { categories: unknown[] }
  assert.equal(catsJson.categories.length, 10)

  // 4. Guest session A
  const sessA = await fetch(`${BASE_URL}/api/v1/session`, { method: 'POST' })
  assert.equal(sessA.status, 200)
  const cookieA = sessA.headers.get('set-cookie')?.split(';')[0] ?? ''
  assert.ok(cookieA.startsWith('nv_session='))

  // 5. Create complaint in real PostgreSQL
  const payload = {
    draftId: `smoke-${Date.now()}`,
    category: 'water',
    title: 'Smoke test water supply interruption',
    description: 'Four days without drinking water near Government School.',
    originalTranscript: 'Four days without drinking water near Government School.',
    preferredLanguage: 'en-IN',
    reportedDuration: '4 days',
    urgency: 'high',
    location: {
      mode: 'manual',
      address: 'Indiranagar, Bengaluru',
      landmark: 'Government School',
      city: 'Bengaluru',
      state: 'Karnataka',
      jurisdictionStatus: 'confirmed',
      confirmed: true,
    },
  }

  const createRes = await fetch(`${BASE_URL}/api/v1/complaints`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': payload.draftId,
      cookie: cookieA,
    },
    body: JSON.stringify(payload),
  })
  assert.equal(createRes.status, 201)
  const created = (await createRes.json()) as { complaint: { id: string } }
  const complaintId = created.complaint.id

  // 6. Idempotent retry -> 200, conflict -> 409
  const retryRes = await fetch(`${BASE_URL}/api/v1/complaints`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': payload.draftId,
      cookie: cookieA,
    },
    body: JSON.stringify(payload),
  })
  assert.equal(retryRes.status, 200)

  const conflictRes = await fetch(`${BASE_URL}/api/v1/complaints`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': payload.draftId,
      cookie: cookieA,
    },
    body: JSON.stringify({ ...payload, title: 'Mutated title' }),
  })
  assert.equal(conflictRes.status, 409)

  // 7. Cross-session isolation (Session B cannot read Session A)
  const sessB = await fetch(`${BASE_URL}/api/v1/session`, { method: 'POST' })
  const cookieB = sessB.headers.get('set-cookie')?.split(';')[0] ?? ''
  const crossRes = await fetch(`${BASE_URL}/api/v1/complaints/${complaintId}`, {
    headers: { cookie: cookieB },
  })
  assert.equal(crossRes.status, 404)

  // 8. Demo admin disabled by default
  const adminRes = await fetch(`${BASE_URL}/api/v1/admin/complaints`)
  assert.equal(adminRes.status, 403)

  await fs.writeFile(stateFile, JSON.stringify({ complaintId, cookie: cookieA }))
  console.log('RELEASE_SMOKE_PASSED:', complaintId)
}

void main()
