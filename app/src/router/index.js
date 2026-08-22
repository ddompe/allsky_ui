/**
 * router/index.js
 *
 * Manual routes for ./src/pages/*.vue
 *
 * Hash history is deliberate: this app is meant to be dropped into any
 * directory on any lighttpd install (no server-side rewrite rules to make
 * deep links work, no build-time knowledge of the deployment path).
 */

// Composables
import { createRouter, createWebHashHistory } from 'vue-router'
import Live from '@/pages/live.vue'
import Keograms from '@/pages/keograms.vue'
import Startrails from '@/pages/startrails.vue'
import Videos from '@/pages/videos.vue'
import About from '@/pages/about.vue'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'live', component: Live },
    { path: '/keograms', name: 'keograms', component: Keograms },
    { path: '/startrails', name: 'startrails', component: Startrails },
    { path: '/videos', name: 'videos', component: Videos },
    { path: '/about', name: 'about', component: About },
  ],
})

export default router
