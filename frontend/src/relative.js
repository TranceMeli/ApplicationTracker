import { daysBetween, today } from './constants'
import { t } from './i18n'

// "heute", "morgen", "in 4 Tagen", "vor 8 Tagen": the distance of a date to today, in words.
export function relativeDay(date, now = today()) {
  if (!date) return ''
  const days = daysBetween(now, date.slice(0, 10))
  if (days === 0) return t('rel.today')
  if (days === 1) return t('rel.tomorrow')
  if (days === -1) return t('rel.yesterday')
  return days > 0 ? t('rel.in', { n: days }) : t('rel.ago', { n: -days })
}

// For a follow up that has passed: "fällig seit 3 Tagen" says how late it is, not only that it is.
export function overdueText(date, now = today()) {
  const days = daysBetween(date.slice(0, 10), now)
  return days <= 0 ? t('rel.dueToday') : days === 1 ? t('rel.dueSinceOne') : t('rel.dueSince', { n: days })
}
