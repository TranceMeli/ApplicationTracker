<script setup>
import { computed } from 'vue'
import { SENT_STATUSES, STATUS_KEYS, daysBetween, fmt, today } from '../constants'
import { comboLabel, kindIndex, knownKinds } from '../kind'
import { t } from '../i18n'
import { sentTrend } from '../trend'
import { download, downloadFlowCsv, downloadSentCsv } from '../exporter'
import { sentRows } from '../sentList'
import { flowRows } from '../sankeyLayout'
import { buildSankeySvg, svgToPngBlob } from '../sankeyExport'
import { showToast } from '../toast'
import SankeyChart from './SankeyChart.vue'

const props = defineProps({ items: Array, due: Array })
// A click on a number shows the applications behind it: the app switches to the list with these filters.
const emit = defineEmits(['show'])
const show = (filters) => emit('show', filters)

const COLORS = { rejected: 'var(--rejected)' }
const colorOf = (key) => COLORS[key] ?? `var(--${key})`

const sent = computed(() => props.items.filter((i) => SENT_STATUSES.includes(i.status)))
const answered = computed(() =>
  sent.value.filter((i) => ['interview', 'rejected', 'offer'].includes(i.status) || i.response_date),
)
const interviews = computed(() => sent.value.filter((i) => ['interview', 'offer'].includes(i.status) || i.interview_date))
const offers = computed(() => sent.value.filter((i) => i.status === 'offer'))

const rate = computed(() => (sent.value.length ? Math.round((answered.value.length / sent.value.length) * 100) : null))

// The day of the answer: the response date if there is one, otherwise the first logged change to an interview,
// rejection or offer, so the average also works when nobody typed in the response date.
const answerDate = (i) => {
  if (i.response_date) return i.response_date
  const dates = (i.events ?? [])
    .filter((e) => e.kind === 'status' && ['interview', 'rejected', 'offer'].includes(e.status))
    .map((e) => e.date)
    .sort()
  return dates[0] ?? null
}

const spans = computed(() =>
  sent.value
    .filter((i) => i.date && answerDate(i))
    .map((i) => daysBetween(i.date, answerDate(i)))
    .filter((n) => n >= 0),
)
const avgDays = computed(() => (spans.value.length ? Math.round(spans.value.reduce((a, b) => a + b, 0) / spans.value.length) : null))

// The context of the numbers: how the sending develops, and how late the oldest follow up is.
const trend = computed(() => {
  const { recent, before, diff } = sentTrend(sent.value)
  if (!recent && !before) return ''
  return diff > 0 ? t('stats.trendUp', { n: diff }) : diff < 0 ? t('stats.trendDown', { n: -diff }) : t('stats.trendSame')
})
const oldestDue = computed(() => Math.max(0, ...props.due.map((d) => daysBetween(d.follow_up, today()))))

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const weekStart = (isoDate) => {
  const d = new Date(`${isoDate}T00:00:00`)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)) // weeks start on Monday
  return iso(d)
}

// Applications sent per week, the last eight weeks including the current one.
const weeks = computed(() => {
  const starts = []
  const d = new Date(`${weekStart(iso(new Date()))}T00:00:00`)
  for (let n = 0; n < 8; n++) {
    starts.unshift(iso(d))
    d.setDate(d.getDate() - 7)
  }
  const counts = Object.fromEntries(starts.map((s) => [s, 0]))
  for (const i of sent.value) if (i.date && weekStart(i.date) in counts) counts[weekStart(i.date)]++
  const max = Math.max(1, ...Object.values(counts))
  return starts.map((s) => ({ start: s, n: counts[s], height: Math.round((counts[s] / max) * 100) }))
})

const funnel = computed(() => {
  const base = Math.max(1, sent.value.length)
  return [
    ['sent', sent.value.length, 'var(--planned)'],
    ['answered', answered.value.length, 'var(--applied)'],
    ['interviews', interviews.value.length, 'var(--interview)'],
    ['offers', offers.value.length, 'var(--offer)'],
  ].map(([key, n, color]) => ({ key, n, color, width: Math.max(n ? 3 : 0, Math.round((n / base) * 100)) }))
})

const byStatus = computed(() => {
  const max = Math.max(1, ...STATUS_KEYS.map((k) => props.items.filter((i) => i.status === k).length))
  return STATUS_KEYS.map((key) => {
    const n = props.items.filter((i) => i.status === key).length
    return { key, n, width: Math.round((n / max) * 100) }
  })
})

// Planned and applied, each combined with every type in use (at least "Stelle" and "Initiativ").
const combos = computed(() => {
  const counts = {}
  for (const i of props.items) counts[i.kind] = (counts[i.kind] ?? 0) + 1
  const kinds = knownKinds(counts).map((k) => k.key)
  const list = ['planned', 'applied'].flatMap((status) =>
    kinds.map((kind) => ({
      key: `${status}-${kind}`,
      status,
      kind,
      n: props.items.filter((i) => i.status === status && (i.kind || '').toLowerCase() === kind.toLowerCase()).length,
    })),
  )
  const max = Math.max(1, ...list.map((c) => c.n))
  return list.map((c) => ({ ...c, label: comboLabel(c.status, c.kind), color: `var(--kt${kindIndex(c.kind)})`, width: Math.round((c.n / max) * 100) }))
})

const flowTable = computed(() => flowRows(flow.value.columns, flow.value.links))
const sentTable = computed(() => sentRows(sent.value))

// The diagram as a picture (SVG, or PNG at double size) and the table as a CSV file, named after the day.
async function exportFlow(kind) {
  const name = `${t('stats.flowFile')}-${today()}`
  try {
    if (kind === 'csv') return downloadFlowCsv(flowTable.value)
    const picture = buildSankeySvg(flow.value.columns, flow.value.links, t('stats.flow'))
    if (kind === 'svg') return download(`${name}.svg`, new Blob([picture.svg], { type: 'image/svg+xml;charset=utf-8' }))
    download(`${name}.png`, await svgToPngBlob(picture))
  } catch {
    showToast(t('stats.exportFailed'), { ms: 4000 })
  }
}

// The path of the applications that were sent (planned and unsure ones are not part of it): answered or not, then the outcome.
const flow = computed(() => {
  const sentN = sent.value.length
  const answeredN = answered.value.length
  const rejected = sent.value.filter((i) => i.status === 'rejected').length
  const interview = sent.value.filter((i) => i.status === 'interview').length
  const offer = sent.value.filter((i) => i.status === 'offer').length
  const undecided = answeredN - rejected - interview - offer
  return {
    columns: [
      [{ id: 'sent', label: t('stats.sent'), value: sentN, color: 'var(--applied)' }],
      [
        { id: 'noAnswer', label: t('stats.flowNoAnswer'), value: sentN - answeredN, color: 'var(--faint)' },
        { id: 'answered', label: t('stats.answered'), value: answeredN, color: 'var(--applied)' },
      ],
      [
        { id: 'rejected', label: t('status.rejected'), value: rejected, color: 'var(--rejected)' },
        { id: 'interview', label: t('status.interview'), value: interview, color: 'var(--interview)' },
        { id: 'offer', label: t('status.offer'), value: offer, color: 'var(--offer)' },
        { id: 'undecided', label: t('stats.flowUndecided'), value: undecided, color: 'var(--faint)' },
      ],
    ],
    links: [
      { from: 'sent', to: 'noAnswer', value: sentN - answeredN },
      { from: 'sent', to: 'answered', value: answeredN },
      { from: 'answered', to: 'rejected', value: rejected },
      { from: 'answered', to: 'interview', value: interview },
      { from: 'answered', to: 'offer', value: offer },
      { from: 'answered', to: 'undecided', value: undecided },
    ],
  }
})

const short = (isoDate) => isoDate.slice(8, 10) + '.' + isoDate.slice(5, 7) + '.'
</script>

<template>
  <section class="stats">
    <div class="tiles">
      <button type="button" class="tile drill" :title="t('stats.showList')" @click="show({ sent: true })">
        <strong>{{ sent.length }}</strong><span>{{ t('stats.total') }}</span><small v-if="trend">{{ trend }}</small>
      </button>
      <div class="tile">
        <strong>{{ rate === null ? t('stats.none') : `${rate} %` }}</strong><span>{{ t('stats.rate') }}</span>
        <small v-if="rate !== null">{{ t('stats.rateOf', { a: answered.length, b: sent.length }) }}</small>
      </div>
      <div class="tile">
        <strong>{{ avgDays === null ? t('stats.none') : avgDays }}</strong><span>{{ t('stats.avgDays') }}</span>
        <small v-if="avgDays !== null">{{ t('stats.avgOf', { n: spans.length }) }}</small>
      </div>
      <button type="button" class="tile drill" :class="{ warn: due.length }" :title="t('stats.showList')" :disabled="!due.length" @click="show({ due: true })">
        <strong>{{ due.length }}</strong><span>{{ t('stats.due') }}</span>
        <small>{{ due.length ? t('stats.dueOldest', { n: oldestDue }) : t('stats.dueNone') }}</small>
      </button>
    </div>

    <p v-if="!sent.length" class="empty">{{ t('stats.noData') }}</p>
    <template v-else>
      <h2>{{ t('stats.weekly') }}</h2>
      <div class="week-chart" role="img" :aria-label="t('stats.weekly')">
        <div v-for="w in weeks" :key="w.start" class="week">
          <span class="week-n">{{ w.n }}</span>
          <div class="week-bar" :style="{ height: `${w.height}%` }" :class="{ zero: !w.n }"></div>
          <span class="week-label">{{ short(w.start) }}</span>
        </div>
      </div>

      <div class="flow-head">
        <h2>{{ t('stats.flow') }}</h2>
        <div class="export-row" role="group" :aria-label="t('stats.flowExport')">
          <span>{{ t('stats.flowExport') }}</span>
          <button type="button" :title="t('stats.flowExportSvg')" @click="exportFlow('svg')">SVG</button>
          <button type="button" :title="t('stats.flowExportPng')" @click="exportFlow('png')">PNG</button>
          <button type="button" :title="t('stats.flowExportCsv')" @click="exportFlow('csv')">CSV</button>
        </div>
      </div>
      <SankeyChart :columns="flow.columns" :links="flow.links" :label="t('stats.flow')" />

      <h3 class="flow-table-title">{{ t('stats.flowTable') }}</h3>
      <div class="table-scroll flow-table-wrap">
        <table class="flow-table">
          <thead>
            <tr>
              <th>{{ t('stats.flowFrom') }}</th>
              <th>{{ t('stats.flowTo') }}</th>
              <th class="num">{{ t('stats.flowCount') }}</th>
              <th class="num">{{ t('stats.flowShare') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in flowTable" :key="`${r.from}-${r.to}`">
              <td>{{ r.from }}</td>
              <td>{{ r.to }}</td>
              <td class="num">{{ r.value }}</td>
              <td class="num">{{ r.share }} %</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="sub">{{ t('stats.flowShareHint') }}</p>

      <div class="flow-head">
        <h3 class="flow-table-title">{{ t('stats.listTitle', { n: sentTable.length }) }}</h3>
        <div class="export-row">
          <button type="button" :title="t('stats.listExportCsv')" @click="downloadSentCsv(sentTable)">CSV</button>
        </div>
      </div>
      <div class="table-scroll sent-table-wrap">
        <table class="flow-table sent-table">
          <thead>
            <tr>
              <th>{{ t('field.company') }}</th>
              <th>{{ t('field.position') }}</th>
              <th>{{ t('stats.listDate') }}</th>
              <th>{{ t('field.kind') }}</th>
              <th>{{ t('stats.listOutcome') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in sentTable" :key="r.id">
              <td>{{ r.company }}</td>
              <td>{{ r.position || '–' }}</td>
              <td>{{ fmt(r.date) }}</td>
              <td>{{ r.kind || '–' }}</td>
              <td>{{ r.outcome }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2>{{ t('stats.funnel') }}</h2>
      <div class="funnel">
        <div v-for="f in funnel" :key="f.key" class="funnel-row">
          <span class="funnel-label">{{ t(`stats.${f.key}`) }}</span>
          <div class="funnel-track"><div class="funnel-bar" :style="{ width: `${f.width}%`, background: f.color }"></div></div>
          <strong>{{ f.n }}</strong>
        </div>
      </div>
    </template>

    <h2>{{ t('stats.byKind') }}</h2>
    <div class="funnel">
      <button v-for="c in combos" :key="c.key" type="button" class="funnel-row drill" :title="t('stats.showList')" @click="show({ status: c.status, kind: c.kind })">
        <span class="funnel-label">{{ c.label }}</span>
        <div class="funnel-track"><div class="funnel-bar" :style="{ width: `${c.width}%`, background: c.color }"></div></div>
        <strong>{{ c.n }}</strong>
      </button>
    </div>

    <h2>{{ t('stats.byStatus') }}</h2>
    <div class="funnel">
      <button v-for="s in byStatus" :key="s.key" type="button" class="funnel-row drill" :title="t('stats.showList')" @click="show({ status: s.key })">
        <span class="funnel-label">{{ t(`status.${s.key}`) }}</span>
        <div class="funnel-track"><div class="funnel-bar" :style="{ width: `${s.width}%`, background: colorOf(s.key) }"></div></div>
        <strong>{{ s.n }}</strong>
      </button>
    </div>
  </section>
</template>
