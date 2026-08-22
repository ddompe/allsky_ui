<template>
  <v-card class="live-image-card" flat>
    <div class="live-image-frame">
      <v-img
        :src="displayUrl"
        aspect-ratio="16/9"
        cover
        class="live-image"
        @error="onError"
      >
        <template #placeholder>
          <div class="d-flex align-center justify-center fill-height">
            <v-progress-circular indeterminate color="primary" />
          </div>
        </template>
      </v-img>

      <div class="live-image-badge">
        <v-chip size="small" color="error" variant="flat" class="live-dot-chip">
          <v-icon icon="mdi-circle-medium" start />
          LIVE
        </v-chip>
        <span class="text-caption text-medium-emphasis ml-2">updated {{ lastUpdatedLabel }}</span>
      </div>

      <v-btn
        icon="mdi-fullscreen"
        variant="tonal"
        size="small"
        class="live-image-expand"
        @click="expanded = true"
      />
    </div>

    <v-dialog v-model="expanded" max-width="1600">
      <v-img :src="displayUrl" @click="expanded = false" />
    </v-dialog>
  </v-card>
</template>

<script setup>
  import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
  import { useSiteStore } from '@/stores/site'
  import { withCacheBust } from '@/utils/paths'

  const site = useSiteStore()

  const expanded = ref(false)
  const tick = ref(Date.now())
  const lastUpdated = ref(new Date())
  const failed = ref(false)

  const intervalSeconds = computed(() => {
    const s = Number(site.configuration?.config?.intervalSeconds)
    return Number.isFinite(s) && s > 0 ? s : 10
  })

  const displayUrl = computed(() => {
    if (!site.liveImageUrl) return ''
    // eslint-disable-next-line no-unused-expressions
    tick.value
    return withCacheBust(site.liveImageUrl)
  })

  function onError() {
    failed.value = true
  }

  let timer = null
  function scheduleRefresh() {
    clearInterval(timer)
    timer = setInterval(() => {
      tick.value = Date.now()
      lastUpdated.value = new Date()
    }, intervalSeconds.value * 1000)
  }

  watch(intervalSeconds, scheduleRefresh)

  onMounted(scheduleRefresh)
  onBeforeUnmount(() => clearInterval(timer))

  const lastUpdatedLabel = computed(() => {
    const seconds = Math.round((Date.now() - lastUpdated.value.getTime()) / 1000)
    if (seconds < 5) return 'just now'
    return `${seconds}s ago`
  })
</script>

<style scoped>
  .live-image-card {
    background: transparent;
    position: relative;
  }

  .live-image-frame {
    position: relative;
    border-radius: 16px;
    overflow: hidden;
    border: 1px solid rgba(199, 207, 230, 0.12);
    box-shadow: 0 20px 60px -20px rgba(0, 0, 0, 0.6);
  }

  .live-image {
    background: #0b0f1e;
  }

  .live-image-badge {
    position: absolute;
    left: 12px;
    bottom: 12px;
    display: flex;
    align-items: center;
    background: rgba(5, 7, 15, 0.55);
    backdrop-filter: blur(4px);
    padding: 4px 10px;
    border-radius: 999px;
  }

  .live-dot-chip :deep(.mdi-circle-medium) {
    animation: allsky-pulse 1.6s ease-in-out infinite;
  }

  .live-image-expand {
    position: absolute;
    right: 12px;
    top: 12px;
  }

  @keyframes allsky-pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.25; }
  }
</style>
