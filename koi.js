/* Koi: a fish with a bending spine, seen from above. y = 0 is the plane it swims in, the pond's floor lies DEEP below.
   Space, poses and clips work as in shiba.js. The swimming wave is kept as two numbers (sine and cosine part), so clips blend without a whip. */
(function (g) {
  'use strict';
  const { sin, cos, PI, min, max, exp, atan2, hypot } = Math;
  const { TAU, SE, CE, add, sub, mul, dot, nrm, mixV, clamp, smooth, wrap, flat, depth, basis, turn, poly, skin, ball, onBall, paint, spot, arc, text, S, C, bump, seq, plus } =
    (g.sticker || require('./sticker.js'))(48);
  // The one you play is black, the shoal is red. For the white one with red and black blotches, make 'kohaku' the default coat in draw().
  const COATS = {
    black: { skin: '#22272d', rim: '#0f1216', fin: '#4b5661', tip: '#8896a1', ray: '#a5b1ba', scale: '#5b6670', sheen: '#46525e', belly: '#aaa79e', ring: '#f5cf6b', line: '#e6d6a6', pink: '#b0605a' },
    gold: { skin: '#e6ae35', rim: '#9c6514', fin: '#f4cd68', ray: '#c08a26', scale: '#a86f16', tip: '#fff0bd', sheen: '#f7cf66', belly: '#fff1c9', ring: '#fff3c4', line: '#6b430c', pink: '#f08a4a' },
    red: { skin: '#d62a1c', rim: '#8e150e', fin: '#e4513a', ray: '#a81f14', scale: '#a51c12', tip: '#f7a48c', sheen: '#ea4b36', belly: '#f7b49c', line: '#4a0b07', pink: '#f0785f' },
    kohaku: { skin: '#fff0e2', rim: '#d99a78', fin: '#ffcfad', ray: '#eba477', tip: '#fff3e6', sheen: '#fffaf3', belly: '#ffffff', line: '#17222b', pink: '#f59a8c', red: '#e2492b', black: '#2a2b33' },
  };
  // the same fish in watercolour, for look.wash: a pale ground, the pigment that gathers at its edge, and pools of paint: lit ones for the back, cool ones for the flanks
  const WASH = {
    black: { skin: '#232c42', rim: '#0f1626', fin: '#43527a', tip: '#93a6c6', ray: '#b3c3da', lit: ['#42527a', '#565f86', '#2f3c5c'], cool: ['#141b2e', '#211e3c', '#111828'], ring: '#f0dfae', line: '#e2d3a2', pink: '#a8626a' },
    gold: { skin: '#eec266', rim: '#9c5f3c', fin: '#f5d58c', tip: '#fff3cf', ray: '#c98a4a', lit: ['#fbe7ab', '#fff5d6', '#f3b45e'], cool: ['#d58a4c', '#b9738a', '#cf7f5a'], ring: '#fff3c4', line: '#6b3a24', pink: '#ee8f62' },
    red: { skin: '#dc5a3e', rim: '#93303a', fin: '#ea8064', tip: '#f9c7ae', ray: '#b8433f', lit: ['#f2936c', '#f9bd99', '#e76a45'], cool: ['#c03a34', '#a03456', '#b53a3c'], line: '#5a1a22', pink: '#f7a88c' },
    kohaku: { skin: '#f1e9de', rim: '#8f86a8', fin: '#f3ddd0', tip: '#fffaf4', ray: '#cf9f98', lit: ['#fffaf0', '#fdeee0', '#fff6ea'], cool: ['#c6c7de', '#d9c3cc', '#b4c0dc'], line: '#2a2f45', pink: '#f2a08e', red: '#dd5a3f' },
  };
  const POOLS = Array.from({ length: 30 }, (_, i) => { const r = (k) => { const v = sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }, cool = i % 2; return { cool, tone: Math.floor(r(1) * 3), at: [0.03 + 0.95 * r(2), cool ? (r(3) < 0.5 ? -1 : 1) * (0.75 + 0.7 * r(4)) : 1.3 * (r(4) - 0.55), 0.028 + 0.06 * r(5), 0.3 + 0.5 * r(6), 9 * r(7)] }; });
  const COL = { ink: '#17222b', paper: '#fffdf8' };
  const DEEP = 30, N = 16, LEN = 86, MID = 0.36; // spine: points, length, and the spot that stays put

  const REST = {
    x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, bend: 0, waveS: 0, waveC: 0, // x, z: offset sideways and along its heading
    flare: 0.6, flapL: 0, flapR: 0, fan: 0.6,                         // pectoral fins: spread and lift; tail: spread
    eye: 1, happy: 0, mouth: 0,
    zzz: 0, stars: 0, bubbles: 0, splash: 0, fx: 0,                   // effects and their phase
  };

  // ---- skeleton ----
  const RAD = [[0, 9], [0.08, 11.6], [0.2, 13.2], [0.38, 13.4], [0.6, 10.2], [0.8, 6.2], [1, 3.9]];
  const radius = (s) => { let i = 0; while (i < RAD.length - 2 && s > RAD[i + 1][0]) i++; const [a, r] = RAD[i], [b, q] = RAD[i + 1]; return r + (q - r) * (s - a) / (b - a); };
  function solve(p) {
    const B = basis(p.yaw, p.pitch, p.roll), W = basis(p.yaw, 0, 0), o = add(add([0, p.y, 0], W[2], p.z), W[0], p.x);
    const angle = (s) => p.bend * (s - MID) + (0.1 + s * s) * (p.waveS * cos(TAU * 0.75 * s) - p.waveC * sin(TAU * 0.75 * s));
    const pts = [[0, 0, 0]], step = LEN / N;
    for (let i = 0; i < N; i++) { const a = angle((i + 0.5) / N); pts.push(add(pts[i], [sin(a), 0, cos(a)], -step)); }
    const m = pts[Math.round(N * MID)], up = B[1];
    const spine = pts.map((q) => add(o, turn(B, sub(q, m))));
    const at = (s) => { // point, sideways (its left) and forward direction at s = 0 nose .. 1 tail; may run a little past the tail
      const x = min(max(s, 0) * N, N - 1e-6), i = Math.floor(x), a = angle(s);
      return { p: mixV(spine[i], spine[i + 1], x - i), lat: turn(B, [cos(a), 0, -sin(a)]), fwd: turn(B, [sin(a), 0, cos(a)]), r: radius(min(s, 1)) };
    };
    return { spine, at, up, B, o };
  }

  // ---- shapes ----
  // a fin: a leaf along the curve a-b-c, `wide` = the direction it is broad in
  function leaf(a, b, c, wide, w, from = 0) { // narrow where it is set in, broad and round at its end; from: only the outer part
    const L = [], R = [];
    for (let i = 0; i <= 14; i++) {
      const t = from + (1 - from) * i / 14, q = mixV(mixV(a, b, t), mixV(b, c, t), t), h = w * sin(PI * (0.17 + 0.83 * t) ** 1.7);
      L.push(flat(add(q, wide, h))); R.push(flat(add(q, wide, -h)));
    }
    return poly([...L, ...R.reverse()]);
  }
  const rays = (a, b, c, wide, w) => [-0.45, 0, 0.45].map((k) => poly([0.15, 0.4, 0.6, 0.8].map((t) => flat(add(mixV(mixV(a, b, t), mixV(b, c, t), t), wide, k * w * sin(PI * (0.17 + 0.83 * t) ** 1.7) * 1.2))), false));
  function fins(k, p) {
    const list = [];
    const fin = (key, a, b, c, wide, w) => list.push({ key, P: leaf(a, b, c, wide, w), tip: leaf(a, b, c, wide, w, 0.66), rays: rays(a, b, c, wide, w) });
    for (const s of [1, -1]) {
      for (const [where, long, w, open] of [[0.25, 31, 9.5, p.flare], [0.56, 17, 5.4, 0.3 + 0.4 * p.flare]]) {
        const j = k.at(where), out = mul(j.lat, s), base = add(add(j.p, out, j.r * 0.72), k.up, -j.r * 0.45), lift = where < 0.5 ? (s > 0 ? p.flapL : p.flapR) : 0;
        const a = 0.35 + 0.95 * open, dir = nrm(add(add(mul(out, sin(a)), j.fwd, -cos(a)), k.up, lift - 0.12));
        const tip = add(add(base, dir, long), j.fwd, -long * 0.28), wide = nrm(add(j.fwd, dir, -dot(j.fwd, dir)));
        fin(depth(sub(base, j.p)), base, add(base, dir, long * 0.6), tip, wide, w);
      }
    }
    const e = k.at(1), f = k.at(1.18), g2 = k.at(1.4);
    // the tail: one veil with two lobes, one a little higher than the other, that trails behind the swing of the body
    const root = add(e.p, e.fwd, 5), out = (s, w, back, trail = 0) => add(add(add(add(e.p, f.fwd, -back), g2.fwd, -trail), f.lat, s * w), k.up, s * w * 0.3), W = 8 + 15 * p.fan, veil = () => {
      const Q = [], bend = (a, b, c, n = 9) => { for (let i = 0; i <= n; i++) { const t = i / n; Q.push(flat(mixV(mixV(a, b, t), mixV(b, c, t), t))); } }, far = (s) => out(s, W * 0.92, 15, 25), notch = out(0, 0, 15, 7);
      bend(add(root, e.lat, 3.4), out(1, W * 0.9, 10, 0), far(1));
      bend(far(1), out(1, W * 0.42, 15, 22), notch); bend(notch, out(-1, W * 0.42, 15, 22), far(-1));
      bend(far(-1), out(-1, W * 0.9, 10, 0), add(root, e.lat, -3.4));
      return poly(Q);
    };
    list.push({ key: -99, P: veil(), rays: [0.82, 0.6, 0.36, -0.36, -0.6, -0.82].map((u) => { const s = Math.sign(u), v = Math.abs(u), end = out(s, W * v * 0.95, 15, 5 + 17 * v ** 1.4), mid = out(s, W * v * 0.55, 9, 0); return poly([0.2, 0.4, 0.6, 0.8, 0.94].map((t) => flat(mixV(mixV(root, mid, t), mixV(mid, end, t), t))), false); }) });
    return list;
  }
  // a blotch on the back: outline in (s along the body, angle from the top), bent round the edge where it leaves sight
  function blotch(k, s0, a0, ls, la, seed) {
    let seen = false;
    const pts = Array.from({ length: 44 }, (_, i) => {
      const u = i / 44 * TAU, w = 1 + 0.16 * sin(3 * u + seed) + 0.09 * sin(5 * u + 2 * seed), j = k.at(clamp(s0 + ls * w * cos(u), 0.01, 1));
      const top = atan2(dot(j.lat, [0, SE, CE]), dot(k.up, [0, SE, CE])), rel = wrap(a0 - top) + la * w * sin(u);
      if (Math.abs(rel) < PI / 2) seen = true;
      const a = top + clamp(rel, -PI / 2, PI / 2);
      return flat(add(add(j.p, j.lat, j.r * sin(a)), k.up, j.r * cos(a)));
    });
    return seen ? poly(pts) : null;
  }
  const RED = [[0.4, 0.1, 0.13, 1.15, 1], [0.7, -0.25, 0.085, 1.2, 4], [0.93, 0, 0.05, 1.6, 2]];
  const BLACK = [[0.265, -0.75, 0.028, 0.32, 3], [0.55, 0.65, 0.035, 0.45, 5], [0.81, 0.4, 0.025, 0.6, 1]];

  function scales(k, rows = 14, whole) { // rows of small arcs over the back, open towards the head
    const P = new Path2D(), view = [0, SE, CE];
    for (let i = 0; i < rows; i++) {
      const s = 0.24 + i * 0.056, j = k.at(s), back = flat(mul(j.fwd, -1)), a = atan2(back[1], back[0]), size = 0.25 * j.r + 0.4;
      for (let n = -3; n <= 3; n++) {
        const q = (n + (i % 2) / 2) * 0.42, out = add(mul(j.lat, sin(q)), k.up, cos(q)); if (dot(out, view) < 0.25) continue;
        const [x, y] = flat(add(j.p, out, j.r * 0.97)); const w = whole ? PI : 1.2; P.moveTo(x + size * cos(a - w), y + size * sin(a - w)); P.arc(x, y, size, a - w, a + w);
      }
    }
    return P;
  }
  function draw(ctx, p, look = {}) {
    const k = solve(p), edge = [], W = look.wash, K = (W ? WASH : COATS)[look.coat || 'black'];
    const fill = (P, c) => { if (P) { ctx.fillStyle = c; ctx.fill(P); } };
    const line = (P, c, w) => { if (P) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(P); } };
    ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';

    const h = k.at(0.1), H = [h.lat, k.up, h.fwd], head = ball(h.p, H, [12.6, 11.5, 16.5]);
    const whisker = (s) => { const a = add(add(h.p, h.fwd, 14), h.lat, 4.5 * s); return poly([0, 0.25, 0.5, 0.75, 1].map((t) => add(add(a, h.lat, s * 10 * t), h.fwd, 4 * sin(PI * 0.8 * t) - 3 * t * t)).map((q) => flat(add(q, k.up, -3))), false); };
    for (const s of [1, -1]) line(whisker(s), K.fin, W ? 1.2 : 1.8);
    const all = fins(k, p).sort((a, b) => a.key - b.key);
    const fin = (f) => { if (W) ctx.globalAlpha = 0.72; line(f.P, K.rim, W ? 1.1 : 2.2); fill(f.P, K.fin); ctx.globalAlpha *= 0.55; fill(f.tip, K.tip); ctx.globalAlpha = 1; for (const r of f.rays) line(r, K.ray, 1); edge.push(f.P); };
    all.filter((f) => f.key < 0).forEach(fin);

    // dorsal fin: a low sail on the back
    const sail = () => {
      const low = [], high = [];
      for (let i = 0; i <= 10; i++) { const t = i / 10, j = k.at(0.34 + 0.3 * t), a = add(j.p, k.up, j.r * 0.9); low.push(flat(a)); high.push(flat(add(add(a, k.up, 9 * sin(PI * (0.12 + 0.88 * t) ** 0.7)), j.fwd, -7 * t))); }
      const P = poly([...low, ...high.reverse()]); line(P, K.rim, W ? 1 : 2); fill(P, K.fin); edge.push(P);
      for (const i of [2, 4, 6, 8]) line(poly([low[i], high[10 - i]], false), K.ray, 1);
    };
    const upright = depth(k.up) > 0;
    if (!upright) sail();

    // body and head
    const body = skin(k.spine.map((q, i) => [q, radius(i / N)])), face = skinOf(head);
    for (const P of [body, face]) { line(P, K.rim, W ? 1.3 : 2.2); edge.push(P); }
    fill(body, K.skin); fill(face, K.skin);
    ctx.save(); ctx.clip(union(body, face));
    if (W) for (const q of POOLS) { ctx.globalAlpha = q.cool ? 0.42 : 0.55; fill(blotch(k, ...q.at), (q.cool ? K.cool : K.lit)[q.tone]); } ctx.globalAlpha = 1;
    if (!W) { for (const s of [1, -1]) fill(blotch(k, 0.42, 1.75 * s, 0.4, 0.62, 2), K.belly); fill(blotch(k, 0.45, -0.25, 0.36, 0.42, 1), K.sheen); fill(paint(head, spot([-0.2, 0.95, 0.1], 0.42, 0.5)), K.sheen); fill(paint(head, spot([0, -0.35, 1], 0.75, 0.45)), K.belly); } // a pale belly and light on the back
    if (K.red) {
      for (const b of RED) fill(blotch(k, ...b), K.red);
      if (K.black) for (const b of BLACK) fill(blotch(k, ...b), K.black);
      fill(paint(head, spot([0.08, 0.92, 0.2], 0.62, 0.62)), K.red);
      if (W) for (const [i, [s, a, l, w, seed]] of RED.entries()) { ctx.globalAlpha = 0.5; fill(blotch(k, s - 0.02, a - 0.3, l * 0.55, w * 0.5, seed + 2), i % 2 ? '#f0906a' : '#b8383f'); } ctx.globalAlpha = 1; // the red has dried in two tones
    }
    if (look.gold) { const rows = Math.round(13 * look.gold); fill(scales(k, rows, true), W ? '#f7bd3a' : '#e6ae35'); line(scales(k, rows), '#fbe08a', W ? 0.8 : 1.2); } // golden scales, from the shoulders on: how much of the back they cover, 0..1
    if (W) { ctx.globalAlpha = 0.28; line(scales(k), K.rim, 0.8); ctx.globalAlpha = 1; }
    if (K.scale) { ctx.globalAlpha = 0.75; line(scales(k), K.scale, 1); ctx.globalAlpha = 1; }
    ctx.restore();
    for (const s of [1, -1]) { // gill, cheek, eye
      line(paint(head, [0.1, 0.35, 0.6, 0.85, 1.1].map((a) => [s * cos(a), sin(a), -0.42 - 0.12 * sin(a * 2.4)]), false), K.rim, 1.4);
      fill(paint(head, spot([0.72 * s, 0.05, 0.75], 0.15, 0.1)), K.pink);
      const e = [0.78 * s, 0.42, 0.52];
      if (p.eye > 0.3 && p.happy < 0.5) {
        if (K.ring) fill(paint(head, spot(e, 0.3, 0.3 * p.eye)), K.ring);
        fill(paint(head, spot(e, 0.22, 0.22 * p.eye)), COL.ink);
        const shine = nrm(add(e, [-0.03 * s, 0.09, 0.02])); if (dot(shine, head.eye) > 0.15) fill(paint(head, spot(shine, 0.09, 0.09 * p.eye)), COL.paper);
      } else line(paint(head, [-1, -0.5, 0, 0.5, 1].map((t) => add(e, [-0.1 * s * t, (p.happy >= 0.5 ? 0.16 : -0.12) * (1 - t * t), 0.17 * t])), false), K.line, 2);
    }
    if (p.mouth > 0.08) { fill(paint(head, spot([0, 0.12, 1], 0.34 * p.mouth + 0.06, 0.3 * p.mouth + 0.04)), K.rim); fill(paint(head, spot([0, 0.12, 1], 0.24 * p.mouth, 0.2 * p.mouth)), COL.ink); }
    else line(paint(head, arc([0, 0.16, 0.98], 0.17, -0.09), false), K.line, 1.5);
    if (upright) sail();
    all.filter((f) => f.key >= 0).forEach(fin);

    if (W) { ctx.globalCompositeOperation = 'source-atop'; ctx.drawImage(W, flat(k.o)[0] - 110, flat(k.o)[1] - 110, 220, 220); } // the grain of the paper
    ctx.globalCompositeOperation = 'destination-over';
    if (look.edge !== false) { for (const P of edge) line(P, COL.paper, W ? 8 : 9); for (const s of [1, -1]) line(whisker(s), COL.paper, W ? 3 : 6); }
    // rings on the water, then the shadow on the floor of the pond
    const [ox, oy] = flat([k.o[0], 0, k.o[2]]);
    const oval = (x, y, r) => { const P = new Path2D(); P.ellipse(x, y, r, r * SE, 0, 0, TAU); return P; };
    if (p.splash > 0.02) for (const d of [0, 0.3]) { const u = p.fx - d; if (u > 0) { ctx.globalAlpha = p.splash * (1 - u); line(oval(ox, oy, 14 + 56 * u), COL.paper, 3); } }
    ctx.globalAlpha = 1;
    const pool = [...k.spine.map((q, i) => [q, radius(i / N)]), [k.at(1.2).p, 5]];
    for (const grow of [-1, 2, 5]) {
      const P = new Path2D();
      for (const [[x, y, z], r] of pool) { const up = y + DEEP, u = x + up * 0.3, [, v] = flat([0, -DEEP, z + up * 0.1]), R = max(1, r + grow); P.moveTo(u + R, v); P.ellipse(u, v, R, R * SE, 0, 0, TAU); }
      fill(P, 'rgba(12,60,66,.075)');
    }
    ctx.globalCompositeOperation = 'source-over';

    // effects
    const [hx, hy] = flat(h.p), [mx, my] = onBall(head, [0, 0.1, 1]);
    if (p.zzz > 0.02) for (let i = 0; i < 3; i++) { const u = (p.fx + i / 3) % 1; ctx.globalAlpha = p.zzz * sin(PI * u); text(ctx, 'z', hx + 14 + 16 * u + 3 * sin(u * 9), hy - 16 - 30 * u, 11 + 9 * u, COL.ink); }
    if (p.stars > 0.02) for (let i = 0; i < 4; i++) { const a = (p.fx + i / 4) * TAU; ctx.globalAlpha = p.stars; text(ctx, '★', hx + 24 * cos(a), hy - 16 + 9 * sin(a), 13, '#d99a14'); }
    if (p.bubbles > 0.02) for (let i = 0; i < 6; i++) {
      const u = p.fx * 1.7 - i * 0.14; if (u <= 0 || u >= 1) continue;
      const b = new Path2D(), r = 2.5 + (i % 3) * 1.6 + 2 * u, x = mx + 7 * sin(i * 2.4 + 5 * u) * (0.4 + u), y = my - 6 - 46 * u;
      b.arc(x, y, r, 0, TAU); ctx.globalAlpha = p.bubbles * min(1, (1 - u) * 4); fill(b, '#ffffff8c'); line(b, '#3f8f96', 1.4);
      const s = new Path2D(); s.arc(x - r * 0.3, y - r * 0.35, r * 0.25, 0, TAU); fill(s, '#fff');
    }
    if (p.splash > 0.02) for (let i = 0; i < 9; i++) { // drops
      const a = i / 9 * TAU + 0.3, u = clamp(p.fx * 1.25), d = new Path2D(), r = (3.4 - (i % 3) * 0.7) * (1 - u * 0.6);
      const [x, y] = flat([k.o[0] + cos(a) * (12 + 34 * u), 4 * u * (1 - u) * (26 + 9 * (i % 3)), k.o[2] + sin(a) * (12 + 34 * u)]);
      d.arc(x, y, r, 0, TAU); ctx.globalAlpha = p.splash * (1 - u); line(d, COL.paper, 3); fill(d, '#5fb3ba');
    }
    ctx.restore();
  }
  function skinOf(e) { // outline of an ellipsoid
    const a = Array.from({ length: 48 }, (_, i) => i / 48 * TAU), u = nrm(Math.abs(e.eye[0]) < 0.9 ? add([1, 0, 0], e.eye, -e.eye[0]) : add([0, 1, 0], e.eye, -e.eye[1]));
    const v = [e.eye[1] * u[2] - e.eye[2] * u[1], e.eye[2] * u[0] - e.eye[0] * u[2], e.eye[0] * u[1] - e.eye[1] * u[0]];
    return poly(a.map((t) => onBall(e, add(mul(u, cos(t)), v, sin(t)))));
  }
  function union(...paths) { const P = new Path2D(); for (const q of paths) P.addPath(q); return P; }
  function drawBones(ctx, p) {
    const k = solve(p), j = k.at(0.25), t = k.at(1.18);
    ctx.save(); ctx.strokeStyle = ctx.fillStyle = '#1d5fd1'; ctx.lineWidth = 1.6;
    const chains = [k.spine, ...[1, -1].flatMap((s) => [[j.p, add(j.p, j.lat, s * j.r), add(add(j.p, j.lat, s * (j.r + 24 * p.flare)), j.fwd, -18)], [k.spine[N], add(add(k.spine[N], t.fwd, -28), t.lat, s * (4 + 12 * p.fan))]])];
    for (const c of chains) { ctx.stroke(poly(c.map(flat), false)); for (const q of c) ctx.fill(skin([[q, 2]])); }
    ctx.restore();
  }

  // ---- clips ----
  const P = (o) => ({ ...REST, ...o });
  const wave = (amp, t) => ({ waveS: amp * S(t), waveC: amp * C(t) });
  const REST_W = P(wave(0.22, 0));
  const LOW = P({ ...wave(0.1, 0), y: -13, flare: 0.75, fan: 0.35 });
  const NAP = { ...LOW, y: -17, eye: 0, bend: 0.7, flare: 0.9 };
  const CURL = { ...REST_W, bend: 1.7, flare: 0.3 };
  const FLOAT = { ...REST_W, yaw: 2 * TAU, roll: PI, eye: 0, mouth: 0.6, stars: 1, flare: 1, bend: 0.4, y: 6 };

  const clips = {
    idle: { label: 'Hover', dur: 3, loop: true, pose: (t) => P({ ...wave(0.22, t * 2), y: 1.2 * S(t), flare: 0.7 + 0.12 * S(2 * t), flapL: 0.3 * S(2 * t), flapR: 0.3 * S(2 * t + 0.4), eye: 1 - bump(t, 0.6, 0.035) }) },
    walk: { label: 'Swim', dur: 0.9, loop: true, travel: 80, pose: (t) => P({ ...wave(0.62, t), flare: 0.5 + 0.12 * S(t), flapL: 0.25 * S(t), flapR: 0.25 * S(t + 0.5) }) },
    run: { label: 'Dash', dur: 0.42, loop: true, travel: 150, pose: (t) => P({ ...wave(0.95, t), flare: 0.05, fan: 0.25, z: 2 * S(2 * t), mouth: 0.25 }) },
    sit: { label: 'Drift', dur: 5, loop: true, pose: (t) => P({ ...wave(0.16, t * 2), y: -4 + 1.5 * S(t), bend: 0.45 * S(t), flare: 0.85 + 0.1 * S(3 * t), flapL: 0.35 * S(3 * t), flapR: 0.35 * S(3 * t + 0.5), eye: 1 - bump(t, 0.45, 0.02), mouth: 0.35 * bump(t, 0.7, 0.05) + 0.35 * bump(t, 0.82, 0.05) }) },
    loading: { label: 'Loading', dur: 1.1, loop: true, pose: (t) => P({ ...wave(0.25, t * 2), yaw: -t * TAU, bend: 3.3, x: LEN / 3.3, flare: 0.3, fan: 0.2 }) },
    lie: { label: 'Sink', dur: 1.8, pose: seq([0, REST_W], [0.5, { ...LOW, y: -5, bend: -0.4 }], [1, { ...LOW, bend: 0.5 }]) },
    sleep: { label: 'Sleep', dur: 3.6, loop: true, pose: (t) => ({ ...NAP, ...wave(0.1, t), y: -17 + S(t), flapL: 0.15 * S(t), flapR: 0.15 * S(t), zzz: 1, fx: t }) },
    wake: { label: 'Wake up', dur: 0.9, pose: (t) => plus(seq([0, NAP], [0.3, { ...LOW, mouth: 1, eye: 0 }], [0.5, { ...LOW, mouth: 0.8, y: -8 }], [1, REST_W])(t), { bend: 0.7 * S(3 * t) * bump(t, 0.65, 0.3) }) },
    nibble: { label: 'Nibble', dur: 0.6, pose: seq([0, REST_W], [0.2, { ...REST_W, z: -5, mouth: 0.2, flare: 1 }], [0.42, { ...REST_W, z: 9, mouth: 1, flare: 0.3 }], [0.58, { ...REST_W, z: 9, mouth: 0, happy: 1 }], [0.7, { ...REST_W, z: 6, mouth: 0.7, happy: 1 }], [0.85, { ...REST_W, z: 2, happy: 1 }], [1, REST_W]) },
    slap: { label: 'Tail slap', dur: 0.7, pose: (t) => ({ ...seq([0, REST_W], [0.3, { ...REST_W, bend: 1.7, fan: 1 }], [0.55, { ...REST_W, bend: -1.9, fan: 1 }], [1, REST_W])(t), splash: t > 0.4 ? min(1, (t - 0.4) * 12) * smooth((1 - t) * 5) : 0, fx: clamp((t - 0.4) / 0.6) }) },
    jump: { label: 'Jump', dur: 1.3, pose: (t) => {
      const u = clamp((t - 0.18) / 0.5), air = 4 * u * (1 - u), late = t > 0.62, q = late ? (t - 0.62) / 0.38 : clamp((t - 0.18) / 0.4);
      return { ...seq([0, REST_W], [0.16, { ...REST_W, y: -11, pitch: 0.25 }], [0.3, { ...REST_W, pitch: 0.75, flare: 1, fan: 1, happy: 1, mouth: 0.5 }], [0.55, { ...REST_W, pitch: -0.75, flare: 1, fan: 1, happy: 1, mouth: 0.5 }], [0.75, { ...REST_W, y: -9, happy: 1 }], [1, REST_W])(t), ...(air ? { y: -8 + 60 * air } : {}), splash: smooth(q * 9) * smooth((1 - q) * 4), fx: q };
    } },
    bubbles: { label: 'Blow bubbles', dur: 1.5, pose: (t) => { const k = smooth(t * 7) * smooth((1 - t) * 5); return plus(REST_W, { mouth: k * (0.55 + 0.35 * S(5 * t)), pitch: 0.25 * k, z: -3 * k, bubbles: k, fx: t, flare: 0.4 * k, flapL: 0.3 * k * S(3 * t), flapR: 0.3 * k * S(3 * t) }); } },
    roll: { label: 'Barrel roll', dur: 0.95, pose: (t) => { const k = bump(t, 0.5, 0.5); return plus(REST_W, { roll: TAU * smooth((t - 0.08) / 0.84), y: 10 * k, z: 6 * k, flare: 0.4 * k, happy: k }); } },
    happy: { label: 'Happy wiggle', dur: 1.2, pose: (t) => { const k = smooth(t * 6) * smooth((1 - t) * 6); return plus(REST_W, { happy: k, bend: 0.95 * k * S(4 * t), flare: 0.4 * k, flapL: 0.7 * k * S(4 * t), flapR: -0.7 * k * S(4 * t), y: 4 * k * Math.abs(S(2 * t)), mouth: 0.4 * k, fan: 0.4 * k }); } },
    dizzy: { label: 'Spin and float', dur: 2.6, pose: (t) => ({ ...seq([0, REST_W], [0.1, CURL], [0.36, { ...CURL, yaw: 2 * TAU }], [0.5, FLOAT], [0.8, { ...FLOAT, y: 8, bend: -0.3 }], [0.92, { ...REST_W, yaw: 2 * TAU }], [1, { ...REST_W, yaw: 2 * TAU }])(t), fx: (t * 4) % 1 }) },
    stretch: { label: 'Show fins', dur: 2, pose: (t) => { const k = smooth(t * 4) * smooth((1 - t) * 4); return plus(REST_W, { flare: 0.55 * k, fan: 0.8 * k, flapL: 0.45 * k * S(3 * t), flapR: 0.45 * k * S(3 * t), bend: 0.5 * k * S(t), happy: k }); } },
  };

  // It can only go where its nose points: it swims curves, slows down for sharp turns, and glides to a stop.
  function steer(f, dt) {
    const k = f.scale, dx = (f.aimX - f.x) / k, dz = (f.aimY - f.y) / k / SE, d = hypot(dx, dz), free = !f.action && !f.resting;
    const off = free && d > 20 ? wrap(atan2(dx, dz) - f.yaw) : 0, turned = clamp(off * (1 - exp(-9 * dt)), -9 * dt, 9 * dt), gap = d - f.pet.reach; // the swallow steers with this too
    const want = !free ? 0 : gap > 0 ? min(gap * 6.5, 3200) * max(0.06, cos(off)) : max(gap * 4, -90);
    f.glide = (f.glide || 0) + (want - (f.glide || 0)) * (1 - exp(-(!free ? 6 : want < f.glide ? 34 : 12) * dt)); // brakes harder than it speeds up, or it would overshoot
    f.yaw = wrap(f.yaw + turned); f.curve = (f.curve || 0) + (clamp(-turned / dt * 0.24, -1.7, 1.7) - (f.curve || 0)) * (1 - exp(-10 * dt));
    f.x += sin(f.yaw) * f.glide * dt * k; f.y += cos(f.yaw) * f.glide * dt * k * SE;
    return { v: f.glide, turn: turned };
  }
  const lean = (f, p) => ({ ...p, bend: p.bend + (f.curve || 0) });

  const api = {
    name: 'Koi', clips, REST, solve, draw, drawBones, SE, steer, lean,
    reach: 50, scale: 0.72, at: { cursor: 0.52, view: 0.5, tile: 0.52 }, deep: DEEP * CE,
    disc: ['#c4231a', '#63a89b', '#8fcbbd'],
    on: { click: 'nibble', right: 'slap', hold: 'jump', double: 'bubbles', scroll: 'roll', soft: 'happy', hard: 'dizzy' },
    pictures: { walk: 0.1, nibble: 0.42, slap: 0.52, jump: 0.36, bubbles: 0.5, roll: 0.35, happy: 0.44, dizzy: 0.65, loading: 0.1, sleep: 0.2 },
  };
  if (typeof module !== 'undefined') module.exports = api; else g.Koi = api;
})(typeof window !== 'undefined' ? window : globalThis);
