import { api, expect, test } from './helpers'

test.describe('position no longer available', () => {
  test('is marked in the detail view and then shown next to the position in the list', async ({ page }) => {
    const item = await api.create({ company: 'Besetzt GmbH', position: 'Entwickler', status: 'applied' })
    await page.goto('/')
    await page.locator('.row-open', { hasText: 'Besetzt GmbH' }).click()
    const toggle = page.getByRole('button', { name: 'Stelle nicht mehr vorhanden' })
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(async () => (await api.get(item.id)).position_closed).toBe(true)
    expect((await api.get(item.id)).status).toBe('applied') // the status is not touched

    await page.keyboard.press('Escape')
    await expect(page.locator('.closed-badge')).toHaveText('Nicht mehr vorhanden')

    await page.locator('.row-open', { hasText: 'Besetzt GmbH' }).click() // and it can be taken back
    await page.getByRole('button', { name: 'Stelle nicht mehr vorhanden' }).click()
    await expect.poll(async () => (await api.get(item.id)).position_closed).toBe(false)
  })

  test('can be ticked when an application is added', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Neue Bewerbung' }).first().click()
    await page.getByRole('button', { name: 'Alle Felder anzeigen' }).click()
    await page.getByLabel('Unternehmen').fill('Formularfirma')
    await page.getByLabel('Stelle nicht mehr vorhanden').check()
    await page.getByRole('button', { name: 'Speichern' }).click()
    await expect.poll(async () => (await api.list()).map((a) => [a.company, a.position_closed])).toEqual([['Formularfirma', true]])
  })

  test('the filter hides these positions, and only when it is switched on', async ({ page }) => {
    await api.create({ company: 'Noch offen AG', position: 'Tester', status: 'applied' })
    await api.create({ company: 'Schon besetzt AG', position: 'Tester', status: 'applied', position_closed: true })
    await page.goto('/')
    await expect(page.locator('.row-open')).toHaveCount(2)
    await page.getByRole('button', { name: 'Filter', exact: true }).click()
    await page.getByLabel('Stellen, die nicht mehr vorhanden sind, ausblenden').check()
    await expect(page.locator('.row-open')).toHaveCount(1)
    await expect(page.locator('.row-open')).toHaveText('Noch offen AG')
  })

  test('works in English', async ({ page }) => {
    await api.create({ company: 'Closed Ltd', position: 'Tester', status: 'applied', position_closed: true })
    await page.goto('/')
    await page.evaluate(() => localStorage.setItem('locale', 'en'))
    await page.reload()
    await expect(page.locator('.closed-badge')).toHaveText('No longer available')
  })
})
