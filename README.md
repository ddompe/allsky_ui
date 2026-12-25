# The sky over Escazú

A web page for an [Allsky](https://github.com/AllskyTeam/allsky) camera. It sits beside Allsky's own website and only reads the files Allsky writes, so the camera never notices it.

- The live picture inside a compass ring that marks the horizon, with the Sun, Moon and planets on it
- Constellations and star names drawn where the camera sees them
- The last 24 hours, to drag through or play
- Tonight's darkness, Moon and planets
- A timelapse, keogram and startrails for every day Allsky keeps
- Streaks found in the night pictures: meteors, satellites and planes
- A red light mode for eyes that are used to the dark
- An icon for a phone's home screen, where the page opens like an app: on iPhone, Share, then Add to Home Screen
- Any sensor shape: a wide picture sits inside the ring, a square one is shown round with the ring close around it

## Install

On the Pi, as the user that runs Allsky:

```bash
git clone https://github.com/ddompe/allsky_ui.git ~/allsky_ui
~/allsky_ui/install.sh
```

The page is then at `http://<pi>/allsky_ui/`. To update, run `git pull` in that folder and `install.sh` again. `install.sh --uninstall` removes everything it added.

To show this page at Allsky's own address, `/allsky/`, run `install.sh --front-page`. Allsky's `index.php` is then kept in this checkout as `stock-index.php`, and `--uninstall` puts it back. Do not delete the rest of Allsky's `html/allsky` folder: its videos, startrails and keograms are saved there, and this page plays them from there.

An Allsky upgrade replaces its web folder, so run `install.sh` again after one, with `--front-page` if you use it.

It needs `python3-pil` and `rsync`. The streak search uses Allsky's own Python, which has OpenCV.

## What runs

| File | When | What it does |
| --- | --- | --- |
| `bin/update.py` | every minute | writes `data/status.json`, the frames and strip of the last 24 hours, and small versions of each day's pictures |
| `bin/meteors.py` | every 10 minutes | compares new night pictures with their neighbours and keeps the ones with a streak |
| `site/` | in the browser | the page: `sky.js` works out positions, `page.js` draws |

Everything under `site/` is public, `data/` included. `update.py` publishes a short list of camera readings and nothing else from Allsky's settings.

## Make it yours

`site/site.js` holds the place, time zone, lens, photographs and links. The titles and texts are in `site/index.html`. The name under the home screen icon is there too, and in `site/manifest.json`. The icon is drawn in `site/img/icon-app.svg`, with a simpler one for browser tabs in `icon.svg`; the `icon-*.png` files are made from the first.

The lens numbers say where each direction in the sky lands in the picture. They were fitted to named stars and are good to about two pixels. If Allsky's flip setting or the picture size changes, the page adapts. With another sensor shape or lens, or after turning the camera, they have to be fitted again. Until then a new shape keeps the ring, with the directions of the old fit, and leaves out the stars. To see how a square sensor would look, open the page with `#square` at the end of its address.

## Try it on a computer

```bash
mkdir -p /tmp/allsky
rsync -rL <pi>:allsky/html/allsky_ui/ /tmp/allsky/allsky_ui/
rsync -r site/ /tmp/allsky/allsky_ui/
python3 -m http.server --directory /tmp/allsky
```

Then open `http://localhost:8000/allsky_ui/index.html`. `node --test` checks the sky positions against a real picture.

## Credits

Star positions and constellation figures come from [VirtualSky](https://github.com/slowe/VirtualSky), as shipped with Allsky. Planet positions use JPL's approximate elements. The code is under the MIT licence. The photographs and logo in `site/img` are © Diego Dompe and are not covered by it.
