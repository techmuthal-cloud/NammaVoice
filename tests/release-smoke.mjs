/* global process, fetch, console, FormData, Blob */
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000'

async function main() {
  const verifyIndex = process.argv.indexOf('--verify-id')
  const stateFile = process.env.SMOKE_STATE_FILE ?? '/tmp/nv-smoke-state.json'

  if (verifyIndex !== -1) {
    const raw = await fs.readFile(stateFile, 'utf8')
    const saved = JSON.parse(raw)
    const res = await fetch(
      `${BASE_URL}/api/v1/complaints/${saved.complaintId}`,
      {
        headers: { cookie: saved.cookie },
      },
    )
    assert.equal(res.status, 200, 'Persisted complaint must survive restart')
    const data = await res.json()
    assert.equal(data.complaint.id, saved.complaintId)
    console.log('PERSISTENCE_VERIFIED:', saved.complaintId)
    return
  }

  // 1. Frontend root & nested SPA routes return 200
  for (const route of ['/', '/welcome', '/report', '/complaints', '/map']) {
    const res = await fetch(`${BASE_URL}${route}`)
    assert.equal(res.status, 200, `Expected 200 on ${route}`)
    const html = await res.text()
    assert.ok(
      html.includes('NammaVoice'),
      `Expected NammaVoice HTML on ${route}`,
    )
  }

  // 2. Health & PostgreSQL readiness via Nginx reverse proxy
  const health = await fetch(`${BASE_URL}/api/v1/health`)
  assert.equal(health.status, 200)
  const ready = await fetch(`${BASE_URL}/api/v1/ready`)
  assert.equal(ready.status, 200)
  const readyJson = await ready.json()
  assert.equal(readyJson.database, 'connected')

  // 3. Seeded categories
  const cats = await fetch(`${BASE_URL}/api/v1/categories`)
  assert.equal(cats.status, 200)
  const catsJson = await cats.json()
  assert.equal(catsJson.categories.length, 10)

  // 4. Guest session A
  const sessA = await fetch(`${BASE_URL}/api/v1/session`, { method: 'POST' })
  assert.equal(sessA.status, 200)
  const cookieA = (sessA.headers.get('set-cookie') ?? '').split(';')[0] ?? ''
  assert.ok(cookieA.startsWith('nv_session='))

  // 5. Create complaint in real PostgreSQL
  const payload = {
    draftId: `smoke-${Date.now()}`,
    category: 'water',
    title: 'Smoke test water supply interruption',
    description: 'Four days without drinking water near Government School.',
    originalTranscript:
      'Four days without drinking water near Government School.',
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
  const created = await createRes.json()
  const complaintId = created.complaint.id
  const reference = created.complaint.reference
  const recoveryCode = created.recoveryCode
  assert.ok(recoveryCode && recoveryCode.startsWith('NVRC-'))

  // 5b. Attach valid PNG evidence & retrieve as owner
  const form = new FormData()
  const pngBytes = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  ])
  form.append(
    'file',
    new Blob([pngBytes], { type: 'image/png' }),
    'smoke-proof.png',
  )
  const evUpload = await fetch(
    `${BASE_URL}/api/v1/complaints/${complaintId}/evidence`,
    {
      method: 'POST',
      headers: { cookie: cookieA },
      body: form,
    },
  )
  assert.equal(evUpload.status, 201)
  const evJson = await evUpload.json()
  assert.equal(evJson.evidence.type, 'image/png')

  const evGet = await fetch(
    `${BASE_URL}/api/v1/complaints/${complaintId}/evidence/${evJson.evidence.id}`,
    {
      headers: { cookie: cookieA },
    },
  )
  assert.equal(evGet.status, 200)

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
  const cookieB = (sessB.headers.get('set-cookie') ?? '').split(';')[0] ?? ''
  const crossRes = await fetch(`${BASE_URL}/api/v1/complaints/${complaintId}`, {
    headers: { cookie: cookieB },
  })
  assert.equal(crossRes.status, 404)

  // 8. Admin endpoints are locked by default without auth in public Docker startup
  const adminRes = await fetch(`${BASE_URL}/api/v1/admin/complaints`)
  assert.equal(adminRes.status, 403)

  // 9. Reference ID alone fails recovery; valid recoveryCode succeeds for Session B
  const badRecover = await fetch(`${BASE_URL}/api/v1/complaints/recover`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', cookie: cookieB },
    body: JSON.stringify({ reference, recoveryCode: 'INVALID-CODE-9999' }),
  })
  assert.equal(badRecover.status, 404)

  const goodRecover = await fetch(`${BASE_URL}/api/v1/complaints/recover`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', cookie: cookieB },
    body: JSON.stringify({ reference, recoveryCode }),
  })
  assert.equal(goodRecover.status, 200)

  // Restore ownership to Session A for persistence check after container restart
  const restoreA = await fetch(`${BASE_URL}/api/v1/complaints/recover`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', cookie: cookieA },
    body: JSON.stringify({ reference, recoveryCode }),
  })
  assert.equal(restoreA.status, 200)

  await fs.writeFile(
    stateFile,
    JSON.stringify({ complaintId, cookie: cookieA }),
  )
  console.log('RELEASE_SMOKE_PASSED:', complaintId)
}

void main()
