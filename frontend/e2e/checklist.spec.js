import { api, expect, isoDay, test } from './helpers'

async function openDetail(page, company) {
  await page.goto('/')
  await page.locator('.row-open', { hasText: company }).click()
}

test.describe('checklist of an application', () => {
  test('starts empty, takes the usual tasks, ticks them and shows the progress', async ({ page }) => {
    const item = await api.create({ company: 'Aufgabenfirma', status: 'applied' })
    await openDetail(page, 'Aufgabenfirma')
    await page.getByRole('tab', { name: /Aufgaben/ }).click()
    await expect(page.getByText('Noch keine Aufgaben')).toBeVisible()

    await page.getByRole('button', { name: 'Standardaufgaben hinzufügen' }).click()
    await expect(page.locator('.task-list li')).toHaveCount(5)
    await expect(page.getByText('0 von 5 erledigt')).toBeVisible()

    await page.locator('.task-list li').first().getByRole('checkbox').check()
    await expect(page.getByText('1 von 5 erledigt')).toBeVisible()
    await expect(page.getByRole('tab', { name: /Aufgaben/ })).toContainText('1/5')
    await expect.poll(async () => (await api.get(item.id)).tasks.map((t) => t.done)).toEqual([true, false, false, false, false])

    await page.locator('.task-list li').first().getByRole('checkbox').uncheck() // and it can be taken back
    await expect(page.getByText('0 von 5 erledigt')).toBeVisible()
  })

  test('a task with a date that has passed is marked, and a task can be removed', async ({ page }) => {
    const item = await api.create({ company: 'Fristenfirma', status: 'applied' })
    await openDetail(page, 'Fristenfirma')
    await page.getByRole('tab', { name: /Aufgaben/ }).click()

    await page.getByRole('button', { name: 'Aufgabe hinzufügen' }).click()
    await expect(page.getByText('Gib der Aufgabe einen Namen.')).toBeVisible() // an empty name is refused

    await page.getByLabel('Neue Aufgabe', { exact: true }).fill('Referenzen anfragen')
    await page.getByLabel('Fällig am').fill(isoDay(-3))
    await page.getByRole('button', { name: 'Aufgabe hinzufügen' }).click()
    await expect(page.locator('.task-list li')).toHaveCount(1)
    await expect(page.locator('.task-list .late')).toBeVisible()
    await expect.poll(async () => (await api.get(item.id)).tasks.map((t) => t.text)).toEqual(['Referenzen anfragen'])

    await page.getByRole('button', { name: 'Aufgabe „Referenzen anfragen“ entfernen' }).click()
    await expect(page.locator('.task-list li')).toHaveCount(0)
  })

  test('works in English', async ({ page }) => {
    await api.create({ company: 'English Ltd', status: 'applied' })
    await page.goto('/')
    await page.evaluate(() => localStorage.setItem('locale', 'en'))
    await page.reload()
    await page.locator('.row-open', { hasText: 'English Ltd' }).click()
    await page.getByRole('tab', { name: /Tasks/ }).click()
    await page.getByRole('button', { name: 'Add the usual tasks' }).click()
    await expect(page.getByText('0 of 5 done')).toBeVisible()
    await expect(page.locator('.task-list li').first()).toContainText('CV adapted')
  })
})

test.describe('priority', () => {
  test('is set in the detail view, taken back with a second click and used as a filter', async ({ page }) => {
    const high = await api.create({ company: 'Wichtig AG', status: 'applied' })
    await api.create({ company: 'Egal AG', status: 'applied' })
    await openDetail(page, 'Wichtig AG')
    const group = page.getByRole('group', { name: 'Priorität' })
    await group.getByRole('button', { name: 'Hoch' }).click()
    await expect(group.getByRole('button', { name: 'Hoch' })).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(async () => (await api.get(high.id)).priority).toBe('high')
    await page.keyboard.press('Escape')

    await page.getByRole('button', { name: 'Filter', exact: true }).click()
    await page.locator('.filter-section', { hasText: 'Priorität' }).getByRole('button', { name: 'Hoch' }).click()
    await expect(page.locator('.row-open')).toHaveCount(1)
    await expect(page.locator('.row-open')).toHaveText('Wichtig AG')
    await expect(page.getByText('Priorität: Hoch')).toBeVisible()

    await page.locator('.filter-section', { hasText: 'Priorität' }).getByRole('button', { name: 'Hoch' }).click() // off again
    await expect(page.locator('.row-open')).toHaveCount(2)
    await page.keyboard.press('Escape')
    await page.locator('.row-open', { hasText: 'Wichtig AG' }).click()
    await group.getByRole('button', { name: 'Hoch' }).click()
    await expect.poll(async () => (await api.get(high.id)).priority).toBe('')
  })
})

test.describe('status ghosted', () => {
  test('can be chosen, is shown in fog blue and leaves the open list', async ({ page }) => {
    const item = await api.create({ company: 'Funkstille GmbH', status: 'applied' })
    await api.create({ company: 'Antwortet GmbH', status: 'applied' })
    await page.goto('/')
    await page.locator('tr', { hasText: 'Funkstille GmbH' }).locator('select.badge').selectOption('ghosted')
    await expect.poll(async () => (await api.get(item.id)).status).toBe('ghosted')
    await expect(page.locator('tr.ghosted')).toHaveCount(1)
    await expect(page.getByRole('button', { name: /Ghosting 1/ })).toBeVisible()

    await page.getByRole('button', { name: /^Offen/ }).click()
    await expect(page.locator('.row-open')).toHaveText('Antwortet GmbH')
  })

  test('a rejection is red, ghosting is not', async ({ page }) => {
    await api.create({ company: 'Absage GmbH', status: 'rejected' })
    await api.create({ company: 'Stille GmbH', status: 'ghosted' })
    await page.goto('/')
    const color = (sel) => page.locator(sel).first().evaluate((el) => getComputedStyle(el).borderTopColor)
    expect(await color('.badge.rejected')).toBe('rgb(192, 57, 47)')
    expect(await color('.badge.ghosted')).not.toBe('rgb(192, 57, 47)')
  })
})

test.describe('status withdrawn', () => {
  test('can be chosen, ends the process and leaves the open list', async ({ page }) => {
    const item = await api.create({ company: 'Zurueck GmbH', status: 'applied' })
    await api.create({ company: 'Bleibt offen GmbH', status: 'applied' })
    await page.goto('/')
    await page.locator('tr', { hasText: 'Zurueck GmbH' }).locator('select.badge').selectOption('withdrawn')
    await expect.poll(async () => (await api.get(item.id)).status).toBe('withdrawn')
    await expect(page.locator('tr.withdrawn')).toHaveCount(1)

    await page.getByRole('button', { name: /^Offen/ }).click()
    await expect(page.locator('.row-open')).toHaveText('Bleibt offen GmbH')
    await expect(page.getByRole('button', { name: /Zurückgezogen 1/ })).toBeVisible()
  })

  test('the board has a column for it', async ({ page }) => {
    await api.create({ company: 'Boardfirma', status: 'withdrawn' })
    await page.goto('/')
    await page.getByRole('button', { name: 'Board', exact: true }).click()
    await expect(page.locator('.board-col').last().locator('.board-card', { hasText: 'Boardfirma' })).toBeVisible()
  })
})
