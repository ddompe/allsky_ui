<template>
  <v-container class="py-6" fluid>
    <v-row>
      <v-col cols="12" lg="9">
        <live-image />
      </v-col>

      <v-col cols="12" lg="3">
        <v-card class="info-card" variant="flat">
          <v-card-title class="text-body-1 font-weight-medium">
            <v-icon icon="mdi-information-outline" size="18" class="mr-2" />
            About this sky
          </v-card-title>
          <v-divider />
          <v-list density="compact" bg-color="transparent">
            <v-list-item v-for="row in infoRows" :key="row.label" :title="row.value" :subtitle="row.label">
              <template #prepend>
                <v-icon :icon="row.icon" size="18" class="mr-3 text-medium-emphasis" />
              </template>
            </v-list-item>
          </v-list>
        </v-card>
      </v-col>
    </v-row>
  </v-container>
</template>

<script setup>
  import { computed } from 'vue'
  import { useSiteStore } from '@/stores/site'
  import LiveImage from '@/components/LiveImage.vue'

  const site = useSiteStore()

  const infoRows = computed(() => {
    const c = site.cameraInfo
    const rows = [
      { label: 'Location', value: c.location, icon: 'mdi-map-marker-outline' },
      { label: 'Latitude', value: c.latitude, icon: 'mdi-latitude' },
      { label: 'Longitude', value: c.longitude, icon: 'mdi-longitude' },
      { label: 'Camera', value: c.camera, icon: 'mdi-camera-outline' },
      { label: 'Lens', value: c.lens, icon: 'mdi-camera-iris' },
      { label: 'Computer', value: c.computer, icon: 'mdi-chip' },
      { label: 'Owner', value: c.owner, icon: 'mdi-account-outline' },
      { label: 'Allsky version', value: c.allskyVersion, icon: 'mdi-tag-outline' },
    ]
    return rows.filter((r) => r.value && r.value !== 'XX_NEED_TO_UPDATE_XX')
  })
</script>

<style scoped>
  .info-card {
    background: rgba(19, 26, 46, 0.6);
    border: 1px solid rgba(199, 207, 230, 0.08);
  }
</style>
