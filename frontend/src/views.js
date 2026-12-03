// Saved views: a name for a combination of search, status and filters. Three come with the app, the others are the
// user's own and stay in this browser.
const KEY = 'tracker.views'
const MAX_NAME = 40

// Every filter the list knows. A view stores only the ones it sets.
export const EMPTY = { search: '', status: '', favorite: false, tag: '', kind: '', due: false, waiting: false, open: false, sent: false, hideClosed: false, priority: '' }

export const BUILTIN = [
  { id: 'all', nameKey: 'views.all', filters: {} },
  { id: 'open', nameKey: 'views.open', filters: { open: true } },
  { id: 'waiting', nameKey: 'views.waiting', filters: { waiting: true } },
  { id: 'due', nameKey: 'views.due', filters: { due: true } },
]

export const normalize = (filters) => ({ ...EMPTY, ...filters })
export const sameFilters = (a, b) => Object.keys(EMPTY).every((key) => normalize(a)[key] === normalize(b)[key])
export const hasAny = (filters) => !sameFilters(filters, EMPTY)

// A stored list may be old or damaged: only well-formed views are kept.
export function loadViews() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY))
    if (!Array.isArray(list)) return []
    return list
      .filter((v) => v && typeof v.id === 'string' && typeof v.name === 'string' && v.name.trim() && v.filters && typeof v.filters === 'object')
      .map((v) => ({ id: v.id, name: v.name.trim().slice(0, MAX_NAME), filters: pickKnown(v.filters) }))
  } catch {
    return []
  }
}

export function saveViews(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    /* storage may be blocked, the views then last for this session */
  }
}

// Only the filters that are set, and only the ones this version knows.
export function pickKnown(filters) {
  const picked = {}
  for (const key of Object.keys(EMPTY)) {
    const value = filters[key]
    if (typeof value === typeof EMPTY[key] && value !== EMPTY[key]) picked[key] = value
  }
  return picked
}

// A view with the same name (ignoring case) is replaced, so saving again updates it.
export function addView(list, name, filters, id = `v${Date.now()}`) {
  const clean = name.trim().slice(0, MAX_NAME)
  const key = clean.toLowerCase()
  return [...list.filter((v) => v.name.toLowerCase() !== key), { id, name: clean, filters: pickKnown(filters) }]
}

export const removeView = (list, id) => list.filter((v) => v.id !== id)
