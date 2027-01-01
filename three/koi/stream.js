/* The stream without an end: its bed and banks, what stands in it, and how a koi swims there. It runs towards +x; y = 0 is its surface. No drawing, also for node.
   Everything is made from the place alone, so it is the same each time. */
(function (g) {
  'use strict';
  const { sin, cos, PI, hypot, min, max, abs, exp, floor, atan2, sign } = Math, { wrap, clamp } = (g.sticker || require('../../sticker.js'))(8), CELL = 500, R = 15, TOP = -5; // R: the room a koi needs round its middle; TOP: how high it swims, its back just out of the water
  const random = (i, n) => { let s = (Math.imul(i, 374761393) ^ Math.imul(n, 668265263) ^ 0x5bd1e995) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const mid = (x) => 300 * sin(x / 1500) + 130 * sin(x / 640 + 2), half = (x) => 560 + 110 * sin(x / 900 + 3.6) + 50 * sin(x / 370 + 1), deep = (x) => 350 + 80 * sin(x / 830) + 45 * sin(x / 310 + 1);
  function bed(x, z) { const h = half(x), u = abs(z - mid(x)) / h, o = (u - 1) * h; return (u < 1 ? -deep(x) * (1 - u ** 2.6) : 58 * (1 - exp(-o / 130)) + 150 * (1 - exp(-o / 900))) + 16 * sin(x / 97 + 1.3 * sin(z / 83)) * sin(z / 71) + 7 * sin(x / 37 + z / 51); }
  const BED = `float mid_(float x) { return 300.0 * sin(x / 1500.0) + 130.0 * sin(x / 640.0 + 2.0); } float half_(float x) { return 560.0 + 110.0 * sin(x / 900.0 + 3.6) + 50.0 * sin(x / 370.0 + 1.0); }
    float bed(vec2 p) { float x = p.x, z = p.y, h = half_(x), u = abs(z - mid_(x)) / h, o = (u - 1.0) * h; return (u < 1.0 ? -(350.0 + 80.0 * sin(x / 830.0) + 45.0 * sin(x / 310.0 + 1.0)) * (1.0 - pow(u, 2.6)) : 58.0 * (1.0 - exp(-o / 130.0)) + 150.0 * (1.0 - exp(-o / 900.0))) + 16.0 * sin(x / 97.0 + 1.3 * sin(z / 83.0)) * sin(z / 71.0) + 7.0 * sin(x / 37.0 + z / 51.0); }`; // the same sum
  const wave = (x, z, t) => 2.6 * sin(x / 61 - t * 1.5 + z / 97) + 1.8 * sin(z / 43 + x / 150 + t * 1.1) + 1.1 * sin(x / 23 + z / 29 - t * 2.3);
  const WAVE = 'float wave(vec2 p) { return 2.6 * sin(p.x / 61.0 - time * 1.5 + p.y / 97.0) + 1.8 * sin(p.y / 43.0 + p.x / 150.0 + time * 1.1) + 1.1 * sin(p.x / 23.0 + p.y / 29.0 - time * 2.3); }';

  // ---- what stands along it. A cell is a piece of the stream from bank to bank; every fourth one or so has something built in it
  const SIGHTS = ['torii', 'lotus', 'bridge', 'lanterns'], sight = (i) => (((i % 4) + 4) % 4 === 2 ? SIGHTS[((floor(i / 4) % 4) + 5) % 4] : null), cells = new Map();
  function cell(i) {
    if (cells.has(i)) return cells.get(i); const r = random(i, 7), c = { i, x: (i + 0.5) * CELL, sight: sight(i), rocks: [], posts: [], boxes: [], tufts: [], puffs: [], pads: [], blooms: [], lamps: [] }, m = mid(c.x), at = (u, x = (i + r()) * CELL) => [x, mid(x) + u * half(x)];
    const rock = (x, z, s) => c.rocks.push({ x, y: bed(x, z) + s * 0.25, z, r: s, turn: r() * 6.28 }), post = (x, z, s, top, kind) => { const low = bed(x, z) - 20; c.posts.push({ x, z, r: s, low, top: min(0, top), kind }); if (top > 0) c.posts.push({ x, z, r: s, low: max(0, low), top, kind }); }, box = (x, y, z, a, b, e, kind, tilt = 0, bow = 0) => c.boxes.push({ x, y, z, size: [a, b, e], kind, tilt, bow }); // kinds: 0 red lacquer, 1 wood, 2 roof, 3 bark
    if (c.sight === 'torii') { for (const s of [-1, 1]) { post(c.x, m + s * 175, 23, 300, 0); for (let k = 0; k < 5; k++) { const a = k * 1.26 + r(); rock(c.x + 52 * cos(a), m + s * 175 + 52 * sin(a), 30 + 14 * r()); } } box(c.x, 312, m, 40, 30, 520, 0, 0, 26); box(c.x, 337, m, 56, 18, 580, 2, 0, 30); box(c.x, 225, m, 26, 30, 450, 0); box(c.x, 266, m, 22, 56, 44, 0); }
    if (c.sight === 'bridge') { const H = half(c.x) + 110, n = 14, y = (u) => 95 + 110 * (1 - u * u); for (let k = 0; k < n; k++) { const a = -1 + 2 * k / n, b = a + 2 / n, dy = y(b) - y(a), dz = (b - a) * H, l = hypot(dy, dz), tilt = -atan2(dy, dz), Y = (y(a) + y(b)) / 2, z = m + (a + b) / 2 * H; box(c.x, Y, z, 130, 9, l + 2, 1, tilt); for (const s of [-1, 1]) { box(c.x + s * 62, Y - 9, z, 12, 18, l + 3, 1, tilt); box(c.x + s * 60, Y + 50, z, 9, 9, l + 3, 0, tilt); box(c.x + s * 60, Y + 27, z, 5, 5, l + 2, 0, tilt); box(c.x + s * 60, y(a) + 30, m + a * H, 13, 64, 13, 0); } } for (const u of [-0.72, -0.43, -0.14, 0.14, 0.43, 0.72]) for (const s of [-1, 1]) post(c.x + s * 52, m + u * H, 11, y(u) - 12, 1); }
    if (c.sight === 'lotus') { for (let k = 0; k < 500 && c.pads.length < 34; k++) { const s = 24 + 30 * r(), x = c.x + (r() + r() - 1) * 480, z = mid(x) + (r() * 2 - 1) * 0.82 * half(x); if (c.pads.every((q) => hypot(q.x - x, q.z - z) > (s + q.r) * 1.05)) c.pads.push({ x, z, r: s, turn: r() * 6.28 }); } for (const q of c.pads.filter((_, k) => k % 3 === 0)) c.blooms.push({ x: q.x + q.r * 0.9, z: q.z + q.r * 0.5, s: 0.8 + 0.4 * r(), turn: r() * 6 }); }
    if (c.sight === 'lanterns') for (let k = 0; k < 9; k++) { const [x, z] = at((r() * 2 - 1) * 0.7, c.x + (r() - 0.5) * 900); c.lamps.push({ x, z, s: 0.85 + 0.4 * r(), turn: r() * 6 }); }
    for (let k = 0; k < 4; k++) { const s = 26 + 60 * r() ** 2, [x, z] = at((r() * 2 - 1) * 0.86); if (c.sight !== 'torii' || abs(x - c.x) > 190) { rock(x, z, s); if (r() < 0.6) rock(x + s * 1.1, z + s * (r() - 0.5), s * 0.55); } } for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const [x, z] = at(s * (0.95 + 0.07 * r())); rock(x, z, 34 + 34 * r()); } // in the water, and along its edge
    for (let k = 0; k < 20; k++) { const [x, z] = at((r() * 2 - 1) * 0.8); c.tufts.push({ x, y: bed(x, z), z, s: 0.7 + 0.9 * r(), kind: 0, turn: r() * 6 }); } for (let k = 0; k < 22; k++) { const [x, z] = at((r() < 0.5 ? -1 : 1) * (0.965 + 0.13 * r())); c.tufts.push({ x, y: bed(x, z) - 4, z, s: 0.8 + 0.5 * r(), kind: 1, turn: r() * 6 }); } // weed on the bed, reeds on the banks
    for (let k = 0; k < 5; k++) { const [x, z] = at((r() < 0.5 ? -1 : 1) * (1.4 + 1.3 * r() ** 1.5)); if (c.sight === 'bridge' && abs(x - c.x) < 200) continue; const y = bed(x, z), H = 190 + 130 * r(), red = r() < 0.6 ? 0 : 1; c.posts.push({ x, z, r: 15, low: y - 20, top: y + H, kind: 3 }); for (let n = 0; n < 8; n++) { const a = n * 2.4 + r(), d = n ? 45 + 65 * r() : 0; c.puffs.push({ x: x + d * cos(a), y: y + H + (n ? 75 * (r() - 0.35) : 65), z: z + d * sin(a), s: 62 + 34 * r(), kind: red, turn: r() * 6 }); } }
    for (let k = 0; k < 7; k++) { const [x, z] = at((r() < 0.5 ? -1 : 1) * (1.16 + 0.7 * r())), s = 30 + 30 * r(); c.puffs.push({ x, y: bed(x, z) + s * 0.3, z, s, kind: 1, turn: r() * 6 }); }
    cells.set(i, c); return c;
  }
  const around = (x, far) => { const L = []; for (let i = floor((x - far) / CELL); i <= floor((x + far) / CELL); i++) L.push(cell(i)); return L; };
  function push(p, room = R, air = false) { // out of the banks, the bed and everything solid; -> whether it met something
    let met = false; const list = around(p[0], 200); for (let pass = 0; pass < 24; pass++) { let free = true;
      for (const c of list) { for (const o of c.rocks) { const d = [p[0] - o.x, (p[1] - o.y) / 0.8, p[2] - o.z], l = hypot(...d) || 1, w = o.r + room; if (l < w - 0.01) { free = false; const k = w / l; p[0] = o.x + d[0] * k; p[1] = o.y + d[1] * k * 0.8; p[2] = o.z + d[2] * k; if (!air && p[1] > TOP) { /* not over it into the air, but round it */ p[1] = TOP; const e = (TOP - o.y) / 0.8, q = hypot(d[0], d[2]) || 1, v = Math.sqrt(max(0, w * w - e * e)) / q; p[0] = o.x + (d[0] || 1e-3) * v; p[2] = o.z + d[2] * v; } } } for (const o of c.posts) { const dx = p[0] - o.x, dz = p[2] - o.z, l = hypot(dx, dz) || 1, w = o.r + room; if (l < w - 0.01 && p[1] > o.low - room && p[1] < o.top + room) { free = false; p[0] = o.x + dx / l * w; p[2] = o.z + dz / l * w; } } }
      for (let n = 0; n < 400 && bed(p[0], p[2]) > TOP - room; n++) { p[2] += sign(mid(p[0]) - p[2]) * 3; free = false; } const low = bed(p[0], p[2]) + room; if (p[1] < low) { p[1] = low; free = false; } if (free) break; met = true; }
    return met;
  }

  const HEAD = 34, nose = (s) => [s.p[0] + sin(s.yaw) * cos(s.climb) * s.reach, s.p[1] + sin(s.climb) * s.reach, s.p[2] + cos(s.yaw) * cos(s.climb) * s.reach]; // the head needs room of its own, this far before the middle
  function ahead(s, dt) { // what the head meets turns the koi along it, never with a jerk, and holds it back
    if (s.reach < 10) return;
    const { yaw, climb, p } = s, most = 7 * dt, moved = () => hypot(...s.p.map((v, i) => v - p[i]));
    for (let n = 0; n < 6; n++) { const q = nose(s); if (!push(q, R, s.air)) break; const d = q.map((v, i) => v - s.p[i]), flat = hypot(d[0], d[2]);
      if (flat > 4) s.yaw = wrap(yaw + clamp(wrap(atan2(d[0], d[2]) - yaw), -most, most)); s.climb = clamp(atan2(d[1], flat), max(-1.3, climb - most), min(1.3, climb + most)); const e = nose(s); s.p = s.p.map((v, i) => v + q[i] - e[i]); if (!s.air) s.p[1] = min(s.p[1], TOP); push(s.p, R, s.air); }
    if (moved() > 700 * dt) { Object.assign(s, { p, yaw, climb }); s.reach *= 0.6; } // no room for it here: rather a head in the weed than a jump
  }

  // ---- swimming. want: the way to go (yaw, climb) and how fast, 0..1, set by the page. Fast and steep at the surface it leaps
  const start = (x, y, z, yaw) => ({ p: [x, y, z], yaw, climb: 0, v: 0, vy: 0, air: false, bank: 0, landed: 0, left: 0, want: null, loose: 0, reach: HEAD, jam: 0, flee: 0, tries: 0, mark: [x, y, z] });
  function steer(f, dt) {
    const s = f.swim, near = (k) => 1 - exp(-k * dt), w = s.flee > 0 ? { yaw: atan2(160 * (s.tries % 2 ? -1 : 1), mid(s.p[0]) - s.p[2]), climb: -0.1, go: 0.7 } : s.want && !f.action ? s.want : { yaw: s.yaw, climb: 0, go: 0 }; s.landed = s.left = 0; let turned = 0;
    if (s.air) { s.vy -= 620 * dt; s.p[1] += s.vy * dt; s.climb = atan2(s.vy, max(140, s.v)); if (s.p[1] < TOP - 4 && s.vy < 0) { s.air = false; s.landed = min(1.4, -s.vy / 240); s.climb *= 0.7; } }
    else {
      const off = w.go > 0 ? wrap(w.yaw - s.yaw) : 0; turned = clamp(off * near(4.5), -3.4 * dt, 3.4 * dt); s.yaw = wrap(s.yaw + turned); s.climb += (w.climb * min(1, w.go * 3) - s.climb) * near(4); s.v += (w.go * 470 * max(0.35, cos(off)) - s.v) * near(w.go * 470 > s.v ? 2.2 : 1.8);
      s.p[1] += sin(s.climb) * s.v * dt; if (s.p[1] > TOP) { const up = sin(s.climb) * s.v; if (up > 185) { s.air = true; s.vy = up * 1.45; s.left = 1; } else { s.p[1] = TOP; s.climb *= exp(-6 * dt); } }
    }
    const c = s.air ? 1 : cos(s.climb), was = s.p.slice(); s.p[0] += sin(s.yaw) * c * s.v * dt; s.p[2] += cos(s.yaw) * c * s.v * dt; const aimed = s.p.slice(); if (push(s.p, R, s.air) && s.v > 20) { const back = hypot(...aimed.map((q, i) => q - s.p[i])); s.v *= 1 - min(0.5, back / (s.v * dt + 1) * 0.3); const a = s.p[0] - was[0], b = s.p[2] - was[2]; if (hypot(a, b) > 0.4) s.yaw = wrap(s.yaw + clamp(wrap(atan2(a, b) - s.yaw), -1.2, 1.2) * near(5)); } // it turns along what it meets
    ahead(s, dt); /* wedged, which is to want to go and get nowhere for a while: it draws its head in and makes for the open water, each time by another way */ s.flee -= dt; if (s.flee > 0) s.reach = 0; else s.reach = min(HEAD, s.reach + 40 * dt); if ((s.jam += dt) > 0.4) { if (w.go > 0.05 && !s.air && hypot(...s.p.map((v, i) => v - s.mark[i])) < 16 * w.go) { s.flee = 0.7; s.reach = 0; s.tries++; } s.jam = 0; s.mark = s.p.slice(); } if (!s.air) s.p[1] = min(s.p[1], TOP); s.bank += (clamp(-turned / (dt || 1) * 0.22, -0.6, 0.6) - s.bank) * near(5); s.loose += (clamp(-turned / (dt || 1) * 0.3, -1.3, 1.3) - s.loose) * near(8); f.yaw = s.yaw; f.x = s.p[0]; f.y = s.p[2]; return { v: s.v, turn: turned };
  }
  const lean = (f, p) => ({ ...p, bend: p.bend + f.swim.loose, roll: p.roll + f.swim.bank, pitch: p.pitch + f.swim.climb });

  const api = { CELL, R, TOP, BED, WAVE, random, mid, half, bed, wave, cell, around, push, nose, start, steer, lean };
  if (typeof module !== 'undefined') module.exports = api; else g.Stream = api;
})(typeof window !== 'undefined' ? window : globalThis);
