/* Penguin: a round body on two short legs, two flippers and a scarf. It waddles when slow and lies down on its belly to slide when fast. y = 0 is the ground.
   Space, poses and clips work as in shiba.js; it steers like the koi. However it is turned, it rests on the ground: see `high` in solve. */
(function (g) {
  'use strict';
  const { sin, cos, PI, abs, hypot, max } = Math;
  const { TAU, SE, CE, add, sub, mul, dot, nrm, mixV, clamp, smooth, flat, depth, basis, poly, skin, ball, onBall, rimOf, paint, spot, arc, text, S, C, bump, seq, plus } =
    (g.sticker || require('./sticker.js'))(48);
  const { steer } = g.Koi || require('./koi.js');
  const adult = (scarf, end) => ({ back: '#26324f', rim: '#121a30', light: '#40527d', belly: '#fffaf0', shade: '#d3def0', face: '#fffaf0', patch: '#f8b531', beak: '#f08a2c', feet: '#ea8027', pink: '#f7a59a', scarf, end });
  const COATS = {
    red: adult('#dd3f33', '#a82822'), // the one that follows the pointer; then its seven friends
    orange: adult('#f0862f', '#b85c17'), yellow: adult('#f2c12e', '#bb8c12'), green: adult('#4fae5b', '#2f7a3c'), teal: adult('#2fb0ad', '#1b7a7c'), blue: adult('#4a86e8', '#2c5cb0'), violet: adult('#9567dc', '#6841a8'), pink: adult('#ee7fae', '#b94f7e'),
    chick: { back: '#a9b3c4', rim: '#5d6880', light: '#cdd5e1', belly: '#e8ecf3', shade: '#c3ccda', face: '#fffaf0', patch: '#a9b3c4', beak: '#454c5e', feet: '#6a7185', pink: '#f7a59a', scarf: null },
  };
  const COL = { ink: '#141b2c', paper: '#fffdf8' }, SIZE = [22, 31, 20];

  const REST = {
    x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0,           // pitch -1.45 = flat on its belly
    nod: 0, hdYaw: 0, hdRoll: 0,                           // head, against the body
    wingL: 0.2, wingR: 0.2, wave: 0,                       // flippers: 0 along the body, 1.5 straight out; swung forward
    footL: 0, footR: 0, stepL: 0, stepR: 0,                // feet: lifted, set forward
    tail: 0, eye: 1, happy: 0, mouth: 0,
    zzz: 0, stars: 0, notes: 0, heart: 0, thud: 0, fx: 0,  // effects and their phase
  };

  // ---- skeleton ----
  function solve(p) {
    const B = basis(p.yaw, p.pitch, p.roll), W = basis(p.yaw, 0, 0), Bh = basis(p.yaw + p.hdYaw, p.pitch + p.nod, p.roll + p.hdRoll);
    const high = hypot(...SIZE.map((r, i) => r * B[i][1])) + 3, ground = add(mul(W[0], p.x), W[2], p.z), o = add(ground, [0, high + p.y, 0]); // the height at which an ellipsoid turned like this touches the ground
    const at = (x, y, z) => add(add(add(o, B[0], x), B[1], y), B[2], z), up = smooth(B[1][1] * 1.6 - 0.3);
    const wings = [1, -1].map((s) => {
      const a = s > 0 ? p.wingL : p.wingR, out = add(mul(B[0], s * cos(p.wave)), B[2], sin(p.wave)), d = nrm(add(mul(out, sin(a + 0.12)), B[1], -cos(a + 0.12))), root = at(18.5 * s, 13, 0);
      return { s, d, root, mid: add(root, d, 17), tip: add(root, d, 34) };
    });
    const feet = [1, -1].map((s) => { // under it when it stands, trailing when it lies
      const [lift, step] = s > 0 ? [p.footL, p.stepL] : [p.footR, p.stepR], stand = add(add(add(ground, W[0], 9.5 * s), W[2], 9 + step), [0, max(0, p.y) + lift + 2.5, 0]), lie = at(9 * s, -29, -4 - lift * 0.5);
      const heel = mixV(lie, stand, up), toe = nrm(mixV(mul(B[1], -1), add(W[2], W[0], 0.25 * s), up)); return { s, heel, toe: add(heel, toe, 11), side: W[0] };
    });
    return { o, B, Bh, W, ground, body: o, neck: at(0, 23, 1), head: at(0, 37, 2), wings, feet, tail: [at(0, -25, -13), at(6 * p.tail, -34, -23)] };
  }

  // ---- shapes ----
  // a round patch, cut off along the rim where it goes out of sight. For large ones, which paint() of sticker.js would fold to the wrong side
  function patch(e, d, rx, ry) {
    const q = spot(d, rx, ry).map(nrm), n = q.length, seen = q.map((v) => dot(v, e.eye) > 0), first = q.findIndex((_, i) => seen[i] && !seen[(i + n - 1) % n]);
    if (first < 0) return seen[0] ? poly(q.map((v) => onBall(e, v))) : null;
    const rim = (v) => nrm(add(v, e.eye, -dot(v, e.eye))), out = []; let i = 0; while (i < n && seen[(first + i) % n]) out.push(q[(first + i++) % n]);
    const a = rim(out.at(-1)), b = rim(out[0]), m = rim(nrm(d)); return poly([...out, a, nrm(add(a, m)), m, nrm(add(m, b)), b].map((v) => onBall(e, v)));
  }
  function draw(ctx, p, look = {}) {
    const k = solve(p), K = COATS[look.coat || 'red'], edge = [], jobs = [];
    const fill = (P, c) => { if (P) { ctx.fillStyle = c; ctx.fill(P); } }, line = (P, c, w) => { if (P) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(P); } };
    const part = (P, c) => { line(P, K.rim, 2.6); fill(P, c); edge.push(P); }, on = (d, f) => jobs.push([d, f]);
    ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
    const mid = depth(k.body), body = ball(k.body, k.B, SIZE), head = ball(k.head, k.Bh, [16.5, 15.5, 16]);

    for (const f of k.feet) on(depth(f.heel) - 12, () => { for (const t of [-1, 1, 0]) part(skin([[f.heel, 4], [add(f.toe, f.side, 5 * t), 2.8]]), K.feet); });
    on(depth(k.tail[0]) - 4, () => part(skin([[k.tail[0], 7], [k.tail[1], 2]]), K.back));
    on(mid, () => {
      const P = rimOf(body); part(P, K.back); ctx.save(); ctx.clip(P);
      fill(paint(body, spot([-0.45, 0.5, -0.75], 0.42, 0.6)), K.light); fill(patch(body, [0, -0.12, 1], 1.35, 2.3), K.shade); fill(patch(body, [-0.08, -0.04, 1], 1.2, 2.1), K.belly);
      ctx.restore();
    });
    for (const w of k.wings) on(depth(add(w.mid, k.body, -1)) > -3 ? mid + 1 + depth(w.mid) / 1000 : mid - 1, () => { const P = skin([[w.root, 6], [w.mid, 7.5], [w.tip, 3.2]]); part(P, K.back); const f = mul([-0.6, 0.6, 0.3], 2); fill(skin([[add(w.root, f), 2.4], [add(w.mid, f), 3], [add(w.tip, f, 0.4), 1.2]]), K.light); });
    if (K.scarf) on((mid + depth(k.head)) / 2 + 2, () => {
      const ring = ball(k.neck, k.B, [19, 6.4, 17.5]), a = add(add(k.neck, k.B[0], 13), k.B[2], 11), down = nrm(add(mul(k.B[1], -1), k.B[0], 0.35 + 0.5 * p.tail)), b = add(a, down, 19);
      const tail = skin([[a, 4.6], [b, 5.4]]), behind = depth(add(a, k.neck, -1)) < 0; if (!behind) { part(rimOf(ring), K.scarf); part(tail, K.scarf); line(poly([flat(add(b, k.B[0], -5)), flat(add(b, k.B[0], 5))], false), K.end, 2.4); } else { part(tail, K.scarf); part(rimOf(ring), K.scarf); }
      ctx.save(); ctx.clip(rimOf(ring)); fill(paint(ring, spot([0, -1, 0], 1.2, 1.2)), K.end); ctx.restore();
    });
    on(depth(k.head) + 3, () => {
      const H = k.Bh, hd = (x, y, z) => add(add(add(k.head, H[0], x), H[1], y), H[2], z), ahead = depth(H[2]) > -0.2;
      const beak = () => { const open = 5 * p.mouth, a = hd(0, -3, 13.5); if (p.mouth > 0.06) part(skin([[a, 4], [hd(0, -5 - open, 20), 1.6]]), '#b4462f'); part(skin([[a, 4.6], [hd(0, -4 + open * 0.5, 22), 1.6]]), K.beak); };
      if (!ahead) beak();
      const P = rimOf(head); part(P, K.back); ctx.save(); ctx.clip(P);
      fill(paint(head, spot([-0.5, 0.75, -0.2], 0.34, 0.28)), K.light);
      for (const s of [1, -1]) fill(patch(head, [0.95 * s, -0.42, 0.12], 0.34, 0.4), K.patch);
      for (const s of [1, -1]) fill(patch(head, [0.44 * s, 0.02, 0.88], 0.5, 0.52), K.face); fill(patch(head, [0, -0.5, 0.86], 0.66, 0.42), K.face); ctx.restore();
      for (const s of [1, -1]) {
        fill(paint(head, spot([0.72 * s, -0.36, 0.66], 0.17, 0.11)), K.pink); const e = [0.54 * s, 0.08, 0.83];
        if (p.eye > 0.3 && p.happy < 0.5) { fill(paint(head, spot(e, 0.19, 0.23 * p.eye)), COL.ink); const shine = nrm(add(e, [-0.05, 0.1, 0])); if (dot(shine, head.eye) > 0.1) fill(paint(head, spot(shine, 0.07, 0.075 * p.eye)), COL.paper); }
        else line(paint(head, arc(e, 0.2, p.happy >= 0.5 ? 0.17 : -0.12), false), COL.ink, 2.4);
      }
      if (ahead) beak();
    });
    jobs.sort((a, b) => a[0] - b[0]).forEach((j) => j[1]());

    ctx.globalCompositeOperation = 'destination-over';
    if (look.edge !== false) for (const P of edge) line(P, COL.paper, 8);
    const [gx, gy] = flat(k.ground), far = clamp(1 - p.y / 90, 0.5), flatOut = 1 - abs(k.B[1][1]); // the shadow is long when it lies down
    for (const grow of [-3, 1, 5]) { const P = new Path2D(), [fx, fz] = [k.W[2][0], k.W[2][2]]; for (const u of [-14, 0, 14]) { const x = gx + 7 + u * fx * flatOut, y = gy + 4 + u * fz * flatOut * SE, R = (23 + grow) * far; P.moveTo(x + R, y); P.ellipse(x, y, R, R * SE * 0.85, 0, 0, TAU); } fill(P, 'rgba(38,66,132,.15)'); }
    ctx.globalCompositeOperation = 'source-over';

    // effects
    const [hx, hy] = flat(k.head), [mx, my] = onBall(head, [0, 0, 1.6]);
    if (p.thud > 0.02) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, u = clamp(p.fx), r = 24 + 40 * u; ctx.globalAlpha = p.thud * (1 - u); const P = new Path2D(); P.arc(gx + cos(a) * r, gy + 6 + sin(a) * r * SE - 14 * sin(PI * u), 5 * (1 - 0.4 * u), 0, TAU); line(P, '#9db9e4', 2); fill(P, COL.paper); }
    if (p.zzz > 0.02) for (let i = 0; i < 3; i++) { const u = (p.fx + i / 3) % 1; ctx.globalAlpha = p.zzz * sin(PI * u); text(ctx, 'z', hx + 18 + 16 * u + 3 * sin(u * 9), hy - 16 - 30 * u, 11 + 9 * u, COL.ink); }
    if (p.stars > 0.02) for (let i = 0; i < 4; i++) { const a = (p.fx + i / 4) * TAU; ctx.globalAlpha = p.stars; text(ctx, '★', hx + 27 * cos(a), hy - 18 + 9 * sin(a), 13, '#d99a14'); }
    if (p.notes > 0.02) for (let i = 0; i < 4; i++) { const u = p.fx * 1.6 - i * 0.18; if (u <= 0 || u >= 1) continue; ctx.globalAlpha = p.notes * Math.min(1, (1 - u) * 3); text(ctx, i % 2 ? '♪' : '♫', mx + (i % 2 ? 17 : -13) + 10 * sin(i * 2 + 4 * u), my - 16 - 36 * u, 16, '#c9372b'); }
    if (p.heart > 0.02) for (let i = 0; i < 3; i++) { const u = (p.fx * 1.4 + i / 3) % 1; ctx.globalAlpha = p.heart * sin(PI * u); text(ctx, '♥', hx + [-22, 20, 2][i] + 4 * sin(u * 7 + i), hy - 12 - 26 * u, 14, '#e2503f'); }
    ctx.restore();
  }
  function drawBones(ctx, p) {
    const k = solve(p); ctx.save(); ctx.strokeStyle = ctx.fillStyle = '#e0522f'; ctx.lineWidth = 1.6;
    for (const c of [[add(k.head, k.Bh[2], 24), k.head, k.neck, k.body, ...k.tail], ...k.wings.map((w) => [k.neck, w.root, w.mid, w.tip]), ...k.feet.map((f) => [k.body, f.heel, f.toe])]) { ctx.stroke(poly(c.map(flat), false)); for (const q of c) ctx.fill(skin([[q, 2]])); }
    ctx.restore();
  }

  // ---- clips ----
  const P = (o) => ({ ...REST, ...o }), hold = (t, a = 6, b = 6) => smooth(t * a) * smooth((1 - t) * b);
  const SLIDE = P({ pitch: -1.42, nod: 1.2, wingL: 0.55, wingR: 0.55 }), LIE = { ...SLIDE, wingL: 0.75, wingR: 0.75, nod: 1.15 }, NAP = { ...LIE, nod: 0.95, eye: 0, hdRoll: 0.16 };
  const FAINT = P({ yaw: 2 * TAU, pitch: 1.5, nod: -0.7, wingL: 1.4, wingR: 1.4, eye: 0, mouth: 0.6, stars: 1 }), SIT = P({ pitch: 0.1, wingL: 0.35, wingR: 0.35 });
  const HUG = P({ pitch: -0.2, nod: -0.35, wingL: 1.05, wingR: 1.05, wave: 1.15, happy: 1, y: -2 }), waddle = (t, k = 1) => ({ roll: 0.17 * k * S(t), x: 3 * k * S(t), hdRoll: -0.12 * k * S(t), y: 1.5 * k * abs(S(t)), footL: 8 * k * max(0, -S(t)), footR: 8 * k * max(0, S(t)), stepL: -7 * k * C(t), stepR: 7 * k * C(t), tail: k * S(t) });
  const clips = {
    idle: { label: 'Idle', dur: 4, loop: true, pose: (t) => plus(REST, { y: 0.5 * S(2 * t), hdYaw: 0.3 * S(t), nod: 0.05 * S(2 * t), wingL: 0.06 + 0.06 * S(2 * t), wingR: 0.06 + 0.06 * S(2 * t), tail: bump(t, 0.4, 0.05) - bump(t, 0.46, 0.05), eye: -bump(t, 0.62, 0.03) }) },
    walk: { label: 'Waddle', dur: 0.7, loop: true, travel: 34, pose: (t) => plus(REST, { ...waddle(t), wingL: 0.4 + 0.12 * S(t), wingR: 0.4 - 0.12 * S(t) }) },
    run: { label: 'Belly slide', dur: 0.8, loop: true, travel: 300, pose: (t) => plus(SLIDE, { y: 1.2 * abs(S(t)), roll: 0.05 * S(t), wingL: 0.2 * S(2 * t), wingR: 0.2 * S(2 * t), footL: 5 * S(2 * t), footR: -5 * S(2 * t), happy: 0 }) },
    sit: { label: 'Preen', dur: 4, loop: true, pose: (t) => { const k = bump(t, 0.35, 0.3); return plus(SIT, { hdYaw: 0.95 * k, nod: -0.55 * k + 0.09 * k * S(8 * t), wingL: 0.7 * k, mouth: 0.25 * k * max(0, S(8 * t)), eye: -0.55 * k - bump(t, 0.8, 0.03), tail: bump(t, 0.85, 0.06) }); } },
    loading: { label: 'Loading', dur: 1.2, loop: true, pose: (t) => plus(REST, { ...waddle(t * 3), yaw: t * TAU, x: 0, z: 14, wingL: 1.1 + 0.2 * S(3 * t), wingR: 1.1 - 0.2 * S(3 * t), happy: 1 }) },
    lie: { label: 'Lie down', dur: 1.2, pose: seq([0, REST], [0.3, P({ pitch: 0.16, wingL: 1.2, wingR: 1.2 })], [0.7, { ...LIE, y: 3 }], [1, LIE]) },
    sleep: { label: 'Sleep', dur: 3.6, loop: true, pose: (t) => ({ ...plus(NAP, { y: 0.8 + 0.8 * S(t), nod: 0.04 * S(t), wingL: 0.05 * S(t), wingR: 0.05 * S(t) }), zzz: 1, fx: t }) },
    wake: { label: 'Wake up', dur: 1.1, pose: (t) => plus(seq([0, NAP], [0.3, { ...LIE, nod: 1.4 }], [0.62, P({ pitch: 0.12, wingL: 1.3, wingR: 1.3, mouth: 0.7, eye: 0 })], [1, REST])(t), { hdYaw: 0.3 * S(5 * t) * bump(t, 0.75, 0.2) }) },
    peck: { label: 'Peck', dur: 0.55, pose: seq([0, REST], [0.3, P({ pitch: 0.22, nod: 0.25, wingL: 0.9, wingR: 0.9 })], [0.5, P({ pitch: -0.6, nod: -0.3, z: 8, wingL: 1.1, wingR: 1.1, eye: 0.6 })], [0.62, P({ pitch: -0.52, nod: -0.2, z: 7, wingL: 0.9, wingR: 0.9 })], [1, REST]) },
    stomp: { label: 'Stomp', dur: 0.75, pose: (t) => ({ ...seq([0, REST], [0.3, P({ y: 15, footL: 5, footR: 5, wingL: 1.4, wingR: 1.4, nod: 0.2 })], [0.44, P({ wingL: 0.8, wingR: 0.8, nod: -0.2, happy: 0 })], [0.6, P({ wingL: 0.5, wingR: 0.5 })], [1, REST])(t), thud: t > 0.42 ? smooth((1 - t) * 6) : 0, fx: clamp((t - 0.42) / 0.55) }) },
    hug: { label: 'Keep warm', dur: 2.2, pose: (t) => { const p = seq([0, REST], [0.16, HUG], [0.86, HUG], [1, REST])(t), k = hold(t, 5, 6); return plus(p, { roll: 0.07 * k * S(2 * t), heart: k, fx: t }); } },
    call: { label: 'Call', dur: 1.4, pose: (t) => { const k = hold(t, 7, 5); return plus(REST, { nod: 0.5 * k, pitch: 0.12 * k, mouth: k * (0.6 + 0.4 * S(7 * t)), wingL: 0.75 * k + 0.15 * k * S(7 * t), wingR: 0.75 * k + 0.15 * k * S(7 * t), notes: k, fx: t }); } },
    spin: { label: 'Belly spin', dur: 1.2, pose: (t) => { const p = seq([0, REST], [0.2, SLIDE], [0.8, SLIDE], [1, REST])(t), k = bump(t, 0.5, 0.45); return plus(p, { yaw: 2 * TAU * smooth((t - 0.08) / 0.84), wingL: 0.8 * k, wingR: 0.8 * k, happy: k }); } },
    happy: { label: 'Happy flap', dur: 1.3, pose: (t) => { const k = hold(t), a = abs(S(1.5 * t)); return plus(REST, { y: 13 * k * a, happy: k, wingL: k * (0.9 + 0.5 * S(6 * t)), wingR: k * (0.9 + 0.5 * S(6 * t)), roll: 0.14 * k * S(1.5 * t), nod: 0.2 * k, mouth: 0.5 * k, tail: k * S(6 * t), footL: 4 * k * a, footR: 4 * k * a }); } },
    dizzy: { label: 'Spin and faint', dur: 2.7, pose: (t) => ({ ...seq([0, REST], [0.38, P({ yaw: 2 * TAU, wingL: 1.3, wingR: 1.3, roll: 0.15 })], [0.5, FAINT], [0.8, FAINT], [1, P({ yaw: 2 * TAU })])(t), fx: (t * 4) % 1 }) },
    stretch: { label: 'Shake off snow', dur: 1.4, pose: (t) => { const k = hold(t, 5, 5); return plus(REST, { yaw: 0.2 * k * S(7 * t), hdYaw: -0.35 * k * S(7 * t - 0.1), wingL: k * (0.7 + 0.35 * S(7 * t)), wingR: k * (0.7 - 0.35 * S(7 * t)), eye: -k, tail: k * S(7 * t), thud: 0.8 * k, fx: t }); } },
  };

  const api = {
    name: 'Penguin', clips, REST, COATS, solve, draw, drawBones, SE, steer, lean: (f, p) => ({ ...p, roll: p.roll + (f.curve || 0) * (f.state === 'run' ? 0.4 : 0.08) }),
    reach: 52, scale: 0.72, at: { cursor: 0.62, view: 0.68, tile: 0.74 }, deep: 0,
    disc: ['#dd3f33', '#8fb0dc', '#dbe8f8'],
    on: { click: 'peck', right: 'stomp', hold: 'hug', double: 'call', scroll: 'spin', soft: 'happy', hard: 'dizzy' },
    pictures: { walk: 0.2, peck: 0.5, stomp: 0.3, hug: 0.4, call: 0.4, spin: 0.4, happy: 0.3, dizzy: 0.65, loading: 0.1, sleep: 0.2 },
  };
  if (typeof module !== 'undefined') module.exports = api; else g.Penguin = api;
})(typeof window !== 'undefined' ? window : globalThis);
