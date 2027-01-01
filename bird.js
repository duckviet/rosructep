/* Swallow: a body, a head, two jointed wings and a forked tail, seen from above. y = 0 is the height it flies at.
   Space, poses and clips work as in shiba.js; it steers like the koi, and leans into its turns. */
(function (g) {
  'use strict';
  const { sin, cos, PI, min } = Math;
  const { TAU, SE, CE, add, sub, mul, dot, nrm, mixV, clamp, smooth, flat, depth, basis, turn, poly, skin, ball, onBall, rimOf, paint, spot, text, S, C, bump, seq, plus } =
    (g.sticker || require('./sticker.js'))(48);
  const { steer } = g.Koi || require('./koi.js');
  const COATS = {
    blue: { back: '#2b468f', rim: '#16234d', wing: '#22376f', cover: '#3d5fb4', line: '#16234d', under: '#a9b6dc', belly: '#fff1dd', face: '#d9602f', sheen: '#5f86d8', beak: '#2b2420', pink: '#f39a86' },
    white: { back: '#fbf7ee', rim: '#9aa6bd', wing: '#dfe5ee', cover: '#fffdf6', line: '#a9b4c8', under: '#c3cde0', belly: '#fffaf0', face: '#fbf7ee', sheen: '#ffffff', beak: '#f0913a', pink: '#f7c4b4' },
  };
  const COL = { ink: '#17222b', paper: '#fffdf8' };

  const REST = {
    x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0,        // x, z: offset sideways and along its heading
    wingL: 0.12, wingR: 0.12, tip: 0, fold: 0, sweep: 0, // lift of each wing, extra lift of the outer part, 1 = closed along the body, swept back
    fan: 0.3, wag: 0, nod: 0,                            // tail: spread, up and down; head: up and down
    eye: 1, happy: 0, mouth: 0,
    zzz: 0, stars: 0, notes: 0, gust: 0, cloud: 0, fx: 0, // effects and their phase
  };

  // ---- skeleton ----
  function solve(p) {
    const B = basis(p.yaw, p.pitch, p.roll), W = basis(p.yaw, 0, 0), o = add(add([0, p.y, 0], W[2], p.z), W[0], p.x), [lat, up, fwd] = B, Bh = basis(p.yaw, p.pitch + p.nod, p.roll);
    const at = (x, y, z) => add(add(add(o, lat, x), up, y), fwd, z), wings = [1, -1].map((s) => {
      const lift = s > 0 ? p.wingL : p.wingR, open = 1 - 0.8 * p.fold;
      const part = (sweep, a) => { const out = add(mul(lat, s * cos(a)), up, sin(a)); return { d: add(mul(out, cos(sweep)), fwd, -sin(sweep)), c: add(mul(fwd, -cos(sweep)), out, -sin(sweep)) }; }; // along the wing, and back across it
      const I = part(-0.32 + 1.55 * p.fold + 0.3 * p.sweep, lift * 0.8 * open), O = part(0.4 + 1.05 * p.fold + 0.55 * p.sweep, (lift * 1.15 + p.tip) * open), root = at(6 * s, 5, 6), wrist = add(root, I.d, 25), tip = add(wrist, O.d, 47);
      return { s, I, O, root, wrist, tip, top: depth(add(mul(up, cos(lift * open)), lat, -s * sin(lift * open))) > 0 };
    });
    const tail = [1, -1].map((s) => [at(2 * s, 1, -17), at((4 + 8 * p.fan) * s, 1 + 6 * p.wag, -34), at((7 + 21 * p.fan) * s, 1 + 15 * p.wag, -58)]);
    return { o, B, Bh, body: o, head: at(0, 6, 20), wings, tail };
  }

  // ---- shapes ----
  const curve = (...q) => { const P = new Path2D(), f = q.map((v) => (Array.isArray(v[0]) ? v.map(flat) : flat(v))); P.moveTo(...f[0]); for (const v of f.slice(1)) P.quadraticCurveTo(...v[0], ...v[1]); P.closePath(); return P; }; // start, then [control, end] ...
  function draw(ctx, p, look = {}) {
    const k = solve(p), K = COATS[look.coat || 'blue'], [lat, up, fwd] = k.B, edge = [];
    const fill = (P, c) => { if (P) { ctx.fillStyle = c; ctx.fill(P); } }, line = (P, c, w) => { if (P) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(P); } };
    const part = (P, c) => { line(P, K.rim, 2.4); fill(P, c); edge.push(P); };
    ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';

    const tail = () => {
      const [[a, b, c], [d, e, f]] = k.tail, mid = add(mixV(b, e, 0.5), fwd, -3); part(curve(a, [b, mid], [e, d], [mixV(a, d, 0.5), a]), K.wing);
      for (const [q, r, t] of [[a, b, c], [d, e, f]]) { const w = nrm(sub(a, d)), side = dot(sub(q, k.o), lat) > 0 ? 1 : -1; part(curve(add(q, w, 2.5 * side), [add(r, w, 3.5 * side), t], [add(r, w, -4.5 * side), add(q, w, -2 * side)]), K.wing); }
      for (const [q, r, t] of [[a, b, c], [d, e, f]]) fill(skin([[mixV(q, r, 0.95), 1.5], [mixV(r, t, 0.3), 1.1]]), K.under); // the pale spots of a barn swallow
    };
    const wing = ({ I, O, root, wrist, tip, top }) => {
      const along = (t, back) => add(mixV(wrist, tip, t), O.c, back), inner = (t, back) => add(mixV(root, wrist, t), mixV(I.c, O.c, t * 0.5), back);
      // the hind edge, feather by feather, from the tip to the body: each ends in a round tip
      const ends = [[0.8, 7.5], [0.58, 12], [0.36, 15], [0.14, 16.5]].map((q) => along(...q)).concat([[0.72, 16.5], [0.36, 16], [0, 15]].map((q) => inner(...q))), notch = ends.map((q, i) => add(mixV(i ? ends[i - 1] : tip, q, 0.62), O.c, -2.6));
      part(curve(add(root, I.c, -6), [add(wrist, I.c, -5), along(0.3, -3)], [along(0.66, -3), tip], ...ends.flatMap((q, i) => [[mixV(i ? ends[i - 1] : tip, notch[i], 0.6), notch[i]], [add(mixV(notch[i], q, 0.35), O.c, 2.6), q]])), top ? K.wing : K.under);
      ctx.globalAlpha = 0.55; ends.slice(0, 6).forEach((q, i) => line(poly([flat(i < 4 ? along(0.62 - i * 0.18, 2) : inner(0.75 - (i - 4) * 0.36, 6)), flat(add(q, O.c, -1.5))], false), top ? K.cover : K.line, 1.1)); ctx.globalAlpha = 1;
      if (top) { fill(curve(add(root, I.c, -5), [add(wrist, I.c, -4), along(0.5, -1.6)], [along(0.2, 7), inner(0.8, 8)], [inner(0.4, 11), inner(0, 9)]), K.cover); fill(curve(add(root, I.c, -4.4), [add(wrist, I.c, -3.4), along(0.3, -1.6)], [add(wrist, O.c, 3), inner(0, 2.5)]), K.sheen); }
    };
    const body = ball(k.body, k.B, [11.5, 11, 21]), head = ball(k.head, k.Bh, [10.8, 10.6, 11.6]);
    const nape = skin([[add(k.o, fwd, 9), 10], [k.head, 9.8]]), mantle = () => { ctx.save(); ctx.clip(rimOf(body)); fill(skin(k.wings.map((w) => [add(w.root, lat, -w.s * 1.5), 7.5])), K.back); ctx.restore(); }; // the mantle covers where the wings are set in
    const torso = () => { const P = rimOf(body), s = depth(up) > 0 ? 1 : -1; line(rimOf(head), K.rim, 2.4); line(nape, K.rim, 2.4); part(P, s > 0 ? K.belly : K.back); ctx.save(); ctx.clip(P); fill(paint(body, spot([0, s, 0], 3.4, 3.4)), s > 0 ? K.back : K.belly); ctx.restore(); line(P, K.rim, 1.4); fill(nape, s > 0 ? K.back : K.belly); edge.push(nape); };
    const beak = () => { const h = k.Bh, a = add(k.head, h[2], 10), open = 4 * p.mouth, w = mul(h[0], 3.6); for (const [y, c] of [[-1 - open, K.face], [1 + open * 0.4, K.beak]]) { const P = poly([add(a, w), add(add(a, h[2], 7.5), h[1], y - 1), sub(a, w), add(a, h[1], y > 0 ? 3 : -3)].map(flat)); part(P, c); } };
    const face = () => {
      const front = depth(k.Bh[2]) > 0; if (!front) beak();
      const P = rimOf(head); fill(P, K.back); edge.push(P); ctx.save(); ctx.clip(P); fill(paint(head, spot([0, -0.85, 0.6], 1, 0.7)), K.belly); fill(paint(head, spot([0, -0.35, 1], 0.6, 0.5)), K.face); fill(paint(head, spot([0, 0.42, 0.92], 0.42, 0.3)), K.face); fill(paint(head, spot([0.3, 0.95, -0.15], 0.3, 0.2)), K.sheen); ctx.restore();
      for (const s of [1, -1]) {
        fill(paint(head, spot([0.8 * s, -0.22, 0.6], 0.17, 0.12)), K.pink); const e = [0.76 * s, 0.24, 0.6];
        if (p.eye > 0.3 && p.happy < 0.5) { fill(paint(head, spot(e, 0.33, 0.33 * p.eye)), COL.paper); fill(paint(head, spot(e, 0.26, 0.26 * p.eye)), COL.ink); const shine = nrm(add(e, [-0.04 * s, 0.1, 0.03])); if (dot(shine, head.eye) > 0.1) fill(paint(head, spot(shine, 0.1, 0.1 * p.eye)), COL.paper); }
        else line(paint(head, [-1, -0.5, 0, 0.5, 1].map((t) => add(e, [-0.14 * s * t, (p.happy >= 0.5 ? 0.18 : -0.12) * (1 - t * t), 0.2 * t])), false), K === COATS.blue ? COL.paper : COL.ink, 2.2);
      }
      if (front) beak();
    };
    const upright = depth(up) > 0, ahead = depth(fwd) > -0.1, wings = [...k.wings].sort((a, b) => depth(sub(a.tip, a.root)) - depth(sub(b.tip, b.root)));
    if (!upright) wings.forEach(wing);
    const over = () => { if (upright) { wings.forEach(wing); mantle(); } };
    if (ahead) { tail(); torso(); over(); face(); } else { tail(); torso(); face(); over(); }

    ctx.globalCompositeOperation = 'destination-over';
    if (look.edge !== false) for (const P of edge) line(P, COL.paper, 9);
    const [ox, oy] = flat([k.o[0], 0, k.o[2]]);
    if (p.cloud > 0.02) { // the cloud it sleeps on
      const puffs = [[-34, 15, 13], [-16, 9, 19], [8, 8, 21], [30, 13, 16], [-2, 18, 17]], all = (dx, dy, grow) => { const P = new Path2D(); for (const [x, y, r] of puffs) { P.moveTo(ox + x + r + grow, oy + y); P.arc(ox + x + dx, oy + y + dy, (r + grow) * p.cloud, 0, TAU); } return P; };
      fill(all(-1, -2, -2), '#fffdf6'); fill(all(1, 4, 0), '#c3cfec'); fill(all(1, 3, 3), COL.paper);
    }
    ctx.globalCompositeOperation = 'source-over';

    // effects
    const [hx, hy] = flat(k.head), [mx, my] = onBall(head, [0, 0, 1.6]);
    if (p.gust > 0.02) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.4, u = clamp(p.fx * 1.2 - (i % 2) * 0.12); if (!u) continue; const P = new Path2D(), r = 26 + 44 * u; P.ellipse(ox, oy + 6, r, r * SE, 0, a, a + 0.55); ctx.globalAlpha = p.gust * (1 - u); line(P, COL.paper, 6); line(P, '#8fb4dc', 2.6); }
    if (p.zzz > 0.02) for (let i = 0; i < 3; i++) { const u = (p.fx + i / 3) % 1; ctx.globalAlpha = p.zzz * sin(PI * u); text(ctx, 'z', hx + 14 + 16 * u + 3 * sin(u * 9), hy - 14 - 30 * u, 11 + 9 * u, COL.ink); }
    if (p.stars > 0.02) for (let i = 0; i < 4; i++) { const a = (p.fx + i / 4) * TAU; ctx.globalAlpha = p.stars; text(ctx, '★', hx + 24 * cos(a), hy - 14 + 9 * sin(a), 13, '#d99a14'); }
    if (p.notes > 0.02) for (let i = 0; i < 4; i++) { const u = p.fx * 1.6 - i * 0.18; if (u <= 0 || u >= 1) continue; ctx.globalAlpha = p.notes * min(1, (1 - u) * 3); text(ctx, i % 2 ? '♪' : '♫', mx + (i % 2 ? 16 : -10) + 10 * sin(i * 2 + 4 * u), my - 14 - 38 * u, 15, '#c9472a'); }
    ctx.restore();
  }
  function drawBones(ctx, p) {
    const k = solve(p); ctx.save(); ctx.strokeStyle = ctx.fillStyle = '#e0522f'; ctx.lineWidth = 1.6;
    const back = add(k.o, k.B[2], -17); for (const c of [[add(k.head, k.Bh[2], 18), k.head, k.o, back], ...k.wings.map((w) => [k.o, w.root, w.wrist, w.tip]), ...k.tail.map((t) => [back, ...t.slice(1)])]) { ctx.stroke(poly(c.map(flat), false)); for (const q of c) ctx.fill(skin([[q, 2]])); }
    ctx.restore();
  }

  // ---- clips ----
  const P = (o) => ({ ...REST, ...o }), beat = (t, size = 0.75, mid = 0.2) => ({ wingL: mid + size * C(t), wingR: mid + size * C(t), tip: 0.55 * size * S(t), y: -3.5 * size * S(t) }); // the tips lag behind; the body rises on the stroke
  const OPEN = P({ wingL: 0.2, wingR: 0.2 }), PERCH = P({ fold: 1, fan: 0.1, y: 1, cloud: 1, wingL: 0, wingR: 0 }), NAP = { ...PERCH, eye: 0, nod: -0.35 };
  const TUCK = { ...OPEN, fold: 0.7 }, FAINT = { ...OPEN, yaw: 2 * TAU, roll: PI, eye: 0, mouth: 0.7, stars: 1, wingL: -0.3, wingR: -0.3, fan: 0.6, y: -6 };
  const clips = {
    idle: { label: 'Hover', dur: 1.8, loop: true, pose: (t) => P({ ...beat(t * 4, 0.7), pitch: 0.25, fan: 0.5 + 0.1 * S(t), eye: 1 - bump(t, 0.6, 0.05) }) },
    walk: { label: 'Fly', dur: 0.5, loop: true, travel: 105, pose: (t) => P({ ...beat(t, 0.72), wag: 0.12 * S(t) }) },
    run: { label: 'Dart', dur: 0.4, loop: true, travel: 210, pose: (t) => P({ ...beat(t, 0.42, 0.05), sweep: 0.85, fan: 0, pitch: -0.08 }) },
    sit: { label: 'Glide', dur: 4, loop: true, pose: (t) => P({ wingL: 0.2 + 0.1 * S(t), wingR: 0.2 - 0.1 * S(t), tip: 0.12 + 0.05 * S(3 * t), roll: 0.13 * S(t), y: 2 * S(2 * t), fan: 0.6, nod: 0.12 * S(t), eye: 1 - bump(t, 0.45, 0.025) }) },
    loading: { label: 'Loading', dur: 1.2, loop: true, pose: (t) => P({ ...beat(t * 2, 0.3), yaw: -t * TAU, x: 28, roll: 0.5, fan: 0.5 }) },
    lie: { label: 'Land on a cloud', dur: 1.6, pose: (t) => { const p = seq([0, OPEN], [0.35, { ...OPEN, pitch: 0.4, fan: 0.9, cloud: 0.7, y: 8 }], [0.6, { ...OPEN, cloud: 1, y: 1, fan: 0.4 }], [1, PERCH])(t), k = bump(t, 0.35, 0.3); return plus(p, { wingL: 0.6 * k * C(5 * t), wingR: 0.6 * k * C(5 * t) }); } },
    sleep: { label: 'Sleep', dur: 3.6, loop: true, pose: (t) => ({ ...NAP, y: 1 + 0.9 * S(t), nod: -0.35 + 0.05 * S(t), zzz: 1, fx: t }) },
    wake: { label: 'Wake up', dur: 0.9, pose: seq([0, NAP], [0.3, { ...PERCH, mouth: 0.9, eye: 0, nod: 0.3 }], [0.55, { ...PERCH, fold: 0.4, wingL: 0.8, wingR: 0.8, cloud: 0.7 }], [1, OPEN]) },
    snap: { label: 'Catch', dur: 0.6, pose: seq([0, OPEN], [0.22, { ...OPEN, z: -6, mouth: 0.4, wingL: 0.7, wingR: 0.7 }], [0.42, { ...TUCK, z: 14, mouth: 1, nod: 0.15 }], [0.56, { ...TUCK, z: 13, mouth: 0, happy: 1, wingL: -0.3, wingR: -0.3 }], [0.8, { ...OPEN, z: 4, happy: 1, wingL: 0.6, wingR: 0.6 }], [1, OPEN]) },
    gust: { label: 'Wing gust', dur: 0.75, pose: (t) => ({ ...seq([0, OPEN], [0.3, { ...OPEN, wingL: 1.25, wingR: 1.25, pitch: 0.4, fan: 1 }], [0.48, { ...OPEN, wingL: -0.8, wingR: -0.8, pitch: 0.2, y: 9, fan: 1 }], [1, OPEN])(t), gust: t > 0.38 ? smooth((1 - t) * 5) : 0, fx: clamp((t - 0.38) / 0.62) }) },
    climb: { label: 'Soar up', dur: 1.4, pose: (t) => { const k = bump(t, 0.48, 0.48), f = bump(t, 0.25, 0.25); return P({ y: 46 * k, pitch: 0.7 * S(t) * (t < 0.5 ? 1 : 0.7), wingL: 0.2 + 0.7 * f * C(5 * t), wingR: 0.2 + 0.7 * f * C(5 * t), tip: 0.2 * k, fan: 0.3 + 0.7 * k, happy: k, mouth: 0.5 * k }); } },
    chirp: { label: 'Chirp', dur: 1.5, pose: (t) => { const k = smooth(t * 7) * smooth((1 - t) * 5); return plus(P(beat(t * 3, 0.4)), { mouth: k * (0.5 + 0.4 * S(6 * t)), nod: 0.35 * k, notes: k, fx: t, fan: 0.3 * k }); } },
    roll: { label: 'Barrel roll', dur: 0.95, pose: (t) => { const k = bump(t, 0.5, 0.5); return plus(OPEN, { roll: TAU * smooth((t - 0.08) / 0.84), y: 10 * k, z: 6 * k, sweep: 0.5 * k, happy: k }); } },
    happy: { label: 'Happy flutter', dur: 1.2, pose: (t) => { const k = smooth(t * 6) * smooth((1 - t) * 6); return plus(OPEN, { happy: k, wingL: 0.75 * k * C(6 * t), wingR: 0.75 * k * C(6 * t), roll: 0.35 * k * S(3 * t), y: 7 * k * Math.abs(S(1.5 * t)), fan: 0.6 * k, mouth: 0.4 * k, wag: 0.4 * k * S(6 * t) }); } },
    dizzy: { label: 'Spin and faint', dur: 2.6, pose: (t) => ({ ...seq([0, OPEN], [0.1, { ...OPEN, roll: 0.6 }], [0.36, { ...OPEN, roll: 0.6, yaw: 2 * TAU }], [0.5, FAINT], [0.8, { ...FAINT, y: -9, wingL: -0.1, wingR: -0.45 }], [0.92, { ...OPEN, yaw: 2 * TAU }], [1, { ...OPEN, yaw: 2 * TAU }])(t), fx: (t * 4) % 1 }) },
    stretch: { label: 'Show off', dur: 2, pose: (t) => { const k = smooth(t * 4) * smooth((1 - t) * 4); return plus(OPEN, { fan: 0.7 * k, tip: 0.35 * k, wingL: 0.3 * k * S(2 * t), wingR: 0.3 * k * S(2 * t), roll: 0.2 * k * S(t), happy: k, nod: 0.2 * k }); } },
  };

  const api = {
    name: 'Swallow', clips, REST, solve, draw, drawBones, SE, steer, lean: (f, p) => ({ ...p, roll: p.roll + 0.55 * (f.curve || 0), cloud: f.nested ? 0 : p.cloud }),
    reach: 52, scale: 0.72, at: { cursor: 0.52, view: 0.48, tile: 0.54 }, deep: 40 * CE,
    disc: ['#cf5630', '#7fa6cf', '#b5d3ea'],
    on: { click: 'snap', right: 'gust', hold: 'climb', double: 'chirp', scroll: 'roll', soft: 'happy', hard: 'dizzy' },
    pictures: { walk: 0.05, snap: 0.42, gust: 0.52, climb: 0.2, chirp: 0.5, roll: 0.35, happy: 0.44, dizzy: 0.65, loading: 0.1, sleep: 0.2 },
  };
  if (typeof module !== 'undefined') module.exports = api; else g.Swallow = api;
})(typeof window !== 'undefined' ? window : globalThis);
