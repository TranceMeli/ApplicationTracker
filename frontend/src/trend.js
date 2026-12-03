import { daysBetween, today } from './constants'

// How many applications were sent in the last `days` days and in the same number of days before that. A number such
// as "64 sent" says little by itself; next to "8 more than before" it says whether things are speeding up.
export function sentTrend(items, now = today(), days = 30) {
  let recent = 0
  let before = 0
  for (const item of items) {
    if (!item.date) continue
    const ago = daysBetween(item.date, now)
    if (ago >= 0 && ago < days) recent++
    else if (ago >= days && ago < days * 2) before++
  }
  return { recent, before, diff: recent - before }
}
