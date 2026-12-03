import { kindName } from './kind'

// The applications behind the Sankey diagram, one line each: company, the day it was sent and whether it answered a
// posting or was unsolicited ("Stelle", "Initiativ" or another type). The newest come first, those without a date last.
export function sentRows(items = []) {
  return items
    .map((i) => ({ id: i.id, company: i.company, date: i.date || '', kind: kindName(i.kind) }))
    .sort((a, b) => (b.date ? 1 : 0) - (a.date ? 1 : 0) || b.date.localeCompare(a.date) || a.company.localeCompare(b.company))
}
