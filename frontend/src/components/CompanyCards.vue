<script setup>
import { fmt } from '../constants'
import { distanceLabel, home } from '../geo'
import { t } from '../i18n'
import CompanyLogo from './CompanyLogo.vue'
import KindBadge from './KindBadge.vue'
import Icon from './Icon.vue'

defineProps({ items: Array })
defineEmits(['open', 'favorite'])

const place = (i) => [i.postal_code, i.city].filter(Boolean).join(' ')
</script>

<template>
  <ul class="cards">
    <li
      v-for="i in items"
      :key="i.id"
      class="card"
      :class="i.status"
      tabindex="0"
      @click="$emit('open', i)"
      @keydown.enter.self="$emit('open', i)"
    >
      <div class="card-head">
        <div class="company">
          <CompanyLogo :item="i" />
          <h3 class="card-title">{{ i.company }}</h3>
        </div>
        <button
          class="star"
          :class="{ on: i.is_favorite }"
          :aria-label="i.is_favorite ? t('fav.remove') : t('fav.add')"
          @click.stop="$emit('favorite', i)"
        >{{ i.is_favorite ? '★' : '☆' }}</button>
      </div>

      <p v-if="i.position" class="card-position">{{ i.position }}<span v-if="i.position_closed" class="closed-badge">{{ t('position.closedShort') }}</span></p>
      <div v-if="i.tags" class="tags">
        <span v-for="tag in i.tags.split(', ')" :key="tag" class="tag">{{ tag }}</span>
      </div>
      <div class="badges">
        <span class="badge" :class="i.status"><Icon :name="i.status" />{{ t(`status.${i.status}`) }}</span>
        <KindBadge :item="i" />
      </div>

      <dl class="card-facts">
        <template v-if="place(i)">
          <dt>{{ t('field.city') }}</dt>
          <dd>{{ place(i) }}</dd>
        </template>
        <template v-if="home && distanceLabel(i)">
          <dt>{{ t('geo.away') }}</dt>
          <dd>{{ distanceLabel(i) }}</dd>
        </template>
        <template v-if="i.date">
          <dt>{{ t('field.date') }}</dt>
          <dd>{{ fmt(i.date) }}</dd>
        </template>
        <template v-if="i.contact_person">
          <dt>{{ t('field.contactPerson') }}</dt>
          <dd>{{ i.contact_person }}</dd>
        </template>
      </dl>
    </li>
  </ul>
</template>