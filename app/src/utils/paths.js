/**
 * Small helpers for resolving the mix of absolute, site-root, and
 * app-relative paths that show up across runtime-config.json and Allsky's
 * own configuration.json.
 */

/**
 * Resolve `path` against `base`.
 *  - Absolute URLs (http://, https://) are returned unchanged.
 *  - Site-root paths (starting with "/") are returned unchanged — they're
 *    resolved by the browser against the current origin, which is correct
 *    since Allsky's own aliases (/allsky, /current, /config, ...) are
 *    defined at the lighttpd server level, not relative to this app.
 *  - Anything else is treated as relative to `base` (e.g. a manifest URL
 *    relative to this app's own deployment directory).
 */
export function resolvePath(path, base) {
  if (!path) return path
  if (/^https?:\/\//i.test(path)) return path
  if (path.startsWith('/')) return path
  const cleanBase = (base || '').replace(/\/+$/, '')
  const cleanPath = path.replace(/^\/+/, '')
  return cleanBase ? `${cleanBase}/${cleanPath}` : cleanPath
}

/**
 * Bust caches on things that legitimately change often (the live image)
 * without doing it on things that don't (archive files, whose names
 * already encode the date and never change content once written).
 */
export function withCacheBust(url) {
  if (!url) return url
  const sep = url.includes('?') ? '&' : '?'
  return `${url}${sep}_ts=${Date.now()}`
}
