import { API, api, expect, isoDay, test } from './helpers'

const addTask = (application, text, due_date) =>
  fetch(`${API}/tasks/`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ application, text, due_date }) })

async function openCalendar(page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Kalender' }).click()
  await expect(page.getByRole('heading', { name: 'Kalender', level: 1 })).toBeVisible()
}

test.describe('calendar', () => {
  test('shows interviews, follow ups and tasks on their day, in the colours of the legend', async ({ page }) => {
    await api.create({ company: 'Gespraech GmbH', status: 'interview', interview_date: isoDay(0) })
    await api.create({ company: 'Nachfass GmbH', status: 'applied', follow_up: isoDay(0) })
    const withTask = await api.create({ company: 'Aufgaben GmbH', status: 'planned' })
    await addTask(withTask.id, 'Zeugnisse scannen', isoDay(0))
    await api.create({ company: 'Absage GmbH', status: 'rejected', follow_up: isoDay(0) }) // nothing is awaited any more
    await openCalendar(page)

    const today = page.locator('.cal-grid td.today')
    await expect(today.locator('.ev.interview')).toHaveText('Gespraech GmbH')
    await expect(today.locator('.ev.followUp')).toHaveText('Nachfass GmbH')
    await expect(today.locator('.ev.task')).toHaveText('Aufgaben GmbH: Zeugnisse scannen')
    await expect(today.locator('.ev')).toHaveCount(3)
    await expect(today.getByRole('button', { name: /Gespräch: Gespraech GmbH, / })).toBeVisible()
  })

  test('a click on a date opens the application', async ({ page }) => {
    await api.create({ company: 'Klickfirma', position: 'Tester', status: 'interview', interview_date: isoDay(0) })
    await openCalendar(page)
    await page.locator('.cal-grid .ev.interview').click()
    await expect(page.getByRole('dialog')).toContainText('Klickfirma')
    await expect(page.getByRole('dialog')).toContainText('Tester')
  })

  test('shows the overdue ones apart and what is due this week, and leaves a done task out', async ({ page }) => {
    await api.create({ company: 'Alt GmbH', status: 'applied', follow_up: isoDay(-5) })
    const withTask = await api.create({ company: 'Erledigt GmbH', status: 'planned' })
    const task = await (await addTask(withTask.id, 'Schon gemacht', isoDay(-2))).json()
    await fetch(`${API}/tasks/${task.id}/`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ done: true }) })
    await api.create({ company: 'Heute GmbH', status: 'interview', interview_date: isoDay(0) })
    await openCalendar(page)

    const overdue = page.locator('.cal-overdue')
    await expect(overdue).toContainText('Alt GmbH')
    await expect(overdue).toContainText('Nachfassen · 5 Tage')
    await expect(overdue).not.toContainText('Erledigt GmbH')
    await expect(page.locator('.cal-side section').last()).toContainText('Heute GmbH')
  })

  test('moves by month and back to today, and keeps the view after a reload', async ({ page }) => {
    await openCalendar(page)
    const heading = page.locator('.cal-head h2')
    const first = await heading.innerText()
    await page.getByRole('button', { name: 'Nächster Zeitraum' }).click()
    await expect(heading).not.toHaveText(first)
    await page.getByRole('button', { name: 'Heute', exact: true }).click()
    await expect(heading).toHaveText(first)

    await page.getByRole('group', { name: 'Ansicht' }).getByRole('button', { name: 'Woche' }).click()
    await expect(page.locator('.cal-week .cal-day')).toHaveCount(7)
    await page.reload()
    await page.getByRole('button', { name: 'Kalender' }).click()
    await expect(page.locator('.cal-week .cal-day')).toHaveCount(7)
  })

  test('the list view groups the upcoming dates by day', async ({ page }) => {
    await api.create({ company: 'Spaeter GmbH', status: 'interview', interview_date: isoDay(10) })
    await api.create({ company: 'Frueher GmbH', status: 'interview', interview_date: isoDay(2) })
    await api.create({ company: 'Vorbei GmbH', status: 'interview', interview_date: isoDay(-2) })
    await openCalendar(page)
    await page.getByRole('group', { name: 'Ansicht' }).getByRole('button', { name: 'Liste' }).click()
    await expect(page.locator('.cal-list .cal-day')).toHaveCount(2)
    await expect(page.locator('.cal-list .ev').first()).toContainText('Frueher GmbH')
    await expect(page.locator('.cal-list')).not.toContainText('Vorbei GmbH')
  })

  test('more than three dates on one day are folded into a link to that week', async ({ page }) => {
    for (const name of ['A', 'B', 'C', 'D', 'E']) await api.create({ company: `Firma ${name}`, status: 'interview', interview_date: isoDay(0) })
    await openCalendar(page)
    const today = page.locator('.cal-grid td.today')
    await expect(today.locator('.ev')).toHaveCount(3)
    await today.getByRole('button', { name: '+2 weitere' }).click()
    await expect(page.locator('.cal-week .cal-day.today .ev')).toHaveCount(5)
  })

  test('works in English and saves the calendar file', async ({ page }) => {
    await api.create({ company: 'English Ltd', status: 'interview', interview_date: isoDay(0) })
    await page.goto('/')
    await page.evaluate(() => localStorage.setItem('locale', 'en'))
    await page.reload()
    await page.getByRole('button', { name: 'Calendar' }).click()
    await expect(page.locator('.cal-grid td.today .ev.interview')).toHaveText('English Ltd')
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Save as .ics' }).click()
    expect((await download).suggestedFilename()).toMatch(/\.ics$/)
  })
})
