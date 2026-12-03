import { beforeEach, describe, expect, it } from 'vitest'
import { buildFlowCsv } from '../src/exporter'
import { setLocale } from '../src/i18n'
import { H, W, computeSankey, flowRows } from '../src/sankeyLayout'
import { buildSankeySvg } from '../src/sankeyExport'

// 13 sent, 3 answered: 3 rejections, nothing else
const columns = [
  [{ id: 'sent', label: 'Beworben', value: 13, color: 'var(--applied)' }],
  [
    { id: 'no', label: 'Keine Antwort', value: 10, color: 'var(--faint)' },
    { id: 'yes', label: 'Antwort', value: 3, color: 'var(--applied)' },
  ],
  [
    { id: 'rej', label: 'Absage', value: 3, color: 'var(--rejected)' },
    { id: 'off', label: 'Zusage', value: 0, color: 'var(--offer)' },
  ],
]
const links = [
  { from: 'sent', to: 'no', value: 10 },
  { from: 'sent', to: 'yes', value: 3 },
  { from: 'yes', to: 'rej', value: 3 },
  { from: 'yes', to: 'off', value: 0 },
]

beforeEach(() => setLocale('de'))

describe('computeSankey', () => {
  it('draws only nodes and ribbons that have applications and keeps everything inside the picture', () => {
    const { nodes, ribbons } = computeSankey(columns, links)
    expect(nodes.map((n) => n.id)).toEqual(['sent', 'no', 'yes', 'rej'])
    expect(ribbons).toHaveLength(3)
    for (const n of nodes) {
      expect(n.y).toBeGreaterThanOrEqual(0)
      expect(n.y + n.h).toBeLessThanOrEqual(H)
      expect(n.x).toBeLessThan(W)
    }
  })

  it('makes a ribbon as wide as its node is high and names the first column on its left', () => {
    const { nodes, ribbons } = computeSankey(columns, links)
    const sent = nodes.find((n) => n.id === 'sent')
    expect(ribbons.filter((r) => r.from === 'Beworben').reduce((sum, r) => sum + r.w, 0)).toBeCloseTo(sent.h)
    expect(sent.labelLeft).toBe(true)
    expect(nodes.find((n) => n.id === 'rej').labelLeft).toBe(false)
  })
})

describe('flowRows', () => {
  it('lists every flow with its count and the share of the step it leaves', () => {
    expect(flowRows(columns, links)).toEqual([
      { from: 'Beworben', to: 'Keine Antwort', value: 10, share: 77 },
      { from: 'Beworben', to: 'Antwort', value: 3, share: 23 },
      { from: 'Antwort', to: 'Absage', value: 3, share: 100 },
    ])
  })

  it('has no rows without applications', () => {
    expect(flowRows([[{ id: 'a', label: 'A', value: 0 }]], [{ from: 'a', to: 'a', value: 0 }])).toEqual([])
  })
})

describe('buildFlowCsv', () => {
  it('writes a header and one line per flow, quoting what needs it', () => {
    const csv = buildFlowCsv([{ from: 'A; B', to: 'C', value: 4, share: 50 }])
    expect(csv).toBe('Von;Nach;Anzahl;Anteil\r\n"A; B";C;4;50\r\n')
  })

  it('uses the English header in English', () => {
    setLocale('en')
    expect(buildFlowCsv([]).split('\r\n')[0]).toBe('From;To;Count;Share')
  })
})

describe('buildSankeySvg', () => {
  it('is a self contained picture with the light colours, the names, the counts and a title', () => {
    const { svg, width, height } = buildSankeySvg(columns, links, 'Weg der Bewerbungen')
    expect(width).toBe(W)
    expect(height).toBeGreaterThan(H) // room for the title
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true)
    expect(svg).toContain('Weg der Bewerbungen')
    for (const label of ['Beworben', 'Keine Antwort', 'Absage']) expect(svg).toContain(label)
    expect(svg).not.toContain('Zusage') // no applications, no node
    expect(svg).toContain('#2166C4') // the colour of "applied" in the light theme
    expect(svg).not.toContain('var(') // nothing that needs the page's stylesheet
    expect(svg).toContain('fill="#FFFFFF"') // a white background, so the picture is not see-through
  })

  it('escapes characters that would break the file', () => {
    const odd = [[{ id: 'a', label: 'Müller & <Söhne> "AG"', value: 2, color: 'var(--applied)' }]]
    const { svg } = buildSankeySvg(odd, [], 'A & B')
    expect(svg).toContain('Müller &amp; &lt;Söhne&gt; &quot;AG&quot;')
    expect(svg).toContain('A &amp; B')
    expect(svg).not.toContain('<Söhne>')
  })

  it('leaves out the title and its space when there is none', () => {
    const { height } = buildSankeySvg(columns, links)
    expect(height).toBe(H)
  })
})
