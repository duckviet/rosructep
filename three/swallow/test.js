// node three/swallow/test.js
const assert = require('assert'), L = require('./land.js');
let steep = 0; for (let x = -6000; x < 6000; x += 97) for (let z = -6000; z < 6000; z += 97) steep = Math.max(steep, Math.abs(L.height(x + 5, z) - L.height(x, z)) / 5, Math.abs(L.height(x, z + 5) - L.height(x, z)) / 5);
assert(steep < 0.2, `gentle fields: ${steep}`); assert(!/[^.\d]\d+[^.\d]/.test(L.RISE.replace(/\d+\.\d+/g, '')), 'whole numbers are no floats in GLSL');
let houses = 0, things = 0; for (let i = -9; i < 9; i++) for (let j = -9; j < 9; j++) {
  const a = L.plan(i, j); assert.deepStrictEqual(a, L.plan(i, j), 'the same each time'); if (a.house) { houses++; assert(Math.abs(a.house.x - L.ROW) > 400, 'no house under the wires'); }
  for (const t of a.things) { things++; assert(Math.abs(t.x - L.ROW) > 55, 'the wires stay clear'); if (a.house) assert(Math.hypot(t.x - a.house.x, t.z - a.house.z) > 400, 'nothing stands in the house'); } }
assert(houses > 3 && things > 1000); console.log('ok', { houses, things });
// nothing can be flown through: a ball that is pushed on straight ahead, in the longest steps a frame may take, never gets its middle inside, and always gets away
const R = 28, home = [L.HOME.x, L.height(L.HOME.x, L.HOME.z) + 90, L.HOME.z]; assert(L.touch(...home, R), 'the house is solid'); assert(L.touch(L.ROW, L.height(L.ROW, 0) + 200, 0, R), 'so is a mast'); assert(!L.touch(0, 900, 0, R), 'the sky is free');
let met = 0, inside = 0; const r = L.random(3, 3); for (let k = 0; k < 400; k++) {
  let x = (r() - 0.5) * 9000, z = (r() - 0.5) * 9000, up = 30 + r() * 330, y = L.height(x, z) + up; const a = r() * 6.28; if (L.touch(x, y, z, R)) continue; // begins in the open
  for (let n = 0; n < 150; n++) { const t = L.touch(x += Math.sin(a) * 30, y = Math.max(y, L.height(x, z) + 24), z += Math.cos(a) * 30, R); if (!t) continue; met++; assert([t.x, t.y, t.z].every(Number.isFinite)); assert(Math.abs(Math.hypot(...t.n) - 1) < 0.01, 'the way out has length 1'); ({ x, y, z } = t); if (L.touch(x, y, z, 8)) inside++; } }
assert(met > 300 && !inside, `${inside} of ${met} times inside something`); console.log('ok', { met, inside });
// the wires hang from mast to mast, and are found where they hang
for (let w = 0; w < 5; w++) { const a = L.wire(w, -2, 1), b = L.wire(w, -1, 0); assert(a.every((v, i) => Math.abs(v - b[i]) < 1e-6), 'one span begins where the last ends'); assert(L.wire(w, 3, 0.5)[1] < (L.wire(w, 3, 0)[1] + L.wire(w, 3, 1)[1]) / 2 - 30, 'it sags'); for (const u of [0.1, 0.5, 0.8]) { const q = L.brush(...L.wire(w, -3, u), 30); assert(q.w === w && q.span === -3 && Math.abs(q.u - u) < 1e-6); } } assert(!L.brush(L.ROW, 900, 0, 30));
// the snow melts under the swallow, turns green after, stays when it goes on, and is forgotten only far away
const s = new L.Thaw(), at = (x, z) => s.data[s.cell(Math.floor(x / s.SIDE), Math.floor(z / s.SIDE))]; s.centre(-50, -50); s.melt(-50, -50, 120, 1); assert(at(-50, -50) > 240 && at(300, -50) === 0 && s.green(-50, -50) === 0); for (let k = 0; k < 60 * 6; k++) s.grow(1 / 60); assert(s.green(-50, -50) > 0.9 && s.green(300, -50) === 0, 'green where it melted');
for (let x = -50; x < 3000; x += 37) s.centre(x, -50); assert(at(-50, -50) > 240, 'it lasts'); for (let x = 3000; x < 7000; x += 37) s.centre(x, -50); assert(s.data.every((v) => v === 0), 'nothing comes back where the map wraps round'); s.melt(7000, -50, 9000, 1); s.centre(90000, 5); assert(s.data.every((v) => v === 0)); console.log('ok', 'wires, thaw');
