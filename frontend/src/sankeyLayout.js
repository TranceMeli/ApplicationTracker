// The geometry of the Sankey diagram, as plain data: the page draws it, the image export writes the same shapes into a
// file, so what you export is what you see. columns: [[{ id, label, value, color }]], links: [{ from, to, value }]
export const W = 1100
export const H = 320
export const NODE_W = 14
const GAP = 16
const LABEL_W = 150
const MAX_UNIT = 44 // one application is never drawn taller than this, so a tiny list does not become a block

export function computeSankey(columns, links) {
  const cols = columns.map((nodes) => nodes.filter((n) => n.value > 0))
  const scale = Math.min(
    MAX_UNIT,
    ...cols.filter((c) => c.length).map((c) => (H - GAP * (c.length - 1)) / c.reduce((sum, n) => sum + n.value, 0)),
  )
  const step = cols.length > 1 ? (W - LABEL_W * 2 - NODE_W) / (cols.length - 1) : 0
  const nodes = new Map()
  cols.forEach((col, ci) => {
    const height = col.reduce((sum, n) => sum + n.value * scale, 0) + GAP * (col.length - 1)
    let y = (H - height) / 2
    for (const n of col) {
      nodes.set(n.id, { ...n, col: ci, x: LABEL_W + ci * step, y, h: n.value * scale, out: 0, in: 0 })
      y += n.value * scale + GAP
    }
  })

  // Ribbons leave and arrive in the vertical order of the nodes they connect, so they do not cross needlessly.
  const order = (id) => nodes.get(id).y
  const sorted = links
    .filter((l) => l.value > 0 && nodes.has(l.from) && nodes.has(l.to))
    .sort((a, b) => order(a.from) - order(b.from) || order(a.to) - order(b.to))
  const ribbons = []
  for (const l of sorted) {
    const from = nodes.get(l.from)
    const to = nodes.get(l.to)
    const w = l.value * scale
    const y0 = from.y + from.out + w / 2
    const y1 = to.y + to.in + w / 2
    from.out += w
    to.in += w
    const x0 = from.x + NODE_W
    const x1 = to.x
    const mid = (x0 + x1) / 2
    ribbons.push({ key: `${l.from}-${l.to}`, d: `M${x0},${y0} C${mid},${y0} ${mid},${y1} ${x1},${y1}`, w, color: to.color, from: from.label, to: to.label, value: l.value })
  }
  // The first column is named on its left, all others on their right.
  return { nodes: [...nodes.values()].map((n) => ({ ...n, labelLeft: n.col === 0 && cols.length > 1 })), ribbons }
}

// The same flows as a table: how many go from one step to the next, and which share of the step they leave.
export function flowRows(columns, links) {
  const totals = new Map(columns.flat().map((n) => [n.id, n.value]))
  const label = new Map(columns.flat().map((n) => [n.id, n.label]))
  return links
    .filter((l) => l.value > 0 && totals.has(l.from) && totals.has(l.to))
    .map((l) => ({
      from: label.get(l.from),
      to: label.get(l.to),
      value: l.value,
      share: Math.round((l.value / totals.get(l.from)) * 100),
    }))
}
