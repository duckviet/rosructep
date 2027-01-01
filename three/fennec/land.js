/* The desert, from its place alone, so that it is there again when you come back: dunes, and what stands in the valleys between them. No DOM: test.js reads it too. y is up. */
(function (g) {
  'use strict';
  const { sin, cos, floor, hypot, abs, min, max, pow, sqrt, atan2, PI } = Math, TAU = PI * 2;
  // long slopes to the wind, short steep ones behind, a sharp crest between: read as GLSL by world.js and as JS here, so that the two never differ
  const DUNES = 'float u = (x * 0.80 + z * 0.46) / 940.0 - 0.20 + 0.34 * sin(z / 830.0 + 0.7) + 0.20 * sin(x / 1270.0 + z / 610.0); float w = u - floor(u); float a = min(w / 0.68, (1.0 - w) / 0.32); return (34.0 + 92.0 * (0.5 + 0.5 * sin(x / 1700.0 + 1.3) * sin(z / 1500.0 + 0.4))) * pow(a, 1.8);';
  const height = new Function('sin', 'floor', 'min', 'pow', `return (x, z) => { ${DUNES.replace(/float /g, 'let ')} }`)(sin, floor, min, pow);
  const random = (i, j) => { let s = (Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ 0x5bd1e995) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const CELL = 800, FAR = 3400, HOME = { kind: 'den', x: 185, z: -215, size: 1, turn: -0.35 };
  const SIZE = { den: 80, rock: 38, acacia: 17, dead: 17, thorn: 15 }, ROOM = { den: 190, mesa: 330, rock: 80, acacia: 120, dead: 90, thorn: 60, grass0: 25, grass1: 25 }; // how wide each stands, and the room it likes; grass and reeds give way
  const outline = (k, a) => 168 * (1 + 0.16 * sin(2 * a + k * 2.1) + 0.09 * sin(3 * a + k * 4.7) + 0.05 * sin(7 * a + k)) - 30 * pow(abs(sin(2.5 * a + k * 1.3)), 24); // round a mesa: how far out its foot is, with clefts
  const valley = (x, z, reach = 560) => { let best = [x, z], low = 1e9; for (let s = -reach; s <= reach; s += 20) { const X = x + 0.87 * s, Z = z + 0.5 * s, h = height(X, Z) + abs(s) * 0.004; if (h < low) { low = h; best = [X, Z]; } } return best; };
  const shore = (o, x, z) => hypot(x - o.x, z - o.z) / o.r + height(x, z) / 34; // of an oasis: 1 is the water's edge

  const pools = new Map(), plans = new Map();
  function oasis(i, j) { // one in every big square -> { x, z, r, things }
    const key = `${i},${j}`; if (pools.has(key)) return pools.get(key); const r = random(i, j + 900), home = !i && !j, [x, z] = home ? valley(480, -780) : valley((i + 0.25 + 0.5 * r()) * FAR, (j + 0.25 + 0.5 * r()) * FAR), o = { x, z, r: home ? 250 : 210 + 90 * r(), things: [] };
    const at = (a, edge) => { let d = 20; while (d < 700 && shore(o, x + d * sin(a), z + d * cos(a)) < edge) d += 6; return [x + d * sin(a), z + d * cos(a)]; }, add = (kind, size, a, edge) => { const [X, Z] = at(a, edge); o.things.push({ kind, x: X, z: Z, size: size * (0.85 + 0.3 * r()), turn: r() * TAU }); };
    for (let n = 0; n < 4; n++) add('acacia', 1, n * 1.57 + 0.5 + r() * 0.7, 1.5 + 0.3 * r()); for (let n = 0; n < 20; n++) add('reeds', 1, r() * TAU, 0.97 + 0.1 * r()); for (let n = 0; n < 18; n++) add('bloom', 1, r() * TAU, 1.15 + 0.5 * r()); add('rock', 0.8, r() * TAU, 1.3); pools.set(key, o); return o;
  }
  const oases = (x, z, n = 3) => { const I = floor(x / FAR), J = floor(z / FAR), list = []; for (let j = J - 1; j < J + 2; j++) for (let i = I - 1; i < I + 2; i++) list.push(oasis(i, j)); return list.sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z)).slice(0, n); };
  function plan(i, j) { // -> [{ kind, x, z, size, turn, shape }]
    const key = `${i},${j}`; if (plans.has(key)) return plans.get(key); if (plans.size > 900) plans.clear();
    const r = random(i, j), X = i * CELL, Z = j * CELL, things = floor(HOME.x / CELL) === i && floor(HOME.z / CELL) === j ? [HOME] : [], water = oases(X + CELL / 2, Z + CELL / 2, 4);
    const add = (kind, size, low) => { let x = X + r() * CELL, z = Z + r() * CELL; const room = ROOM[kind]; size *= 0.82 + 0.36 * r(); const turn = r() * TAU, shape = floor(r() * 3); if (low) [x, z] = valley(x, z, 300); if (hypot(x, z) < 190 + room || hypot(x - HOME.x, z - HOME.z) < 130 + room || water.some((o) => hypot(o.x - x, o.z - z) < o.r * 1.5 + room) || things.some((o) => hypot(o.x - x, o.z - z) < (room + ROOM[o.kind]) * 0.75)) return; things.push({ kind, x, z, size, turn, shape }); };
    if (r() < 0.2) add('mesa', 1, true); for (let n = 0; n < 2; n++) if (r() < 0.4) add('rock', 1, r() < 0.6); if (r() < 0.16) add('acacia', 0.95, true); if (r() < 0.16) add('dead', 1); for (let n = 0; n < 2; n++) if (r() < 0.5) add('thorn', 1); for (let n = 0; n < 7; n++) add(r() < 0.5 ? 'grass0' : 'grass1', 1, r() < 0.5);
    plans.set(key, things); return things;
  }
  function near(x, z, cells) { const I = floor(x / CELL), J = floor(z / CELL), list = []; for (let j = J - cells; j <= J + cells; j++) for (let i = I - cells; i <= I + cells; i++) list.push(...plan(i, j)); for (const o of oases(x, z)) if (hypot(o.x - x, o.z - z) < (cells + 1) * CELL) list.push(...o.things); return list; }
  const edge = (o, dx, dz) => (o.kind === 'mesa' ? outline(o.shape, atan2(dx, dz) - o.turn) : SIZE[o.kind]) * o.size;
  function push(x, z, r) { // a disc of radius r, moved out of whatever stands there -> [x, z]
    const list = near(x, z, 1).filter((o) => o.kind === 'mesa' || SIZE[o.kind]);
    for (let pass = 0; pass < 10; pass++) { let moved = false; for (const o of list) { const dx = x - o.x, dz = z - o.z, R = edge(o, dx, dz) + r, d = hypot(dx, dz); if (d >= R - 1e-6) continue; x = o.x + (d ? dx / d : 1) * R; z = o.z + (d ? dz / d : 0) * R; moved = true; } if (!moved) break; } return [x, z];
  }
  const api = { DUNES, CELL, SIZE, HOME, height, random, outline, shore, oases, plan, near, push }; if (typeof module !== 'undefined') module.exports = api; else g.Land = api;
})(typeof window !== 'undefined' ? window : globalThis);
