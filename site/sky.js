/* Where things are in the sky, and where that lands in the picture. No page code here, so it also runs in the tests. */
(root => {
const S = root.SITE, C = root.CATALOG, R = Math.PI / 180, { sin, cos, tan, asin, atan2, sqrt, PI } = Math;
const norm = a => ((a % 360) + 360) % 360;

/* ---------- positions: low precision, good to a fraction of a degree ---------- */
const days = t => t / 864e5 + 2440587.5 - 2451545;
const eq = (lon, lat) => { const e = 23.436 * R; return [atan2(sin(lon) * cos(e) - tan(lat) * sin(e), cos(lon)), asin(sin(lat) * cos(e) + cos(lat) * sin(e) * sin(lon))]; };
const precess = (ra, de, d) => { const T = d / 36525, m = 1.2812 * T * R, n = .5567 * T * R; return [ra + m + n * sin(ra) * tan(de), de + n * cos(ra)]; };
function altaz([ra, de], t) {
  const H = norm(280.46061837 + 360.98564736629 * days(t) + S.lon) * R - ra, la = S.lat * R;
  return { alt: asin(sin(la) * sin(de) + cos(la) * cos(de) * cos(H)) / R, az: norm(atan2(-sin(H) * cos(de), sin(de) * cos(la) - cos(de) * cos(H) * sin(la)) / R) };
}
const sunLon = d => { const g = (357.529 + .98560028 * d) * R; return norm(280.459 + .98564736 * d + 1.915 * sin(g) + .02 * sin(2 * g)); };
const sun = t => altaz(eq(sunLon(days(t)) * R, 0), t);
function moonEcl(d) {
  const M = (134.963 + 13.064993 * d) * R, f = (93.272 + 13.22935 * d) * R, E = (297.85 + 12.190749 * d) * R, G = (357.529 + .98560028 * d) * R;
  return [218.316 + 13.176396 * d + 6.289 * sin(M) - 1.274 * sin(M - 2 * E) + .658 * sin(2 * E) - .186 * sin(G) - .114 * sin(2 * f), 5.128 * sin(f) + .281 * sin(M + f) - .278 * sin(f - M)];
}
const moon = t => { const [l, b] = moonEcl(days(t)); return altaz(eq(l * R, b * R), t); };
const phase = t => { const d = days(t), age = norm(moonEcl(d)[0] - sunLon(d)); return { age, lit: (1 - cos(age * R)) / 2 }; };
const ORBITS = { // JPL approximate elements, 1800 to 2050
  Mercury: [.38709927, .20563593, 7.00497902, 252.2503235, 149472.67411175, 77.45779628, .16047689, 48.33076593, -.12534081],
  Venus: [.72333566, .00677672, 3.39467605, 181.9790995, 58517.81538729, 131.60246718, .00268329, 76.67984255, -.27769418],
  Earth: [1.00000261, .01671123, 0, 100.46457166, 35999.37244981, 102.93768193, .32327364, 0, 0],
  Mars: [1.52371034, .0933941, 1.84969142, -4.55343205, 19140.30268499, -23.94362959, .44441088, 49.55953891, -.29257343],
  Jupiter: [5.202887, .04838624, 1.30439695, 34.39644051, 3034.74612775, 14.72847983, .21252668, 100.47390909, .20469106],
  Saturn: [9.53667594, .05386179, 2.48599187, 49.95424423, 1222.49362201, 92.59887831, -.41897216, 113.66242448, -.28867794]
};
function helio(p, d) {
  const T = d / 36525, [a, e, i, L, dL, w, dw, o, dO] = p, W = w + dw * T, O = (o + dO * T) * R, M = norm(L + dL * T - W) * R;
  let E = M; for (let k = 0; k < 8; k++) E -= (E - e * sin(E) - M) / (1 - e * cos(E));
  const x = a * (cos(E) - e), y = a * sqrt(1 - e * e) * sin(E), u = W * R - O, I = i * R;
  const X = x * cos(u) - y * sin(u), Y = x * sin(u) + y * cos(u);
  return [X * cos(O) - Y * cos(I) * sin(O), X * sin(O) + Y * cos(I) * cos(O), Y * sin(I)];
}
function planet(n, t) {
  const d = days(t), e = helio(ORBITS.Earth, d), p = helio(ORBITS[n], d), x = p[0] - e[0], y = p[1] - e[1], z = p[2] - e[2];
  return altaz(precess(...eq(atan2(y, x), atan2(z, Math.hypot(x, y))), d), t);
}
const PLANETS = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];
const star = (id, t) => { const s = C.stars[id]; return altaz(precess(s[0] * R, s[1] * R, days(t)), t); };
const WIND = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const wind = az => WIND[Math.round(az / 22.5) % 16];

/* ---------- the lens, for a picture of a given size and flip setting ---------- */
const FLIPS = { none: [0, 0], horizontal: [1, 0], vertical: [0, 1], both: [1, 1] };
function lens(w, h, flip, square) { // square: only the middle of a wide picture, to try out another sensor
  const L = S.lens, k = w / L.w, ok = Math.abs(w / h - L.w / L.h) < .01, from = FLIPS[L.flip], to = FLIPS[String(flip).toLowerCase()] || from;
  let cx = L.cx * k, cy = L.cy * k, rot = L.rot, m = L.mirror;
  if (from[0] != to[0]) { cx = w - cx; m = -m; }
  if (from[1] != to[1]) { cy = h - cy; m = -m; rot += 180; }
  if (square) { cx -= (w - h) / 2; w = h; }
  if (!ok) { cx = w / 2; cy = h / 2; }
  const k1 = L.k1 * k, k3 = L.k3 * k, horizon = k1 * PI / 2 + k3 * (PI / 2) ** 3;
  /* A wide picture sits inside the horizon. A square one is shown round, with the ring close around it. */
  const round = w / h < 1.2, edge = Math.min(cx, cy, w - cx, h - cy, ok ? horizon : 1e9), corner = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy));
  return {
    w, h, cx, cy, ok, round, edge, ring: round ? edge * 1.06 : ok ? horizon : corner * 1.06, unit: w / 1920 * (round ? 1.5 : 1),
    ray: (az, r) => { const a = (az + rot) * R; return [m * r * sin(a), -r * cos(a)]; },
    px({ alt, az }) { const z = (90 - alt) * R, [x, y] = this.ray(az, k1 * z + k3 * z ** 3); return [cx + x, cy + y]; },
    unpx(x, y) { const dx = (x - cx) * m, dy = cy - y; return { alt: 90 - Math.hypot(dx, dy) / k1 / R, az: norm(atan2(dx, dy) / R - rot) }; },
    has: ([x, y], q = 0) => round ? Math.hypot(x - cx, y - cy) < edge - q : x > q && y > q && x < w - q && y < h - q
  };
}

/* ---------- time on the camera's clock ---------- */
const at = s => Date.UTC(+s.slice(0, 4), s.slice(4, 6) - 1, +s.slice(6, 8), +(s.slice(8, 10) || 0), +(s.slice(10, 12) || 0), +(s.slice(12, 14) || 0)) - S.tz * 36e5;
const local = t => new Date(t + S.tz * 36e5);
const day = t => local(t).toISOString().slice(0, 10).replace(/-/g, '');
const hm = t => t == null ? '–' : local(Math.round(t / 6e4) * 6e4).toISOString().slice(11, 16);
function cross(fn, h, a, b, up) { const st = 3e5; for (let t = a; t < b; t += st) { const p = fn(t).alt - h, q = fn(t + st).alt - h; if (up ? p < 0 && q >= 0 : p >= 0 && q < 0) return t + st * p / (p - q); } return null; }
/* the night that starts on the evening of day s (YYYYMMDD) */
function night(s) {
  const a = at(s) + 12 * 36e5, b = a + 864e5, m = a + 12 * 36e5;
  const n = { sunset: cross(sun, -.83, a, m, false), sunrise: cross(sun, -.83, m, b, true), dusk: cross(sun, -18, a, m, false), dawn: cross(sun, -18, m, b, true), dark: 0 };
  if (n.dusk == null || n.dawn == null) return n; // high-latitude summer: it never gets dark
  n.moonrise = cross(moon, -.3, n.dusk, n.dawn, true); n.moonset = cross(moon, -.3, n.dusk, n.dawn, false); n.moonUp = moon(n.dusk).alt > -.3;
  for (let t = n.dusk; t < n.dawn; t += 6e4) if (moon(t).alt < -.3) n.dark += 6e4;
  return n;
}
/* the night in progress, or the next one */
const tonight = t => { const y = day(t - 864e5), n = night(y); return n.sunrise && t < n.sunrise ? y : day(t); };

root.Sky = { R, sun, moon, phase, planet, PLANETS, star, wind, lens, at, local, day, hm, night, tonight, cross };
})(typeof window == 'object' ? window : globalThis);
