# Architecture

## Why this shape

Allsky's own filesystem *is* its database — there's no API to call, just directories of dated files. allsky_ui is designed to sit next to Allsky's existing local Website (`html/allsky/`) as a pure static-asset consumer of the same files, adding exactly one small piece of new server-side glue: a manifest generator, because raw directory listings aren't a great JSON contract.

## What Allsky already gives us

From [`AllskyTeam/allsky`](https://github.com/AllskyTeam/allsky) (`variables.sh`, `config_repo/lighttpd.conf.repo`, `config_repo/configuration.json.repo`):

- `$ALLSKY_HOME` — Allsky's install root (typically `~/allsky`)
- `$ALLSKY_HOME/html` — lighttpd's document root, serves the whole WebUI
- `$ALLSKY_HOME/html/allsky` (`$ALLSKY_WEBSITE`) — Allsky's built-in "local Website", reachable at `/allsky/` with zero extra lighttpd aliasing since it's a subdirectory of the document root. This is what `allsky.dompe.space/allsky/` is.

Inside that directory:

| Path | Contents |
| --- | --- |
| `image.jpg` | Current live frame, overwritten in place, no-cache headers |
| `configuration.json` | Site config: title, lat/long, camera/lens/owner text, overlay settings, which sidebar sections to show |
| `keograms/keogram-YYYYMMDD.jpg` | One per night, populated by `endOfNight.sh` → `generateForDay.sh` → `upload.sh --local-web` |
| `startrails/startrails-YYYYMMDD.jpg` | Same pattern |
| `videos/allsky-YYYYMMDD.mp4` (or `.webm`) | Same pattern |

The date is baked into the filename — that's Allsky's only "index" of what's archived, and it's what `scripts/generate-manifest.sh` parses.

## What allsky_ui adds

```
<install-dir>/               (e.g. ~/allsky/html/allsky_ui, served by the same lighttpd)
├── index.html, assets/…     built Vue app (from app/, `npm run build`)
├── runtime-config.json      site-specific, NOT rebuilt by upgrades — see below
├── allsky_ui.conf           bash config sourced by generate-manifest.sh
└── data/
    ├── manifest.json        generated archive index (see schema below)
    └── thumbs/…              generated thumbnails (ImageMagick/ffmpeg)
```

### `runtime-config.json`

Read by the frontend at startup (`src/stores/site.js`). Kept as a plain static JSON file — not baked into the JS bundle — so upgrading allsky_ui (replacing `index.html`/`assets/`) never touches site-specific settings.

```json
{
  "allskyWebsiteBase": "/allsky",
  "manifestUrl": "data/manifest.json",
  "statusUrl": "/config/status.json"
}
```

- `allskyWebsiteBase` — where Allsky's own local Website lives on this lighttpd instance. Used to fetch `configuration.json`, `image.jpg`, and to build links back to full-resolution archive files.
- `manifestUrl` — resolved relative to allsky_ui's own deployment directory (see routing note below).
- `statusUrl` — Allsky's `status.json`, served via the `/config/` alias Allsky's `lighttpd.conf` already defines. Set to `""` to hide the live status chip.

### `data/manifest.json`

Written atomically by `scripts/generate-manifest.sh` (cron, every 15 min by default):

```json
{
  "generatedAt": "2026-08-22T00:00:00Z",
  "keograms":   [{ "date": "20260821", "file": "keogram-20260821.jpg",   "fullUrl": "/allsky/keograms/keogram-20260821.jpg",   "thumbUrl": "data/thumbs/keograms/keogram-20260821.jpg" }],
  "startrails": [{ "date": "20260821", "file": "startrails-20260821.jpg", "fullUrl": "/allsky/startrails/startrails-20260821.jpg", "thumbUrl": "data/thumbs/startrails/startrails-20260821.jpg" }],
  "videos":     [{ "date": "20260821", "file": "allsky-20260821.mp4",     "fullUrl": "/allsky/videos/allsky-20260821.mp4",         "thumbUrl": "data/thumbs/videos/allsky-20260821.jpg" }]
}
```

`fullUrl` is absolute (site-root relative, using `allskyWebsiteBase`); `thumbUrl` is relative to allsky_ui's own deployment directory. Thumbnails are generated once per file and cached — the script is cheap to run frequently.

### Routing

The Vue app uses **hash-based routing** (`/#/keograms`, not `/keograms`) deliberately: allsky_ui is meant to be dropped into *any* directory on *any* lighttpd install without server-side rewrite rules and without baking the deployment path into the build. That also means every relative `fetch()` (runtime-config.json, data/manifest.json) resolves consistently against the app's own directory regardless of which client-side route is active.

## Non-goals (for now)

- No PHP, no server-side rendering, no database.
- No writes back into `html/allsky/` — allsky_ui never modifies anything Allsky itself owns, so it can't interfere with Allsky's own upgrade/checksum process and is trivially uninstallable.
- The constellation/sky overlay, moon-phase and aurora widgets Allsky's own website offers aren't ported yet.
