/* The forest without an end, the same every time: trees in cells of a grid, vines from each to its neighbours, and how the gibbon gets about on them. The rules of ../../pixi/swing.js, in space: it hangs by one hand, swings, lets go and catches the next vine. No drawing and no DOM: test.js reads it too. y is up, the ground is y = 0. */
(function (g) {
  'use strict';
  const { floor, sin, cos, abs, min, max, hypot, exp, atan2, acos, PI, imul } = Math, clamp = (v, a, b) => min(b, max(a, v)), TAU = PI * 2;
  const CELL = 820, ARM = 84, REACH = 300, LEAP = 560, TOP = 1000, K = 1.3; // ARM: body to hand; REACH: how far it goes in one swing, LEAP: where nothing nearer helps
  const random = (i, j, n = 0) => { let s = imul(i, 374761393) ^ imul(j, 668265263) ^ imul(n + 11, 2246822519); return () => { s = (s + 0x6d2b79f5) | 0; let t = imul(s ^ (s >>> 15), 1 | s); t = (t + imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }, mod = (a, n) => ((a % n) + n) % n;

  // a vine between two trees, or one that hangs free from another vine. It gives where it is held: bend, at `held` of its length
  class Vine {
    constructor(a, b, sag, from = null) { Object.assign(this, { a, b, sag, from, loose: !!from, held: 0.5, bend: [0, 0, 0], v: [0, 0, 0], load: null }); const n = Math.ceil(hypot(...a.map((v, i) => v - b[i])) / 34); this.holds = Array.from({ length: n - 1 }, (_, i) => { const s = (i + 1) / n; return { v: this, s, at: this.at(s) }; }).filter((h) => h.at[1] > 200); }
    at(s) { const u = this.held, k = this.loose ? min(1, s / u) : min(s / u, (1 - s) / (1 - u)); return [0, 1, 2].map((i) => this.a[i] + (this.b[i] - this.a[i]) * s + this.bend[i] * k - (i === 1 ? this.sag * 4 * s * (1 - s) : 0)); }
    grab(s) { const p = this.at(s); this.held = s; const q = this.at(s); this.bend = this.bend.map((v, i) => v + p[i] - q[i]); } // the hold does not jump under the hand
    update(dt) { if (this.still) { if (!this.from) return; } else for (const i of [0, 1, 2]) { this.v[i] += (((this.load ? this.load[i] : 0) - this.bend[i]) * 170 - this.v[i] * 9) * dt; this.bend[i] += this.v[i] * dt; } if (this.from) { const p = this.from[0].at(this.from[1]); this.b = this.b.map((v, i) => v + p[i] - this.a[i]); this.a = p; } } // what hangs from a vine goes with it
    get still() { return !this.load && hypot(...this.bend) + hypot(...this.v) < 0.05; }
  }

  // the old gate, of blocks that stand still: [from, to, low, high, half its depth], measured on its picture in ../../pixi/jungle-art.js. One can swing through under its arch
  const GATE = [[-85, -49, 0, 267, 40], [72, 112, 0, 267, 40], [-49, 72, 202, 267, 40], [-100, 128, 267, 277, 50], [-125, 148, 277, 302, 62], [-88, 108, 302, 317, 50], [-58, 75, 317, 342, 34], [-74, 90, 342, 357, 46], [-145, -85, 0, 179, 34], [-140, -85, 179, 235, 26], [-198, -145, 0, 112, 30], [-215, -198, 0, 52, 24], [112, 172, 0, 157, 34], [112, 160, 157, 245, 26], [172, 205, 0, 147, 30], [205, 238, 0, 77, 24], [-175, -75, 0, 47, 52], [103, 198, 0, 47, 52]];
  const gates = new Map(), gate = (i, j) => once(gates, i, j, () => { const r = random(i, j, 3); if (r() > 0.16) return [null]; for (let k = 0; k < 12; k++) { const o = { x: (i + r()) * CELL, z: (j + r()) * CELL, turn: r() * TAU }; let free = true; for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) { const t = tree(a, b); if (hypot(t.x - o.x, t.z - o.z) < 265 + t.r) free = false; } if (free) return [o]; } return [null]; })[0];
  const inGate = (o, x, z) => { const c = cos(o.turn), s = sin(o.turn), dx = x - o.x, dz = z - o.z; return [dx * c - dz * s, dx * s + dz * c]; }, hit = (o, x, y, z, room, tall = room) => { if (hypot(x - o.x, z - o.z) > 300) return null; const [u, w] = inGate(o, x, z); return GATE.find(([a, b, lo, hi, h]) => u > a - room && u < b + room && y > lo - tall && y < hi + tall && abs(w) < h + room); };
  const clumps = new Map(), clump = (i, j) => once(clumps, i, j, () => { const r = random(i, j, 13); if (r() > 0.3 || gate(i, j)) return [null]; for (let k = 0; k < 12; k++) { const o = { x: (i + r()) * CELL, z: (j + r()) * CELL, r: 72, top: 470, seed: r() * TAU, size: 0.9 + 0.25 * r() }; let free = true; for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) { const t = tree(a, b), g = gate(a, b); if (hypot(t.x - o.x, t.z - o.z) < 170 + t.r || g && hypot(g.x - o.x, g.z - o.z) < 360) free = false; } if (free) return [o]; } return [null]; })[0]; // bamboo
  const near = (o, x, y, z, room) => y < o.top && hypot(x - o.x, z - o.z) < o.r + room;
  const trees = new Map(), cells = new Map(), once = (map, i, j, make) => { const k = `${i},${j}`; let c = map.get(k); if (!c) map.set(k, c = make(i, j)); return c; };
  const tree = (i, j) => once(trees, i, j, () => { const r = random(i, j), rock = mod(i, 6) === 2 && mod(j, 6) === 4, k = 0.9 + 0.5 * r(); return { i, j, rock, k, x: (i + 0.5 + (r() - 0.5) * 0.5) * CELL, z: (j + 0.5 + (r() - 0.5) * 0.5) * CELL, r: rock ? 165 : 47 * k, top: rock ? TOP : TOP + 60 + 380 * r(), seed: r() * 90 }; }); // a rock with water running down it stands in some places
  const cell = (i, j) => once(cells, i, j, () => { // a tree and the vines that go from it to the right and to the front
    const t = tree(i, j), r = random(i, j, 5), vines = [], old = [], stalks = []; for (let b = j - 1; b <= j + 1; b++) for (let a = i - 1; a <= i + 1; a++) { const o = gate(a, b), q = clump(a, b); if (o) old.push(o); if (q) stalks.push(q); } const through = (v) => old.some((o) => { for (let s = 0; s <= 1; s += 0.03) if (hit(o, ...v.at(s), 12)) return true; }) || stalks.some((o) => { for (let s = 0; s <= 1; s += 0.03) if (near(o, ...v.at(s), 20)) return true; }); for (const o of [tree(i + 1, j), tree(i, j + 1)]) { const dx = o.x - t.x, dz = o.z - t.z, d = hypot(dx, dz), end = (q, s, y) => [q.x + s * dx / d * q.r * 0.9, y, q.z + s * dz / d * q.r * 0.9];
      for (let y = 210 + 120 * r(); y < TOP; y += 190 + 80 * r()) { if (r() < 0.14) continue; const v = new Vine(end(t, 1, y + (r() - 0.5) * 110), end(o, -1, y + (r() - 0.5) * 110), 80 + 90 * r()); if (through(v)) continue; vines.push(v); if (r() < 0.6) { const s = 0.25 + 0.5 * r(), p = v.at(s), low = max(90, p[1] - 90 - 90 * r()); const h = new Vine(p, [p[0], low, p[2]], 0, [v, s]); if (p[1] - low > 60 && !through(h)) vines.push(h); } } }
    return { tree: t, gate: gate(i, j), clump: clump(i, j), vines };
  });
  function around(x, z, far) { const out = [], n = Math.ceil(far / CELL) + 1, I = floor(x / CELL), J = floor(z / CELL); for (let j = J - n; j <= J + n; j++) for (let i = I - n; i <= I + n; i++) { const c = cell(i, j); if (hypot(c.tree.x - x, c.tree.z - z) < far) out.push(c); } return out; }
  // does the straight way from a to b lead through a tree? A little room is left for its shoulders
  function blocked(a, b, list, room = 30) { for (const { clump: o } of list) if (o && hypot(o.x - a[0], o.z - a[2]) < 700) for (let s = 0.06; s <= 1; s += 0.06) if (near(o, a[0] + (b[0] - a[0]) * s, a[1] - ARM - 50 + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s, room)) return true; for (const { gate: o } of list) if (o && hypot(o.x - a[0], o.z - a[2]) < 900) for (let s = 0.08; s <= 1; s += 0.08) if (hit(o, a[0] + (b[0] - a[0]) * s, a[1] - ARM + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s, room, 46)) return true; const dx = b[0] - a[0], dz = b[2] - a[2], l = dx * dx + dz * dz || 1; return list.some(({ tree: t }) => { const u = clamp(((t.x - a[0]) * dx + (t.z - a[2]) * dz) / l, 0, 1); return hypot(a[0] + dx * u - t.x, a[2] + dz * u - t.z) < t.r + room; }); }
  function push(p, list, room = 26) { for (const t of list.flatMap((c) => (c.clump ? [c.tree, c.clump] : [c.tree]))) { const dx = p[0] - t.x, dz = p[2] - t.z, d = hypot(dx, dz) || 1, R = t.r + room; if (d < R && p[1] < t.top) { p[0] = t.x + dx / d * R; p[2] = t.z + dz / d * R; } } for (const { gate: o } of list) { const b = o && hit(o, ...p, 20, 30); if (b) { const [u, w] = inGate(o, p[0], p[2]), W = (b[4] + 20) * (w < 0 ? -1 : 1), c = cos(o.turn), s = sin(o.turn); p[0] = o.x + u * c + W * s; p[2] = o.z + W * c - u * s; } } return p; }

  class Swing {
    constructor(x, y, z) {
      this.near(x, z); const hold = this.holds.reduce((a, b) => (hypot(a.at[0] - x, a.at[1] - ARM - y, a.at[2] - z) < hypot(b.at[0] - x, b.at[1] - ARM - y, b.at[2] - z) ? a : b)); hold.v.grab(hold.s);
      Object.assign(this, { hold, q: [0.2, 0], w: [0, 0], hand: 0, fly: null, v: [0, 0, 0], turn: 0, tilt: 0, caught: null, going: false, mixed: 0, feet: [[13, 37], [-9, 42]] }); this.p = this.hang(this.pin, this.q); this.hands = [this.pin, this.out(20, -20)]; // q: how far it has swung to x and to z; turn: the way it faces
    }
    get pin() { return this.hold.v.at(this.hold.s); }
    get flying() { return !!this.fly; }
    near(x, z) { if (this.here && hypot(x - this.here[0], z - this.here[1]) < 160) return; this.here = [x, z]; this.list = around(x, z, 1500); this.holds = this.list.flatMap((c) => c.vines.flatMap((v) => v.holds)).filter((h) => !this.list.some(({ tree: t }) => hypot(t.x - h.at[0], t.z - h.at[2]) < t.r + 42) && !this.list.some(({ gate: o }) => o && hit(o, h.at[0], h.at[1] - ARM, h.at[2], 40, 50)) && !this.list.some(({ clump: o }) => o && near(o, h.at[0], h.at[1] - ARM - 50, h.at[2], 42))); }
    hang(a, q) { const r = hypot(...q) || 1e-6, s = ARM * sin(r) / r; return [a[0] + q[0] * s, a[1] - ARM * cos(r), a[2] + q[1] * s]; }
    out(x, y) { return [this.p[0] + sin(this.turn) * x, this.p[1] + y, this.p[2] + cos(this.turn) * x]; } // a point before it
    next(goal) { // the hold that brings it nearest to T, by a swing of a good length
      const A = this.hold.at /* unbent, or two vines that give under it would each seem the better one, for ever */, off = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), d0 = off(A, goal.at), T = goal.at; if (d0 < 30) return null; const stride = clamp(d0 * 0.45, 60, 270);
      if (goal !== this.last) { this.last = goal; this.been = new Set(); } this.been.add(this.hold); // where nothing leads nearer it goes round, and not back to where it has been
      for (const [far, back] of [[REACH, -16], [LEAP, -16], [LEAP, 400]]) { let best = null, least = Infinity; for (const h of this.holds) { const d = off(h.at, A); if (d < 24 || d > far) continue; const left = off(h.at, T); if (left > d0 + back || back > 0 && this.been.has(h)) continue; const cost = left + 0.5 * abs(d - stride); if (cost < least && !blocked(A, h.at, this.list)) { least = cost; best = h; } } if (best) return best; }
      return null;
    }
    update(dt, T) { // T: the hold it is to go to, or null
      const was = this.p; this.near(was[0], was[2]); this.caught = null; const f = this.fly;
      if (f) {
        f.u = min(1, f.u + dt / f.T); const u = f.u, u2 = u * u, u3 = u2 * u, p1 = this.hang(f.to.v.at(f.to.s), f.q); this.p = push([0, 1, 2].map((i) => (2 * u3 - 3 * u2 + 1) * f.p[i] + (u3 - 2 * u2 + u) * f.T * f.v0[i] + (3 * u2 - 2 * u3) * p1[i] + (u3 - u2) * f.T * f.v1[i]), this.list);
        if (u >= 1) { this.hold = f.to; this.hand ^= 1; this.q = f.q; this.w = f.w; this.fly = null; const v = this.hold.v; v.grab(this.hold.s); v.v[1] -= 170; v.v[0] += f.v1[0] * 0.1; v.v[2] += f.v1[2] * 0.1; this.caught = v; this.p = this.hang(this.pin, this.q); }
      } else {
        const to = T ? this.next(T) : null, A = this.pin, { q, w } = this; let left = null; this.going = !!to;
        if (to) { const dx = to.at[0] - A[0], dz = to.at[2] - A[2], d = hypot(dx, dz), u = d > 1 ? [dx / d, dz / d] : [1, 0], pace = clamp(hypot(T.at[0] - A[0], T.at[1] - A[1], T.at[2] - A[2]) * 2.2, 400, 1100), swing = d > 45, k = 1 - exp(-16 * dt); if (swing) for (const i of [0, 1]) w[i] += (u[i] * max(5.5, pace / ARM) - w[i]) * k; if (!swing || q[0] * u[0] + q[1] * u[1] > 0.55) left = { to, u, pace, swing }; }
        else for (const i of [0, 1]) w[i] += (-20 * sin(q[i]) - 2.2 * w[i]) * dt;
        for (const i of [0, 1]) q[i] += w[i] * dt; const r = hypot(...q); if (r > 1.4) { q[0] *= 1.4 / r; q[1] *= 1.4 / r; } this.p = push(this.hang(A, q), this.list, 20);
        this.hold.v.load = this.hold.v.loose ? [26 * sin(q[0]), -3, 26 * sin(q[1])] : [14 * sin(q[0]), -15 - min(12, hypot(...w)), 14 * sin(q[1])];
        if (left) { // lets go
          const { to: h, u, pace, swing } = left, a = swing ? 0.6 : 0, om = swing ? pace / ARM : 0, q1 = [-u[0] * a, -u[1] * a], p1 = this.hang(h.at, q1), T1 = max(0.15, hypot(...p1.map((v, i) => v - this.p[i])) / pace), c = cos(r), along = (q[0] * w[0] + q[1] * w[1]) / (r || 1);
          this.fly = { u: 0, T: T1, to: h, p: this.p, v0: [w[0] * c * ARM, sin(r) * along * ARM, w[1] * c * ARM], v1: [u[0] * cos(a) * om * ARM, -sin(a) * om * ARM, u[1] * cos(a) * om * ARM], q: q1, w: [u[0] * om, u[1] * om], from: A }; this.hold.v.load = null;
        }
      }
      const P = this.p, move = P.map((v, i) => v - was[i]); this.v = move.map((v) => v / dt); const [vx, vy, vz] = this.v, go = hypot(vx, vz), far = T ? [T.at[0] - P[0], T.at[2] - P[2]] : [0, 0], face = go > 90 ? [vx, vz] : this.going ? far : null; if (face) { const d = mod(atan2(face[0], face[1]) - this.turn + PI, TAU) - PI; this.turn += d * (1 - exp(-9 * dt)); }
      // the hands: one holds, or the old one still trails while the other goes out to the next vine
      const ease = (h, to, rate) => { const k = 1 - exp(-rate * dt); for (const i of [0, 1, 2]) h[i] += move[i] + (to[i] - h[i] - move[i]) * k; }, free = this.hands[this.hand ^ 1], held = this.hands[this.hand], F = this.fly;
      if (F) { const a = F.to.v.at(F.to.s), k = min(1, F.u * 1.5) ** 2; for (const i of [0, 1, 2]) { free[i] += move[i]; free[i] += (a[i] - free[i]) * k; } if (hypot(...F.from.map((v, i) => v - P[i])) < ARM * 1.08) this.hands[this.hand] = F.from.slice(); else ease(held, this.out(-34, -14), 12); } else { this.hands[this.hand] = this.pin; ease(free, this.going ? this.out(44, 10) : this.out(-34, -30), 9); }
      const ahead = vx * sin(this.turn) + vz * cos(this.turn), back = clamp(-ahead * 0.022, -20, 20), up = clamp(vy * 0.012, -10, 8), soft = 1 - exp(-12 * dt); this.feet.forEach((o, i) => { o[0] += ((i ? -9 : 13) + back - o[0]) * soft; o[1] += ((i ? 42 : 36) + up - abs(back) * 0.25 - o[1]) * soft; }); // they lag behind
      const A = F ? F.to.v.at(F.to.s) : this.pin, over = (P[0] - A[0]) * sin(this.turn) + (P[2] - A[2]) * cos(this.turn), lean = F ? clamp(atan2(over, 90) * 0.5, -0.6, 0.6) : 0.25 - atan2(over, ARM); this.tilt += (lean - this.tilt) * (1 - exp(-14 * dt));
    }
  }
  // what ../../follow.js asks of an animal with its own way of going: where it goes, and its pose with one hand on the vine whatever else it does
  const steer = (f, dt) => { const s = f.swing; s.update(dt, f.action ? null : f.goal); f.yaw = PI / 2; return { v: s.fly || s.going ? hypot(...s.v) / K : 0, turn: 0 }; };
  function lean(f, p) {
    const s = f.swing, own = f.action || f.resting || f.loading; s.mixed += ((own ? 1 : 0) - s.mixed) * 0.18; const m = s.mixed, c = cos(s.turn), n = sin(s.turn), x = p.x * m, y = p.y * m, mix = (a, b) => a + (b - a) * m, H = s.hands.map((h) => { const d = h.map((v, i) => v - s.p[i]); return [(d[0] * n + d[2] * c) / K - x, -d[1] / K - y, (d[2] * n - d[0] * c) / K]; }), i = s.hand ^ 1;
    H[i] = [mix(H[i][0], p.hx1), mix(H[i][1], p.hy1), mix(H[i][2], 11 * (i ? -1 : 1) * -1)]; const F = [[p.fx0, p.fy0], [p.fx1, p.fy1]].map(([a, b], j) => [mix(s.feet[j][0], a), mix(s.feet[j][1], b)]);
    return { ...p, x, y, vine: 0, abs: 1, tilt: s.tilt + (p.tilt - 0.25) * m, hx0: H[0][0], hy0: H[0][1], hz0: H[0][2], hx1: H[1][0], hy1: H[1][1], hz1: H[1][2], fx0: F[0][0], fy0: F[0][1], fx1: F[1][0], fy1: F[1][1] };
  }

  // ---- its joints, from a pose of ../../gibbon.js, which has them in the plane of a picture: that plane stands along the way it faces. O: the middle of its body; hold: which hand is on a vine, or -1
  const UPPER = 27, LOWER = 29, THIGH = 17, SHIN = 19;
  function joints(p, at, face, hold, S) { // S: sticker(8)
    const way = sin(p.yaw) >= -1e-9 ? 1 : -1, c = cos(p.tilt), s = sin(p.tilt), tip = ([a, b, d]) => [a * c + b * s, b * c - a * s, d], hx = sin(face), hz = cos(face), turned = ([a, b, d]) => [a * hx - d * hz, b, a * hz + d * hx], O = [p.x * K, -p.y * K, 0], B = S.basis(p.yaw, 0, 0), Bh = S.basis(p.yaw + p.look, p.nod, 0), from = (v) => tip(S.turn(B, v)).map((q, i) => O[i] + q * K), world = (v) => turned(v).map((q, i) => q + at[i]);
    const limb = (a, b, u, l, side) => { let d = b.map((v, i) => v - a[i]); const r = hypot(...d) || 1, R = clamp(r, 8 * K, (u + l - 0.5) * K); d = d.map((v) => v / r); const f = hypot(d[0], d[1]) || 1, n = [d[1] / f, -d[0] / f, 0], e = side * acos(clamp((u * u * K * K + R * R - l * l * K * K) / (2 * u * K * R), -1, 1)); return [a, a.map((v, i) => v + u * K * (d[i] * cos(e) + n[i] * sin(e))), a.map((v, i) => v + d[i] * R)].map(world); };
    const arms = [0, 1].map((i) => limb(from([i ? -9 : 9, 12, 0]), [O[0] + p[`hx${i}`] * K, O[1] - p[`hy${i}`] * K - (hold === i ? 5 : 0), (p[`hz${i}`] || 0) * K], UPPER, LOWER, 1)), legs = [0, 1].map((i) => { const a = from([i ? -6.5 : 6.5, -13, 0]); return limb(a, [O[0] + p[`fx${i}`] * K, O[1] - p[`fy${i}`] * K, a[2] * 1.3], THIGH, SHIN, -1); });
    return { O: world(O), B: B.map(tip).map(turned), Bh: Bh.map(tip).map(turned), head: world(from([0, 24, 15])), arms, legs, way, turned };
  }
  const api = { CELL, ARM, TOP, K, GATE, hit, inGate, random, mod, tree, cell, around, blocked, push, Vine, Swing, steer, lean, joints }; if (typeof module !== 'undefined') module.exports = api; else g.Forest = api;
})(typeof window !== 'undefined' ? window : globalThis);
