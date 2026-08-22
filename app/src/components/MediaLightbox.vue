<template>
  <v-dialog v-model="internalOpen" max-width="1600" scrollable>
    <v-card v-if="current" class="lightbox-card">
      <v-toolbar density="compact" color="transparent">
        <v-toolbar-title class="text-body-1">{{ formatDate(current.date) }}</v-toolbar-title>
        <v-spacer />
        <v-btn icon="mdi-download" variant="text" :href="current.fullUrl" download />
        <v-btn icon="mdi-close" variant="text" @click="internalOpen = false" />
      </v-toolbar>

      <v-card-text class="pa-0 lightbox-body">
        <v-btn
          v-if="items.length > 1"
          icon="mdi-chevron-left"
          variant="tonal"
          class="lightbox-nav lightbox-nav-prev"
          @click="prev"
        />

        <video
          v-if="type === 'video'"
          :key="current.fullUrl"
          :src="current.fullUrl"
          controls
          autoplay
          class="lightbox-media"
        />
        <img v-else :key="current.fullUrl" :src="current.fullUrl" class="lightbox-media">

        <v-btn
          v-if="items.length > 1"
          icon="mdi-chevron-right"
          variant="tonal"
          class="lightbox-nav lightbox-nav-next"
          @click="next"
        />
      </v-card-text>
    </v-card>
  </v-dialog>
</template>

<script setup>
  import { computed, ref, watch } from 'vue'

  const props = defineProps({
    modelValue: { type: Boolean, default: false },
    items: { type: Array, default: () => [] },
    startIndex: { type: Number, default: 0 },
    type: { type: String, default: 'image' },
  })

  const emit = defineEmits(['update:modelValue'])

  const index = ref(props.startIndex)
  const internalOpen = computed({
    get: () => props.modelValue,
    set: (v) => emit('update:modelValue', v),
  })

  watch(() => props.startIndex, (v) => { index.value = v })

  const current = computed(() => props.items[index.value])

  function next() {
    index.value = (index.value + 1) % props.items.length
  }

  function prev() {
    index.value = (index.value - 1 + props.items.length) % props.items.length
  }

  function formatDate(dateStr) {
    if (!dateStr || dateStr.length !== 8) return dateStr
    const y = dateStr.slice(0, 4)
    const m = dateStr.slice(4, 6)
    const d = dateStr.slice(6, 8)
    const date = new Date(`${y}-${m}-${d}T12:00:00`)
    if (Number.isNaN(date.getTime())) return dateStr
    return date.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
  }
</script>

<style scoped>
  .lightbox-card {
    background: #05070f;
  }

  .lightbox-body {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 40vh;
  }

  .lightbox-media {
    max-width: 100%;
    max-height: 80vh;
    display: block;
    margin: 0 auto;
  }

  .lightbox-nav {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    z-index: 2;
  }

  .lightbox-nav-prev { left: 12px; }
  .lightbox-nav-next { right: 12px; }
</style>
