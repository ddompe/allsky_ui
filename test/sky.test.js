// Checks the sky against a real picture: image-20261219020031.jpg, 60 s exposure, stars read off by hand.
const test = require('node:test'), assert = require('node:assert');
require('../site/site.js'); require('../site/catalog.js'); require('../site/sky.js');
const { Sky, SITE } = globalThis, t = Sky.at('20261219020031') - 30e3, id = n => Object.entries(CATALOG.names).find(e => e[1] == n)[0];
const near = (a, b, d) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < d, `${a.map(Math.round)} is not within ${d} px of ${b}`);
const L = Sky.lens(1920, 1080, 'horizontal');

test('stars and planets land where the camera saw them', () => {
  near(L.px(Sky.star(id('Sirius'), t)), [1279, 225], 5);
  near(L.px(Sky.star(id('Regulus'), t)), [543, 486], 7);
  near(L.px(Sky.planet('Jupiter', t)), [579, 510], 7);
  near(L.px(Sky.planet('Mars', t)), [440, 472], 9);
});
test('a pixel turns back into its direction', () => {
  const q = L.unpx(...L.px({ alt: 40, az: 123 })); assert.ok(Math.abs(q.alt - 40) < .3 && Math.abs(q.az - 123) < .01);
});
test('flip settings mirror the picture', () => {
  const s = Sky.star(id('Sirius'), t), [x, y] = L.px(s);
  near(Sky.lens(1920, 1080, 'both').px(s), [x, 1080 - y], .01);
  near(Sky.lens(1920, 1080, 'none').px(s), [1920 - x, y], .01);
  near(Sky.lens(1920, 1080, 'vertical').px(s), [1920 - x, 1080 - y], .01);
  const B = Sky.lens(1920, 1080, 'both'), b = B.unpx(...B.px({ alt: 40, az: 123 })); assert.ok(Math.abs(b.az - 123) < .01);
});
test('a smaller picture of the same shape scales, another shape is not trusted', () => {
  const s = Sky.star(id('Sirius'), t), [x, y] = L.px(s); near(Sky.lens(960, 540, 'horizontal').px(s), [x / 2, y / 2], .01);
  assert.equal(L.ok, true); assert.equal(Sky.lens(1080, 1080, 'horizontal').ok, false);
});
test('times of the night of 18 December 2026', () => {
  const n = Sky.night('20261218');
  assert.deepEqual([n.sunset, n.dusk, n.dawn, n.sunrise].map(Sky.hm), ['17:20', '18:35', '04:32', '05:47']);
  assert.ok(Math.abs(n.moonset - Sky.at('202612190112')) < 5 * 6e4); assert.equal(n.moonUp, true);
});
test('tonight changes over at sunrise', () => {
  assert.equal(Sky.tonight(Sky.at('20261219020000')), '20261218'); assert.equal(Sky.tonight(Sky.at('20261219070000')), '20261219');
});
test('a square crop keeps the directions and shows a round picture', () => {
  const s = Sky.star(id('Sirius'), t), [x, y] = L.px(s), Q = Sky.lens(1920, 1080, 'horizontal', true);
  near(Q.px(s), [x - 420, y], .01); assert.equal(Q.round, true); assert.ok(Q.ring > Q.edge && Q.ring < Q.edge * 1.1); assert.equal(L.round, false);
  const U = Sky.lens(1080, 1080, 'horizontal'); assert.equal(U.ok, false); assert.ok(U.ring > 540);
});
test('darkness is counted to the minute', () => {
  const n = Sky.night('20261225'); assert.equal(n.moonUp, false); assert.ok(Math.abs(n.dark - (n.moonrise - n.dusk)) <= 6e4);
});
