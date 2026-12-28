/* What the koi becomes: a golden dragon in watercolour, built in space and seen from the height the other animals are seen from.
   x to the right, y up, z towards you; the ground is y = 0. Its body is a chain that follows the head and never bends sharper than it could.
   new Dragon(x, y, yaw)  move(x, y, yaw, dt)  draw(ctx, t): around the place of its head on the ground, which is at 0, 0 */
(function (g) {
  'use strict';
  const { sin, cos, PI, min, max, hypot, atan2, sqrt, abs, floor } = Math, TAU = PI * 2, SE = sin(48 / 180 * PI), CE = cos(48 / 180 * PI);
  const N = 76, STEP = 8.4, BEND = 0.15, HIGH = 78, V = [0, SE, CE], SUN = [-0.5, 0.79, 0.36]; // links, their length, the most one turns from the next (radians), how high it flies
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const flat = (p) => [p[0], p[2] * SE - p[1] * CE], clamp = (v, a = 0, b = 1) => min(b, max(a, v)), wrap = (a) => atan2(sin(a), cos(a)), curve = (a, b, c, t) => add(add([0, 0, 0], a, (1 - t) ** 2), add([b[0] * 2 * t * (1 - t), b[1] * 2 * t * (1 - t), b[2] * 2 * t * (1 - t)], c, t * t));
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), ramp = (...list) => { const c = list.map(hex), n = 24, out = Array.from({ length: n + 1 }, (_, i) => { const u = i / n * (c.length - 1), k = min(c.length - 2, floor(u)); return `rgb(${c[k].map((v, j) => Math.round(v + (c[k + 1][j] - v) * (u - k)))})`; }); return (v) => out[Math.round(clamp(v) * n)]; };
  const GOLD = ramp('#7d6699', '#ac7486', '#dca066', '#efd08e', '#fff3d6'), CREAM = ramp('#8d8cb4', '#c9bccb', '#f0e4d0', '#fffcf0'), HORN = ramp('#94869e', '#dcc8b4', '#fff8ea'), INK = '#a3604e', FIRE = ['#b9464a', '#d75c44', '#ea8463', '#f7b794']; // the shadows are violet, as on the stones; no black line, only pigment at the edge
  const POOLS = Array.from({ length: 96 }, (_, i) => { const r = (k) => { const v = sin(i * 91.7 + k * 217.3) * 43758.5453; return v - floor(v); }, cool = r(1) < 0.45; return { i: floor(i / 96 * (N - 4)), a: cool ? (r(2) < 0.5 ? -1 : 1) * (0.8 + r(3)) : 2 * (r(3) - 0.5), w: 0.36 + 0.5 * r(4), l: 2 + 3.2 * r(5), s: 9 * r(6), col: (cool ? ['#9a6aa2', '#c46f62', '#7f78b4'] : ['#fffaea', '#fdeebf', '#ee9f5c'])[floor(3 * r(7))], al: cool ? 0.46 : 0.62 }; }); // pools of paint, which stay where they are on its skin
  const lit = (n) => 0.3 + 0.54 * dot(n, SUN) + 0.08 * dot(n, V);

  const poly = (c, pts, close = true) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); if (close) c.closePath(); };
  function strand(c, a, b, d, w, col, tip = col, rim = INK) { // a lock of hair or a flame: from a past b to d
    const L = [], R = [], M = []; for (let i = 0; i <= 12; i++) { const t = i / 12, p = flat(curve(a, b, d, t)), q = flat(curve(a, b, d, min(1, t + 0.02))), r = flat(curve(a, b, d, max(0, t - 0.02))), l = hypot(q[0] - r[0], q[1] - r[1]) || 1, k = w * (1 - t) ** 0.8 * (0.62 + 0.9 * t), nx = -(q[1] - r[1]) / l, ny = (q[0] - r[0]) / l; L.push([p[0] + nx * k, p[1] + ny * k]); R.push([p[0] - nx * k, p[1] - ny * k]); M.push([p[0] - nx * k * 0.25, p[1] - ny * k * 0.25, nx * k * 0.42, ny * k * 0.42]); }
    poly(c, [...L, ...R.reverse()]); if (rim) { c.strokeStyle = rim; c.lineWidth = 0.9; c.stroke(); } c.fillStyle = col; c.fill(); if (tip !== col) { poly(c, [...M.map(([x, y, u, v]) => [x + u, y + v]), ...M.reverse().map(([x, y, u, v]) => [x - u, y - v])]); c.fillStyle = tip; c.fill(); }
  }
  function limb(c, pts, radii, tone, rim = 0.6) { // a tapering round thing through the points
    const P = [], n = 7; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) { const t = k / n, a = pts[max(0, i - 1)], b = pts[i], d = pts[i + 1], e = pts[min(pts.length - 1, i + 2)], q = [0, 1, 2].map((j) => 0.5 * (2 * b[j] + (d[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * d[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * d[j] + e[j]) * t ** 3)); P.push([...flat(q), radii[i] + (radii[i + 1] - radii[i]) * t]); } P.push([...flat(pts[pts.length - 1]), radii[radii.length - 1]]);
    for (const [grow, dx, dy, v] of [[rim, 0, 0, -1], [0, 0, 0, 0.42], [-0.3, -0.14, -0.2, 0.66], [-0.62, -0.26, -0.34, 0.92]]) { c.fillStyle = v < 0 ? INK : tone(v); const L = [], R = []; P.forEach(([x, y, r], i) => { const a = P[max(0, i - 1)], b = P[min(P.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, q = grow > 0 ? r + grow : r * (1 + grow), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; x += dx * r; y += dy * r; L.push([x + nx * q, y + ny * q]); R.push([x - nx * q, y - ny * q]); if (i === 0 || i === P.length - 1) { c.beginPath(); c.arc(x, y, max(0.1, q), 0, TAU); c.fill(); } }); poly(c, [...L, ...R.reverse()]); c.fill(); }
  }
  // a skin over rings; ring: { p, up, lat, w, h }. belly: the angle from the top where the pale side begins
  const on = (r, a, k = 1) => add(add(r.p, r.up, r.h * k * cos(a)), r.lat, r.w * k * sin(a)), out = (r, a) => nrm(add([r.up[0] * cos(a) / r.h, r.up[1] * cos(a) / r.h, r.up[2] * cos(a) / r.h], r.lat, sin(a) / r.w));
  function hide(c, rings, belly, bands = 18) {
    const m = rings[rings.length >> 1]; for (let k = 0; k < bands; k++) { const a = (k + 0.5) / bands * TAU - PI, n = out(m, a); if (dot(n, V) < -0.25) continue; const a0 = a - PI / bands, a1 = a + PI / bands, col = (abs(a) > belly ? CREAM : GOLD)(lit(n)); poly(c, [...rings.map((r) => flat(on(r, a0))), ...rings.map((r) => flat(on(r, a1))).reverse()]); c.fillStyle = c.strokeStyle = col; c.lineWidth = 0.9; c.fill(); c.stroke(); }
  }

  class Dragon {
    constructor(x, y, yaw) { this.yaw = yaw; this.x = x; this.z = y / SE; this.links = Array.from({ length: N + 1 }, (_, i) => [x - sin(yaw) * STEP * i, y / SE - cos(yaw) * STEP * i]); }
    move(x, y, yaw, dt) {
      this.x = x; this.z = y / SE; this.yaw = wrap(this.yaw + clamp(wrap(yaw - this.yaw), -4.2 * dt, 4.2 * dt)); const L = this.links; L[0] = [this.x, this.z]; let a = this.yaw;
      for (let i = 1; i <= N; i++) { const p = L[i - 1], q = L[i], way = atan2(p[0] - q[0], p[1] - q[1]); a += clamp(wrap(way - a), -BEND, BEND); L[i] = [p[0] - sin(a) * STEP, p[1] - cos(a) * STEP]; }
    }
    draw(c, t, size = 1) {
      const way = (i) => { const a = this.links[max(0, i - 1)], b = this.links[min(N, i + 1)]; return nrm([a[0] - b[0], 0, a[1] - b[1]]); };
      const mid = this.links.map(([x, z], i) => { const u = i / N, f = way(i), s = 15 * min(1, i / 14) * sin(t * 3.1 - i * 0.21); return [x - this.x + f[2] * s, HIGH + 30 * max(0, 1 - i / 13) ** 1.5 + 13 * min(1, i / 12) * sin(t * 2.3 - i * 0.17) - 20 * u, z - this.z - f[0] * s]; });
      const wide = (u) => (u < 0.38 ? 11 + 6.5 * sin(u / 0.38 * PI / 2) : 17.5 * (1 - ((u - 0.38) / 0.62) ** 1.7) + 1.5), rings = mid.map((p, i) => { const f = nrm(add(mid[max(0, i - 1)], mid[min(N, i + 1)], -1)), lat = nrm(cross([0, 1, 0], f)), up = cross(f, lat), r = wide(i / N); return { p, f, lat, up, w: r, h: r }; });
      c.save(); c.scale(size, size); c.lineJoin = c.lineCap = 'round';
      for (const [k, al] of [[1.5, 0.07], [1.15, 0.08], [0.8, 0.09]]) { const L = [], R = []; mid.forEach((p, i) => { const f = rings[i].f, l = hypot(f[0], f[2] * SE) || 1, r = (wide(i / N) + 9 * max(0, 1 - abs(i - 4) / 4)) * k * min(1, 0.3 + i / 4) + 2, x = p[0] + p[1] * 0.3, y = p[2] * SE; L.push([x - f[2] * SE / l * r, y + f[0] / l * r * 0.8]); R.push([x + f[2] * SE / l * r, y - f[0] / l * r * 0.8]); }); c.fillStyle = `rgba(20,24,70,${al})`; poly(c, [...L, ...R.reverse()]); c.fill(); }

      const e = rings[N], n = (i, k) => sin(t * 4 + i * 1.9 + k); // the tail ends in flames
      for (let i = 0; i < 9; i++) { const s = (i - 4) / 4, b = add(add(e.p, e.f, -26), e.lat, 15 * s), d = add(add(add(e.p, e.f, -58 + 24 * abs(s)), e.lat, 25 * s + 7 * n(i, 0)), e.up, 8 * n(i, 1)); strand(c, add(e.p, e.f, 10), b, d, 6, FIRE[[0, 1, 2, 1, 2, 1, 2, 1, 0][i]], FIRE[3]); }
      const legs = [[17, 0], [47, 1.7]], beside = (i, s) => dot(rings[i].lat, V) * s > 0.3; // seen from the side, one leg lies over the body; all others come out from under it
      for (const [i, at] of legs) for (const s of [1, -1]) if (!beside(i, s)) this.leg(c, rings[i], s, t, at);
      const top = (r) => atan2(dot(r.lat, V), dot(r.up, V)), side = (r, k) => flat(on(r, top(r) + k * PI / 2)), arch = (r, d) => Array.from({ length: 9 }, (_, k) => flat(add(on(r, top(r) + (k / 8 - 0.5) * PI), r.f, d)));
      const pools = []; for (const q of POOLS) { const m0 = min(N - 1, q.i + 2); if (dot(out(rings[m0], q.a), V) < 0) continue; pools.push({ ...q, m0, P: Array.from({ length: 13 }, (_, k) => { const v = k / 13 * TAU, m = 1 + 0.2 * sin(3 * v + q.s) + 0.1 * sin(5 * v + 2 * q.s), at = clamp(m0 + q.l * m * cos(v), 0, N), i = min(N - 1, floor(at)), A = q.a + q.w * m * sin(v), p = on(rings[i], A); return flat(add(p, add(on(rings[i + 1], A), p, -1), at - i)); }) }); }
      for (let a = N - 3; a >= 0; a -= 3) { // from the tail on, so that the front lies over the back
        const part = rings.slice(a, a + 5), near = part.map((r) => { const f = flat(r.f), l = hypot(...f) || 1, p = flat(r.p); return [p, [-f[1] / l * r.w, f[0] / l * r.w]]; }), leg = legs.find(([i]) => i >= a && i < a + 3);
        c.strokeStyle = INK; c.lineWidth = 1.5; for (const s of [1, -1]) { poly(c, near.map(([p, d]) => [p[0] + d[0] * s, p[1] + d[1] * s]), false); c.stroke(); }
        hide(c, part, 2.15);
        const last = part[part.length - 1]; c.save(); poly(c, [...arch(part[0], 1.2), ...part.map((r) => side(r, 1)), ...arch(last, -1.2).reverse(), ...part.map((r) => side(r, -1)).reverse()]); c.clip(); // a pool runs on over the next part, which paints the rest of it
        for (const q of pools) { if (q.m0 + q.l * 1.3 < a || q.m0 - q.l * 1.3 > a + 4) continue; c.globalAlpha = q.al; c.fillStyle = q.col; poly(c, q.P); c.fill(); } c.restore();
        c.strokeStyle = 'rgba(150,88,90,.2)'; c.lineWidth = 0.9; c.beginPath(); for (let i = a; i < min(N - 1, a + 4); i++) for (const h of [0, 0.5]) { const r = rings[i], q = rings[i + 1], w = 0.42; for (let k = -5; k <= 5; k++) { const v = (k + h) * w; if (abs(v) > 2.1 || dot(out(r, v), V) < 0.05) continue; const o = h, A = flat(add(on(r, v - w / 2), add(on(q, v - w / 2), on(r, v - w / 2), -1), o)), B = flat(add(on(r, v), add(on(q, v), on(r, v), -1), o + 0.95)), D = flat(add(on(r, v + w / 2), add(on(q, v + w / 2), on(r, v + w / 2), -1), o)); c.moveTo(...A); c.quadraticCurveTo(...B, ...D); } } c.stroke();
        c.strokeStyle = 'rgba(140,110,140,.45)'; c.beginPath(); for (let i = a; i < a + 3; i++) for (const s of [1, -1]) { let pen = 0; for (let v = 2.2; v < 3.1; v += 0.2) { if (dot(out(rings[i], v * s), V) < 0) { pen = 0; continue; } const p = flat(on(rings[i], v * s)); pen++ ? c.lineTo(...p) : c.moveTo(...p); } } c.stroke();
        if (leg) for (const s of [1, -1]) if (beside(leg[0], s)) this.leg(c, rings[leg[0]], s, t, leg[1]);
        for (let i = min(N - 2, a + 3); i > a; i--) { const r = rings[i], u = i / N, h = 25 * (1 - 0.45 * u) * (i % 2 ? 1 : 0.76), b = on(r, 0, 0.86), sway = r.lat; strand(c, add(b, r.f, 3), add(add(b, r.up, h * 0.75), r.f, -h * 0.25), add(add(add(b, r.up, h * 0.72), r.f, -h * 1.5), sway, h * 0.4 * sin(t * 5 - i * 0.6)), 5.4 * (1 - 0.4 * u), FIRE[i % 2 ? 1 : 0], FIRE[i % 2 ? 3 : 2], i % 2 ? INK : null); }
      }
      this.head(c, rings[0], t); c.restore();
    }
    leg(c, r, s, t, at) {
      const sw = sin(t * 3.1 + at + s), o = (f, l, u) => add(add(add(r.p, r.f, f), r.lat, l * s), r.up, u), J = [o(2, 9, -4), o(-6 + 4 * sw, 31, -9), o(9 + 6 * sw, 43, -19), o(6 + 8 * sw, 50, -29)];
      strand(c, J[1], add(J[1], r.f, -16), add(add(J[1], r.f, -34), r.up, 9 + 5 * sw), 6, FIRE[1], FIRE[3]); limb(c, J, [10, 7.4, 5, 4.6], GOLD);
      for (const k of [-1.2, -0.4, 0.4, 1.2]) { const a = J[3], d = nrm(add(add([r.f[0] * cos(k), r.f[1], r.f[2] * cos(k)], r.lat, sin(k) * s), [0, 1, 0], -0.25)); limb(c, [a, add(add(a, d, 6), [0, 1, 0], 2), add(a, d, 11)], [3.2, 3, 2.4], GOLD, 0.6); limb(c, [add(a, d, 11), add(add(a, d, 15), [0, 1, 0], -1), add(add(a, d, 19), [0, 1, 0], -5)], [2.3, 1.5, 0.3], HORN, 0.6); }
    }
    head(c, neck, t) {
      const f0 = [sin(this.yaw), 0, cos(this.yaw)], tilt = -0.12 + 0.05 * sin(t * 2.3), K = 1.28, lat = cross([0, 1, 0], f0), fwd = nrm(add(f0, [0, 1, 0], tilt)), up = cross(fwd, lat), O = add(add(neck.p, fwd, 9), up, 3), at = (x, y, z) => add(add(add(O, lat, x * K), up, y * K), fwd, z * K);
      const loft = (rows, open = 0) => { const F = nrm(add(fwd, up, -open)), U = cross(F, lat), P = []; for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < 3; k++) P.push(rows[i].map((v, j) => v + (rows[i + 1][j] - v) * (k / 3 * k / 3 * (3 - 2 * k / 3)))); P.push(rows[rows.length - 1]); return P.map(([z, w, h, y]) => ({ p: add(add(O, F, z * K), U, y * K), up: U, lat, w: w * K, h: h * K })); };
      const skin = (rings, belly) => { c.fillStyle = INK; for (const r of rings) { const g = 0.8; poly(c, Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU; return flat(add(add(r.p, r.up, (r.h + g) * cos(a)), r.lat, (r.w + g) * sin(a))); })); c.fill(); } const parts = []; for (let i = 0; i < rings.length - 1; i += 2) parts.push(rings.slice(i, i + 4)); if (dot(fwd, V) < 0) parts.reverse(); for (const p of parts) if (p.length > 1) hide(c, p, belly, 20); };
      const things = [], put = (p, d) => things.push([dot(p, V), d]), wave = (i) => sin(t * 4.4 + i * 1.7);
      for (let row = 0; row < 3; row++) for (let i = 0; i < 9 - row; i++) { // the mane: three rows, the inner ones brighter
        const a = (i - (8 - row) / 2) * 0.56, L = [40, 31, 22][row], z = [-13, -8, -3][row], x = sin(a), y = cos(a), A = at(9 * x, 8 * y + 1, z), B = at(22 * x + 2 * wave(i), 21 * y + 2, z - L * 0.32), D = at((26 + 3 * row) * x + 5 * wave(i + row), 19 * y + 5 + 3 * wave(i + 2), z - L);
        put(add(B, fwd, -8 + row * 5), () => strand(c, A, B, D, 7 - row * 0.6, FIRE[row], FIRE[row + 1]));
      }
      for (const s of [1, -1]) {
        put(at(10 * s, 20, -16), () => { limb(c, [at(9 * s, 19, -17), at(16 * s, 27, -20), at(19 * s, 34, -29)], [2.8, 2.1, 0.5], HORN); limb(c, [at(5 * s, 9, -2), at(8 * s, 17, -11), at(12 * s, 21, -26), at(12 * s, 30, -43)], [4.2, 3.6, 2.8, 0.5], HORN); });
        put(at(15 * s, 5, -4), () => strand(c, at(10 * s, 6, -1), at(20 * s, 11, -6), at(29 * s, 10 + 2 * wave(s), -20), 5.4, '#e2ae62', '#f9cbb0'));
        put(at(12 * s, -5, 2), () => { for (const [y, l] of [[-9, 20], [-4, 26], [1, 22]]) strand(c, at(9 * s, y * 0.7, 5), at(17 * s, y - 2, -3), at(20 * s, y - 5 + 2 * wave(y), 5 - l), 4.6, FIRE[2], FIRE[3]); });
      }
      const jaw = loft([[2, 9, 5, -7], [12, 8, 4, -8], [24, 6, 3.2, -7.5], [31, 5, 3, -6.5], [35, 2, 1.4, -6]], 0.3);
      put(at(0, -13, 14), () => { for (let i = 0; i < 5; i++) { const s = (i - 2) / 2; strand(c, at(4 * s, -15, 22), at(6 * s, -24, 20), at(8 * s + 2 * wave(i), -33 + 5 * abs(s), 10), 3.6, FIRE[1], FIRE[3]); } skin(jaw, 1.5); });
      put(at(0, -7, 18), () => { poly(c, [[-7, -8, 6], [-6, -5, 30], [0, -4, 38], [6, -5, 30], [7, -8, 6], [5, -13, 24], [0, -14, 28], [-5, -13, 24]].map((p) => flat(at(...p)))); c.fillStyle = '#7d1420'; c.fill(); limb(c, [at(0, -10, 10), at(0, -9, 24), at(0, -11, 33)], [3.4, 3, 1], ramp('#a83a3a', '#e8706a', '#ffb0a0'), 0.6); });
      const skull = loft([[-14, 7, 7, 0], [-7, 12, 11, 1], [3, 13.5, 12, 1], [11, 12, 9.5, 0], [19, 9, 7, -1.5], [28, 8, 6, -2.5], [36, 9.5, 7, -1.5], [42, 8, 5.6, -2], [46, 3.5, 2.6, -2.5]]);
      const seenAt = (x, y, z) => dot(nrm(add(add([lat[0] * x, lat[1] * x, lat[2] * x], up, y), fwd, z)), V) > 0.02;
      put(at(0, 2, 16), () => {
        for (const s of [1, -1]) for (const [z, l] of [[37, 7.5], [30, 4], [24, 4]]) { poly(c, [at(7 * s, -5, z + 1.8), at(7.4 * s, -5 - l, z), at(7 * s, -5, z - 1.8)].map(flat)); c.strokeStyle = INK; c.lineWidth = 1.4; c.stroke(); c.fillStyle = '#fffbea'; c.fill(); }
        skin(skull, 2.2);
        for (const s of [1, -1]) {
          if (seenAt(s, 0.75, 0.25)) { const e = (x, y) => flat(at((11.6 - y * 0.35) * s, 5.4 + y, 9 + x)); poly(c, [[6.4, -1.6], [2, 2.6], [-3, 3.4], [-6, 1.6], [-2, -2], [3, -2.8]].map((p) => e(...p))); c.fillStyle = '#fffbe2'; c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); c.fill(); for (const [r, col] of [[2.7, '#d8361c'], [1.5, '#1c0a06']]) { poly(c, Array.from({ length: 12 }, (_, i) => e(0.6 + r * cos(i / 12 * TAU), 0.4 + r * sin(i / 12 * TAU)))); c.fillStyle = col; c.fill(); } c.fillStyle = '#fff'; const h = e(1.4, 1.5); c.beginPath(); c.arc(h[0], h[1], 0.9, 0, TAU); c.fill(); }
          if (seenAt(s * 0.4, 1, 0.6)) { limb(c, [at(5 * s, 6.5, 22), at(10.5 * s, 10.5, 14), at(12.5 * s, 12.5, 4)], [1.6, 2.8, 2.2], GOLD, 1.1); strand(c, at(11.5 * s, 11, 9), at(16 * s, 18, 0), at(18 * s, 19 + wave(s), -13), 3.6, FIRE[2], FIRE[3]); }
          if (seenAt(s * 0.4, 0.8, 1)) { limb(c, [at(4 * s, 3.4, 35), at(6 * s, 4, 38.5), at(5 * s, 1.5, 42.5)], [2.2, 3.2, 1.8], GOLD, 0.9); const n = flat(at(5.4 * s, 3.6, 41)); c.fillStyle = INK; c.beginPath(); c.ellipse(n[0], n[1], 1.7, 1.3, 0, 0, TAU); c.fill(); }
        }
        for (let k = 0; k < 4; k++) if (up[2] * CE + up[1] * SE > 0) limb(c, [at(0, 9 - k * 2.4, 14 + k * 5.5), at(0, 10.5 - k * 2.4, 12 + k * 5.5)], [2.8 - k * 0.4, 1], CREAM, 0.8);
      });
      for (const s of [1, -1]) put(at(16 * s, 0, 42), () => { const P = Array.from({ length: 9 }, (_, i) => { const u = i / 8; return at(s * (7 + 34 * sin(u * 2.1)), -1 + 7 * u * sin(t * 3 - u * 5 + s), 40 + 14 * sin(u * 3) - 74 * u * u + 5 * u * sin(t * 2.6 - u * 6)); }); limb(c, P, P.map((_, i) => 2.1 * (1 - i / 8.4)), ramp('#b9604a', '#f0b06a', '#fff0c0'), 0.5); });
      things.sort((a, b) => a[0] - b[0]); for (const [, d] of things) d();
    }
  }
  g.Dragon = Dragon;
})(typeof window !== 'undefined' ? window : globalThis);
