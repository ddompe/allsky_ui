<template>
  <v-chip
    v-if="visible"
    size="small"
    variant="tonal"
    :color="color"
    prepend-icon="mdi-circle-medium"
  >
    {{ label }}
  </v-chip>
</template>

<script setup>
  import { computed } from 'vue'
  import { useSiteStore } from '@/stores/site'

  const site = useSiteStore()

  const visible = computed(() => !!site.cameraStatus)

  const isRunning = computed(() => (site.cameraStatus || '').toLowerCase().includes('running'))

  const color = computed(() => (isRunning.value ? 'success' : 'warning'))
  const label = computed(() => site.cameraStatus || '')
</script>
