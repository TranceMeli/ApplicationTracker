<script setup>
import { computed, ref, watch } from 'vue'
import { daysBetween, fmt, today } from '../constants'
import { locale, t } from '../i18n'
import { addDays, addMonths, buildEvents, eventsOn, monthWeeks, overdueEvents, weekDays } from '../calendarView'

const props = defineProps({ items: { type: Array, default: () => [] } })
const emit = defineEmits(['open', 'export'])

// ---------- what is shown ----------
const MODE_KEY = 'tracker.calendarMode'
const MODES = ['month', 'week', 'list']
const readMode = () => {
  try {
    const stored = localStorage.getItem(MODE_KEY)
    return MODES.includes(stored) ? stored : 'month'
  } catch {
    return 'month'
  }
}
const mode = ref(readMode())
watch(mode, (value) => {
  try {
    localStorage.setItem(MODE_KEY, value)
  } catch {}
})

const now = today()
const cursor = ref(now)
const intl = computed(() => (locale.value === 'de' ? 'de-DE' : 'en-GB'))
const utc = (iso) => new Date(`${iso}T00:00:00Z`)
const format = (options, iso) => new Intl.DateTimeFormat(intl.value, { ...options, timeZone: 'UTC' }).format(utc(iso))

const events = computed(() => buildEvents(props.items))
const weeks = computed(() => monthWeeks(cursor.value))
const days = computed(() => weekDays(cursor.value))
const weekdayNames = computed(() => weekDays('2026-11-30').map((d) => format({ weekday: 'short' }, d)))

const title = computed(() => {
  if (mode.value === 'list') return t('cal.upcoming')
  if (mode.value === 'week') return `${fmt(days.value[0])} – ${fmt(days.value[6])}`
  return format({ month: 'long', year: 'numeric' }, cursor.value)
})

function step(direction) {
  cursor.value = mode.value === 'week' ? addDays(cursor.value, 7 * direction) : addMonths(cursor.value, direction)
}

// "+ 2 more" in a month cell shows that week.
function showWeek(iso) {
  cursor.value = iso
  mode.value = 'week'
}

// ---------- the events ----------
const MAX_PER_DAY = 3
const label = (e) => (e.kind === 'task' ? `${e.company}: ${e.text}` : e.company)
const kindName = (e) => t(`cal.${e.kind}`)
const describe = (e) => t('cal.eventLabel', { kind: kindName(e), name: label(e), date: fmt(e.date) })

const overdue = computed(() => overdueEvents(events.value, now))
const thisWeek = computed(() => {
  const week = weekDays(now)
  return events.value.filter((e) => e.date >= now && e.date <= week[6])
})

// The list view: everything from today on, a heading for every day.
const upcoming = computed(() => {
  const groups = []
  for (const e of events.value.filter((x) => x.date >= now)) {
    const last = groups.at(-1)
    if (last?.date === e.date) last.events.push(e)
    else groups.push({ date: e.date, events: [e] })
  }
  return groups
})
const dayHeading = (iso) => format({ weekday: 'long', day: 'numeric', month: 'long' }, iso)
</script>

<template>
  <section class="calendar" :aria-label="t('nav.calendar')">
    <div class="cal-head">
      <h2>{{ title }}</h2>
      <div class="cal-controls">
        <template v-if="mode !== 'list'">
          <button type="button" :aria-label="t('cal.prev')" :title="t('cal.prev')" @click="step(-1)">‹</button>
          <button type="button" @click="cursor = now">{{ t('cal.today') }}</button>
          <button type="button" :aria-label="t('cal.next')" :title="t('cal.next')" @click="step(1)">›</button>
        </template>
        <div class="seg" role="group" :aria-label="t('cal.view')">
          <button v-for="m in MODES" :key="m" :class="{ active: mode === m }" :aria-pressed="mode === m" @click="mode = m">{{ t(`cal.${m}`) }}</button>
        </div>
        <button type="button" :title="t('cal.exportHint')" @click="emit('export')">{{ t('cal.export') }}</button>
      </div>
    </div>

    <ul class="cal-legend" :aria-label="t('cal.legend')">
      <li><span class="ev interview" aria-hidden="true"></span>{{ t('cal.interview') }}</li>
      <li><span class="ev followUp" aria-hidden="true"></span>{{ t('cal.followUp') }}</li>
      <li><span class="ev task" aria-hidden="true"></span>{{ t('cal.task') }}</li>
    </ul>

    <div class="cal-layout">
      <div class="cal-main">
        <div v-if="mode === 'month'" class="table-scroll">
          <table class="cal-grid">
            <caption class="sr-only">{{ title }}</caption>
            <thead>
              <tr><th v-for="name in weekdayNames" :key="name" scope="col">{{ name }}</th></tr>
            </thead>
            <tbody>
              <tr v-for="week in weeks" :key="week[0].iso">
                <td v-for="d in week" :key="d.iso" :class="{ other: !d.inMonth, today: d.iso === now }">
                  <span class="n" :aria-label="format({ weekday: 'long', day: 'numeric', month: 'long' }, d.iso)">{{ d.day }}</span>
                  <button
                    v-for="e in eventsOn(events, d.iso).slice(0, MAX_PER_DAY)"
                    :key="e.key"
                    type="button"
                    class="ev"
                    :class="e.kind"
                    :title="describe(e)"
                    :aria-label="describe(e)"
                    @click="emit('open', e.application)"
                  >{{ label(e) }}</button>
                  <button
                    v-if="eventsOn(events, d.iso).length > MAX_PER_DAY"
                    type="button"
                    class="more"
                    @click="showWeek(d.iso)"
                  >{{ t('cal.more', { n: eventsOn(events, d.iso).length - MAX_PER_DAY }) }}</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-else-if="mode === 'week'" class="cal-week">
          <section v-for="d in days" :key="d" class="cal-day" :class="{ today: d === now }" :aria-label="dayHeading(d)">
            <h3>{{ dayHeading(d) }}</h3>
            <button
              v-for="e in eventsOn(events, d)"
              :key="e.key"
              type="button"
              class="ev"
              :class="e.kind"
              :aria-label="describe(e)"
              @click="emit('open', e.application)"
            >
              <b>{{ kindName(e) }}</b> {{ label(e) }}
            </button>
            <p v-if="!eventsOn(events, d).length" class="sub">–</p>
          </section>
        </div>

        <div v-else class="cal-list">
          <section v-for="g in upcoming" :key="g.date" class="cal-day" :class="{ today: g.date === now }">
            <h3>{{ dayHeading(g.date) }} <span class="sub">{{ fmt(g.date) }}</span></h3>
            <button v-for="e in g.events" :key="e.key" type="button" class="ev" :class="e.kind" :aria-label="describe(e)" @click="emit('open', e.application)">
              <b>{{ kindName(e) }}</b> {{ label(e) }}
            </button>
          </section>
          <p v-if="!upcoming.length" class="sub">{{ t('cal.empty') }}</p>
        </div>
      </div>

      <aside class="cal-side" :aria-label="t('cal.sideLabel')">
        <section v-if="overdue.length" class="cal-overdue">
          <h3>{{ t('cal.overdue') }} <span class="k">{{ overdue.length }}</span></h3>
          <ul>
            <li v-for="e in overdue" :key="e.key">
              <button type="button" class="link" @click="emit('open', e.application)">{{ label(e) }}</button>
              <span class="sub">{{ kindName(e) }} · {{ t('cal.overdueDays', { n: daysBetween(e.date, now) }) }}</span>
            </li>
          </ul>
        </section>
        <section>
          <h3>{{ t('cal.thisWeek') }} <span class="k">{{ thisWeek.length }}</span></h3>
          <ul v-if="thisWeek.length">
            <li v-for="e in thisWeek" :key="e.key">
              <button type="button" class="link" @click="emit('open', e.application)">{{ label(e) }}</button>
              <span class="sub">{{ kindName(e) }} · {{ fmt(e.date) }}</span>
            </li>
          </ul>
          <p v-else class="sub">{{ t('cal.nothingThisWeek') }}</p>
        </section>
      </aside>
    </div>
  </section>
</template>
