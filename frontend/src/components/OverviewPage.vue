<script setup>
import { computed } from 'vue'
import { STATUS_KEYS, fmt, today } from '../constants'
import { t } from '../i18n'
import { buildEvents } from '../calendarView'
import Icon from './Icon.vue'
import TodayPanel from './TodayPanel.vue'

const props = defineProps({ items: { type: Array, default: () => [] }, due: { type: Array, default: () => [] } })
// show: a click on a status number opens the list with that status; open: one application; calendar: the whole calendar.
const emit = defineEmits(['open', 'show', 'show-due', 'show-waiting', 'calendar'])

const counts = computed(() => STATUS_KEYS.map((key) => ({ key, n: props.items.filter((i) => i.status === key).length })))
const open = computed(() => props.items.filter((i) => i.tasks?.some((task) => !task.done)).length)

const UPCOMING = 6
const upcoming = computed(() => buildEvents(props.items).filter((e) => e.date >= today()).slice(0, UPCOMING))
const kindName = (e) => t(`cal.${e.kind}`)
const label = (e) => (e.kind === 'task' ? `${e.company}: ${e.text}` : e.company)
</script>

<template>
  <section class="overview-page">
    <TodayPanel :items="items" :due="due" @open="(id) => emit('open', id)" @show-due="emit('show-due')" @show-waiting="emit('show-waiting')" />

    <h2 class="overview-h">{{ t('overview.byStatus') }}</h2>
    <ul class="status-tiles">
      <li v-for="c in counts" :key="c.key">
        <button type="button" class="tile drill" :aria-label="t('overview.showStatus', { n: c.n, status: t(`status.${c.key}`) })" @click="emit('show', { status: c.key })">
          <Icon :name="c.key" class="chip-ico" :class="c.key" />
          <strong>{{ c.n }}</strong>
          <span>{{ t(`status.${c.key}`) }}</span>
        </button>
      </li>
    </ul>

    <div class="overview-cols">
      <section>
        <h2 class="overview-h">{{ t('overview.upcoming') }}</h2>
        <ul v-if="upcoming.length" class="upcoming">
          <li v-for="e in upcoming" :key="e.key">
            <span class="ev" :class="e.kind" aria-hidden="true"></span>
            <button type="button" class="link" @click="emit('open', e.application)">{{ label(e) }}</button>
            <span class="sub">{{ kindName(e) }} · {{ fmt(e.date) }}</span>
          </li>
        </ul>
        <p v-else class="sub">{{ t('overview.nothingUpcoming') }}</p>
        <p><button type="button" @click="emit('calendar')">{{ t('overview.calendar') }}</button></p>
      </section>
      <section>
        <h2 class="overview-h">{{ t('overview.tasks') }}</h2>
        <p class="big">{{ open }}</p>
        <p class="sub">{{ t('overview.tasksHint') }}</p>
      </section>
    </div>
  </section>
</template>
