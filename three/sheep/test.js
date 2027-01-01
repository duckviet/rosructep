// node three/sheep/test.js
const assert = require('assert'), L = require('./land.js');
for (const [x, z] of [[0, 0], [-2400, 100], [9e4, -7e4]]) assert(Number.isFinite(L.height(x, z)));
let steep = 0; for (let x = -4000; x < 4000; x += 97) for (let z = -4000; z < 4000; z += 97) steep = Math.max(steep, Math.abs(L.height(x + 5, z) - L.height(x, z)) / 5);
assert(steep < 0.7, `no cliffs: ${steep}`);
const pond = L.marksNear(0, 0, 3500).find((m) => m.kind === 'pond'); assert(pond, 'a pond near the start');
assert(L.height(pond.x, pond.z) < pond.level - 15, 'it holds water'); assert(L.height(pond.x + pond.r * 1.4, pond.z) > pond.level, 'its bank is dry');
for (let i = -6; i < 7; i++) for (let j = -6; j < 7; j++) { const m = L.mark(i, j); if (!m) continue; assert(Math.abs(m.z - L.track(m.x)) > m.r, 'the track stays clear'); if (m.kind === 'pond') assert(L.pondAt(m.x + m.r * 1.6, m.z) === m && L.pondAt(m.x, m.z - m.r * 1.6) === m, 'a pond is found from its bank'); }
console.log('ok');
