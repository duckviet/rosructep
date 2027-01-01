// node three/shiba/test.js
const assert = require('assert'), L = require('./land.js'), count = {};
for (let i = -12; i < 12; i++) for (let j = -1; j < 12; j++) { const a = L.plan(i, j); for (const o of a.things) { count[o.kind] = (count[o.kind] || 0) + 1; assert(o.z > L.FENCE + 50, 'inside the fence'); assert(Math.abs(o.z - L.path(o.x)) > 40, 'the path stays clear'); } for (const [, z] of a.blooms) assert(z > L.FENCE); }
for (const k of ['cherry', 'maple', 'lantern', 'bush', 'bamboo', 'kennel']) assert(count[k] > 0, `some ${k}`); assert(count.kennel === 1);
// walking on in any direction never ends inside something, and always beyond the fence
const r = L.random(7, 7), R = 34; let met = 0, inside = 0; for (let n = 0; n < 500; n++) { let x = (r() - 0.5) * 6000, z = L.FENCE + r() * 4000; const a = r() * 6.28; [x, z] = L.push(x, z, R);
  for (let k = 0; k < 150; k++) { const X = x + Math.sin(a) * 20, Z = z + Math.cos(a) * 20; [x, z] = L.push(X, Z, R); assert(Number.isFinite(x + z)); if (x === X && z === Z) continue; met++; assert(z >= L.FENCE + R); const [u, v] = L.push(x, z, 4); if (Math.hypot(u - x, v - z) > 0.01) inside++; } }
{ const b = L.plan(0, 0).things.concat(L.plan(-1, 0).things, L.plan(1, 0).things).find((o) => o.kind === 'bush'); assert.deepStrictEqual(L.push(b.x, b.z, R), [b.x, b.z], 'one goes through a bush'); }
assert(met > 1000 && !inside, `${inside} of ${met} inside something`); console.log('ok', count, { met });
