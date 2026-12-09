import { H, NODE_W, W, computeSankey } from './sankeyLayout'

// An exported picture goes into a document or onto a slide, so it always uses the colours of the light theme,
// whatever theme the page shows. These are the values of the CSS variables the diagram uses.
export const EXPORT_COLORS = {
  '--applied': '#2166C4',
  '--faint': '#5B626A',
  '--rejected': '#C0392F',
  '--interview': '#B06C00',
  '--offer': '#2A7A39',
  '--planned': '#7B828A',
  '--danger': '#C0392F',
}
const INK = '#1F2328'
const MID = '#434950'
const PAPER = '#FFFFFF'
const TITLE_H = 44
const FONT = "'Segoe UI', system-ui, -apple-system, Arial, sans-serif"

const resolve = (color) => {
  const match = /^var\((--[\w-]+)\)$/.exec(color || '')
  return match ? (EXPORT_COLORS[match[1]] ?? MID) : color
}
const esc = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// The diagram as a self-contained SVG file: no CSS and no variables, so it looks the same in a browser, a slide
// program or an image editor. The same geometry as on the page.
export function buildSankeySvg(columns, links, title = '') {
  const { nodes, ribbons } = computeSankey(columns, links)
  const top = title ? TITLE_H : 0
  const height = H + top
  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}" viewBox="0 0 ${W} ${height}" role="img" font-family="${FONT}" font-size="13">`,
    `<title>${esc(title || 'Sankey')}</title>`,
    `<rect width="${W}" height="${height}" fill="${PAPER}"/>`,
  ]
  if (title) parts.push(`<text x="16" y="28" font-size="18" font-weight="600" fill="${INK}">${esc(title)}</text>`)
  parts.push(`<g transform="translate(0 ${top})">`)
  for (const r of ribbons) {
    parts.push(`<path d="${r.d}" fill="none" stroke="${resolve(r.color)}" stroke-opacity=".38" stroke-width="${r.w}"><title>${esc(r.from)} → ${esc(r.to)}: ${r.value}</title></path>`)
  }
  for (const n of nodes) {
    parts.push(`<rect x="${n.x}" y="${n.y}" width="${NODE_W}" height="${n.h}" fill="${resolve(n.color)}"/>`)
    const x = n.labelLeft ? n.x - 8 : n.x + NODE_W + 8
    const anchor = n.labelLeft ? 'end' : 'start'
    // A white outline keeps the text readable where it crosses a ribbon.
    parts.push(
      `<text x="${x}" y="${n.y + n.h / 2}" text-anchor="${anchor}" dominant-baseline="middle" fill="${INK}" stroke="${PAPER}" stroke-width="3" stroke-linejoin="round" paint-order="stroke">` +
        `<tspan font-weight="600">${esc(n.label)}</tspan><tspan dx="6" fill="${MID}">${n.value}</tspan></text>`,
    )
  }
  parts.push('</g></svg>')
  return { svg: parts.join(''), width: W, height }
}

// The SVG drawn on a canvas, twice as large so that it stays sharp on a slide.
export function svgToPngBlob({ svg, width, height }, scale = 2) {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
  return new Promise((resolvePng, reject) => {
    const image = new Image()
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = width * scale
      canvas.height = height * scale
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)
      canvas.toBlob((blob) => (blob ? resolvePng(blob) : reject(new Error('png'))), 'image/png')
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('png'))
    }
    image.src = url
  })
}
