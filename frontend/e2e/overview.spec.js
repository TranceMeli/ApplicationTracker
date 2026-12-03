import { api, expect, isoDay, openDetail, rowOf, rows, test } from './helpers'

const views = (page) => page.locator('.views')
const chip = (page, text) => views(page).locator('.view-chip', { hasText: text })

test.describe('saved views', () => {
  test('the built in views show how many applications they list and narrow the list', async ({ page }) => {
    await api.create({ company: 'Offen 1', status: 'applied', date: isoDay(-3) })
    await api.create({ company: 'Offen 2', status: 'interview', date: isoDay(-5) })
    await api.create({ company: 'Alt', status: 'applied', date: isoDay(-40) })
    await api.create({ company: 'Weg', status: 'rejected', date: isoDay(-9) })
    await page.goto('/')
    await expect(chip(page, 'Alle')).toContainText('4')
    await expect(chip(page, 'Offen')).toContainText('3')
    await expect(chip(page, 'Wartet auf Antwort')).toContainText('1')

    await chip(page, 'Offen').getByRole('button').first().click()
    await expect(rows(page)).toHaveCount(3)
    await expect(rowOf(page, 'Weg')).toHaveCount(0)
    await expect(chip(page, 'Offen').getByRole('button').first()).toHaveAttribute('aria-pressed', 'true')

    await chip(page, 'Wartet auf Antwort').getByRole('button').first().click()
    await expect(rows(page)).toHaveCount(1)
    await expect(rowOf(page, 'Alt')).toBeVisible()

    await chip(page, 'Alle').getByRole('button').first().click()
    await expect(rows(page)).toHaveCount(4)
  })

  test('the current selection can be saved under a name, found again after a reload and deleted', async ({ page }) => {
    await api.create({ company: 'Eins', status: 'applied' })
    await api.create({ company: 'Zwei', status: 'planned' })
    await page.goto('/')
    await expect(views(page).getByRole('button', { name: /Aktuelle Auswahl speichern/ })).toHaveCount(0) // nothing to save yet

    await page.getByRole('button', { name: /^Beworben/ }).first().click()
    await views(page).getByRole('button', { name: /Aktuelle Auswahl speichern/ }).click()
    await views(page).getByRole('button', { name: 'Speichern' }).click()
    await expect(views(page).locator('.field-error')).toContainText('Gib der Ansicht einen Namen.')
    await views(page).getByPlaceholder('Name der Ansicht').fill('Meine Bewerbungen')
    await views(page).getByRole('button', { name: 'Speichern' }).click()
    await expect(page.locator('.toast')).toContainText('Ansicht „Meine Bewerbungen“ gespeichert.')
    await expect(chip(page, 'Meine Bewerbungen').getByRole('button').first()).toHaveAttribute('aria-pressed', 'true')

    await chip(page, 'Alle').getByRole('button').first().click()
    await expect(rows(page)).toHaveCount(2)
    await page.reload()
    await chip(page, 'Meine Bewerbungen').getByRole('button').first().click()
    await expect(rows(page)).toHaveCount(1)
    await expect(rowOf(page, 'Eins')).toBeVisible()

    await page.getByRole('button', { name: 'Ansicht „Meine Bewerbungen“ löschen' }).click()
    await expect(chip(page, 'Meine Bewerbungen')).toHaveCount(0)
  })
})

test.describe('statistics lead to the list', () => {
  test('a tile and a status row open the list with exactly those applications', async ({ page }) => {
    await api.create({ company: 'Fällig', status: 'applied', date: isoDay(-20), follow_up: isoDay(-2) })
    await api.create({ company: 'Ruhig', status: 'applied', date: isoDay(-3) })
    await api.create({ company: 'Gespräch', status: 'interview', date: isoDay(-9) })
    await page.goto('/')
    await page.getByRole('button', { name: 'Statistik' }).click()
    await expect(page.locator('.tile', { hasText: 'Nachfassen fällig' })).toContainText('älteste seit 2 Tagen')

    await page.locator('.tile', { hasText: 'Nachfassen fällig' }).click()
    await expect(page.getByRole('heading', { name: 'Bewerbungen' })).toBeVisible()
    await expect(rows(page)).toHaveCount(1)
    await expect(rowOf(page, 'Fällig')).toBeVisible()
    await expect(page.locator('.active-filters')).toContainText('Nachfassen fällig')

    await page.getByRole('button', { name: 'Statistik' }).click()
    await page.getByRole('button', { name: /^Gespräch\s*1$/ }).click()
    await expect(rows(page)).toHaveCount(1)
    await expect(rowOf(page, 'Gespräch')).toBeVisible()

    await page.getByRole('button', { name: 'Statistik' }).click()
    await page.locator('.tile', { hasText: 'Abgeschickt' }).click()
    await expect(rows(page)).toHaveCount(3)
  })

  test('shows how the sending develops next to the number', async ({ page }) => {
    for (const offset of [-2, -4, -6, -35]) await api.create({ company: `A${offset}`, status: 'applied', date: isoDay(offset) })
    await page.goto('/')
    await page.getByRole('button', { name: 'Statistik' }).click()
    await expect(page.locator('.tile', { hasText: 'Abgeschickt' })).toContainText('2 mehr als in den 30 Tagen davor')
  })
})

test.describe('table', () => {
  test('starts with the company and says how long ago a date is', async ({ page }) => {
    await api.create({ company: 'Müller GmbH', position: 'Entwickler', status: 'applied', date: isoDay(-8), follow_up: isoDay(-3) })
    await api.create({ company: 'Acme AG', position: 'Frontend', status: 'interview', date: isoDay(-15), follow_up: isoDay(4) })
    await page.goto('/')
    const headers = await page.locator('thead th').allInnerTexts()
    const firstColumn = headers.filter((h) => h.trim())[0]
    expect(firstColumn).toContain('Unternehmen')
    expect(headers.join(' ')).not.toContain('E-Mail') // the contact details are not switched on by default

    await expect(rowOf(page, 'Müller GmbH')).toContainText('fällig seit 3 Tagen')
    await expect(rowOf(page, 'Müller GmbH')).toContainText('vor 8 Tagen')
    await expect(rowOf(page, 'Acme AG')).toContainText('in 4 Tagen')
  })

  test('a rejection is not shown in the red that is kept for errors and deleting', async ({ page }) => {
    await api.create({ company: 'Absage GmbH', status: 'rejected' })
    await page.goto('/')
    const colours = await page.evaluate(() => {
      const badge = document.querySelector('select.badge.rejected')
      const style = getComputedStyle(badge)
      return [style.borderTopColor, style.color, style.backgroundColor]
    })
    for (const colour of colours) {
      const [r, g, b] = colour.match(/\d+/g).map(Number)
      expect(r - Math.max(g, b), `${colour} is reddish`).toBeLessThan(30) // a neutral grey, not red
    }
  })

  test('an overdue follow up is a warning in amber, not an error in red', async ({ page }) => {
    await api.create({ company: 'Spät', status: 'applied', date: isoDay(-20), follow_up: isoDay(-2) })
    await page.goto('/')
    const colour = await page.locator('td.overdue').evaluate((el) => getComputedStyle(el).color)
    const [r, g, b] = colour.match(/\d+/g).map(Number)
    expect(g).toBeGreaterThan(60) // amber has a green part, red does not
    expect(r).toBeGreaterThan(b + 40)
  })
})

test.describe('bulk actions', () => {
  test('say how many were changed, skip the ones that already have the status and can be undone', async ({ page }) => {
    await api.create({ company: 'Eins', status: 'applied' })
    await api.create({ company: 'Zwei', status: 'applied' })
    await api.create({ company: 'Drei', status: 'rejected' })
    await page.goto('/')
    for (let i = 0; i < 3; i++) await rows(page).nth(i).locator('td.sel input').check()
    await page.locator('.bulk-bar select').first().selectOption('rejected')
    await expect(page.locator('.toast')).toContainText('2 von 3 auf „Absage“ gesetzt, 1 hatten den Status schon.')
    await expect.poll(async () => (await api.stats()).by_status.rejected).toBe(3)

    await page.locator('.toast').getByRole('button', { name: 'Rückgängig' }).click()
    await expect.poll(async () => (await api.stats()).by_status).toMatchObject({ applied: 2, rejected: 1 })
  })

  test('can select all matches of a narrowed list and export just the selection', async ({ page }) => {
    for (const company of ['Alpha', 'Beta', 'Gamma']) await api.create({ company, status: 'applied' })
    await api.create({ company: 'Delta', status: 'planned' })
    await page.goto('/')
    await page.getByRole('button', { name: /^Beworben/ }).first().click()
    await rows(page).nth(0).locator('td.sel input').check()
    await expect(page.locator('.bulk-bar')).toContainText('1 ausgewählt')
    await page.getByRole('button', { name: 'Alle 3 Treffer auswählen' }).click()
    await expect(page.locator('.bulk-bar')).toContainText('3 ausgewählt')
    await expect(page.getByRole('button', { name: /Treffer auswählen/ })).toHaveCount(0) // everything is selected

    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Auswahl als CSV' }).click()
    const path = await (await download).path()
    const { readFileSync } = await import('node:fs')
    const csv = readFileSync(path, 'utf8')
    expect(csv).toContain('Alpha')
    expect(csv).toContain('Gamma')
    expect(csv).not.toContain('Delta')
    await expect(page.locator('.toast')).toContainText('3 Bewerbungen exportiert.')
  })
})

test.describe('forms and detail view', () => {
  test('the full form lists all errors on top and each one leads to its field', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Neue Bewerbung' }).first().click()
    await page.getByRole('button', { name: 'Alle Felder anzeigen' }).click()
    const form = page.locator('form.dialog')
    await form.locator('details').evaluateAll((folds) => folds.forEach((fold) => (fold.open = true))) // the link is in a folded section
    await form.getByLabel(/Link/).first().fill('firma punkt de')
    await form.getByRole('button', { name: 'Speichern' }).click()

    const summary = form.locator('.error-summary')
    await expect(summary).toContainText('2 Angaben müssen korrigiert werden')
    await expect(summary).toContainText('Unternehmen')
    await expect(summary).toContainText('Link')
    await summary.getByRole('link', { name: /Link/ }).click()
    await expect(form.getByLabel(/Link/).first()).toBeFocused()

    await form.getByLabel(/Unternehmen/).first().fill('Neu GmbH')
    await expect(summary).toContainText('Eine Angabe muss korrigiert werden') // the list shrinks while errors are fixed
    await form.getByLabel(/Link/).first().fill('firma.de')
    await expect(summary).toHaveCount(0)
  })

  test('the detail view lists the other applications at the same company and opens them', async ({ page }) => {
    await api.create({ company: 'Müller GmbH', position: 'Entwickler', status: 'rejected', date: isoDay(-200) })
    await api.create({ company: 'Müller GmbH', position: 'Teamleitung', status: 'applied', date: isoDay(-9) })
    await api.create({ company: 'Andere AG', position: 'Fremd', status: 'applied' })
    await page.goto('/')
    await page.locator('.row-open', { hasText: 'Müller GmbH' }).first().click()
    const related = page.locator('.related')
    await expect(related).toContainText('Weitere Bewerbungen bei Müller GmbH')
    await expect(related.locator('li')).toHaveCount(1)
    await expect(related).not.toContainText('Fremd')

    await related.getByRole('button', { name: /öffnen/ }).click()
    await expect(page.locator('.dialog.detail h2, section.detail h2').first()).toContainText('Müller GmbH')
    await expect(page.locator('.related')).toContainText('Entwickler') // now the other one is the related one
  })

  test('an application without a twin has no list of related ones', async ({ page }) => {
    await api.create({ company: 'Einzeln' })
    await page.goto('/')
    await openDetail(page, 'Einzeln')
    await expect(page.locator('.related')).toHaveCount(0)
  })
})

test.describe('text at 200 percent', () => {
  // 200 % zoom on a 1280 px wide window leaves 640 CSS pixels: nothing may need horizontal scrolling.
  test.use({ viewport: { width: 640, height: 450 } })

  test('the list, the statistics and the dialogs still fit the width', async ({ page }) => {
    await api.create({ company: 'Eine Firma mit einem sehr langen Namen GmbH und Co. KG', position: 'Senior Entwickler (m/w/d)', status: 'applied', date: isoDay(-8), follow_up: isoDay(-3), kind: 'posting' })
    await api.create({ company: 'Zweite', status: 'interview', date: isoDay(-2) })
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)

    await page.goto('/')
    await expect(rows(page).first()).toBeVisible()
    expect(await fits(), 'list').toBe(true)

    // at this width the navigation is the bar at the bottom, where the statistics are behind "Mehr"
    await page.getByRole('button', { name: 'Mehr' }).click()
    await page.getByRole('button', { name: 'Statistik' }).click()
    await expect(page.locator('.tiles')).toBeVisible()
    expect(await fits(), 'statistics').toBe(true)

    await page.getByRole('button', { name: /Bewerbungen/ }).first().click()
    await page.locator('.row-open', { hasText: 'Eine Firma' }).first().click()
    await expect(page.locator('.dialog.detail, section.detail').first()).toBeVisible()
    expect(await fits(), 'detail view').toBe(true)
  })
})
