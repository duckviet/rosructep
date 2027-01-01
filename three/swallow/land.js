/* Where everything is, from its place alone, so that it is there again when you come back. No DOM: test.js reads it too. y is up, the swallow sets out towards -z. */
(function (g) {
  'use strict';
  const { sin, cos, hypot, abs, floor } = Math;
  const RISE = '24.0 * sin(x / 760.0) * cos(z / 930.0 + 1.0) + 13.0 * sin((x + z) / 430.0) + 9.0 * cos((x * 0.6 - z) / 350.0)'; // read as GLSL by world.js and as JS here, so that the two never differ
  const height = new Function('sin', 'cos', `return (x, z) => ${RISE}`)(sin, cos);
  const ROW = 250, POLE = 700, TOP = 430, DROP = 24, SAG = 150, CELL = 900, HOME = { x: -560, z: -1500, yaw: 0.5, size: 1 }; // the wires run along x = ROW; the first house
  const random = (i, j) => { let s = (Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ 0x5bd1e995) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const ROOM = { bare: 150, twigs: 60, hay: 160, fence: 170, rock: 60, grass0: 20, grass1: 20 };
  function plan(i, j) { // -> { things: [{ art, x, z, size, yaw }], house }
    const r = random(i, j), X = i * CELL, Z = j * CELL, things = []; let house = null;
    if (floor(HOME.x / CELL) === i && floor(HOME.z / CELL) === j) house = HOME; else if (r() < 0.04) { const x = X + CELL * (0.35 + 0.3 * r()); if (abs(x - ROW) > 480) house = { x, z: Z + CELL * (0.35 + 0.3 * r()), yaw: (r() - 0.5) * 1.6, size: 0.85 + 0.25 * r() }; }
    const add = (art, size, x = X + r() * CELL, z = Z + r() * CELL) => { const room = ROOM[art]; if (abs(x - ROW) < room + 40 || hypot(x, z) < 260 || (house && hypot(x - house.x, z - house.z) < 400 + room)) return; things.push({ art, x, z, size: size * (0.85 + r() * 0.3), yaw: r() * 3.14 }); };
    if (r() < 0.38) add('bare', 1.5); if (r() < 0.5) { const x = X + r() * CELL, z = Z + r() * CELL; for (let n = 0; n < 1 + r() * 4; n++) add('twigs', 1.25, x + n * 95, z + (r() - 0.5) * 120); }
    if (r() < 0.42) add('hay', 0.85); if (r() < 0.34) add('fence', 1.5); if (r() < 0.6) add('rock', 0.9); for (let n = 0; n < 9; n++) add(r() < 0.5 ? 'grass0' : 'grass1', 0.5);
    return { things, house };
  }

  // ---- what cannot be flown through. Each gives [how far outside it a point is, and the way out], for a point measured from its foot
  const post = (R, H) => (x, y, z) => { const d = hypot(x, z) || 1e-6, a = d - R, b = y - H; return a > b ? [a, x / d, 0, z / d] : [b, 0, 1, 0]; };
  const egg = (Y, R, H) => (x, y, z) => { const a = x / R, b = (y - Y) / H, c = z / R, l = hypot(a, b, c) || 1e-6, n = [a / R, b / H, c / R], k = hypot(...n) || 1e-6; return [(l - 1) * l / k, n[0] / k, n[1] / k, n[2] / k]; };
  const cone = (R, H) => (x, y, z) => { const d = hypot(x, z) || 1e-6, l = hypot(R, H), a = H / l, b = R / l; return [(d - R) * a + y * b, x / d * a, b, z / d * a]; };
  const planes = (...list) => (x, y, z) => list.reduce((m, [a, b, c, d]) => { const k = a * x + b * y + c * z - d; return k > m[0] ? [k, a, b, c] : m; }, [-1e9, 0, 1, 0]);
  const SOLID = { // in the units of things.js, or of the house in world.js. A poplar is only its trunk: leaves give way, and the crowns of a row would close into a pocket
    bare: [post(11, 120), egg(178, 112, 84)], twigs: [post(7, 290)], hay: [cone(150, 235)], rock: [egg(20, 58, 48)], grass0: [], grass1: [],
    fence: [planes([1, 0, 0, 100], [-1, 0, 0, 100], [0, 0, 1, 5], [0, 0, -1, 5], [0, 1, 0, 90])], house: [planes([1, 0, 0, 252], [-1, 0, 0, 340], [0, 0, 1, 149], [0, 0, -1, 149], [0, 0.659, 0.752, 203], [0, 0.659, -0.752, 203])], mast: [post(9, 450), planes([1, 0, 0, 33], [-1, 0, 0, 33], [0, 0, 1, 8], [0, 0, -1, 8], [0, 1, 0, 450], [0, -1, 0, -322])],
  };
  const cells = new Map(), solids = (i, j) => { const key = `${i},${j}`; let c = cells.get(key); if (!c) { const p = plan(i, j); c = p.things.filter((o) => SOLID[o.art].length).map((o) => ({ ...o, yaw: o.art === 'fence' ? -o.yaw : 0 })); if (p.house) c.push({ ...p.house, art: 'house' }); for (const o of c) o.y = height(o.x, o.z) - 5 * (o.art === 'house' ? 1 : o.size); if (cells.size > 400) cells.clear(); cells.set(key, c); } return c; };
  function touch(x, y, z, r = 28) { // a ball of radius r, by default the swallow -> null, or where it ends up and the way it was pushed: { x, y, z, n }
    const I = floor(x / CELL), J = floor(z / CELL), near = [], m = Math.round(z / POLE) * POLE; if (abs(x - ROW) < 200) near.push({ art: 'mast', x: ROW, y: height(ROW, m) - 5, z: m, size: 1, yaw: 0 });
    for (let j = J - 1; j <= J + 1; j++) for (let i = I - 1; i <= I + 1; i++) for (const o of solids(i, j)) if (abs(o.x - x) < 480 && abs(o.z - z) < 480) near.push(o);
    let n = null; for (let pass = 0; pass < 10; pass++) { let worst = -0.01, way = null;
      for (const o of near) { const s = sin(o.yaw), c = cos(o.yaw), k = o.size, X = (x - o.x) / k, Z = (z - o.z) / k; for (const shape of SOLID[o.art]) { const [d, a, b, e] = shape(X * c - Z * s, (y - o.y) / k, X * s + Z * c), gap = d * k - r; if (gap < worst) { worst = gap; way = [a * c + e * s, b, e * c - a * s]; } } }
      if (!way) break; x -= way[0] * worst; y -= way[1] * worst; z -= way[2] * worst; n = way; }
    return n && { x, y, z, n };
  }
  // ---- the wires: five on every span, number 0 on top; u: how far along the span
  const wire = (w, span, u) => [ROW + (w % 2 ? -28 : 28), height(ROW, span * POLE) * (1 - u) + height(ROW, (span + 1) * POLE) * u + TOP + 3 - w * DROP - SAG * u * (1 - u), (span + u) * POLE];
  function brush(x, y, z, r) { // the wire nearest to a point, if it is within r: { w, span, u }
    if (abs(x - ROW) > 28 + r) return null; const span = floor(z / POLE), u = z / POLE - span; let best = r, hit = null; for (let w = 0; w < 5; w++) { const [X, Y] = wire(w, span, u), d = hypot(x - X, y - Y); if (d < best) { best = d; hit = { w, span, u }; } } return hit;
  }
  // ---- where the snow has gone: a square of ground that moves along, N cells of SIDE units each way. Two numbers a cell: melted, and green, which comes a little after
  // shortcut: what lies further off than half of it (3200) is under snow again, a map that keeps every cell if the thaw is to last
  class Thaw {
    constructor(N = 320, SIDE = 20) { Object.assign(this, { N, SIDE, cx: 0, cz: 0, data: new Uint8Array(N * N * 4), changed: true, row: 0 }); }
    cell(i, j) { const { N } = this; return ((((j % N) + N) % N) * N + (((i % N) + N) % N)) * 4; }
    clear(i, j) { const m = this.cell(i, j); this.data[m] = this.data[m + 1] = 0; }
    centre(x, z) { const { N, SIDE } = this, X = floor(x / SIDE), Z = floor(z / SIDE), h = N / 2; if (X === this.cx && Z === this.cz) return; this.changed = true;
      if (abs(X - this.cx) >= N || abs(Z - this.cz) >= N) { this.data.fill(0); this.cx = X; this.cz = Z; return; }
      for (const s = Math.sign(X - this.cx); this.cx !== X;) { const i = s > 0 ? this.cx + h : this.cx - h - 1; for (let j = 0; j < N; j++) this.clear(i, j); this.cx += s; } for (const s = Math.sign(Z - this.cz); this.cz !== Z;) { const j = s > 0 ? this.cz + h : this.cz - h - 1; for (let i = 0; i < N; i++) this.clear(i, j); this.cz += s; } }
    melt(x, z, R, much) { const { SIDE, N } = this, h = N / 2, r = Math.ceil(R / SIDE), I = floor(x / SIDE), J = floor(z / SIDE); for (let j = Math.max(J - r, this.cz - h); j <= Math.min(J + r, this.cz + h - 1); j++) for (let i = Math.max(I - r, this.cx - h); i <= Math.min(I + r, this.cx + h - 1); i++) { const d = hypot((i + 0.5) * SIDE - x, (j + 0.5) * SIDE - z) / R; if (d >= 1) continue; const m = this.cell(i, j), k = 255 * Math.min(1, (1 - d) * 2.2) * much; if (k > this.data[m]) { this.data[m] = k; this.changed = true; } } }
    grow(dt) { // an eighth of the rows at a time
      const { N, data } = this, n = N / 8, from = this.row * n * N * 4, by = Math.max(1, Math.round(dt * 8 * 210)); this.row = (this.row + 1) % 8; for (let m = from; m < from + n * N * 4; m += 4) if (data[m + 1] < data[m]) { data[m + 1] = Math.min(data[m], data[m + 1] + by); this.changed = true; } }
    green(x, z) { const { SIDE, N } = this, i = floor(x / SIDE), j = floor(z / SIDE); return Math.max(abs(i - this.cx), abs(j - this.cz)) >= N / 2 ? 0 : this.data[this.cell(i, j) + 1] / 255; }
  }
  const api = { wire, brush, Thaw, TOP, DROP, SAG, touch, RISE, height, plan, random, ROW, POLE, CELL, HOME };
  if (typeof module !== 'undefined') module.exports = api; else g.Land = api;
})(typeof window !== 'undefined' ? window : globalThis);
