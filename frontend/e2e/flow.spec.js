import { readFileSync } from 'node:fs'
import { api, expect, isoDay, test } from './helpers'

// 5 sent: two without an answer, one interview, one offer, one rejection
async function prepare(page) {
  for (const status of ['applied', 'applied', 'interview', 'offer', 'rejected']) {
    await api.create({ company: `Firma ${status} ${Math.random().toString(36).slice(2, 6)}`, status, date: isoDay(-10) })
  }
  await page.goto('/')
  await page.getByRole('button', { name: 'Statistik' }).click()
  await expect(page.locator('svg.sankey')).toBeVisible()
}

test.describe('sankey diagram: table and export', () => {
  test('the flows are also shown as a table, with count and share', async ({ page }) => {
    await prepare(page)
    const table = page.locator('table.flow-table')
    await expect(table.locator('thead th')).toHaveText(['Von', 'Nach', 'Anzahl', 'Anteil'])
    const cell = (text) => page.locator('td', { hasText: new RegExp(`^${text}$`) })
    const row = (from, to) => table.locator('tbody tr').filter({ has: cell(from) }).filter({ has: cell(to) })
    await expect(row('Beworben', 'Keine Antwort')).toContainText('2')
    await expect(row('Beworben', 'Keine Antwort')).toContainText('40 %') // 2 of 5
    await expect(row('Beworben', 'Antwort erhalten')).toContainText('60 %')
    await expect(page.locator('.flow-table-wrap + p')).toContainText('Anteil: so viele Prozent')
  })

  test('the diagram can be saved as an SVG file that works without the page', async ({ page }) => {
    await prepare(page)
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'SVG', exact: true }).click()
    const file = await download
    expect(file.suggestedFilename()).toBe(`weg-der-bewerbungen-${isoDay()}.svg`)
    const svg = readFileSync(await file.path(), 'utf8')
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true)
    expect(svg).toContain('Keine Antwort')
    expect(svg).toContain('Absage')
    expect(svg).not.toContain('var(')
  })

  test('the diagram can be saved as a PNG image at double size', async ({ page }) => {
    await prepare(page)
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'PNG', exact: true }).click()
    const file = await download
    expect(file.suggestedFilename()).toBe(`weg-der-bewerbungen-${isoDay()}.png`)
    const bytes = readFileSync(await file.path())
    expect([...bytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]) // the PNG signature
    expect(bytes.readUInt32BE(16)).toBe(2200) // width: 1100 at double size
    expect(bytes.readUInt32BE(20)).toBeGreaterThan(640)
  })

  test('the table can be saved as a CSV file that Excel reads with umlauts', async ({ page }) => {
    await prepare(page)
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'CSV', exact: true }).click()
    const file = await download
    expect(file.suggestedFilename()).toBe(`weg-der-bewerbungen-${isoDay()}.csv`)
    const text = readFileSync(await file.path(), 'utf8')
    expect(text.charCodeAt(0)).toBe(0xfeff) // byte order mark
    const lines = text.slice(1).trim().split('\r\n')
    expect(lines[0]).toBe('Von;Nach;Anzahl;Anteil')
    expect(lines).toContain('Beworben;Keine Antwort;2;40')
  })

  test('works in English', async ({ page }) => {
    await prepare(page)
    await page.evaluate(() => localStorage.setItem('locale', 'en'))
    await page.reload()
    await page.getByRole('button', { name: 'Statistics' }).click()
    await expect(page.locator('table.flow-table thead th')).toHaveText(['From', 'To', 'Count', 'Share'])
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'CSV', exact: true }).click()
    expect((await download).suggestedFilename()).toBe(`application-flow-${isoDay()}.csv`)
  })
})
