import { api, expect, pdfFile, test } from './helpers'

const nav = (page) => page.getByRole('navigation', { name: 'Hauptnavigation' })
const heading = (page, name) => page.getByRole('heading', { name, level: 1 })

test.describe('main navigation', () => {
  test('lists every page, marks the current one and opens it', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/')
    for (const name of ['Übersicht', 'Bewerbungen', 'Kalender', 'Dokumente', 'Statistik', 'Daten']) {
      await expect(nav(page).getByRole('button', { name })).toBeVisible()
    }
    await expect(nav(page).getByRole('button', { name: 'Bewerbungen' })).toHaveAttribute('aria-current', 'page')
    await nav(page).getByRole('button', { name: 'Dokumente' }).click()
    await expect(heading(page, 'Dokumente')).toBeVisible()
    await expect(nav(page).getByRole('button', { name: 'Dokumente' })).toHaveAttribute('aria-current', 'page')
    await expect(nav(page).getByRole('button', { name: 'Bewerbungen' })).not.toHaveAttribute('aria-current', 'page')
  })

  test('is a sidebar on a wide screen', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/')
    const box = await page.locator('.site-header').boundingBox()
    expect(box.x).toBe(0)
    expect(box.width).toBeLessThan(260)
    expect(box.height).toBeGreaterThanOrEqual(790) // the whole height of the window
    const main = await page.locator('main').boundingBox()
    expect(main.x).toBeGreaterThanOrEqual(box.width) // the content starts right of it
  })

  test('is a bar at the bottom on a phone, with the rare pages behind "Mehr"', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 780 })
    await page.goto('/')
    const bar = await nav(page).boundingBox()
    expect(Math.round(bar.y + bar.height)).toBe(780)
    await expect(nav(page).getByRole('button', { name: 'Kalender' })).toBeVisible()
    await expect(nav(page).getByRole('button', { name: 'Dokumente' })).toBeHidden()
    await nav(page).getByRole('button', { name: 'Mehr' }).click()
    await page.getByRole('button', { name: 'Dokumente' }).click()
    await expect(heading(page, 'Dokumente')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true) // no sideways scrolling
  })
})

test.describe('list on a phone', () => {
  test('shows every row as a card with the company first, then the status and the details with their names', async ({ page }) => {
    await api.create({ company: 'Kartenfirma', position: 'Tester', status: 'applied', date: '2026-11-05' })
    await page.setViewportSize({ width: 390, height: 780 })
    await page.goto('/')
    await expect(page.locator('thead')).toBeHidden()
    const row = page.locator('tbody tr').first()
    await expect(row).toHaveCSS('display', 'grid')
    const company = await row.locator('td[data-key="company"]').boundingBox()
    const status = await row.locator('td[data-key="status"]').boundingBox()
    const date = await row.locator('td[data-key="date"]').boundingBox()
    expect(status.y).toBeGreaterThan(company.y) // the status is below the company, not on top of it
    expect(date.y).toBeGreaterThan(status.y)
    expect(await row.locator('td[data-key="date"]').evaluate((td) => getComputedStyle(td, '::before').content)).toContain('Datum')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await row.locator('.row-open').click()
    await expect(page.getByRole('dialog')).toContainText('Kartenfirma')
  })

  test('is still a table on a larger screen', async ({ page }) => {
    await api.create({ company: 'Tabellenfirma', status: 'applied' })
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/')
    await expect(page.locator('thead')).toBeVisible()
    await expect(page.locator('tbody tr').first()).toHaveCSS('display', 'table-row')
  })
})

test.describe('overview', () => {
  test('counts the applications per status and opens the list for one', async ({ page }) => {
    await api.create({ company: 'Eins', status: 'applied' })
    await api.create({ company: 'Zwei', status: 'applied' })
    await api.create({ company: 'Drei', status: 'planned' })
    await page.goto('/')
    await nav(page).getByRole('button', { name: 'Übersicht' }).click()
    await expect(heading(page, 'Übersicht')).toBeVisible()
    await expect(page.getByRole('button', { name: '2 Bewerbungen mit dem Status Beworben anzeigen' })).toBeVisible()
    await page.getByRole('button', { name: '2 Bewerbungen mit dem Status Beworben anzeigen' }).click()
    await expect(heading(page, 'Bewerbungen')).toBeVisible()
    await expect(page.locator('.row-open')).toHaveCount(2)
  })

  test('names the next dates and the number of applications with open tasks', async ({ page }) => {
    const item = await api.create({ company: 'Termin GmbH', status: 'interview', interview_date: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10) })
    await fetch(`${process.env.E2E_API_URL ?? `http://localhost:${process.env.E2E_API_PORT ?? 8021}/api`}/tasks/`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ application: item.id, text: 'Vorbereiten' }),
    })
    await page.goto('/')
    await nav(page).getByRole('button', { name: 'Übersicht' }).click()
    await expect(page.locator('.upcoming')).toContainText('Termin GmbH')
    await expect(page.locator('.overview-cols .big')).toHaveText('1')
    await page.locator('.upcoming .link').click()
    await expect(page.getByRole('dialog')).toContainText('Termin GmbH')
  })
})

test.describe('documents', () => {
  test('lists the uploaded files of all applications, can narrow them by type and opens the application', async ({ page }) => {
    const first = await api.create({ company: 'Erste GmbH', status: 'applied' })
    const second = await api.create({ company: 'Zweite GmbH', status: 'applied' })
    await api.upload(first.id, pdfFile('Lebenslauf.pdf'), 'cv')
    await api.upload(second.id, pdfFile('Brief.pdf'), 'cover_letter')
    await page.goto('/')
    await nav(page).getByRole('button', { name: 'Dokumente' }).click()
    const rows = page.locator('.dir-table tbody tr')
    await expect(rows).toHaveCount(2)
    await expect(rows.first()).toContainText('Brief.pdf') // the newest first

    await page.getByRole('combobox', { name: 'Art' }).selectOption('cv')
    await expect(rows).toHaveCount(1)
    await expect(rows.first()).toContainText('Lebenslauf.pdf')
    await expect(rows.first().getByRole('link', { name: 'Lebenslauf.pdf' })).toHaveAttribute('href', /\/media\//)

    await rows.first().getByRole('button', { name: /Erste GmbH/ }).click()
    await expect(page.getByRole('dialog')).toContainText('Erste GmbH')
  })
})

test.describe('detail panel', () => {
  test('docks beside the list on a very wide screen, and the list stays usable', async ({ page }) => {
    await api.create({ company: 'Links GmbH', status: 'applied' })
    await api.create({ company: 'Rechts GmbH', status: 'applied' })
    await page.setViewportSize({ width: 1700, height: 900 })
    await page.goto('/')
    await page.locator('.row-open', { hasText: 'Links GmbH' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('Links GmbH')
    await expect(page.locator('.overlay.docked')).toBeVisible()
    await expect(dialog).toHaveAttribute('aria-modal', 'false')
    const box = await dialog.boundingBox()
    expect(box.x + box.width).toBeGreaterThan(1690) // at the right edge
    expect(box.x).toBeGreaterThan(1000)

    await page.locator('.row-open', { hasText: 'Rechts GmbH' }).click() // no backdrop in the way
    await expect(dialog).toContainText('Rechts GmbH')
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
  })

  test('is still a window with a backdrop on a normal screen', async ({ page }) => {
    await api.create({ company: 'Fenster GmbH', status: 'applied' })
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/')
    await page.locator('.row-open', { hasText: 'Fenster GmbH' }).click()
    await expect(page.getByRole('dialog')).toHaveAttribute('aria-modal', 'true')
    await expect(page.locator('.overlay.docked')).toHaveCount(0)
  })
})
