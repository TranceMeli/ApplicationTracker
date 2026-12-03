<script setup>
import { computed, nextTick, ref } from 'vue'
import { t } from '../i18n'
import { BUILTIN, hasAny, sameFilters } from '../views'

const props = defineProps({
  custom: { type: Array, default: () => [] }, // the user's own views
  current: { type: Object, required: true }, // the filters that are set right now
  counts: { type: Object, default: () => ({}) }, // how many applications each built in view shows, when known
})
const emit = defineEmits(['select', 'save', 'remove'])

const all = computed(() => [
  ...BUILTIN.map((v) => ({ ...v, name: t(v.nameKey), count: props.counts[v.id], builtin: true })),
  ...props.custom,
])
const isActive = (view) => sameFilters(view.filters, props.current)

// The current selection can be saved when it is not one of the views yet.
const canSave = computed(() => hasAny(props.current) && !all.value.some(isActive))

const naming = ref(false)
const name = ref('')
const error = ref('')
const nameInput = ref(null)

async function startNaming() {
  naming.value = true
  name.value = ''
  error.value = ''
  await nextTick()
  nameInput.value?.focus()
}

function store() {
  if (!name.value.trim()) {
    error.value = t('views.nameRequired')
    return nameInput.value?.focus()
  }
  emit('save', name.value.trim())
  naming.value = false
}
</script>

<template>
  <div class="views" role="group" :aria-label="t('views.label')">
    <span class="label">{{ t('views.label') }}</span>

    <span v-for="v in all" :key="v.id" class="view-chip" :class="{ active: isActive(v) }">
      <button type="button" :aria-pressed="isActive(v)" @click="emit('select', v.filters)">
        {{ v.name }} <span v-if="v.count !== undefined" class="view-count">{{ v.count }}</span>
      </button>
      <button v-if="!v.builtin" type="button" class="view-remove" :aria-label="t('views.remove', { name: v.name })" @click="emit('remove', v)">✕</button>
    </span>

    <form v-if="naming" class="view-save" novalidate @submit.prevent="store" @keydown.esc.stop.prevent="naming = false">
      <label>
        <span class="sr-only">{{ t('views.nameLabel') }}</span>
        <input
          ref="nameInput"
          v-model="name"
          type="text"
          maxlength="40"
          autocomplete="off"
          :placeholder="t('views.nameLabel')"
          :aria-invalid="error ? 'true' : undefined"
          @input="error = ''"
        />
      </label>
      <button type="submit" class="primary">{{ t('views.store') }}</button>
      <button type="button" @click="naming = false">{{ t('btn.cancel') }}</button>
      <small v-if="error" class="field-error" role="alert">{{ error }}</small>
    </form>
    <button v-else-if="canSave" type="button" class="view-add" @click="startNaming">{{ t('views.save') }}</button>
  </div>
</template>
