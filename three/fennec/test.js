// node three/fennec/test.js
const assert = require('assert'), L = require('./land.js'), count = {}, { hypot } = Math;
assert(L.height(0, 0) < 4, 'the fox sets out in a valley'); let top = 0; for (let i = 0; i < 4e4; i++) { const h = L.height((i % 200) * 60 - 6000, (i / 200 | 0) * 60 - 6000); assert(h >= 0 && h < 140); top = Math.max(top, h); } assert(top > 90, 'there are real dunes');
for (let i = -8; i < 8; i++) for (let j = -8; j < 8; j++) for (const o of L.plan(i, j)) { count[o.kind] = (count[o.kind] || 0) + 1; for (const w of L.oases(o.x, o.z, 1)) assert(hypot(w.x - o.x, w.z - o.z) > w.r, 'nothing stands in the water'); }
for (const k of ['den', 'mesa', 'rock', 'acacia', 'dead', 'thorn', 'grass0', 'grass1']) assert(count[k] > 0, `some ${k}`);
const [home] = L.oases(0, 0, 1); assert(hypot(home.x, home.z) < 1300, 'water within earshot of home'); for (const w of L.oases(9000, -7000)) { assert(L.height(w.x, w.z) < 6, 'water lies low'); assert(L.shore(w, w.x, w.z) < 0.3); }
// walking on in any direction never ends inside something
const r = L.random(7, 7), R = 30; let met = 0, inside = 0; for (let n = 0; n < 240; n++) { let x = (r() - 0.5) * 9000, z = (r() - 0.5) * 9000; const a = r() * 6.28; [x, z] = L.push(x, z, R);
  for (let k = 0; k < 150; k++) { const X = x + Math.sin(a) * 20, Z = z + Math.cos(a) * 20; [x, z] = L.push(X, Z, R); assert(Number.isFinite(x + z)); if (x === X && z === Z) continue; met++; const [u, v] = L.push(x, z, 8); if (hypot(u - x, v - z) > 0.01) inside++; } }
assert(met > 500 && !inside, `${inside} of ${met} inside something`); console.log('ok', JSON.stringify(count), { met, top: top | 0, water: [home.x | 0, home.z | 0] });
