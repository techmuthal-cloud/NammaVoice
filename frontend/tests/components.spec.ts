import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { translate } from '../src/i18n/messages'

test.beforeEach(async ({ page }) => {
  await page.goto('/dev/components')
  await expect(
    page.getByRole('heading', { name: 'Component showcase' }),
  ).toBeVisible()
})

test('buttons trigger feedback and disabled buttons suppress clicks', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Primary', exact: true }).click()
  await expect(page.getByText('primary button activated.')).toBeVisible()
  const disabled = page.getByRole('button', { name: 'Disabled', exact: true })
  await expect(disabled).toBeDisabled()
  await disabled.dispatchEvent('click')
  await expect(page.getByText('primary button activated.')).toBeVisible()
  await page.getByRole('button', { name: 'Dismiss' }).click()
  await expect(page.getByText('primary button activated.')).toHaveCount(0)
})

test('language changes shared labels and persists on reload', async ({
  page,
}) => {
  await page.getByRole('combobox', { name: 'Language' }).selectOption('kn-IN')
  await expect(page.locator('html')).toHaveAttribute('lang', 'kn-IN')
  await expect(
    page.getByRole('button', { name: 'ಮಾತನಾಡಲು ಪ್ರಾರಂಭಿಸಿ' }),
  ).toBeVisible()
  await page.reload()
  await expect(page.getByRole('combobox', { name: 'ಭಾಷೆ' })).toHaveValue(
    'kn-IN',
  )
  await page.getByRole('combobox', { name: 'ಭಾಷೆ' }).selectOption('hi-IN')
  await expect(
    page.getByRole('button', { name: 'बोलना शुरू करें' }),
  ).toBeVisible()
  await expect(
    page.getByText(translate('en-IN', 'photoInstructions').text),
  ).toHaveAttribute('lang', 'en-IN')
  expect(translate('hi-IN', 'invalidSize')).toEqual(
    translate('en-IN', 'invalidSize'),
  )
})

test('voice states support start, stop, retry, preview and disabled mode', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Start speaking' }).click()
  await expect(
    page.getByText('There is a deep pothole…', { exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Stop listening' }).click()
  await expect(
    page.getByRole('button', { name: 'Processing', exact: true }),
  ).toBeDisabled()
  await expect(page.getByRole('textbox', { name: 'Transcript' })).toHaveValue(
    /deep pothole/,
  )
  await page.getByRole('button', { name: 'Preview assistant response' }).click()
  await expect(
    page.getByRole('button', { name: 'Speaking', exact: true }),
  ).toBeDisabled()
  await page.getByRole('button', { name: 'Retry transcript' }).click()
  await expect(page.getByRole('textbox', { name: 'Transcript' })).toBeEmpty()
  await page
    .getByRole('combobox', { name: 'Preview state' })
    .selectOption('error')
  await expect(
    page.getByRole('button', { name: 'Try speaking again' }),
  ).toBeEnabled()
  await page
    .getByRole('combobox', { name: 'Preview state' })
    .selectOption('disabled')
  await expect(
    page.getByRole('button', { name: 'Microphone unavailable' }),
  ).toBeDisabled()
})

test('complaint cards distinguish submission modes and the timeline reflects its data', async ({
  page,
}) => {
  const internal = page.getByRole('article').filter({ hasText: 'DEMO-024' })
  const official = page.getByRole('article').filter({ hasText: 'DEMO-025' })
  await expect(
    internal.getByText('Internal tracking', { exact: true }),
  ).toBeVisible()
  await expect(internal.getByText('In progress', { exact: true })).toBeVisible()
  await expect(
    official.getByText('Verified government submission'),
  ).toBeVisible()
  await expect(official.getByText('Example record')).toBeVisible()
  const events = page
    .getByRole('list', { name: 'Example complaint status timeline' })
    .getByRole('listitem')
  await expect(events).toHaveCount(4)
  await expect(events.last()).toContainText('In progress')
})

test('evidence validates type, size and decoding, then previews and removes a photo', async ({
  page,
}) => {
  const files = page.locator('input[type=file]')
  await files.setInputFiles({
    name: 'notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('notes'),
  })
  await expect(
    page.getByText('Choose a JPEG, PNG or WebP image.'),
  ).toBeVisible()
  await files.setInputFiles({
    name: 'large.png',
    mimeType: 'image/png',
    buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
  })
  await expect(
    page.getByText('Choose an image of 5 MiB or less.'),
  ).toBeVisible()
  await files.setInputFiles({
    name: 'broken.png',
    mimeType: 'image/png',
    buffer: Buffer.from('invalid'),
  })
  await expect(
    page.getByText('This file could not be previewed as an image.'),
  ).toBeVisible()
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==',
    'base64',
  )
  await files.setInputFiles({
    name: 'example.png',
    mimeType: 'image/png',
    buffer: png,
  })
  const preview = page.getByRole('img', { name: 'Selected evidence preview' })
  await expect
    .poll(() =>
      preview.evaluate((image) => (image as HTMLImageElement).naturalWidth),
    )
    .toBe(1)
  await page.getByRole('button', { name: 'Remove photo' }).click()
  await expect(preview).toHaveCount(0)
  await expect(
    page.getByRole('button', { name: 'Choose a photo' }),
  ).toBeFocused()
})

test('dialog and sheet keep keyboard focus inside and restore it when dismissed', async ({
  page,
}) => {
  for (const name of ['Open dialog', 'Open sheet']) {
    const trigger = page.getByRole('button', { name })
    await trigger.focus()
    await page.keyboard.press('Enter')
    const modal = page.getByRole('dialog')
    await expect(modal).toBeVisible()
    await expect(modal.getByRole('button', { name: 'Close' })).toBeFocused()
    for (let index = 0; index < 6; index++) {
      await page.keyboard.press('Tab')
      expect(
        await page.evaluate(
          () =>
            document.activeElement === document.body ||
            Boolean(document.activeElement?.closest('dialog[open]')),
        ),
      ).toBe(true)
    }
    await page.keyboard.press('Escape')
    await expect(modal).toHaveCount(0)
    await expect(trigger).toBeFocused()
  }
})

test('default and dialog states pass automated accessibility checks', async ({
  page,
}) => {
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await page.getByRole('button', { name: 'Open dialog' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})

for (const width of [360, 390, 768, 1024, 1440]) {
  test(`showcase fits ${width}px with local multilingual fonts and visible keyboard focus`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.reload()
    await expect(
      page.getByRole('heading', { name: 'Component showcase' }),
    ).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const layout = await page.evaluate(async () => ({
      overflow: document.documentElement.scrollWidth > innerWidth,
      fonts: await Promise.all(
        [...document.querySelectorAll('.type-specimen p[lang]')].map(
          async (element) => {
            const font = getComputedStyle(element)
            const family = font.fontFamily.split(',')[0]!
            return (
              (
                await document.fonts.load(
                  `600 20px ${family}`,
                  element.textContent ?? '',
                )
              ).length > 0 &&
              parseFloat(font.lineHeight) > parseFloat(font.fontSize)
            )
          },
        ),
      ),
      smallControls: [
        ...document.querySelectorAll(
          'button, select, .app-bottom-nav a, .app-side-nav a',
        ),
      ]
        .filter((element) => element.getClientRects().length > 0)
        .some((element) => element.getBoundingClientRect().height < 44),
    }))
    expect(layout).toEqual({
      overflow: false,
      fonts: [true, true],
      smallControls: false,
    })
    await page.keyboard.press('Tab')
    await expect(
      page.getByRole('link', { name: 'Skip to content' }),
    ).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('main')).toBeFocused()
  })
}
