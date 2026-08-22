import { defineStore } from 'pinia'
import { resolvePath } from '@/utils/paths'

const FALLBACK_RUNTIME_CONFIG = {
  allskyWebsiteBase: '/allsky',
  manifestUrl: 'data/manifest.json',
  statusUrl: '/config/status.json',
}

async function fetchJson(url) {
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`)
  return res.json()
}

export const useSiteStore = defineStore('site', {
  state: () => ({
    loading: true,
    error: null,

    runtimeConfig: FALLBACK_RUNTIME_CONFIG,
    // Raw Allsky "configuration.json" (config + homePage sections) — see
    // https://github.com/AllskyTeam/allsky config_repo/configuration.json.repo
    configuration: null,
    // Our own generated archive index — see scripts/generate-manifest.sh
    manifest: null,
    // Allsky's live capture status.json, optional
    status: null,
  }),

  getters: {
    websiteBase: (state) => state.runtimeConfig.allskyWebsiteBase,

    siteTitle: (state) => state.configuration?.homePage?.title || 'Allsky Camera',
    ogDescription: (state) => state.configuration?.homePage?.og_description || '',
    favicon: (state) => {
      const f = state.configuration?.homePage?.favicon
      return f ? resolvePath(f, state.websiteBase) : null
    },

    liveImageUrl(state) {
      const name = state.configuration?.config?.imageName || 'image.jpg'
      return resolvePath(name, state.websiteBase)
    },

    cameraInfo: (state) => {
      const c = state.configuration?.config || {}
      return {
        location: c.location,
        latitude: c.latitude,
        longitude: c.longitude,
        camera: c.camera,
        lens: c.lens,
        computer: c.computer,
        equipmentInfo: c.equipmentinfo,
        owner: c.owner,
        allskyVersion: c.AllskyVersion,
      }
    },

    cameraStatus: (state) => state.status?.["status"] ?? null,

    keograms: (state) => state.manifest?.keograms ?? [],
    startrails: (state) => state.manifest?.startrails ?? [],
    videos: (state) => state.manifest?.videos ?? [],
  },

  actions: {
    async init() {
      this.loading = true
      this.error = null

      try {
        this.runtimeConfig = { ...FALLBACK_RUNTIME_CONFIG, ...(await fetchJson('runtime-config.json')) }
      } catch (e) {
        console.warn('[site] falling back to default runtime-config.json:', e.message)
        this.runtimeConfig = FALLBACK_RUNTIME_CONFIG
      }

      const results = await Promise.allSettled([
        fetchJson(resolvePath('configuration.json', this.websiteBase)),
        fetchJson(this.runtimeConfig.manifestUrl),
        this.runtimeConfig.statusUrl ? fetchJson(this.runtimeConfig.statusUrl) : Promise.resolve(null),
      ])

      const [configResult, manifestResult, statusResult] = results

      if (configResult.status === 'fulfilled') {
        this.configuration = configResult.value
      } else {
        console.error('[site] could not load configuration.json:', configResult.reason)
        this.error = `Could not load ${this.websiteBase}/configuration.json — is Allsky's local Website enabled and configured?`
      }

      if (manifestResult.status === 'fulfilled') {
        this.manifest = manifestResult.value
      } else {
        console.warn('[site] could not load manifest:', manifestResult.reason)
        this.manifest = { keograms: [], startrails: [], videos: [] }
      }

      if (statusResult.status === 'fulfilled') {
        this.status = statusResult.value
      }

      this.loading = false
    },
  },
})
