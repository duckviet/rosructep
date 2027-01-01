/* Octopus: a soft mantle over a head with two big eyes, and eight arms, seen from above. y = 0 is the ground its arms rest on.
   Space, poses and clips work as in shiba.js; it steers like the koi. How an arm waves is kept as two numbers (sine and cosine part), as in koi.js. */
(function (g) {
  'use strict';
  const { sin, cos, PI, min, max, abs, hypot } = Math;
  const { TAU, SE, CE, add, sub, mul, dot, nrm, mixV, clamp, smooth, flat, depth, basis, poly, skin, ball, onBall, rimOf, paint, spot, arc, text, S, C, bump, seq, plus } =
    (g.sticker || require('./sticker.js'))(48);
  const { steer } = g.Koi || require('./koi.js');
  const COATS = { // what it wears at home, and what it turns into to go unseen
    coral: { skin: '#dd5a38', rim: '#86281e', dark: '#b73f29', light: '#f79a68', under: '#fbdcae', cup: '#e59a6c', pink: '#f79478' },
    sand: { skin: '#dcc08c', rim: '#a58550', dark: '#c4a368', light: '#f1ddb0', under: '#faeccb', cup: '#d6b681', pink: '#e8b795' },
    kelp: { skin: '#5f9a4c', rim: '#2c5a34', dark: '#437b3c', light: '#93c266', under: '#d3e6a8', cup: '#8fb871', pink: '#b9b56a' },
    wreck: { skin: '#8a6a50', rim: '#46342c', dark: '#6b4f3d', light: '#b18f6c', under: '#d9c2a0', cup: '#a98a6a', pink: '#c08a74' },
    deep: { skin: '#6a55b8', rim: '#33276e', dark: '#50409a', light: '#a08cf0', under: '#d4c8ff', cup: '#9c86e6', pink: '#d58fe0' },
  };
  const COL = { ink: '#17222b', paper: '#fffdf8' }, ARMS = 8, LONG = 50, BITS = 12;

  const REST = {
    x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0,
    trail: 0, open: 1, curl: 0.9, lift: 0, turn: 0, waveS: 0, waveC: 0, // arms: 0 spread like a star, 1 streaming behind; how wide; how the tips roll in; raised; swept round; rippling
    reach: 0, long: 0, flat: 0, tall: 0,                              // the two front arms stretched out; mantle: drawn out behind, flattened, blown up
    eye: 1, happy: 0, mouth: 0, look: 0,
    hue: 0, ink: 0, shell: 0, zzz: 0, stars: 0, fx: 0,               // hue: 0 its own colour .. 1 round all the others; effects and their phase
  };

  function solve(p) {
    const B = basis(p.yaw, p.pitch, p.roll), W = basis(p.yaw, 0, 0), o = add(add([0, p.y, 0], W[2], p.z), W[0], p.x), at = (x, y, z) => add(add(add(o, B[0], x), B[1], y), B[2], z), F = basis(p.yaw + p.turn, 0, p.roll * 0.4), low = 1 - 0.62 * p.flat;
    const arms = Array.from({ length: ARMS }, (_, i) => {
      const a = (i + 0.5) / ARMS * TAU, s = sin(a) > 0 ? 1 : -1, fore = cos(a) > 0.8 ? p.reach : 0, ph = i * 2.4, rip = (u) => (0.12 + u) * (p.waveS * cos(ph - 5 * u) - p.waveC * sin(ph - 5 * u));
      const star = a, back = PI - s * 0.27 * (0.35 + abs(sin(a))) * p.open - (cos(a) > 0 ? s * 0.16 : 0), way = [sin(star) * (1 - p.trail) + sin(back) * p.trail, cos(star) * (1 - p.trail) + cos(back) * p.trail]; let dir = Math.atan2(way[0], way[1]); if (fore) dir += (s * 0.16 - dir) * fore; if (cos(a) > 0.8) dir += s * 0.75 * p.lift; /* not before the face */
      const pts = [add(add(add(o, F[0], 9 * sin(a)), F[2], 9 * cos(a) - 3 * p.trail), [0, 1, 0], 7 * low)], step = LONG * (1 + 0.35 * fore + 0.12 * p.trail) * (0.62 + 0.38 * p.open) / BITS;
      for (let k = 0; k < BITS; k++) { const u = (k + 0.5) / BITS, q = dir + rip(u) * 1.3 + s * p.curl * u * u * u * 3.2 * (1 - 0.8 * fore), up = p.lift * (0.3 + 1.1 * u) + 0.42 * rip(1 - u * 0.4) * (0.3 + p.trail) + 0.3 * fore, h = pts[k]; const d = [sin(q) * cos(up), sin(up), cos(q) * cos(up)]; const v = add(add(add(h, F[0], d[0] * step), F[2], d[2] * step), [0, 1, 0], d[1] * step - (h[1] - o[1] > 1.5 ? 1.05 * (1 - clamp(p.lift * 2)) * (1 - fore) : 0)); pts.push(v); }
      return { i, s, pts };
    });
    const fat = 1 + 0.35 * p.flat + 0.1 * p.tall; return { o, B, at, arms, mantle: { c: at(0, (21 + 4 * p.tall) * low, -4 - 9 * p.long), r: [17.5 * fat - 2.5 * p.long, (16.5 + 4 * p.tall - 2 * p.long) * low, 17.5 * fat + 6 * p.long] }, head: { c: at(0, 13.5 * low, 6), r: [15 * fat, 10.5 * low, 11.5] } };
  }

  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mixCoat = (a, b, t) => { const o = {}; for (const k in a) { const u = hex(a[k]), v = hex(b[k]); o[k] = '#' + u.map((x, i) => Math.round(x + (v[i] - x) * t).toString(16).padStart(2, '0')).join(''); } return o; };
  const ROUND = ['coral', 'sand', 'kelp', 'deep', 'coral'];
  function draw(ctx, p, look = {}) {
    const k = solve(p), edge = []; let K = (look.coat ? COATS[look.coat] : api.wear) || COATS.coral; if (p.hue > 0.001) { const h = clamp(p.hue) * 4, i = min(3, Math.floor(h)); K = mixCoat(COATS[ROUND[i]], COATS[ROUND[i + 1]], smooth((h - i) * 1.6 - 0.3)); }
    const fill = (P, c) => { if (P) { ctx.fillStyle = c; ctx.fill(P); } }, line = (P, c, w) => { if (P) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(P); } };
    ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
    const thick = (u) => 7.4 * (1 - u) ** 0.85 + 1.7;
    const arm = ({ pts, s }) => {
      const P = skin(pts.map((q, i) => [q, thick(i / BITS)])), F = pts.map(flat); line(P, K.rim, 2.4); fill(P, K.skin); edge.push(P);
      const side = (i, d) => { const a = F[max(0, i - 1)], b = F[min(BITS, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, r = thick(i / BITS); return [F[i][0] - (b[1] - a[1]) / l * d * r, F[i][1] + (b[0] - a[0]) / l * d * r]; }; // d: across it, -1 .. 1
      line(poly(F.map((_, i) => side(i, -0.42 * s)), false), K.light, 1.8); for (let i = 3; i <= BITS; i++) { const [x, y] = side(i, 0.5 * s), r = 2.5 * (1 - i / BITS) + 0.8, c = new Path2D(); c.arc(x, y, r, 0, TAU); fill(c, K.under); if (r > 1.5) { const q = new Path2D(); q.arc(x, y, r * 0.42, 0, TAU); fill(q, K.cup); } } // suckers along the edge
    };
    const mantle = ball(k.mantle.c, k.B, k.mantle.r), head = ball(k.head.c, k.B, k.head.r), front = depth(k.B[2]) > -0.35;
    const shell = () => { if (p.shell < 0.02) return; const c = ball(k.at(0, 16, -9), k.B, [27 * p.shell, 25 * p.shell, 25 * p.shell]), P = rimOf(c); line(P, '#9a6a4e', 2.6); fill(P, '#f3d9b8'); edge.push(P); ctx.save(); ctx.clip(P); for (let i = -4; i <= 4; i++) line(paint(c, Array.from({ length: 12 }, (_, j) => { const a = -0.3 + j * 0.26; return [0.95 * sin(i * 0.36) * sin(a + 0.4), cos(a - 0.5), -sin(a - 0.5) - 0.1]; }), false), i % 2 ? '#e2a987' : '#c98a68', 3); ctx.restore(); };
    // the skin between the arms, hung from one to the next
    const web = () => { const P = new Path2D(); k.arms.forEach(({ pts }, i) => { const next = k.arms[(i + 1) % ARMS].pts, [a, b, c, d, m] = [pts[0], pts[7], next[7], next[0], mixV(pts[4], next[4], 0.5)].map(flat); P.moveTo(...a); P.lineTo(...b); P.quadraticCurveTo(...m, ...c); P.lineTo(...d); P.closePath(); }); line(P, K.rim, 2.4); fill(P, K.dark); edge.push(P); };
    // mantle and head are one body: first the outline round both, then the skin
    const whole = [rimOf(mantle), rimOf(head), skin([[mixV(k.mantle.c, k.head.c, 0.25), 0.78 * min(...k.mantle.r)], [mixV(k.mantle.c, k.head.c, 0.85), 0.92 * k.head.r[1]]])], body = () => { for (const P of whole) { line(P, K.rim, 2.4); edge.push(P); } for (const P of whole) fill(P, K.skin); };
    const dome = () => {
      const P = whole[0]; fill(P, K.skin); ctx.save(); ctx.clip(P);
      ctx.globalAlpha = 0.45; fill(paint(mantle, spot([-0.3, 0.9, 0.1], 0.85, 0.75)), K.light); ctx.globalAlpha = 1; fill(paint(mantle, spot([-0.5, 0.85, -0.1], 0.34, 0.24)), K.light); fill(paint(mantle, spot([-0.72, 0.62, 0.22], 0.1, 0.1)), K.light); for (const [d, r] of [[[0.55, 0.7, -0.45], 0.2], [[0.15, 0.9, -0.5], 0.14], [[0.75, 0.35, -0.2], 0.15], [[-0.5, 0.55, -0.7], 0.19], [[-0.1, 0.6, -0.85], 0.13], [[0.35, 0.3, -0.9], 0.17], [[0.42, 0.95, 0.12], 0.11], [[-0.85, 0.2, -0.45], 0.14]]) fill(paint(mantle, spot(d, r, r)), K.dark); ctx.restore();
    };
    const face = () => {
      if (!front) fill(whole[1], K.skin);
      for (const s of [1, -1]) {
        fill(paint(head, spot([0.8 * s, -0.12, 0.72], 0.2, 0.13)), K.pink); const e = [0.6 * s + 0.1 * p.look, 0.55, 0.64], open = p.eye > 0.25 && p.happy < 0.5; if (dot(nrm(e), head.eye) < 0.22) continue; // round the far side
        if (open) { fill(paint(head, spot(e, 0.51, 0.55)), K.dark); fill(paint(head, spot(e, 0.44, 0.48 * p.eye)), COL.paper); const q = nrm(add(e, [0.07 * p.look - 0.03 * s, -0.02, 0.05])); fill(paint(head, spot(q, 0.32, 0.37 * p.eye)), COL.ink); const h = nrm(add(q, [-0.1, 0.16, 0])); if (dot(h, head.eye) > 0.05) fill(paint(head, spot(h, 0.12, 0.13 * p.eye)), COL.paper); }
        else line(paint(head, [-1, -0.5, 0, 0.5, 1].map((t) => add(e, [0.25 * t, (p.happy >= 0.5 ? 0.22 : -0.16) * (1 - t * t), 0])), false), COL.ink, 2.6);
      }
      if (p.mouth > 0.08) { fill(paint(head, spot([0, -0.05, 1], 0.17 * p.mouth + 0.05, 0.2 * p.mouth + 0.04)), K.rim); } else line(paint(head, arc([0, 0.02, 1], 0.14, -0.08), false), K.rim, 2);
    };
    const arms = [...k.arms].sort((a, b) => depth(a.pts[8]) - depth(b.pts[8]));
    if (front) shell(); web(); arms.forEach(arm); body(); if (front) { dome(); face(); } else { face(); dome(); shell(); } // the arms stay under the body: a raised one would hide the face

    ctx.globalCompositeOperation = 'destination-over'; if (look.edge !== false) for (const P of edge) line(P, COL.paper, 9);
    const [ox, oy] = flat([k.o[0], 0, k.o[2]]); if (look.shade !== false) for (const r of [30, 24, 17]) { const P = new Path2D(); P.ellipse(ox + p.y * 0.25, oy + 4, r, r * 0.62, 0, 0, TAU); fill(P, 'rgba(12,40,66,.09)'); }
    ctx.globalCompositeOperation = 'source-over';

    const [hx, hy] = flat(k.mantle.c);
    if (p.ink > 0.02) for (const [grow, c, o] of [[4, '#3d2f63', 0.45], [-3, '#231a3c', 0.6]]) { // one cloud, darker inside
      const P = new Path2D(); for (let i = 0; i < 13; i++) { const u = clamp(p.fx * 1.5 - (i % 4) * 0.08), a = i * 2.4, d = (12 + 38 * u) * (0.35 + (i * 0.618 % 1)); if (!u) continue; const [x, y] = flat(k.at(0, 8, -14 - 22 * u)), r = max(1, 5 + 13 * u + grow), X = x + d * cos(a), Y = y + d * 0.75 * sin(a); P.moveTo(X + r, Y); P.arc(X, Y, r, 0, TAU); }
      ctx.globalAlpha = p.ink * o * (1 - clamp(p.fx) * 0.5); fill(P, c);
    }
    if (p.zzz > 0.02) for (let i = 0; i < 3; i++) { const u = (p.fx + i / 3) % 1; ctx.globalAlpha = p.zzz * sin(PI * u); text(ctx, 'z', hx + 20 + 16 * u + 3 * sin(u * 9), hy - 20 - 30 * u, 11 + 9 * u, COL.ink); }
    if (p.stars > 0.02) for (let i = 0; i < 4; i++) { const a = (p.fx + i / 4) * TAU; ctx.globalAlpha = p.stars; text(ctx, '★', hx + 28 * cos(a), hy - 17 + 10 * sin(a), 13, '#d99a14'); }
    ctx.restore();
  }
  function drawBones(ctx, p) {
    const k = solve(p); ctx.save(); ctx.strokeStyle = ctx.fillStyle = '#1d5fd1'; ctx.lineWidth = 1.6; for (const c of [[k.head.c, k.mantle.c], ...k.arms.map((a) => [k.head.c, ...a.pts])]) { ctx.stroke(poly(c.map(flat), false)); for (const q of c) ctx.fill(skin([[q, 1.6]])); } ctx.restore();
  }

  // ---- clips ----
  const P = (o) => ({ ...REST, ...o }), wave = (a, t) => ({ waveS: a * S(t), waveC: a * C(t) });
  const STAND = P(wave(0.35, 0)), SWIM = P({ ...wave(0.3, 0), trail: 0.95, long: 0.8, pitch: -0.22, y: 9, curl: 0.25, open: 0.8 }), BALL = P({ open: 0.35, curl: 1.8, flat: 0.15, eye: 0 }), NAP = P({ open: 0.4, curl: 1.9, eye: 0, shell: 1, y: 0, ...wave(0.08, 0) }), STARE = P({ ...wave(0.3, 0), eye: 1.15 });
  const jet = (t, k) => { const c = bump(t, 0.3, 0.3); return P({ trail: 0.95, long: 0.45 + 0.55 * c * k, pitch: -0.18 - 0.08 * c, y: 9 + 3 * c, open: 1.35 - 1.05 * smooth(t < 0.3 ? t / 0.3 : (1 - t) / 0.7) * k, curl: 0.35, ...wave(0.34, t), tall: 0.3 * (1 - c) }); }; // arms open slowly, then close in a stroke
  const clips = {
    idle: { label: 'Hover', dur: 3.2, loop: true, pose: (t) => P({ ...wave(0.36, t), y: 3 + 2 * S(t), tall: 0.12 * S(t), eye: 1 - bump(t, 0.6, 0.04), look: 0.6 * bump(t, 0.3, 0.15) - 0.6 * bump(t, 0.85, 0.12) }) },
    walk: { label: 'Swim', dur: 1, loop: true, travel: 85, pose: (t) => jet(t, 0.9) },
    run: { label: 'Jet', dur: 0.6, loop: true, travel: 170, pose: (t) => plus(jet(t, 1), { long: 0.35, pitch: -0.12, open: -0.2, eye: -0.15 }) },
    sit: { label: 'Settle', dur: 4.5, loop: true, pose: (t) => P({ ...wave(0.2, t), curl: 1.25, y: 0.6 * S(t), tall: 0.16 * S(2 * t), eye: 1 - bump(t, 0.5, 0.03) }) },
    loading: { label: 'Loading', dur: 1.2, loop: true, pose: (t) => P({ turn: -t * TAU, open: 0.9, curl: 1.3, y: 4, tall: 0.15 * S(2 * t), ...wave(0.1, t) }) },
    lie: { label: 'Into a shell', dur: 1.8, pose: seq([0, STAND], [0.35, { ...STAND, shell: 0.6, open: 0.8 }], [0.65, { ...NAP, eye: 0.6, y: 5 }], [1, NAP]) },
    sleep: { label: 'Sleep', dur: 3.8, loop: true, pose: (t) => ({ ...NAP, ...wave(0.08, t), tall: 0.12 * S(t), zzz: 1, fx: t }) },
    wake: { label: 'Wake up', dur: 0.9, pose: seq([0, NAP], [0.35, { ...NAP, eye: 1, shell: 1, y: 6, open: 0.7 }], [1, STAND]) },
    grab: { label: 'Grab', dur: 0.65, pose: seq([0, STAND], [0.2, { ...STAND, z: -5, curl: 1.3 }], [0.45, { ...STAND, z: 8, reach: 1, mouth: 0.6 }], [0.7, { ...STAND, z: 4, reach: 0.6, curl: 1.4, happy: 1 }], [1, STAND]) },
    ink: { label: 'Ink', dur: 0.9, pose: (t) => ({ ...seq([0, STAND], [0.25, { ...STAND, tall: 1, flat: 0.1, z: -4 }], [0.42, { ...SWIM, tall: -0.3, z: 16, mouth: 0.6 }], [1, STAND])(t), ink: t > 0.3 ? smooth((1 - t) * 4) : 0, fx: clamp((t - 0.3) / 0.7) }) },
    squeeze: { label: 'Squeeze flat', dur: 1.7, pose: seq([0, STAND], [0.18, { ...STAND, flat: 1, open: 1.15, curl: 0.4, eye: 0.7 }], [0.5, { ...STAND, flat: 1, open: 1.1, curl: 0.5, waveS: 0.4, eye: 0.7, x: 3 }], [0.78, { ...STAND, flat: 1, open: 1.15, curl: 0.4, x: -2, eye: 0.7 }], [1, STAND]) },
    blend: { label: 'Change colour', dur: 1.3, pose: (t) => { const k = bump(t, 0.5, 0.5); return plus(STAND, { hue: min(0.999, max(0.002, t)), tall: 0.35 * k, curl: 0.4 * k, eye: 0.12 * k, waveS: 0.3 * S(2 * t) * k }); } },
    spin: { label: 'Whirl', dur: 1, pose: (t) => { const k = bump(t, 0.5, 0.5); return plus(STAND, { turn: 2 * TAU * smooth((t - 0.05) / 0.9), y: 9 * k, curl: -0.5 * k, open: 0.2 * k, happy: k, waveS: -0.35 * k }); } },
    hello: { label: 'Wave all arms', dur: 1.4, pose: (t) => { const k = smooth(t * 6) * smooth((1 - t) * 6); return plus(STAND, { lift: 0.85 * k, curl: -0.4 * k, happy: k, waveS: 0.5 * k * S(4 * t), waveC: 0.5 * k * C(4 * t), y: 4 * k * abs(S(2 * t)), mouth: 0.5 * k }); } },
    dizzy: { label: 'Tangled', dur: 2.6, pose: (t) => ({ ...seq([0, STAND], [0.12, { ...STAND, turn: 1, curl: 1.8 }], [0.38, { ...STAND, turn: 2 * TAU, curl: 2.4, eye: 0 }], [0.5, { ...BALL, turn: 2 * TAU, roll: 0.35, stars: 1, open: 0.7, curl: 2.6 }], [0.82, { ...BALL, turn: 2 * TAU, roll: -0.25, stars: 1, open: 0.7, curl: 2.6 }], [1, { ...STAND, turn: 2 * TAU }])(t), fx: (t * 4) % 1 }) },
    stretch: { label: 'Show off', dur: 2, pose: (t) => { const k = smooth(t * 4) * smooth((1 - t) * 4); return plus(STAND, { open: 0.35 * k, curl: 0.7 * k, tall: 0.4 * k, happy: k, waveS: 0.3 * k * S(2 * t) }); } },
  };

  const api = {
    name: 'Octopus', clips, REST, COATS, mixCoat, solve, draw, drawBones, SE, steer, lean: (f, p) => ({ ...p, roll: p.roll + 0.2 * (f.curve || 0) }),
    reach: 48, scale: 0.78, at: { cursor: 0.54, view: 0.54, tile: 0.56 }, wear: null, disc: ['#e8623f', '#5fa9b8', '#9fd3d8'],
    on: { click: 'grab', right: 'ink', hold: 'squeeze', double: 'blend', scroll: 'spin', soft: 'hello', hard: 'dizzy' },
    pictures: { walk: 0.05, grab: 0.45, ink: 0.55, squeeze: 0.4, blend: 0.7, spin: 0.3, hello: 0.4, dizzy: 0.65, loading: 0.1, sleep: 0.2 },
  };
  if (typeof module !== 'undefined') module.exports = api; else g.Octopus = api;
})(typeof window !== 'undefined' ? window : globalThis);
