<script setup>
import { computed, ref } from 'vue'
import { KIND_KEYS, fmt } from '../constants'
import { t } from '../i18n'
import { buildDocuments, matches } from '../directory'

const props = defineProps({ items: { type: Array, default: () => [] } })
// A click on the company opens the application the file belongs to.
const emit = defineEmits(['open'])

const query = ref('')
const kind = ref('')
const documents = computed(() => buildDocuments(props.items))
const shown = computed(() => documents.value.filter((d) => (!kind.value || d.kind === kind.value) && matches(query.value, [d.name, d.company])))
</script>

<template>
  <section class="directory">
    <p class="sub">{{ t('documents.hint') }}</p>
    <div class="dir-bar">
      <input v-model="query" type="search" class="search" :placeholder="t('dir.search')" :aria-label="t('dir.search')" />
      <select v-model="kind" :aria-label="t('documents.kind')">
        <option value="">{{ t('documents.allKinds') }}</option>
        <option v-for="k in KIND_KEYS" :key="k" :value="k">{{ t(`kind.${k}`) }}</option>
      </select>
      <p class="sub" role="status">{{ t('dir.count', { n: shown.length }) }}</p>
    </div>
    <div v-if="shown.length" class="table-scroll">
      <table class="dir-table">
        <caption class="sr-only">{{ t('nav.documents') }}</caption>
        <thead>
          <tr>
            <th scope="col">{{ t('documents.name') }}</th>
            <th scope="col">{{ t('documents.kind') }}</th>
            <th scope="col">{{ t('field.company') }}</th>
            <th scope="col">{{ t('documents.uploaded') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="d in shown" :key="d.id">
            <td><a :href="d.file" target="_blank" rel="noopener">{{ d.name }}</a></td>
            <td>{{ t(`kind.${d.kind}`) }}</td>
            <td><button type="button" class="row-link" :title="t('documents.open', { name: d.company })" @click="emit('open', d.application)"><span class="name">{{ d.company }}</span></button></td>
            <td>{{ fmt(d.uploaded) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-else class="sub">{{ documents.length ? t('dir.nothing') : t('documents.empty') }}</p>
  </section>
</template>
