import { today } from './constants'
import { FORM_FIELDS, visibleFormFields } from './fields'
import { t } from './i18n'
import { buildIcs } from './calendar'
import { kindName } from './kind'

// Quote a value if it contains the separator, a quote or a line break.
const quote = (value) => {
  const text = String(value ?? '')
  return /[";\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

function valueOf(field, item) {
  const value = item[field.key]
  if (value === null || value === undefined || value === '') return ''
  if (field.key === 'kind') return kindName(value)
  if (field.type === 'select') return t(`${field.optionsPrefix}.${value}`)
  return value
}

// Same columns as the import, plus the favorite flag. The template offers the fields shown
// in the form; an export contains every field, so hidden data is not lost in a backup.
export function buildCsv(items = [], fields = FORM_FIELDS) {
  const header = [...fields.map((f) => t(f.label)), t('field.favorite')]
  const rows = items.map((item) => [
    ...fields.map((f) => valueOf(f, item)),
    item.is_favorite ? t('detail.yes') : '',
  ])
  return [header, ...rows].map((row) => row.map(quote).join(';')).join('\r\n') + '\r\n'
}

export function download(filename, blob) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename
  link.click()
  // Revoking right away can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

// The BOM makes Excel and LibreOffice read the file as UTF-8 (umlauts).
const downloadCsv = (filename, csv) =>
  download(filename, new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))

// Follow up dates and interviews as calendar entries. Returns false when there is nothing to export.
export function downloadCalendar(items) {
  const ics = buildIcs(items, {
    followUp: (name) => t('calendar.followUp', { name }),
    interview: (name) => t('calendar.interview', { name }),
    calendar: t('calendar.name'),
  })
  if (!ics) return false
  download(`applications-${today()}.ics`, new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
  return true
}

export const downloadTemplate = () =>
  downloadCsv('applications-template.csv', buildCsv([], visibleFormFields.value))
export const downloadApplications = (items) => downloadCsv(`applications-${today()}.csv`, buildCsv(items))

// The flows of the Sankey diagram as a table: from, to, how many, and the share of the step they leave.
export function buildFlowCsv(rows) {
  const header = [t('stats.flowFrom'), t('stats.flowTo'), t('stats.flowCount'), t('stats.flowShare')]
  return [header, ...rows.map((r) => [r.from, r.to, r.value, r.share])].map((row) => row.map(quote).join(';')).join('\r\n') + '\r\n'
}

// The applications behind the diagram: company, position, day sent (as a date, so Excel can sort it), the type and where it stands.
export function buildSentCsv(rows) {
  const header = [t('field.company'), t('field.position'), t('stats.listDate'), t('field.kind'), t('stats.listOutcome')]
  return [header, ...rows.map((r) => [r.company, r.position, r.date, r.kind, r.outcome])].map((row) => row.map(quote).join(';')).join('\r\n') + '\r\n'
}

export const downloadSentCsv = (rows) => downloadCsv(`${t('stats.listFile')}-${today()}.csv`, buildSentCsv(rows))

export const downloadFlowCsv = (rows) => downloadCsv(`${t('stats.flowFile')}-${today()}.csv`, buildFlowCsv(rows))
