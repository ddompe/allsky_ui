<template>
  <v-app>
    <v-app-bar flat elevation="0" density="comfortable" class="allsky-appbar">
      <template #prepend>
        <v-app-bar-nav-icon
          class="d-flex d-md-none"
          @click="drawer = !drawer"
        />
      </template>

      <v-app-bar-title class="text-truncate">
        <router-link to="/" class="allsky-brand">
          <v-icon icon="mdi-weather-night-partly-cloudy" class="mr-2" />
          {{ site.siteTitle }}
        </router-link>
      </v-app-bar-title>

      <v-tabs
        v-model="tab"
        class="d-none d-md-flex"
        color="secondary"
        align-tabs="center"
      >
        <v-tab
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          :value="item.to"
        >
          <v-icon :icon="item.icon" start size="18" />
          {{ item.label }}
        </v-tab>
      </v-tabs>

      <template #append>
        <status-chip class="mr-2" />
      </template>
    </v-app-bar>

    <v-navigation-drawer v-model="drawer" temporary class="d-md-none">
      <v-list nav>
        <v-list-item
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          :prepend-icon="item.icon"
          :title="item.label"
          @click="drawer = false"
        />
      </v-list>
    </v-navigation-drawer>

    <v-main class="allsky-main">
      <v-alert
        v-if="site.error"
        type="warning"
        variant="tonal"
        class="ma-4"
        border="start"
      >
        {{ site.error }}
      </v-alert>

      <router-view v-if="!site.loading" />

      <div v-else class="d-flex flex-column align-center justify-center pa-16">
        <v-progress-circular indeterminate color="primary" size="48" />
        <div class="text-medium-emphasis mt-4">Loading sky data&hellip;</div>
      </div>
    </v-main>

    <v-footer app="false" class="allsky-footer justify-center text-caption text-medium-emphasis pa-4">
      <span>{{ site.siteTitle }}</span>
      <span class="mx-2">&middot;</span>
      <span>Powered by <a href="https://github.com/AllskyTeam/allsky" target="_blank" rel="noopener">Allsky</a> &amp; <a href="https://github.com/ddompe/allsky_ui" target="_blank" rel="noopener">allsky_ui</a></span>
    </v-footer>
  </v-app>
</template>

<script setup>
  import { onMounted, ref } from 'vue'
  import { useSiteStore } from '@/stores/site'
  import StatusChip from '@/components/StatusChip.vue'

  const site = useSiteStore()
  const drawer = ref(false)
  const tab = ref('/')

  const navItems = [
    { to: '/', label: 'Live', icon: 'mdi-camera-outline' },
    { to: '/keograms', label: 'Keograms', icon: 'mdi-chart-bell-curve-cumulative' },
    { to: '/startrails', label: 'Startrails', icon: 'mdi-star-four-points-outline' },
    { to: '/videos', label: 'Timelapses', icon: 'mdi-play-circle-outline' },
    { to: '/about', label: 'About', icon: 'mdi-information-outline' },
  ]

  onMounted(() => {
    site.init()
  })
</script>

<style>
  :root {
    color-scheme: dark;
  }

  .allsky-appbar {
    background: linear-gradient(180deg, rgba(11, 15, 30, 0.96), rgba(11, 15, 30, 0.86));
    backdrop-filter: blur(6px);
    border-bottom: 1px solid rgba(199, 207, 230, 0.08);
  }

  .allsky-brand {
    color: inherit;
    text-decoration: none;
    display: inline-flex;
    align-items: center;
  }

  .allsky-main {
    background:
      radial-gradient(ellipse at 20% -10%, rgba(124, 108, 240, 0.14), transparent 55%),
      radial-gradient(ellipse at 90% 10%, rgba(245, 185, 92, 0.08), transparent 45%),
      #05070f;
    min-height: 100vh;
  }

  .allsky-footer {
    background: transparent;
    border-top: 1px solid rgba(199, 207, 230, 0.08);
  }

  .allsky-footer a {
    color: rgb(var(--v-theme-secondary));
  }
</style>
