# allsky_ui

A modern, self-hosted public viewer for [Allsky](https://github.com/AllskyTeam/allsky) camera installs — a dark, astrophotography-inspired frontend that reads the same `configuration.json` Allsky's built-in "local Website" already uses, so there's no separate configuration step for existing installs.

Built with Vue 3 + Vuetify, shipped as a plain static site (no PHP, no Node.js required on the Pi). Runs alongside your existing `/allsky` site — install it into its own subdirectory and both are reachable at the same time.

## Install (on your Pi)

Requires an existing Allsky install with its local Website enabled and configured (Settings → "Use Local Website" in the Allsky WebUI).

```bash
curl -fsSL https://raw.githubusercontent.com/ddompe/allsky_ui/main/install/install.sh -o install.sh
chmod +x install.sh
./install.sh
```

By default this installs into `~/allsky/html/allsky_ui` — a subdirectory of the same lighttpd document root Allsky already serves — so **no lighttpd configuration changes are needed**. The site is reachable at `http://<your-pi>/allsky_ui/` once it finishes.

Useful options (see `./install.sh --help`):

| Option | Default | What it's for |
| --- | --- | --- |
| `--allsky-home PATH` | `~/allsky` | Where Allsky itself is installed |
| `--install-dir PATH` | `<allsky-home>/html/allsky_ui` | Where to deploy allsky_ui |
| `--website-base PATH` | `/allsky` | Public URL path of Allsky's local Website |
| `--release TAG` | latest | Pin a specific allsky_ui release |

Run the same command again any time to upgrade (`install/update.sh` is an alias for this). To remove it, run `install/uninstall.sh`.

## How it works

Allsky's own nightly jobs (`endOfNight.sh` → `generateForDay.sh` → `upload.sh --local-web`) already drop dated files into `html/allsky/keograms/`, `startrails/`, and `videos/`, plus `configuration.json` and the live `image.jpg`. allsky_ui reads all of that directly:

- **Live view** — polls `image.jpg` (or whatever `config.imageName` in `configuration.json` points to) on the interval Allsky's own config specifies.
- **Archive galleries** — a small cron-driven script, [`scripts/generate-manifest.sh`](scripts/generate-manifest.sh), scans the keograms/startrails/videos directories, generates thumbnails with ImageMagick/ffmpeg (both already installed as Allsky dependencies), and writes `data/manifest.json`. The frontend fetches that manifest — no PHP involved.
- **Site info** (title, location, camera, lens, owner, …) — read straight out of `configuration.json`, same schema Allsky's own website uses.

See [`docs/architecture.md`](docs/architecture.md) for the full filesystem layout this relies on.

## Local development

```bash
cd app
npm install
npm run dev
```

`app/public/allsky/` and `app/public/data/manifest.json` are fixture data (fake configuration.json, generated starfield images, a couple of tiny test videos) so the dev server has something to render without a real Pi nearby.

To build a release tarball the way CI does:

```bash
cd app && npm run build
./install/install.sh --source-dir .. --install-dir /tmp/allsky_ui_test --allsky-home /path/to/a/test/allsky_home
```

## Status

Early days — live view, keogram/startrails/timelapse galleries with a lightbox, and the manifest generator are working end to end. Not yet built: the constellation/sky overlay Allsky's own website offers, moon-phase/aurora widgets, and a themeable color picker. Contributions welcome — see [`docs/architecture.md`](docs/architecture.md) before diving in.

## License

MIT — see [LICENSE](LICENSE).
