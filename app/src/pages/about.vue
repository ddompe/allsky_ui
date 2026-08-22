<template>
  <v-container class="py-6 pb-12" style="max-width: 720px">
    <h1 class="text-h5 font-weight-medium mb-4">
      <v-icon icon="mdi-information-outline" class="mr-2" />
      About {{ site.siteTitle }}
    </h1>

    <v-card class="info-card mb-6" variant="flat">
      <v-list density="comfortable" bg-color="transparent">
        <v-list-item v-for="row in infoRows" :key="row.label" :title="row.value" :subtitle="row.label">
          <template #prepend>
            <v-icon :icon="row.icon" size="20" class="mr-3 text-medium-emphasis" />
          </template>
        </v-list-item>
      </v-list>
    </v-card>

    <p class="text-body-2 text-medium-emphasis">
      This site is built with
      <a href="https://github.com/ddompe/allsky_ui" target="_blank" rel="noopener">allsky_ui</a>,
      an open-source, framework-agnostic frontend for
      <a href="https://github.com/AllskyTeam/allsky" target="_blank" rel="noopener">Allsky</a>
      camera installs. It reads the same <code>configuration.json</code> as Allsky's built-in
      website, so switching (or running both side by side) requires no reconfiguration.
    </p>
  </v-container>
</template>

<script setup>
  import { computed } from 'vue'
  import { useSiteStore } from '@/stores/site'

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
      { label: 'Equipment', value: c.equipmentInfo, icon: 'mdi-toolbox-outline' },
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

  a {
    color: rgb(var(--v-theme-secondary));
  }
</style>
