import { OPEN_STATUSES } from './status'

// The dates of the calendar page. Everything works on ISO days ("2026-12-03") and calculates in UTC, so that the
// time zone and the change to summer time can not move a day.
const toDate = (iso) => new Date(`${iso}T00:00:00Z`)
const toIso = (date) => date.toISOString().slice(0, 10)

export const addDays = (iso, n) => {
  const date = toDate(iso)
  date.setUTCDate(date.getUTCDate() + n)
  return toIso(date)
}

// The first of the month that lies n months from the one of iso.
export const addMonths = (iso, n) => {
  const date = toDate(iso)
  return toIso(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + n, 1)))
}

// The week starts on Monday.
export const weekStart = (iso) => addDays(iso, -((toDate(iso).getUTCDay() + 6) % 7))

export const weekDays = (iso) => Array.from({ length: 7 }, (_, i) => addDays(weekStart(iso), i))

// Whole weeks that cover the month of iso: [{ iso, day, inMonth }] x 7 per week.
export function monthWeeks(iso) {
  const first = `${iso.slice(0, 7)}-01`
  const month = iso.slice(0, 7)
  const weeks = []
  for (let start = weekStart(first); !weeks.length || start.slice(0, 7) <= month; start = addDays(start, 7)) {
    weeks.push(weekDays(start).map((day) => ({ iso: day, day: Number(day.slice(8)), inMonth: day.slice(0, 7) === month })))
    if (weeks.length === 6) break
  }
  return weeks
}

// What the calendar shows: the follow ups that are awaited, the interviews and the open tasks with a date.
// kind: 'followUp' | 'interview' | 'task'. Sorted by day, interviews first, then follow ups, then tasks.
const ORDER = { interview: 0, followUp: 1, task: 2 }

export function buildEvents(items = []) {
  const events = []
  for (const item of items) {
    const base = { application: item.id, company: item.company, position: item.position || '' }
    if (item.interview_date) events.push({ ...base, kind: 'interview', date: item.interview_date, key: `interview-${item.id}` })
    if (item.follow_up && OPEN_STATUSES.includes(item.status)) events.push({ ...base, kind: 'followUp', date: item.follow_up, key: `followUp-${item.id}` })
    for (const task of item.tasks ?? []) {
      if (task.due_date && !task.done) events.push({ ...base, kind: 'task', date: task.due_date, text: task.text, key: `task-${task.id}` })
    }
  }
  return events.sort(
    (a, b) => a.date.localeCompare(b.date) || ORDER[a.kind] - ORDER[b.kind] || a.company.localeCompare(b.company) || (a.text ?? '').localeCompare(b.text ?? ''),
  )
}

export const eventsOn = (events, iso) => events.filter((e) => e.date === iso)

// Follow ups and tasks whose day has passed. A past interview is not "overdue", it is over.
export const overdueEvents = (events, now) => events.filter((e) => e.date < now && e.kind !== 'interview')
