import { api, expect, test } from './helpers'

test.describe('states of the screens', () => {
  test('loading shows a row for every application, in the shape of the list', async ({ page }) => {
    await api.create({ company: 'Langsam GmbH', status: 'applied' })
    await page.route('**/api/applications/**', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500))
      await route.continue()
    })
    await page.goto('/')
    await expect(page.locator('.skeleton.rows .sk-row')).toHaveCount(8)
    await expect(page.getByRole('status', { name: 'Bewerbungen werden geladen' })).toBeVisible()
    await expect(page.locator('.row-open', { hasText: 'Langsam GmbH' })).toBeVisible()
    await expect(page.locator('.skeleton')).toHaveCount(0)
  })

  test('a lost connection keeps the list and offers to try again', async ({ page }) => {
    await api.create({ company: 'Bleibt GmbH', status: 'applied' })
    await page.goto('/')
    await expect(page.locator('.row-open', { hasText: 'Bleibt GmbH' })).toBeVisible()
    await page.route('**/api/applications/**', (route) => route.abort())
    await page.getByRole('searchbox').or(page.getByPlaceholder(/Suchen/)).first().fill('Bleibt')
    const banner = page.getByRole('alert').filter({ hasText: 'Keine Verbindung zum Server' })
    await expect(banner).toBeVisible()
    await expect(page.locator('.row-open', { hasText: 'Bleibt GmbH' })).toBeVisible() // the last state stays
    await page.unroute('**/api/applications/**')
    await banner.getByRole('button', { name: 'Erneut versuchen' }).click()
    await expect(banner).toBeHidden()
  })

  test('the button shows that the save is on its way and cannot be pressed twice', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Neue Bewerbung' }).first().click()
    await page.getByRole('button', { name: 'Alle Felder anzeigen' }).click()
    await page.getByLabel('Unternehmen').fill('Speicher GmbH')
    let posts = 0
    await page.route('**/api/applications/', async (route) => {
      if (route.request().method() !== 'POST') return route.continue()
      posts += 1
      await new Promise((resolve) => setTimeout(resolve, 800))
      await route.continue()
    })
    const save = page.getByRole('button', { name: 'Speichern' })
    await save.click()
    await expect(save).toHaveClass(/loading/)
    await expect(save).toHaveAttribute('aria-busy', 'true')
    await expect(save).toBeHidden()
    expect(posts).toBe(1)
    expect((await api.list()).filter((a) => a.company === 'Speicher GmbH')).toHaveLength(1)
  })

  test('an error at a field has a symbol and a text, not only a color', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Neue Bewerbung' }).first().click()
    await page.getByRole('button', { name: 'Alle Felder anzeigen' }).click()
    await page.getByRole('button', { name: 'Speichern' }).click()
    const error = page.locator('.field-error').first()
    await expect(error).toBeVisible()
    await expect(error).not.toBeEmpty()
    expect(await error.evaluate((el) => getComputedStyle(el, '::before').width)).not.toBe('auto')
    expect(await error.evaluate((el) => getComputedStyle(el, '::before').maskImage || getComputedStyle(el, '::before').webkitMaskImage)).toContain('svg')
  })
})
