<template>
  <div>
    <div class="d-flex align-center mb-4">
      <v-icon :icon="icon" size="28" class="mr-3" color="secondary" />
      <div>
        <h1 class="text-h5 font-weight-medium mb-0">{{ title }}</h1>
        <div class="text-caption text-medium-emphasis">
          {{ sortedItems.length }} {{ sortedItems.length === 1 ? 'night' : 'nights' }} archived
        </div>
      </div>
    </div>

    <v-empty-state
      v-if="!sortedItems.length"
      icon="mdi-cloud-off-outline"
      :title="emptyMessage"
      text="Check back after the next clear night, or verify the manifest generator is running on the Pi."
    />

    <v-row v-else>
      <v-col
        v-for="(item, i) in sortedItems"
        :key="item.file"
        cols="6"
        sm="4"
        md="3"
        lg="2"
      >
        <v-card class="gallery-card" @click="$emit('open', i, sortedItems)">
          <div class="gallery-thumb-wrap">
            <v-img :src="item.thumbUrl || item.fullUrl" aspect-ratio="1" cover class="gallery-thumb">
              <template #placeholder>
                <div class="d-flex align-center justify-center fill-height">
                  <v-progress-circular indeterminate size="20" color="primary" />
                </div>
              </template>
            </v-img>
            <v-icon
              v-if="type === 'video'"
              icon="mdi-play-circle"
              size="36"
              class="gallery-play-icon"
            />
          </div>
          <v-card-text class="text-center py-2 text-body-2">
            {{ formatDate(item.date) }}
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>
  </div>
</template>

<script setup>
  import { computed } from 'vue'

  const props = defineProps({
    items: { type: Array, default: () => [] },
    type: { type: String, default: 'image' },
    title: { type: String, required: true },
    icon: { type: String, default: 'mdi-image-multiple-outline' },
    emptyMessage: { type: String, default: 'No archives yet' },
  })

  defineEmits(['open'])

  const sortedItems = computed(() =>
    [...props.items].sort((a, b) => (a.date < b.date ? 1 : -1))
  )

  function formatDate(dateStr) {
    if (!dateStr || dateStr.length !== 8) return dateStr
    const y = dateStr.slice(0, 4)
    const m = dateStr.slice(4, 6)
    const d = dateStr.slice(6, 8)
    const date = new Date(`${y}-${m}-${d}T12:00:00`)
    if (Number.isNaN(date.getTime())) return dateStr
    return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
  }
</script>

<style scoped>
  .gallery-card {
    cursor: pointer;
    background: rgba(19, 26, 46, 0.6);
    border: 1px solid rgba(199, 207, 230, 0.08);
    transition: transform 0.15s ease, border-color 0.15s ease;
  }

  .gallery-card:hover {
    transform: translateY(-2px);
    border-color: rgba(124, 108, 240, 0.5);
  }

  .gallery-thumb-wrap {
    position: relative;
  }

  .gallery-thumb {
    background: #0b0f1e;
  }

  .gallery-play-icon {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    color: rgba(255, 255, 255, 0.9);
    filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.6));
  }
</style>
