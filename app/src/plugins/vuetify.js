/**
 * plugins/vuetify.js
 *
 * Vuetify setup + the "Allsky UI" dark, astrophotography-inspired theme.
 * Framework documentation: https://vuetifyjs.com
 */

// Composables
import { createVuetify } from 'vuetify'
// Styles
import '@mdi/font/css/materialdesignicons.css'
import 'vuetify/styles'

// A deep-space palette: near-black indigo background, nebula violet/magenta
// as the primary accent, warm amber ("star") as the secondary accent used
// sparingly for highlights (live indicator, active nav item).
const allskyNight = {
  dark: true,
  colors: {
    background: '#05070f',
    surface: '#0b0f1e',
    'surface-bright': '#131a2e',
    'surface-variant': '#1a2338',
    'on-surface-variant': '#c7cfe6',
    primary: '#7c6cf0',
    'primary-darken-1': '#5c4bd6',
    secondary: '#f5b95c',
    'secondary-darken-1': '#d99a34',
    error: '#ef5b6b',
    info: '#5cc8f5',
    success: '#5cf0a0',
    warning: '#f5d15c',
  },
  variables: {
    'border-color': '#c7cfe6',
    'border-opacity': 0.12,
    'high-emphasis-opacity': 0.95,
    'medium-emphasis-opacity': 0.7,
  },
}

export default createVuetify({
  theme: {
    defaultTheme: 'allskyNight',
    themes: {
      allskyNight,
    },
  },
  defaults: {
    VCard: { rounded: 'lg' },
    VBtn: { rounded: 'lg' },
    VChip: { rounded: 'lg' },
  },
})
