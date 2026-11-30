import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import type { ComplaintRecord } from '@nammavoice/shared-types'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.clear())
})

test('complete citizen journey via REST API, draft preservation on error, and admin status update', async ({
  page,
}) => {
  const store: ComplaintRecord[] = []
  let failNextCreate = true

  await page.route('**/api/v1/**', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const path = url.pathname

    if (path === '/api/v1/session' && req.method() === 'POST') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          sessionId: 'sess-e2e',
          expiresAt: new Date(Date.now() + 86400000).toISOString(),
          identityType: 'anonymous_guest_session',
        }),
      })
      return
    }

    if (path === '/api/v1/locations/search' && req.method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          results: [
            {
              label: 'Indiranagar, Bengaluru, Karnataka',
              address:
                '100 Feet Road, Indiranagar, Bengaluru, Karnataka 560038',
              landmark: 'Indiranagar Metro Station',
              city: 'Bengaluru',
              district: 'Bengaluru Urban',
              state: 'Karnataka',
              postalCode: '560038',
              latitude: 12.9784,
              longitude: 77.6408,
              jurisdictionStatus: 'candidate',
              source: 'local_karnataka_directory',
            },
          ],
        }),
      })
      return
    }

    if (path === '/api/v1/routing/resolve' && req.method() === 'POST') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          routing: {
            category: 'roads',
            submissionMode: 'assisted',
            verified: true,
            jurisdictionStatus: 'confirmed',
            authority: {
              id: '11111111-1111-4111-8111-111111111101',
              name: 'BBMP Sahaaya (Roads)',
              department: 'Road Infrastructure',
              categoryId: 'roads',
              city: 'Bengaluru',
              state: 'Karnataka',
              portalUrl: 'https://bbmp.gov.in',
              verificationStatus: 'verified_portal',
              notes: null,
            },
            candidates: [],
            safePortalUrl: 'https://bbmp.gov.in',
            reason:
              'Matched verified portal for Bengaluru, Karnataka (BBMP Sahaaya (Roads)) for assisted citizen submission.',
          },
        }),
      })
      return
    }

    if (path === '/api/v1/complaints/map' && req.method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: store }),
      })
      return
    }

    if (path === '/api/v1/complaints' && req.method() === 'POST') {
      if (failNextCreate) {
        failNextCreate = false
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({
            error: {
              code: 'DATABASE_UNAVAILABLE',
              message: 'Temporary backend outage. Your draft is preserved.',
            },
          }),
        })
        return
      }
      const body = req.postDataJSON() as Record<string, unknown>
      const now = new Date().toISOString()
      const id = '11111111-1111-4111-8111-111111111199'
      const record: ComplaintRecord = {
        id,
        reference: 'NV-2026-E2E1',
        draftId: String(body.draftId),
        category: body.category as ComplaintRecord['category'],
        title: String(body.title),
        description: String(body.description),
        originalTranscript: String(body.originalTranscript ?? ''),
        preferredLanguage:
          body.preferredLanguage as ComplaintRecord['preferredLanguage'],
        reportedDuration: String(body.reportedDuration ?? ''),
        urgency: body.urgency as ComplaintRecord['urgency'],
        location: body.location as ComplaintRecord['location'],
        evidence: null,
        status: 'tracking',
        submissionMode: 'internal',
        statusHistory: [
          {
            id: 'h1',
            status: 'created',
            timestamp: now,
            detail: 'Draft confirmed by citizen.',
          },
          {
            id: 'h2',
            status: 'tracking',
            timestamp: now,
            detail: 'Stored as internal NammaVoice tracking record.',
          },
        ],
        createdAt: now,
        updatedAt: now,
      }
      store.unshift(record)
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ complaint: record }),
      })
      return
    }

    if (path === '/api/v1/complaints' && req.method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ complaints: store }),
      })
      return
    }

    if (path.startsWith('/api/v1/complaints/') && req.method() === 'GET') {
      const id = path.split('/').pop()
      const found = store.find((c) => c.id === id)
      if (!found) {
        await route.fulfill({ status: 404, body: '{}' })
        return
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ complaint: found }),
      })
      return
    }

    if (path === '/api/v1/admin/complaints' && req.method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          environment: 'demonstration_only',
          complaints: store.map((c) => ({
            id: c.id,
            reference: c.reference,
            category: c.category,
            title: c.title,
            status: c.status,
            submissionMode: c.submissionMode,
            urgency: c.urgency,
            location: c.location.landmark || c.location.address,
            createdAt: c.createdAt,
          })),
        }),
      })
      return
    }

    if (path === '/api/v1/admin/analytics' && req.method() === 'GET') {
      const resolved = store.filter((c) => c.status === 'resolved').length
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          environment: 'demonstration_only',
          analytics: {
            totalComplaints: store.length,
            openComplaints: store.length - resolved,
            resolvedComplaints: resolved,
            byCategory: { roads: store.length },
            byStatus: { [store[0]?.status ?? 'tracking']: store.length },
          },
        }),
      })
      return
    }

    if (
      path.startsWith('/api/v1/admin/complaints/') &&
      path.endsWith('/status') &&
      req.method() === 'PATCH'
    ) {
      const id = path.split('/')[5]
      const body = req.postDataJSON() as { status: ComplaintRecord['status'] }
      const item = store.find((c) => c.id === id)
      if (item) {
        item.status = body.status
        item.statusHistory.push({
          id: `h-${Date.now()}`,
          status: body.status,
          timestamp: new Date().toISOString(),
          detail: 'Updated in demonstration admin view.',
        })
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          environment: 'demonstration_only',
          complaint: { id, status: body.status },
        }),
      })
      return
    }

    await route.continue()
  })

  // 1. First-time user -> /welcome (check axe accessibility & 320px layout)
  await page.setViewportSize({ width: 320, height: 720 })
  await page.goto('/')
  await expect(page).toHaveURL(/\/welcome/)
  const welcomeOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  )
  expect(welcomeOverflow).toBe(false)
  const welcomeAxe = await new AxeBuilder({ page }).analyze()
  expect(welcomeAxe.violations).toEqual([])

  await page.getByRole('radio', { name: 'English' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()

  // 2. Citizen home -> /report (check axe accessibility)
  await expect(page).toHaveURL(/\/$/)
  const homeAxe = await new AxeBuilder({ page }).analyze()
  expect(homeAxe.violations).toEqual([])
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.getByRole('button', { name: 'Type instead' }).click()
  await expect(page).toHaveURL(/\/report/)

  const messageInput = page.getByLabel('Transcript')
  await messageInput.fill('There is a big pothole on the road')
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(page.getByText(/What is a nearby landmark/i)).toBeVisible()

  await messageInput.fill('Near Government Primary School')
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(
    page.getByText('Automatically extracted information'),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Continue to location' }).click()

  // 3. Location confirmation (search + manual address + jurisdiction)
  await expect(page).toHaveURL(/\/report\/location/)
  await page.getByPlaceholder(/Search area or landmark/i).fill('Indiranagar')
  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByText('Indiranagar, Bengaluru, Karnataka').click()
  await page
    .getByLabel('Street, area, or address')
    .fill('4th Cross, Indiranagar')
  await page.getByRole('button', { name: 'Confirm location & review' }).click()

  // 4. Review: verified authority handoff shown, first submit fails (503) -> error shown, draft preserved
  await expect(page).toHaveURL(/\/report\/review/)
  await expect(
    page.getByText('BBMP Sahaaya (Roads)', { exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: /Open official grievance portal/i }),
  ).toHaveAttribute('href', 'https://bbmp.gov.in')
  await page.getByLabel('Title').fill('Deep pothole near school gate')
  await page.getByRole('button', { name: 'Confirm & create complaint' }).click()
  await expect(page.getByText(/Temporary backend outage/i)).toBeVisible()
  await expect(page.getByLabel('Title')).toHaveValue(
    'Deep pothole near school gate',
  )

  // Retry succeeds -> /report/success/:id
  await page.getByRole('button', { name: 'Confirm & create complaint' }).click()
  await expect(page).toHaveURL(/\/report\/success\//)
  await expect(
    page.getByRole('heading', { name: 'Internal complaint record created' }),
  ).toBeVisible()

  // 5. Tracking & reload persistence
  await page.getByRole('button', { name: 'View complaint' }).click()
  await expect(page).toHaveURL(/\/complaints\//)
  await expect(
    page.getByRole('heading', { name: 'Deep pothole near school gate' }),
  ).toBeVisible()
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Deep pothole near school gate' }),
  ).toBeVisible()

  // 6. Citizen complaint map
  await page.goto('/map')
  await expect(
    page.getByRole('heading', { name: 'My complaint locations' }),
  ).toBeVisible()
  await expect(page.getByText('Deep pothole near school gate')).toBeVisible()

  // 7. Admin dashboard status update (authorizes with server token — locked by default without auth)
  await page.goto('/admin')
  await expect(
    page.getByRole('heading', { name: 'Operations Admin Dashboard' }),
  ).toBeVisible()
  await page.getByLabel('Operator access token').fill('local-e2e-demo-token')
  const responseInput = page.getByLabel(/Operator response for NV-/)
  await responseInput.fill('Crew dispatched for inspection')
  const statusSelect = page.getByLabel(/Update status for NV-/)
  await statusSelect.selectOption('inProgress')
  await expect(statusSelect).toHaveValue('inProgress')

  // 8. Wide desktop 1920px overflow check on citizen home
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.goto('/')
  const wideOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  )
  expect(wideOverflow).toBe(false)
})
