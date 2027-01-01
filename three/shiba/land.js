/* Where everything in the garden is, from its place alone, so that it is there again when you come back. No DOM: test.js reads it too. The ground is flat, y is up. The garden ends at the fence, at z = FENCE, and goes on for ever to the other three sides. */
(function (g) {
  'use strict';
  const { sin, hypot, abs, floor, sqrt, max, min } = Math, FENCE = -470, CELL = 700, path = (x) => 330 + 60 * sin(x / 520) + 25 * sin(x / 210 + 1);
  const random = (i, j) => { let s = (Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ 0x5bd1e995) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const SIZE = { cherry: 25, maple: 25, lantern: 27, bush: 55, bamboo: 7, kennel: 105 }, ROOM = { cherry: 190, maple: 190, lantern: 70, bush: 95, bamboo: 30, kennel: 170 }; // how wide each stands on the ground, and the room it likes
  const HOME = [['cherry', -60, -260, 1.1], ['kennel', -400, -190, 1], ['lantern', 430, 70, 1], ['bush', 330, -330, 1], ['bush', -560, 150, 1.05], ['bush', 640, -250, 0.9]].map(([kind, x, z, size], i) => ({ kind, x, z, size, turn: kind === 'kennel' ? 0.25 : i * 1.7 }));
  const plans = new Map();
  function plan(i, j) { // -> { things: [{ kind, x, z, size, turn }], blooms: [[x, z, kind, size]] }
    const key = `${i},${j}`; if (plans.has(key)) return plans.get(key); if (plans.size > 600) plans.clear();
    const r = random(i, j), X = i * CELL, Z = j * CELL, things = HOME.filter((o) => floor(o.x / CELL) === i && floor(o.z / CELL) === j), blooms = [];
    const free = (x, z, room) => z > FENCE + 60 + room * 0.5 && abs(z - path(x)) > 40 + room * 0.6 && [...HOME, ...things].every((o) => hypot(o.x - x, o.z - z) > (room + ROOM[o.kind]) * 0.8);
    const add = (kind, size, x = X + (0.14 + 0.72 * r()) * CELL, z = Z + (0.14 + 0.72 * r()) * CELL) => { if (hypot(x, z) > 620 && free(x, z, ROOM[kind])) things.push({ kind, x, z, size: size * (0.88 + 0.24 * r()), turn: r() * 6.28 }); };
    const k = r(); if (k < 0.34) add('cherry', 1.05); else if (k < 0.5) add('maple', 1); else if (k < 0.64) { const x = X + CELL / 2, z = Z + CELL / 2; for (let n = 0; n < 16; n++) { const a = r() * 6.28, d = sqrt(r()) * 210; add('bamboo', 1, x + d * sin(a), z + d * Math.cos(a) * 0.7); } }
    if (r() < 0.3) add('lantern', 1); for (let n = 0; n < 3; n++) if (r() < 0.45) add('bush', 0.95);
    for (let n = 0; n < 5; n++) { const x = X + r() * CELL, z = Z + r() * CELL, kind = floor(r() * 3); for (let m = 0; m < 4 + r() * 6; m++) { const a = x + (r() - 0.5) * 130, b = z + (r() - 0.5) * 90; if (b > FENCE + 30 && abs(b - path(a)) > 45 && things.every((o) => hypot(o.x - a, o.z - b) > SIZE[o.kind] + 12)) blooms.push([a, b, kind, 0.8 + r() * 0.5]); } }
    const out = { things, blooms }; plans.set(key, out); return out;
  }
  function push(x, z, r) { // a disc of radius r, moved out of whatever stands there, but for a bush: one goes through those -> [x, z]
    const near = []; for (let j = floor((z - 200) / CELL); j <= floor((z + 200) / CELL); j++) for (let i = floor((x - 200) / CELL); i <= floor((x + 200) / CELL); i++) near.push(...plan(i, j).things);
    for (let pass = 0; pass < 6; pass++) { let moved = false;
      for (const o of near) { if (o.kind === 'bush') continue; const dx = x - o.x, dz = z - o.z;
        if (o.kind === 'kennel') { const s = sin(o.turn), c = Math.cos(o.turn), u = dx * c - dz * s, v = dx * s + dz * c, a = 92 + r, b = 84 + r; if (abs(u) >= a || abs(v) >= b) continue; let U = u, V = v; if (a - abs(u) < b - abs(v)) U = u < 0 ? -a : a; else V = v < 0 ? -b : b; x = o.x + U * c + V * s; z = o.z - U * s + V * c; moved = true; continue; }
        const R = SIZE[o.kind] * o.size + r, d = hypot(dx, dz); if (d >= R - 1e-6) continue; x = o.x + (d ? dx / d : 1) * R; z = o.z + (d ? dz / d : 0) * R; moved = true; }
      if (z < FENCE + 14 + r) { z = FENCE + 14 + r; moved = true; } if (!moved) break; }
    return [x, z];
  }
  const api = { FENCE, CELL, SIZE, path, random, plan, push }; if (typeof module !== 'undefined') module.exports = api; else g.Land = api;
})(typeof window !== 'undefined' ? window : globalThis);
