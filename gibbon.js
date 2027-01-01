/* Gibbon: a small body under two very long arms, seen from the side. Body and head are solid, as in shiba.js; arms and legs are bent in the plane of the picture, so that a hand is exactly where the vine is.
   It hangs by its first hand. Where it has a forest to swing through (follow.swing, a Swing from pixi/swing.js) that says where it is and where its hands are; elsewhere it brings a piece of vine along. */
(function (g) {
  'use strict';
  const { sin, cos, hypot, atan2, acos, exp, min, max, abs, PI } = Math;
  const { TAU, add, nrm, dot, clamp, smooth, flat, basis, turn, poly, skin, ball, onBall, rimOf, paint, spot, text, S, C, bump, seq, plus } = (g.sticker || require('./sticker.js'))(8);
  const COATS = {
    gold: { fur: '#f6d58b', shade: '#dfa65f', line: '#a86a3a', ring: '#fff1cf', tuft: '#dfa65f', ear: '#7d5450', crown: '#5d4038' },
    black: { fur: '#4b4152', shade: '#352d3d', line: '#1d1724', ring: '#f2b56b', tuft: '#6d6177', ear: '#8a6a70', crown: '#2b2433' }, // the male: black, with golden cheeks
  };
  const COL = { face: '#38262f', skin: '#4a333c', ink: '#17121a', paper: '#fffdf8', vine: '#4d6b45', leaf: '#6f9a58' }, UPPER = 27, LOWER = 29, SCALE = 1.3, FACE = 0.62;
  const REST = {
    x: 0, y: 0, yaw: 0, tilt: 0.25, nod: 0, look: 0,                 // the body against where it hangs, in the picture; y downwards
    hx0: 4, hy0: -64, hx1: -26, hy1: 24, fx0: 13, fy0: 37, fx1: -9, fy1: 42, // hands and feet, from the middle of the body
    eye: 1, happy: 0, mouth: 0,
    vine: 1, abs: 0,                                                 // its own piece of vine; 1 = hands and tilt are as in the picture, not mirrored with the way it looks
    zzz: 0, stars: 0, notes: 0, fx: 0,
  };
  // from a to b with one joint, bent to `side`; b comes nearer if it is out of reach
  function limb(a, b, u, l, side) {
    const dx = b[0] - a[0], dy = b[1] - a[1], r = clamp(hypot(dx, dy), 8, u + l - 0.5), t = atan2(dy, dx), k = side * acos(clamp((u * u + r * r - l * l) / (2 * u * r), -1, 1));
    return [a, [a[0] + u * cos(t + k), a[1] + u * sin(t + k)], [a[0] + r * cos(t), a[1] + r * sin(t)]];
  }
  function solve(p) {
    const way = sin(p.yaw) >= -1e-9 ? 1 : -1, m = p.abs ? 1 : way, tilt = p.tilt * m, B = basis(p.yaw, 0, 0), Bh = basis(p.yaw + p.look, p.nod, 0), c = cos(tilt), s = sin(tilt), un = (x, y) => [x * m * c + y * s, y * c - x * m * s]; // the hands are given upright, the body leans
    const from = (x, y, z) => flat(turn(B, [x, y, z])), arms = [limb(from(9, 12, 0), un(p.hx0, p.hy0), UPPER, LOWER, way), limb(from(-9, 12, 0), un(p.hx1, p.hy1), UPPER, LOWER, way)], legs = [limb(from(6.5, -13, 0), un(p.fx0, p.fy0), 17, 19, -way), limb(from(-6.5, -13, 0), un(p.fx1, p.fy1), 17, 19, -way)];
    return { B, Bh, head: turn(B, [0, 25, 9]), arms, legs, way, m, tilt };
  }
  function draw(ctx, p, look = {}) {
    const k = solve(p), K = COATS[look.coat || 'gold'], edge = [], body = ball([0, 0, 0], k.B, [12.5, 18.5, 11.5]), head = ball(k.head, k.Bh, [14, 13, 12.5]);
    const fill = (P, c) => { if (P) { ctx.fillStyle = c; ctx.fill(P); } }, line = (P, c, w) => { if (P) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(P); } }, solid = (P, c) => { line(P, K.line, 2); fill(P, c); edge.push([P, 9]); };
    ctx.save(); ctx.translate(p.x * k.m, p.y); ctx.lineJoin = ctx.lineCap = 'round'; ctx.save(); ctx.rotate(k.tilt);
    const at = ([a, b, c], t) => { const m = [b[0] + (b[0] - (a[0] + c[0]) / 2) * 0.35, b[1] + (b[1] - (a[1] + c[1]) / 2) * 0.35], u = 1 - t; return [0, 1].map((i) => u * u * a[i] + 2 * u * t * m[i] + t * t * c[i]); };
    const long = (L, w, col, hand) => { // fur, strong at the shoulder and thin at the wrist, with a fringe under it; then a dark hand with fingers
      const [a, b, c] = L, one = [], two = [], N = 18, hang = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 ? 1 : -1;
      for (let i = 0; i <= N; i++) { const t = i / N, q = at(L, t), h = at(L, min(1, t + 0.02)), g = at(L, max(0, t - 0.02)), d = hypot(h[0] - g[0], h[1] - g[1]) || 1, n = [-(h[1] - g[1]) / d, (h[0] - g[0]) / d], r = w * (0.62 - 0.26 * t + 0.05 * sin(PI * t)); for (const [side, s] of [[one, 1], [two, -1]]) { const fringe = s === hang && i % 3 === 0 && i > 3 && i < N ? 1.5 : 0; side.push([q[0] + n[0] * s * (r + fringe), q[1] + n[1] * s * (r + fringe)]); } }
      const P = poly([...one, ...two.reverse()]), J = new Path2D(); J.arc(...a, w * 0.62, 0, TAU); line(P, K.line, 2); fill(P, col); fill(J, col); edge.push([P, 9], [J, 9]);
      const e = at(L, 0.86), t = atan2(c[1] - e[1], c[0] - e[0]), H = new Path2D(), M = new Path2D(), k = hand ? 1 : 0.8; M.ellipse(c[0] + 1.2 * cos(t), c[1] + 1.2 * sin(t), 4, 3.3, t, 0, TAU);
      for (const [s, l] of [[-0.42, 8.2], [-0.12, 9.4], [0.2, 8.8], [hang * 1.15, 5.6]]) { H.moveTo(c[0] + 2 * cos(t + s), c[1] + 2 * sin(t + s)); H.lineTo(c[0] + l * k * cos(t + s), c[1] + l * k * sin(t + s)); } line(H, COL.skin, 2.5); fill(M, COL.skin); edge.push([H, 9.5], [M, 7]);
    };
    const tufts = (e, list) => { const T = new Path2D(); for (const d of list) if (dot(nrm(d), e.eye) > 0.15) { T.moveTo(...onBall(e, nrm(d))); T.lineTo(...onBall(e, nrm(add(d, [0, -0.28, 0])))); } line(T, K.tuft, 1.5); };
    const near = k.way > 0 ? 1 : 0, far = near ^ 1, up = [p.hy0 < -30, p.hy1 < -30]; // near: towards the viewer. A raised arm goes behind the head, or it would hide the face
    long(k.arms[far], 7.5, K.shade, true); long(k.legs[far], 8, K.shade); if (up[near]) long(k.arms[near], 8, K.fur, true);
    const trunk = rimOf(body); solid(trunk, K.fur); ctx.save(); ctx.clip(trunk); fill(paint(body, spot([0, -1, 0], 1.3, 1.3)), K.shade); fill(paint(body, spot([0, -0.7, 0], 1.25, 1.25)), K.fur); if (K === COATS.gold) fill(paint(body, spot([0, -0.2, 1], 0.6, 0.85)), K.ring); ctx.restore(); tufts(body, [[0.5, 0.5, 0.7], [0.75, 0.1, 0.6], [-0.6, 0.4, 0.7], [-0.7, -0.1, 0.6], [0.6, -0.4, 0.6]]);
    long(k.legs[near], 8.5, K.fur);
    const ear = (s) => { const o = add(add(add(k.head, k.Bh[0], 13.6 * s), k.Bh[1], 2.5), k.Bh[2], -1.5), [x, y] = flat(o), wide = 2.8 + 1.4 * abs(cos(p.yaw + p.look)), E = new Path2D(), I = new Path2D(); E.ellipse(x, y, wide, 4.8, 0, 0, TAU); I.ellipse(x + 0.4 * k.way, y + 0.4, wide * 0.58, 3, 0, 0, TAU); solid(E, K.fur); fill(I, K.ear); };
    const [back, front] = dot(k.Bh[0], [0, 0, 1]) > 0 ? [-1, 1] : [1, -1]; ear(back); if (abs(k.Bh[0][2]) < 0.25) ear(front);
    const skull = rimOf(head), [cx, cy] = flat(k.head), mane = poly(Array.from({ length: 60 }, (_, i) => { const t = i / 60 * TAU, low = smooth(sin(t) * 1.6 + 0.5), r = 1 + low * (0.05 + (i % 4 === 0 ? 0.1 : 0)); return [cx + 14 * r * cos(t), cy + 13 * r * sin(t)]; })); // a ruff, fuller on the cheeks
    solid(mane, K.fur); fill(skull, K.fur); ctx.save(); ctx.clip(mane); fill(paint(head, spot([0, 1, -0.05], 1.05, 1.05)), K.crown);
    fill(paint(head, spot([0, -0.1, 1], 0.86, 0.8)), K.ring); for (const s of [1, -1]) fill(paint(head, spot([0.3 * s, 0.1, 0.95], 0.4, 0.38)), COL.face); fill(paint(head, spot([0, -0.24, 1], 0.5, 0.44)), COL.face); /* a heart-shaped face */ ctx.restore();
    if (abs(k.Bh[0][2]) >= 0.25) ear(front); // the near one lies on the side of the head
    for (const s of [1, -1]) {
      const e = [0.33 * s, 0.1, 0.93];
      if (p.eye > 0.3 && p.happy < 0.5) { fill(paint(head, spot(e, 0.25, 0.27 * p.eye)), COL.paper); fill(paint(head, spot(e, 0.195, 0.22 * p.eye)), COL.ink); const h = nrm([e[0] - 0.04, e[1] + 0.08, e[2]]); if (dot(h, head.eye) > 0.05) fill(paint(head, spot(h, 0.08, 0.08)), COL.paper); }
      else line(paint(head, [-1, -0.5, 0, 0.5, 1].map((t) => [e[0] + 0.17 * t, e[1] + (p.happy >= 0.5 ? 0.12 : -0.1) * (1 - t * t), e[2]]), false), COL.paper, 2);
    }
    fill(paint(head, spot([0, -0.2, 1], 0.11, 0.07)), '#8d6a68'); if (p.mouth > 0.08) { fill(paint(head, spot([0, -0.47, 0.9], 0.1 + 0.08 * p.mouth, 0.05 + 0.19 * p.mouth)), '#8c3b3f'); } else line(paint(head, [-1, -0.5, 0, 0.5, 1].map((t) => [0.17 * t, -0.4 - 0.08 * (1 - t * t), 0.9]), false), '#c98f86', 1.6);
    if (!up[near]) long(k.arms[near], 8, K.fur, true);
    ctx.globalCompositeOperation = 'destination-over'; if (look.edge !== false) for (const [P, w] of edge) line(P, COL.paper, w); ctx.restore();
    if (p.vine > 0.02) { // its piece of vine, under everything
      const V = new Path2D(), L = new Path2D(), y = -64 - p.y, x = -p.x * k.m; V.moveTo(x - 54 * p.vine, y - 6); V.quadraticCurveTo(x, y + 7, x + 54 * p.vine, y - 6); for (const s of [-1, 1]) { L.moveTo(x + 36 * s, y - 1); L.quadraticCurveTo(x + 48 * s, y + 3, x + 44 * s, y + 15); L.quadraticCurveTo(x + 34 * s, y + 10, x + 36 * s, y - 1); }
      ctx.globalCompositeOperation = 'destination-over'; ctx.globalAlpha = min(1, p.vine * 2); fill(L, COL.leaf); line(V, COL.vine, 6); line(L, COL.paper, 7); line(V, COL.paper, 13); ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = 'source-over'; const [a, b] = flat(k.head), hx = a * cos(k.tilt) - b * sin(k.tilt), hy = a * sin(k.tilt) + b * cos(k.tilt), w = k.way;
    if (p.zzz > 0.02) for (let i = 0; i < 3; i++) { const u = (p.fx + i / 3) % 1; ctx.globalAlpha = p.zzz * sin(PI * u); text(ctx, 'z', hx + (18 + 14 * u) * w, hy - 8 - 26 * u, 10 + 8 * u, COL.ink); }
    if (p.stars > 0.02) for (let i = 0; i < 4; i++) { const t = (p.fx + i / 4) * TAU; ctx.globalAlpha = p.stars; text(ctx, '★', hx + 25 * cos(t), hy - 12 + 9 * sin(t), 13, '#d99a14'); }
    if (p.notes > 0.02) for (let i = 0; i < 4; i++) { const u = p.fx * 1.6 - i * 0.2; if (u <= 0 || u >= 1) continue; ctx.globalAlpha = p.notes * min(1, (1 - u) * 3); text(ctx, i % 2 ? '♪' : '♫', hx + (20 + 26 * u) * w, hy - 4 - 30 * u + 5 * sin(i * 2 + 5 * u), 15, '#c9472a'); }
    ctx.restore();
  }
  function drawBones(ctx, p) {
    const k = solve(p); ctx.save(); ctx.translate(p.x * k.m, p.y); ctx.rotate(k.tilt); ctx.strokeStyle = ctx.fillStyle = '#1d5fd1'; ctx.lineWidth = 1.6; for (const c of [[flat(k.head), [0, 0]], ...k.arms, ...k.legs]) { ctx.stroke(poly(c, false)); for (const q of c) { ctx.beginPath(); ctx.arc(...q, 2, 0, TAU); ctx.fill(); } } ctx.restore();
  }

  // ---- clips
  const P = (o) => ({ ...REST, ...o }), HANG = P({}), NAP = P({ tilt: 0, hx0: 9, hx1: -9, hy1: -64, eye: 0, nod: -0.35, fx0: 13, fy0: 17, fx1: -4, fy1: 20, y: 2 });
  // hand over hand: one goes back with the vine while the other swings through to the front
  const over = (t, far, low) => { const o = {}; for (const i of [0, 1]) { const u = (t + i / 2) % 1, on = u < 0.5, v = on ? u * 2 : u * 2 - 1; o[`hx${i}`] = on ? far * cos(PI * v) : -far * cos(PI * v); o[`hy${i}`] = -62 + (on ? 0 : low * sin(PI * v)); } return o; };
  const kick = (t, w) => ({ fx0: 13 - w * S(2 * t), fy0: 37 - 0.3 * w * C(2 * t), fx1: -9 - w * S(2 * t + 0.08), fy1: 41 - 0.3 * w * C(2 * t) });
  const clips = {
    idle: { label: 'Hang', dur: 3, loop: true, pose: (t) => P({ tilt: 0.25 + 0.06 * S(t), hx1: -26 + 3 * S(t), fx0: 13 - 3 * S(t), fx1: -9 - 3 * S(t), eye: 1 - bump(t, 0.6, 0.04), look: 0.4 * bump(t, 0.3, 0.14) - 0.4 * bump(t, 0.85, 0.12) }) },
    walk: { label: 'Hand over hand', dur: 1, loop: true, travel: 130, pose: (t) => P({ ...over(t, 24, 46), ...kick(t, 7), tilt: 0.16 + 0.12 * S(2 * t), y: 3 * C(2 * t) }) },
    run: { label: 'Swing', dur: 0.7, loop: true, travel: 260, pose: (t) => P({ ...over(t, 38, 60), ...kick(t, 14), tilt: 0.3 + 0.25 * S(2 * t), y: 6 * C(2 * t) }) },
    sit: { label: 'Scratch', dur: 3.2, loop: true, pose: (t) => { const k = smooth(4 * t) * smooth(4 * (1 - t)); return P({ tilt: 0.25 + 0.05 * S(t), hx1: -26 + 42 * k + 3 * k * S(8 * t), hy1: 24 - 22 * k + 3 * k * C(8 * t), nod: -0.2 * k, eye: 1 - bump(t, 0.5, 0.04), happy: bump(t, 0.5, 0.3) }); } },
    loading: { label: 'Loading', dur: 1, loop: true, pose: (t) => P({ hx1: 14 + 34 * S(t), hy1: -8 - 34 * C(t), tilt: 0.2 + 0.05 * S(t), fx0: 13 - 4 * S(t), fx1: -9 - 4 * S(t) }) },
    lie: { label: 'Curl up', dur: 1.6, pose: seq([0, HANG], [0.4, { ...HANG, hx1: -9, hy1: -64, tilt: 0.05, eye: 0.6 }], [1, NAP]) },
    sleep: { label: 'Sleep', dur: 3.8, loop: true, pose: (t) => ({ ...NAP, tilt: 0.05 * S(t), y: 2 + 1.2 * C(t), zzz: 1, fx: t }) },
    wake: { label: 'Wake up', dur: 0.9, pose: seq([0, NAP], [0.4, { ...NAP, mouth: 1, nod: 0.3, fy0: 34, fy1: 38 }], [1, HANG]) },
    pick: { label: 'Grab', dur: 0.55, pose: seq([0, HANG], [0.25, { ...HANG, hx1: -10, hy1: -8, tilt: 0.1 }], [0.5, { ...HANG, hx1: 48, hy1: -14, tilt: 0.5, mouth: 0.5, x: 4 }], [0.72, { ...HANG, hx1: 24, hy1: -8, happy: 1 }], [1, HANG]) },
    toss: { label: 'Throw', dur: 0.7, pose: seq([0, HANG], [0.35, { ...HANG, hx1: -40, hy1: -26, tilt: -0.15 }], [0.52, { ...HANG, hx1: 46, hy1: -28, tilt: 0.55, mouth: 0.6, x: 5 }], [1, HANG]) },
    sing: { label: 'Sing', dur: 2.4, pose: (t) => { const k = smooth(t * 6) * smooth((1 - t) * 5); return plus(HANG, { nod: 0.42 * k, mouth: k * (0.75 + 0.25 * S(3 * t)), notes: k, fx: t, hx1: -12 * k, hy1: 10 * k, tilt: -0.12 * k, eye: -0.9 * k, y: -2 * k }); } },
    flip: { label: 'Somersault', dur: 0.95, pose: (t) => { const k = bump(t, 0.5, 0.5); return plus(HANG, { tilt: TAU * smooth((t - 0.06) / 0.88), happy: k, fy0: -14 * k, fy1: -16 * k, y: -10 * k, hx1: 14 * k, hy1: -10 * k }); } },
    twirl: { label: 'Twirl', dur: 1, pose: (t) => { const k = bump(t, 0.5, 0.5); return plus(HANG, { yaw: 2 * TAU * smooth((t - 0.04) / 0.92), happy: k, hx1: -14 * k, hy1: -30 * k, tilt: -0.2 * k, fx0: 8 * k, fx1: -8 * k }); } },
    sway: { label: 'Wave', dur: 1.3, pose: (t) => { const k = smooth(t * 6) * smooth((1 - t) * 6); return plus(HANG, { happy: k, hx1: k * (58 + 12 * S(4 * t)), hy1: -62 * k, tilt: 0.12 * k * S(2 * t), mouth: 0.6 * k, fx0: 6 * k * S(4 * t), fx1: -6 * k * S(4 * t) }); } },
    dizzy: { label: 'Tangled', dur: 2.4, pose: (t) => ({ ...seq([0, HANG], [0.3, { ...HANG, yaw: 2 * TAU, eye: 0 }], [0.45, { ...HANG, yaw: 2 * TAU, tilt: 0.6, eye: 0, mouth: 0.7, stars: 1, hx1: -10, hy1: 40, fx0: 4, fy0: 44 }], [0.8, { ...HANG, yaw: 2 * TAU, tilt: 0, eye: 0, mouth: 0.5, stars: 1, hx1: -14, hy1: 42 }], [1, { ...HANG, yaw: 2 * TAU }])(t), fx: (t * 4) % 1 }) },
    stretch: { label: 'Show off', dur: 2, pose: (t) => { const k = smooth(t * 4) * smooth((1 - t) * 4); return plus(HANG, { hx1: -30 * k, hy1: -34 * k, fx0: 16 * k, fy0: -8 * k, fx1: -14 * k, fy1: -8 * k, happy: k, tilt: 0.15 * k * S(t) }); } },
  };

  function steer(f, dt) {
    const s = f.swing, to = (w) => { const was = f.yaw; f.yaw += (FACE * w - f.yaw) * (1 - exp(-12 * dt)); return f.yaw - was; };
    if (s) { const [x, y] = f.action ? [s.pin[0], s.pin[1] + 60] : [f.aimX, f.aimY]; s.update(dt, x, y); f.x = s.x; f.y = s.y; to(s.face); return { v: s.fly || s.going ? hypot(s.vx, s.vy) / f.scale : 0, turn: 0 }; }
    if (f.action || f.resting) return { v: 0, turn: 0 };
    const dx = f.aimX - f.x, dy = f.aimY - f.y, d = hypot(dx, dy) || 1, gap = d - f.pet.reach * f.scale, v = abs(gap) <= 2 ? 0 : gap > 0 ? min(gap * 9, 4500) : max(gap * 5, -130);
    if (abs(dx) > 12) f.side = dx > 0 ? 1 : -1; const turn = to(f.side || 1); f.x += dx / d * v * dt; f.y += dy / d * v * dt; return { v: v / f.scale, turn };
  }
  function lean(f, p) { // in the forest: one hand on the vine, whatever else it does
    const s = f.swing; if (!s) return p; const way = f.yaw >= 0 ? 1 : -1, own = f.action || f.resting || f.loading; s.mixed += ((own ? 1 : 0) - s.mixed) * 0.18; const m = s.mixed, k = f.scale, x = p.x * way * m, y = p.y * m, mix = (a, b) => a + (b - a) * m, H = s.hands.map(([a, b]) => [(a - s.x) / k - x, (b - s.y) / k - y]), free = s.hand ^ 1;
    H[free] = [mix(H[free][0], p.hx1 * way), mix(H[free][1], p.hy1)]; const F = [[p.fx0, p.fy0], [p.fx1, p.fy1]].map(([a, b], i) => [mix(s.feet[i][0], a * way), mix(s.feet[i][1], b)]);
    return { ...p, x, y, vine: 0, abs: 1, tilt: s.tilt + (p.tilt - REST.tilt) * way * m, hx0: H[0][0], hy0: H[0][1], hx1: H[1][0], hy1: H[1][1], fx0: F[0][0], fy0: F[0][1], fx1: F[1][0], fy1: F[1][1] };
  }
  const api = {
    name: 'Gibbon', clips, REST, COATS, solve, draw, drawBones, SE: 0.2, steer, lean,
    reach: 62, scale: SCALE * 0.9, at: { cursor: 0.55, view: 0.54, tile: 0.6 }, deep: 62, disc: ['#e0637c', '#9a78a6', '#d9bcd3'],
    on: { click: 'pick', right: 'toss', hold: 'sing', double: 'flip', scroll: 'twirl', soft: 'sway', hard: 'dizzy' },
    pictures: { walk: 0.1, pick: 0.5, toss: 0.5, sing: 0.4, flip: 0.38, twirl: 0.5, sway: 0.4, dizzy: 0.6, loading: 0.15, sleep: 0.2 },
  };
  if (typeof module !== 'undefined') module.exports = api; else g.Gibbon = api;
})(typeof window !== 'undefined' ? window : globalThis);
