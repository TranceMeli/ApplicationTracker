import { t } from './i18n'
import { kindName } from './kind'

// Where an application stands, in the words of the diagram: a status that is an answer or an end (interview, offer,
// rejection, ghosting), otherwise "answered, open" when a response date is set, otherwise "no answer".
const ANSWER_STATUSES = ['interview', 'offer', 'rejected', 'ghosted']
export function outcomeOf(item) {
  if (ANSWER_STATUSES.includes(item.status)) return t(`status.${item.status}`)
  return item.response_date ? t('stats.flowUndecided') : t('stats.flowNoAnswer')
}

// The applications behind the Sankey diagram, one line each: company, position, the day it was sent, whether it answered a
// posting or was unsolicited ("Stelle", "Initiativ" or another type) and where it stands. The newest come first, those without a date last.
export function sentRows(items = []) {
  return items
    .map((i) => ({ id: i.id, company: i.company, position: i.position || '', date: i.date || '', kind: kindName(i.kind), outcome: outcomeOf(i) }))
    .sort((a, b) => (b.date ? 1 : 0) - (a.date ? 1 : 0) || b.date.localeCompare(a.date) || a.company.localeCompare(b.company))
}
