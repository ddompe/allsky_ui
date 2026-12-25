/* The page: the live picture inside its horizon, the last 24 hours, tonight, the days before. */
(() => {
const S = SITE, C = CATALOG, { sun, moon, phase, planet, PLANETS, star, wind, at, local, day, hm, night } = Sky;
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const MIN = 6e4, HOUR = 36e5, DAY = 864e5, STALE = 10 * MIN;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const nice = s => ({ week: WEEK[local(at(s) + 12 * HOUR).getUTCDay()], date: +s.slice(6), month: MONTHS[s.slice(4, 6) - 1] });
const span = ms => { const m = Math.round(ms / MIN), h = Math.floor(m / 60), q = m % 60, p = (n, w) => n ? `${n} ${w}${n > 1 ? 's' : ''}` : ''; return [p(h, 'hour'), p(q, 'minute')].filter(Boolean).join(' '); };
const css = (e, v) => getComputedStyle(e).getPropertyValue(v).trim();
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

/* ---------- the picture, what is drawn over it, and the horizon around it ---------- */
// How bright a picture is, 0 to 1. Allsky's night stretch, when it is on, makes the night as bright as the day.
const glow = im => {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = 32; c.height = 18;
  g.drawImage(im, 0, 0, 32, 18); const d = g.getImageData(0, 0, 32, 18).data, m = [0, 0, 0];
  for (let i = 0; i < d.length; i++) if (i % 4 < 3) m[i % 4] += d[i];
  return Math.max(...m) / (32 * 18 * 255);
};
class Picture {
  constructor(el) {
    this.el = el; this.show_ = { lines: true, names: true }; this.t = Date.now();
    el.innerHTML = `<svg class="ring" aria-hidden="true"></svg><div class="shot"><img alt="The whole sky, seen from the roof camera"><canvas aria-hidden="true"></canvas></div><output class="aim" hidden></output>`;
    [this.ring, this.shot, this.aim] = el.children; this.img = $('img', el); this.canvas = $('canvas', el);
    this.frame(S.lens.w, S.lens.h, S.lens.flip);
    new ResizeObserver(() => this.draw()).observe(el);
    document.fonts?.ready.then(() => this.draw());
    /* point at the sky to read a direction */
    const point = e => {
      const r = el.getBoundingClientRect(), L = this.lens, x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, q = L.unpx(x * L.w, y * L.h);
      if (q.alt < 0 && L.ok) return away();
      this.aim.hidden = false; this.aim.textContent = !L.ok ? wind(q.az) : q.alt > 88 ? 'Straight up' : `${Math.round(q.alt)}° high, ${wind(q.az)}`;
      this.aim.style.cssText = `left:${x * 100}%;top:${y * 100}%;--dx:${x > .8 ? '-100%' : x < .2 ? '0%' : '-50%'};--dy:${y < .15 ? '24px' : 'calc(-100% - 18px)'}`;
      const n = $('.needle', this.ring), r0 = L.ring / L.unit, [a, b] = L.ray(q.az, r0 - (L.round ? 0 : 70)), [c, d] = L.ray(q.az, r0 + 80);
      n.setAttribute('d', q.alt > 88 ? '' : `M${a} ${b}L${c} ${d}`);
    };
    const away = () => { this.aim.hidden = true; $('.needle', this.ring)?.setAttribute('d', ''); };
    this.shot.addEventListener('pointermove', point); this.shot.addEventListener('pointerdown', point); this.shot.addEventListener('pointerleave', away);
  }
  /* lay everything out for this sensor shape */
  frame(W, H, flip) {
    const square = location.hash == '#square', key = [W, H, flip, square].join(); if (key == this.key) return; this.key = key;
    const L = this.lens = Sky.lens(W, H, flip, square), { w, h } = L, r = L.ring / L.unit, o = r + 190, root = document.documentElement; // the ring is drawn in units of a 1920 wide picture
    root.style.setProperty('--ar', w / h); root.dataset.sensor = L.round ? 'square' : 'wide'; root.classList.toggle('unfitted', !L.ok);
    this.el.style.aspectRatio = `${w}/${h}`; $$('.edge', this.el).forEach(e => e.remove());
    this.ring.setAttribute('viewBox', `${-o} ${-o} ${2 * o} ${2 * o}`);
    this.ring.style.cssText = `left:${L.cx / w * 100}%;top:${L.cy / h * 100}%;width:${2 * o * L.unit / w * 100}%`;
    this.shot.style.clipPath = L.round ? `circle(${L.edge / w * 100}% at ${L.cx / w * 100}% ${L.cy / h * 100}%)` : '';
    this.el.style.setProperty('--sx', `${(w / 2 - L.cx) / w * 100}%`); this.el.style.setProperty('--sy', `${(h / 2 - L.cy) / h * 100}%`);
    const n = v => v.toFixed(1); let s = `<circle r="${r}" class="hz"/>`;
    for (let a = 0; a < 360; a += 2) { const [x, y] = L.ray(a, r), [u, v] = L.ray(a, r + (a % 30 == 0 ? 62 : a % 10 == 0 ? 40 : 18)); s += `<path d="M${n(x)} ${n(y)}L${n(u)} ${n(v)}"${a % 30 ? '' : ' class="big"'}/>`; }
    ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].forEach((c, i) => { const [x, y] = L.ray(i * 45, r + 122); s += `<text x="${n(x)}" y="${n(y)}" class="${c[1] ? 'c2' : 'c1'}">${c}</text>`; });
    this.ring.innerHTML = s + '<path class="needle" d=""/><g></g>';
    if (!L.round) ['N', 'E', 'S', 'W'].forEach((c, i) => { // a letter where that direction leaves the picture
      const [dx, dy] = L.ray(i * 90, 1), kx = (dx > 0 ? w - L.cx : L.cx) / Math.abs(dx), ky = (dy > 0 ? h - L.cy : L.cy) / Math.abs(dy), k = Math.min(kx, ky), b = document.createElement('b');
      b.className = 'edge ' + (kx < ky ? 'side' : 'end'); b.textContent = c; b.setAttribute('aria-hidden', 'true');
      b.style.cssText = `left:${(L.cx + dx * k) / w * 100}%;top:${(L.cy + dy * k) / h * 100}%;--x:${kx < ky ? Math.sign(dx) * 20 : 0}px;--y:${kx < ky ? 0 : Math.sign(dy) * 20}px`;
      this.el.append(b);
    });
    this.draw();
  }
  async show(src, t) {
    const turn = this.turn = (this.turn || 0) + 1;
    let pic; try { pic = await load(src); } catch { return false; }
    if (turn != this.turn) return false; // something newer was asked for meanwhile
    const night = sun(t).alt < -9, bright = night && glow(pic) > .4;
    this.img.src = src; this.t = t; this.el.classList.toggle('dark', bright); this.el.classList.toggle('dim', night && !bright); this.draw(); return true;
  }
  draw() {
    const el = this.el, L = this.lens, w = el.clientWidth, h = w * L.h / L.w, k = w / L.w, dpr = Math.min(2, devicePixelRatio || 1), cv = this.canvas; if (!w) return;
    cv.width = w * dpr; cv.height = h * dpr;
    const t = this.t, bodies = [{ n: 'Sun', ...sun(t) }, { n: 'Moon', ...moon(t) }, ...PLANETS.map(n => ({ n, ...planet(n, t) }))];
    $('g', this.ring).innerHTML = bodies.filter(b => b.alt > -1).map(b => { const [x, y] = L.ray(b.az, L.ring / L.unit); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${b.n == 'Sun' || b.n == 'Moon' ? 30 : 19}" class="bead ${b.n}"/>`; }).join('');
    if (!L.ok) return;
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const { lines, names } = this.show_, dark = Math.max(0, Math.min(1, (-bodies[0].alt - 6) / 8)), ink = css(el, '--label'), font = css(el, '--face'), small = w < 560, fs = small ? 11 : 13, taken = [];
    const say = (text, x, y, o = {}) => { // writes unless it would touch something already written
      g.font = `${o.bold ? 700 : o.mid ? 400 : 500} ${fs + (o.mid ? 2 : 0)}px ${font}`; const tw = g.measureText(text).width;
      let X = o.mid ? x - tw / 2 : x + 9; if (X + tw > w - 6 || o.left) X = x - tw - (o.back || 9); if (X < 4) return;
      const b = [X - 3, y - fs, X + tw + 3, y + 5];
      const out = L.round ? [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]].some(p => !L.has(p.map(v => v / k), 4)) : b[1] < 2 || b[3] > h - 2;
      if (out || taken.some(q => q[4] != text && b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) { if (o.bold && !o.left) say(text, x, y, { ...o, left: true }); return; }
      taken.push(b); g.fillStyle = ink; g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 5; g.fillText(text, X, y); g.shadowBlur = 0;
    };
    const m = L.w * .008, mark = bodies.filter(b => b.alt > 0).map(b => ({ ...b, p: L.px(b) })).filter(b => L.has(b.p, m)).map(b => ({ ...b, x: b.p[0] * k, y: b.p[1] * k, big: b.n == 'Sun' || b.n == 'Moon' }));
    const seen = mark.filter(b => b.big || dark); // planets are lost in daylight
    if (names) seen.forEach(b => { const q = small ? 6 : 9; taken.push([b.x - q, b.y - q, b.x + q, b.y + q, b.n]); });
    const memo = {}, pos = id => memo[id] ??= star(id, t), figures = [];
    if (lines && dark) {
      g.globalAlpha = dark; g.strokeStyle = css(el, '--line'); g.lineWidth = small ? .8 : 1.1; g.lineCap = 'round'; const gap = small ? 4 : 7;
      for (const [ab, seg] of C.lines) {
        let n = 0, X = 0, Y = 0;
        for (const [i, j] of seg) {
          const A = pos(i), B = pos(j); if (A.alt < 3 || B.alt < 3) continue;
          const pa = L.px(A), pb = L.px(B), inA = L.has(pa, 20), inB = L.has(pb, 20); if (!L.has(pa) && !L.has(pb)) continue;
          const [x, y, x2, y2] = [...pa, ...pb].map(v => v * k), d = Math.hypot(x2 - x, y2 - y);
          if (d > gap * 2.4) { const ux = (x2 - x) / d * gap, uy = (y2 - y) / d * gap; g.beginPath(); g.moveTo(x + ux, y + uy); g.lineTo(x2 - ux, y2 - uy); g.stroke(); }
          if (inA) { X += x; Y += y; n++; } if (inB) { X += x2; Y += y2; n++; }
        }
        if (n > 5) figures.push([C.constellations[ab] || ab, X / n, Y / n]);
      }
    }
    if (names) {
      g.globalAlpha = 1; g.strokeStyle = ink; g.lineWidth = 1.4;
      seen.forEach(b => { const r = b.big ? w * .034 : small ? 5 : 8; g.beginPath(); g.arc(b.x, b.y, r, 0, 7); g.stroke(); say(b.n, b.x + (b.big ? r : 3), b.y + 4, { bold: true, back: b.big ? 2 * r + 9 : 15 }); });
      if (dark) {
        g.globalAlpha = dark;
        for (const id in C.names) { if (!C.stars[id]) continue; const q = pos(id); if (q.alt < 5) continue; const p = L.px(q); if (L.has(p, m)) say(C.names[id], p[0] * k, p[1] * k + 4); }
        g.globalAlpha = dark * .62; if (!small) figures.forEach(([n, x, y]) => say(n, x, y, { mid: true }));
      }
    }
  }
  toggle(k) { this.show_[k] = !this.show_[k]; this.draw(); return this.show_[k]; }
}

/* ---------- the last 24 hours, to drag through or play ---------- */
class Timeline {
  constructor(el, pick) {
    this.el = el; this.pick = pick; this.live = true; this.frames = [];
    el.innerHTML = `<button type="button" class="play" aria-label="Play the last 24 hours"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3l12 7-12 7z"/></svg></button><div class="track"><div class="keo"></div><input type="range" min="0" max="96" step="1" value="96" aria-label="Time, over the last 24 hours"><div class="hours" aria-hidden="true"></div></div>`;
    this.btn = $('.play', el); this.in = $('input', el);
    this.in.oninput = () => { this.stop(); this.to(+this.in.value); };
    this.btn.onclick = () => this.playing ? this.stop() : this.play();
  }
  update(end, frames, strip) {
    const keep = this.t; this.b = end; this.a = end - DAY; this.frames = frames.map(s => ({ t: at(s), src: `${S.data}frames/${s}.jpg` })).filter(f => f.t >= this.a - 15 * MIN && f.t < end);
    if (strip && strip != this.strip) { this.strip = strip; const src = `${S.data}strip.jpg?${strip}`; load(src).then(() => $('.keo', this.el).style.backgroundImage = `url(${src})`, () => { }); }
    let h = ''; for (let t = Math.ceil((this.a - S.tz * -HOUR) / (3 * HOUR)) * 3 * HOUR + S.tz * -HOUR; t < end; t += 3 * HOUR) { const x = (t - this.a) / DAY * 100; if (x > 2 && x < 98) h += `<span style="left:${x}%"${local(t).getUTCHours() % 6 ? ' class="odd"' : ''}>${hm(t)}</span>`; }
    $('.hours', this.el).innerHTML = h;
    if (this.live) this.to(96, true); else this.place(keep);
  }
  place(t) { this.t = t; const p = Math.max(0, Math.min(1, (t - this.a) / DAY)); this.el.style.setProperty('--p', p); this.in.value = Math.round(p * 96); this.in.setAttribute('aria-valuetext', this.live ? 'Live' : hm(t)); }
  to(i) {
    this.live = i >= 96 || !this.frames.length;
    if (this.live) { this.place(this.b); return this.pick(null); }
    const want = this.a + i * 15 * MIN, f = this.frames.reduce((p, q) => Math.abs(q.t - want) < Math.abs(p.t - want) ? q : p); this.place(f.t); return this.pick(f);
  }
  async play() {
    const run = this.playing = {}, fs = this.frames; this.face(true);
    let i = this.live ? 0 : fs.findIndex(f => f.t > this.t); if (i < 0) i = 0;
    for (; i < fs.length && this.playing == run; i++) {
      fs.slice(i + 1, i + 6).forEach(f => load(f.src).catch(() => { }));
      const wait = new Promise(r => setTimeout(r, calm.matches ? 900 : 170)); this.live = false; this.place(fs[i].t);
      await this.pick(fs[i]); await wait;
    }
    if (this.playing == run) { this.stop(); this.to(96); }
  }
  stop() { this.playing = null; this.face(false); }
  face(on) { this.btn.setAttribute('aria-label', on ? 'Pause' : 'Play the last 24 hours'); $('path', this.btn).setAttribute('d', on ? 'M4 3h4v14H4zM12 3h4v14h-4z' : 'M5 3l12 7-12 7z'); }
}

/* ---------- tonight ---------- */
const moonSVG = (t, r = 40) => { const { age, lit } = phase(t), k = Math.cos(age * Sky.R), wax = age < 180, rx = Math.abs(k) * r; return `<svg viewBox="${-r - 1} ${-r - 1} ${2 * r + 2} ${2 * r + 2}" role="img" aria-label="Moon, ${Math.round(lit * 100)}% lit"><circle r="${r}" class="mdark"/><path class="mlit" d="M0 ${-r}A${r} ${r} 0 0 ${wax ? 1 : 0} 0 ${r}A${rx} ${r} 0 0 ${(k > 0) == wax ? 0 : 1} 0 ${-r}Z"/></svg>`; };
const B = s => `<strong>${s}</strong>`;
function tonight(now) {
  const n = night(Sky.tonight(now)), mid = n.dusk ?? n.sunset ?? now, lit = Math.round(phase(mid).lit * 100), it = `The Moon, ${lit}% lit,`;
  $('#moon').innerHTML = moonSVG(mid);
  $('#dark').textContent = n.dark >= 5 * MIN ? `${span(n.dark)} of real darkness` : n.dusk ? 'Moonlight all night' : 'No real darkness tonight';
  const m = n.moonUp ? n.moonset ? `${it} sets at ${B(hm(n.moonset))}.` : `${it} stays up all night.` : n.moonrise ? `${it} rises at ${B(hm(n.moonrise))}.` : `${it} stays below the horizon.`;
  $('#when').innerHTML = n.dusk ? `The Sun is far enough down from ${B(hm(n.dusk))} to ${B(hm(n.dawn))}. ${m}` : '';
  const isDark = sun(now).alt < -6, t = isDark ? now : n.dusk ?? now, side = { N: 'north', E: 'east', S: 'south', W: 'west' };
  const up = PLANETS.map(p => [p, planet(p, t)]).filter(p => p[1].alt > 10).sort((a, b) => b[1].alt - a[1].alt);
  $('#planets').innerHTML = up.length ? `${isDark ? 'Up now' : 'Up at nightfall'}: ${up.map(([p, q]) => `${B(p)}, ${Math.round(q.alt)}° high in the ${side['NESW'[Math.round(q.az / 90) % 4]]}`).join('; ')}.` : isDark ? 'No planets are up right now.' : 'No planets are up at nightfall.';
}

/* ---------- the days before ---------- */
const NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];
let NIGHTS = [], open_;
function nights(list) {
  if (list.map(n => n.d + n.video).join() == NIGHTS.map(n => n.d + n.video).join()) return; NIGHTS = list;
  $('#count').textContent = list.length == 1 ? 'One day and night' : `${NUM[list.length] || list.length} days and nights`;
  if (!list.length) { $('#list').innerHTML = '<p class="none">The first strip appears after the camera’s first full night.</p>'; return; }
  const d = list.at(-1).d, noon = at(d) + 12 * HOUR, a = Sky.cross(sun, -6, noon - 12 * HOUR, noon, true) ?? noon - 6 * HOUR, pc = t => (t - a) / DAY * 100; // a strip starts when Allsky's day does
  const marks = [['sunrise', a], ['noon', noon], ['sunset', night(d).sunset], ['midnight', noon + 12 * HOUR]].filter(m => m[1]);
  $('#list').innerHTML = `<div class="axis" aria-hidden="true"><b></b><span>${marks.map(([n, t]) => `<i style="left:${pc(t).toFixed(1)}%">${n}</i>`).join('')}</span></div>` +
    [...list].reverse().map(({ d }) => { const n = nice(d); return `<button type="button" data-n="${d}" aria-label="Open ${n.week} ${n.date} ${n.month}"><b><span>${n.week.slice(0, 3)}</span> ${n.date}</b><img src="${S.data}nights/strip-${d}.jpg" width="1440" height="90" alt="" loading="lazy"></button>`; }).join('');
}
const box = $('#night');
function openNight(d) {
  const i = NIGHTS.findIndex(n => n.d == d), N = NIGHTS[i]; if (!N) return; open_ = d;
  const n = nice(d), q = night(d), lit = Math.round(phase(q.dusk ?? at(d)).lit * 100), own = `${S.data}nights/`, m = S.media;
  box.innerHTML = `<header><h2 id="nighthead">${n.week} ${n.date} ${n.month}</h2><nav><button type="button" data-go="-1" ${i ? '' : 'disabled'}>Earlier</button><button type="button" data-go="1" ${i < NIGHTS.length - 1 ? '' : 'disabled'}>Later</button><button type="button" data-x>Close</button></nav></header>
  <p>${q.dusk ? `Dark from ${hm(q.dusk)} to ${hm(q.dawn)}. ` : ''}Moon ${lit}% lit, ${q.dark >= 5 * MIN ? `out of the sky for ${span(q.dark)} of it` : 'up all night'}.</p>
  ${N.video ? `<video controls playsinline preload="none" src="${m}videos/allsky-${d}.mp4"${N.startrails ? ` poster="${own}startrails-${d}.jpg"` : ''} aria-label="Timelapse"></video>` : '<p>There is no timelapse for this day.</p>'}
  <div class="two">${N.startrails ? `<figure><a href="${m}startrails/startrails-${d}.jpg"><img src="${own}startrails-${d}.jpg" alt=""></a><figcaption>Startrails</figcaption></figure>` : ''}<figure><a href="${m}keograms/keogram-${d}.jpg"><img src="${own}keogram-${d}.jpg" alt=""></a><figcaption>Keogram, the whole day as one picture</figcaption></figure></div>`;
  if (!box.open) box.showModal(); box.scrollTop = 0;
}
$('#list').onclick = e => { const b = e.target.closest('[data-n]'); if (b) openNight(b.dataset.n); };
box.onclick = e => { const g = e.target.closest('[data-go]'); if (g) { const go = g.dataset.go; openNight(NIGHTS[NIGHTS.findIndex(n => n.d == open_) + +go]?.d); ($(`[data-go="${go}"]:enabled`, box) || $('[data-x]', box)).focus(); } else if (e.target == box || e.target.closest('[data-x]')) box.close(); };
box.onclose = () => { box.innerHTML = ''; }; // stops the video
// Opened from a phone's home screen there is no Back button, so pictures open in a box that closes
const app = navigator.standalone || matchMedia('(display-mode: standalone)').matches, photo = $('#picture');
if (app) document.addEventListener('click', e => {
  const a = e.target.closest('a[href$=".jpg"]'); if (!a || a.origin != location.origin) return; e.preventDefault();
  photo.innerHTML = `<header><nav><button type="button">Close</button></nav></header><img src="${a.href}" alt="">`; photo.showModal();
});
photo.onclick = e => { if (e.target == photo || e.target.closest('button')) photo.close(); };
photo.onclose = () => { photo.innerHTML = ''; };

/* ---------- the latest timelapse, and what crossed the sky ---------- */
function latest(list) {
  const N = [...list].reverse().find(n => n.video), el = $('#latest'); el.hidden = !N; if (!N || el.dataset.d == N.d) return;
  el.dataset.d = N.d; const n = nice(N.d);
  $('h2', el).textContent = `${n.week} ${n.date} ${n.month}, start to finish`;
  $('.film', el).innerHTML = `<video controls playsinline preload="none" src="${S.media}videos/allsky-${N.d}.mp4"${N.startrails ? ` poster="${S.data}nights/startrails-${N.d}.jpg"` : ''} aria-label="Timelapse of ${n.week} ${n.date} ${n.month}"></video>`;
}
let shown;
function meteors(list) {
  const key = list.map(m => m.f).join(); if (key === shown) return; shown = key;
  $('#streaks').innerHTML = list.length ? [...list].reverse().slice(0, 12).map(m => {
    const n = nice(m.t.slice(0, 8)), L = pic.lens, W = now_.image.w, q = L.ok ? L.unpx(m.x * W - (W - L.w) / 2, m.y * L.h) : null;
    return `<figure><a href="${S.data}meteors/${m.f}.jpg"><img src="${S.data}meteors/${m.f}.jpg" width="900" height="600" alt="A streak across the stars" loading="lazy"></a><figcaption><strong>${n.week} ${n.date} ${n.month}, ${hm(at(m.t))}</strong>${q ? `<br>${Math.round(q.alt)}° high, ${wind(q.az)}` : ''}</figcaption></figure>`;
  }).join('') : '<p class="none">Nothing yet. It takes a clear night and some luck.</p>';
}

/* ---------- things that do not change ---------- */
$('#wall').innerHTML = S.photos.map(([f, t, id, w, h]) => `<a href="https://app.astrobin.com/i/${id}"><img src="/allsky_ui/img/${f}.jpg" width="${w}" height="${h}" alt="" loading="lazy"><span>${t}</span></a>`).join('');
$('#software').innerHTML = S.apps.map(([n, d, u, i]) => `<a href="${u}"><img src="/allsky_ui/img/${i}.svg" alt=""><h3>${n}</h3><p>${d}</p></a>`).join('');
const pic = new Picture($('#sky'));
$$('[data-k]').forEach(b => b.onclick = () => b.setAttribute('aria-pressed', pic.toggle(b.dataset.k)));
const root = document.documentElement, red = $('#red'); red.setAttribute('aria-pressed', root.classList.contains('red'));
red.onclick = () => { const on = root.classList.toggle('red'); red.setAttribute('aria-pressed', on); try { localStorage.red = on ? '1' : '0'; } catch { } };
const stage = $('#stage'), full = $('#full'); if (!stage.requestFullscreen) full.hidden = true; full.onclick = () => stage.requestFullscreen().catch(() => { });

/* ---------- live ---------- */
let now_ = null; // the newest status
const exposure = us => us >= 1e6 ? `${+(us / 1e6).toFixed(us < 1e7 ? 1 : 0)} s` : us >= 1e3 ? `${+(us / 1e3).toFixed(us < 1e4 ? 1 : 0)} ms` : `${us} µs`;
async function pick(f) {
  const s = now_, say = $('#now');
  if (f) { const ok = await pic.show(f.src, f.t); if (ok) say.innerHTML = `${day(f.t) == day(Date.now()) ? 'Today' : 'Yesterday'}, ${B(hm(f.t))}`; return ok; }
  if (!s?.image) return;
  const { t } = s.image, us = s.camera?.exposure_us || 0, ok = await pic.show(`${S.data}live.jpg?${t}`, t - us / 2000); if (!ok) return;
  const old = Date.now() - t > STALE;
  say.innerHTML = old ? `Last picture, ${nice(day(t)).week} ${B(hm(t))}. The camera is not sending new ones.` : `Live, ${B(hm(t))}${us ? `. Exposure ${B(exposure(us))}` : ''}`;
}
const line = new Timeline($('#timeline'), pick);
async function refresh() {
  try {
    const r = await fetch(`${S.data}status.json`, { cache: 'no-store' }); if (!r.ok) throw r.status; const s = await r.json(), c = s.camera || {}, fresh = s.image?.t != now_?.image?.t; now_ = s;
    if (s.image) { pic.frame(s.image.w, s.image.h, c.flip); if (fresh) line.update(s.image.t, s.frames || [], s.strip); else if (line.live && !line.playing) pick(null); }
    nights(s.nights || []); latest(s.nights || []); meteors(s.image ? s.meteors || [] : []);
    $('#gear').textContent = [c.model && `${[c.make, c.model].filter(Boolean).join(' ')}, 2.1 mm lens`, c.sensor_c != null && `sensor at ${Math.round(c.sensor_c)} °C`, c.cpu_c != null && `Raspberry Pi 4 at ${Math.round(c.cpu_c)} °C`].filter(Boolean).join(', ');
  } catch { if (!now_) $('#now').textContent = 'The camera is not answering. Trying again soon.'; }
  tonight(Date.now());
}
addEventListener('hashchange', () => { if (now_?.image) pic.frame(now_.image.w, now_.image.h, now_.camera?.flip); });
tonight(Date.now()); refresh(); setInterval(() => document.hidden || refresh(), 30e3); document.addEventListener('visibilitychange', () => document.hidden || refresh());
})();
