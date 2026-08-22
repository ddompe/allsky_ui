<template>
  <v-container class="py-6">
    <gallery-grid
      :items="site.keograms"
      type="image"
      title="Keograms"
      icon="mdi-chart-bell-curve-cumulative"
      empty-message="No keograms archived yet"
      @open="openLightbox"
    />
    <media-lightbox
      v-model="open"
      :items="sortedItems"
      :start-index="startIndex"
      type="image"
    />
  </v-container>
</template>

<script setup>
  import { computed, ref } from 'vue'
  import { useSiteStore } from '@/stores/site'
  import GalleryGrid from '@/components/GalleryGrid.vue'
  import MediaLightbox from '@/components/MediaLightbox.vue'

  const site = useSiteStore()
  const open = ref(false)
  const startIndex = ref(0)
  const sortedItems = ref([])

  function openLightbox(index, items) {
    sortedItems.value = items
    startIndex.value = index
    open.value = true
  }
</script>
