import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.clear())
})

test('complete citizen journey from onboarding to tracking and admin status update', async ({
  page,
}) => {
  // 1. First-time user is directed to /welcome for language selection
  await page.goto('/')
  await expect(page).toHaveURL(/\/welcome/)

  await page.getByRole('radio', { name: 'ಕನ್ನಡ' }).click()
  await page.getByRole('radio', { name: 'English' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()

  // 2. Citizen home
  await expect(page).toHaveURL(/\/$/)
  await expect(
    page.getByRole('heading', {
      name: 'Report a public issue in your own words.',
    }),
  ).toBeVisible()

  // Returning user bypasses onboarding on reload
  await page.reload()
  await expect(page).toHaveURL(/\/$/)

  // 3. Start reporting via Type instead
  await page.getByRole('button', { name: 'Type instead' }).click()
  await expect(page).toHaveURL(/\/report/)

  // Unsupported speech recognition fallback notice or voice control present
  const messageInput = page.getByLabel('Describe or edit your message')
  await messageInput.fill('There is a big pothole on the road')
  await page.getByRole('button', { name: 'Send message' }).click()

  // Assistant asks for landmark
  await expect(page.getByText(/nearby landmark/i)).toBeVisible()

  // Provide landmark
  await messageInput.fill('Near Government Primary School')
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(page.getByText(/confirm the location next/i)).toBeVisible()

  // Continue to location
  await page.getByRole('button', { name: 'Continue to location' }).click()
  await expect(page).toHaveURL(/\/report\/location/)

  // Enter manual address and confirm
  await page
    .getByLabel('Street, area, or address')
    .fill('4th Cross, Indiranagar')
  await page.getByRole('button', { name: 'Confirm location & review' }).click()
  await expect(page).toHaveURL(/\/report\/review/)

  // Edit title on review page and submit
  await page.getByLabel('Title').fill('Deep pothole near school gate')
  await page.getByRole('button', { name: 'Confirm & create complaint' }).click()

  // 4. Confirmation page
  await expect(page).toHaveURL(/\/report\/success\//)
  await expect(
    page.getByRole('heading', { name: 'Internal complaint record created' }),
  ).toBeVisible()

  // 5. View complaint & verify persistence after refresh
  await page.getByRole('button', { name: 'View complaint' }).click()
  await expect(page).toHaveURL(/\/complaints\//)
  await expect(
    page.getByRole('heading', { name: 'Deep pothole near school gate' }),
  ).toBeVisible()
  await page.reload()
  await expect(
    page.getByRole('heading', { name: 'Deep pothole near school gate' }),
  ).toBeVisible()

  // 6. Demo Admin dashboard status update
  await page.goto('/admin')
  await expect(
    page.getByRole('heading', { name: 'Demonstration Admin Dashboard' }),
  ).toBeVisible()
  const statusSelect = page.getByLabel(/Update status for NV-/)
  await statusSelect.selectOption('inProgress')
  await page.reload()
  await expect(page.getByLabel(/Update status for NV-/)).toHaveValue(
    'inProgress',
  )
})
