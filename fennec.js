/* Fennec: a small desert fox on the Shiba's skeleton (same poses, see shiba.js), in its own skin: pale fur, a brush of a tail and very large ears.
   The ears turn by themselves: set sound = [x, y] (in the world) on its Follow, and when it keeps still ears and head point there. */
(function (g) {
  'use strict';
  const { sin, cos, PI, max, abs, hypot, atan2 } = Math;
  const { TAU, SE, add, sub, mul, nrm, dot, mixV, clamp, smooth, wrap, flat, depth, turn, poly, skin, ball, rimOf, paint, spot, arc, text, S, C, bump, seq, plus } =
    (g.sticker || require('./sticker.js'))(24);
  const Dog = g.Shiba || require('./shiba.js'), { solve, gait } = Dog;
  const COATS = {
    teal: { fur: '#f8e3bd', rim: '#c4905a', back: '#eac48c', cream: '#fff8ea', scarf: '#1f9f9b', fold: '#14716f' },
    rose: { fur: '#f3d3a4', rim: '#b87f4c', back: '#dfae74', cream: '#fff4e0', scarf: '#d9536a', fold: '#a5354d' },
    kit: { fur: '#fdecca', rim: '#cc9c66', back: '#f2d3a0', cream: '#fffaf0', scarf: null },
  }, INK = '#33211c', PINK = '#f2a496', PAPER = '#fffdf8', TIP = '#4a3029';

  function draw(ctx, p, look = {}) {
    const k = solve(p), K = COATS[look.coat || 'teal'], edge = [], jobs = [];
    const fill = (P, c) => { if (P) { ctx.fillStyle = c; ctx.fill(P); } };
    const line = (P, c, w) => { if (P) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(P); } };
    const crease = (P) => { ctx.globalCompositeOperation = 'source-atop'; line(P, K.rim, 2.4); ctx.globalCompositeOperation = 'source-over'; };
    const part = (P, c = K.fur) => { fill(P, c); edge.push(P); };
    ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
    const H = k.H, hd = (x, y, z) => add(k.head, turn(H, [x, y, z])), neck = mixV(k.chest, k.head, 0.45);

    jobs.push([depth(k.belly), () => { // body
      part(skin([[k.hip, 12.4 + 2 * k.sit], [k.belly, 11.8 + k.sit], [k.chest, 12.4], [neck, 10]]));
      const up = k.F[1]; ctx.save(); ctx.clip(skin([[k.hip, 12.4 + 2 * k.sit], [k.belly, 11.8 + k.sit], [k.chest, 12.4]])); fill(skin([[add(k.hip, up, 9), 7], [add(k.belly, up, 9.5), 6], [add(k.chest, up, 10), 6]]), K.back); fill(skin([[add(k.hip, up, -11), 6], [add(k.belly, up, -11), 6], [add(k.chest, up, -10), 8]]), K.cream); ctx.restore();
      const front = nrm(mixV(sub(k.head, k.chest), k.F[2], 0.35)), lift = nrm(add(k.F[2], front, -dot(front, k.F[2]))), side = nrm([front[1] * lift[2] - front[2] * lift[1], front[2] * lift[0] - front[0] * lift[2], front[0] * lift[1] - front[1] * lift[0]]);
      fill(paint(ball(k.chest, [side, front, lift], [12.4, 14, 12.4]), spot([0, 0.02, 1], 0.6, 0.85)), K.cream);
    }]);
    if (K.scarf) jobs.push([depth(neck) + 3, () => { // it hangs down in front
      const c = mixV(k.chest, k.head, 0.34), f = nrm(add(k.F[2], k.F[1], -0.35)), e = ball(c, [k.F[0], f, nrm(add(k.F[1], f, -dot(k.F[1], f)))], [12.6, 12.4, 5.6]), R = rimOf(e); crease(R); part(R, K.scarf);
      const knot = add(add(c, k.F[2], 11), k.F[0], 5), flap = [[knot, 4.2], [add(add(knot, k.F[1], -10), k.F[2], 2 + 5 * p.wag), 5]], T = skin(flap); if (depth(k.F[2]) > -0.3) { crease(T); part(T, K.scarf); line(poly([flat(add(flap[1][0], k.F[0], -3)), flat(add(flap[1][0], k.F[0], 3))], false), K.fold, 1.6); }
    }]);
    for (const n in k.legs) { // legs
      const L = k.legs[n], r = L.front ? 5.8 : 8 + 3 * k.sit;
      jobs.push([max(depth(L.paw), depth(mixV(L.top, L.paw, 0.5))), () => {
        const low = [[L.knee, L.front ? 4.7 : 5.4], [L.paw, 4]], foot = [L.toe, 4.4]; crease(skin(k.sit > 0.5 && !L.front ? [[mixV(L.top, L.knee, 0.5), r - 1], ...low, foot] : [...low, foot])); part(skin([[L.top, r], ...low, foot])); fill(skin([[mixV(L.paw, L.knee, 0.2), 4.1], [L.paw, 4], foot]), K.cream);
      }]);
    }
    const fat = (i) => 3.6 + 5.6 * sin(PI * clamp((i + 0.4) / 9.4)); // tail: thickest in the middle, dark at its tip
    jobs.push([depth(k.tail[4]), () => { const b = k.tail.map((q, i) => [q, fat(i)]); crease(skin(b)); part(skin(b)); fill(skin(b.slice(2, 6).map(([q, r]) => [add(q, [0, 1.8, 0]), r * 0.55])), K.back); fill(skin(b.slice(7).map(([q, r]) => [q, r + 0.3])), TIP); }]);

    // a wide, low face that narrows quickly to a small pointed muzzle: what tells a fox from a dog
    const skull = ball(k.head, H, [18.5, 14, 15]), jowl = ball(hd(0, -4.5, 1), H, [21, 9.5, 13]), snout = ball(hd(0, -6, 11), H, [6.6, 5, 9.5]), tip = ball(hd(0, -5.4, 21.4), H, [2.9, 2.4, 2.4]);
    const nose = () => {
      const P = skin([[hd(0, -5.6, 9), 6.6], [hd(0, -6, 20), 2.9]]); part(P, K.cream);
      for (const s of [1, -1]) fill(paint(snout, spot([0.8 * s, 0.5, 0.35], 0.3, 0.42)), K.back); // the sandy streak from the eye down the muzzle
      if (p.mouth > 0.08) { fill(paint(snout, spot([0, -0.5, 0.85], 0.4, 0.42 * p.mouth)), INK); fill(paint(snout, spot([0, -0.52 - 0.2 * p.mouth, 0.85], 0.26, 0.22 * p.mouth)), PINK); }
      else for (const s of [1, -1]) line(paint(snout, arc([0.3 * s, -0.42, 0.9], 0.26, -0.14), false), INK, 1.1);
      const N = rimOf(tip); fill(N, INK); edge.push(N);
    };
    const AT = (s) => [0.5 * s, 0.08, 0.84], almond = (s, w, h) => [...Array(24)].map((_, i) => { const a = i / 24 * TAU, x = cos(a), y = sin(a) * Math.pow(1 - 0.75 * abs(x) ** 3, 0.8); return add(AT(s), [s * w * x, h * y + 0.32 * w * x, 0]); }); // pointed at both corners, the outer one higher
    const eyeOf = (s) => {
      const e = AT(s);
      if (p.eye > 0.3 && p.happy < 0.5) {
        fill(paint(skull, almond(s, 0.3, 0.29 * p.eye)), INK);
        for (const [dx, dy, r] of [[-0.06, 0.1, 0.075], [0.07, -0.08, 0.038]]) { const q = nrm(add(e, [dx, dy * p.eye, 0])); if (dot(q, skull.eye) > 0.15) fill(paint(skull, spot(q, r, r * p.eye)), PAPER); }
      } else line(paint(skull, arc(p.happy >= 0.5 ? e : add(e, [0, -0.04, 0]), 0.19, p.happy >= 0.5 ? 0.15 : -0.1).map((q) => add(q, [0, 0.3 * s * (q[0] - e[0]), 0])), false), INK, 2);
    };
    const near = (s) => depth(turn(skull.A, nrm(AT(s)))) > depth(sub(snout.c, k.head)) + 8;
    jobs.push([depth(k.head) + 4, () => {
      const facing = depth(H[2]) > -0.25; if (!facing) nose();
      // an ear is a leaf, hollow on the side it listens to
      const ears = [1, -1].map((s) => {
        const e = p.ear, a = 0.42 * s * (1 - p.listen) + clamp(p.hear, -1.5, 1.5) * p.listen + 0.5 * s * e, open = [sin(a), 0.1, cos(a)], wide = [cos(a), 0, -sin(a)], side = depth(H[0]) * s, axis = nrm([s * (0.80 + 0.5 * e), 1 - 0.55 * e, -0.12 - 0.75 * e - 0.42 * side]), base = [s * 12, 5.5, -1.5 - 3.5 * side], tall = 42 * (1 - 0.12 * e) + 2.5 * p.listen;
        const leaf = (k0, k1, wk, out) => poly([...Array(23)].map((_, i) => { const u = i < 12 ? i / 11 : (22 - i) / 11, v = k0 + (k1 - k0) * u, w = (i < 12 ? -1 : 1) * wk * 15 * Math.pow(sin(PI * Math.pow(0.17 + 0.83 * v, 0.72)), 0.8) * (v > 0.995 ? 0 : 1), q = add(add(add(base, axis, tall * v), wide, w), open, out); return flat(hd(...q)); }));
        return { d: depth(turn(H, [base[0], 10, base[2]])), seen: depth(turn(H, open)), back: leaf(0, 1, 1, 0), hollow: leaf(0.06, 0.9, 0.66, 1.2), deep: leaf(0.06, 0.66, 0.36, 1.4), tuft: poly([[-9, 1], [-7, 17], [-3.5, 11], [-1, 20], [2, 11], [6, 16], [8, 1]].map(([u, v]) => flat(hd(...add(add(add(base, axis, v), wide, -s * u), open, 1.6))))), root: skin([[hd(...base), 8], [hd(...add(base, axis, 12)), 7]]) };
      }).sort((a, b) => a.d - b.d);
      for (const o of ears) { ctx.globalCompositeOperation = 'source-atop'; line(o.back, K.rim, 6); ctx.globalCompositeOperation = 'source-over'; line(o.back, K.fur, 3.4); part(o.back, o.seen > 0 ? K.fur : K.back); part(o.root); if (o.seen > 0.08) { fill(o.hollow, PINK); fill(o.deep, '#d98577'); fill(o.tuft, K.cream); } }
      const R = rimOf(jowl); crease(R);
      for (const s of [1, -1]) part(poly([[13, 4, 4], [22.5, -3, 0], [20, -5, 1], [24, -9.5, -1], [18, -10, 2], [17, -14, 1], [9, -11, 7]].map(([x, y, z]) => flat(hd(s * x, y, z)))), facing ? K.cream : K.fur); // ruffs on the cheeks
      part(rimOf(skull)); part(R, facing ? K.cream : K.fur);
      ctx.save(); ctx.clip(rimOf(skull)); fill(paint(skull, spot([0, 0.95, 0.05], 1.5, 0.95)), K.back); fill(paint(skull, spot([0, 0.42, 0.95], 0.15, 0.42)), K.back); ctx.restore();
      for (const s of [1, -1]) {
        fill(paint(skull, spot([0.42 * s, 0.05, 0.85], 0.4, 0.42)), K.cream); if (!near(s)) eyeOf(s);
        fill(paint(jowl, spot([0.78 * s, -0.08, 0.6], 0.12, 0.1)), PINK);
      }
      if (facing) nose(); for (const s of [1, -1]) if (near(s)) eyeOf(s);
      if (facing) for (const s of [1, -1]) if (depth(turn(H, [s, 0, 0.6])) > 0) for (const y of [0.5, -3]) line(poly([hd(5 * s, -6 + y * 0.3, 15), hd(13 * s, -6.5 + y, 14), hd(20 * s, -8 + 2 * y, 10)].map(flat), false), '#8a6a5688', 0.8); // whiskers
    }]);
    jobs.sort((a, b) => a[0] - b[0]).forEach((j) => j[1]());

    ctx.globalCompositeOperation = 'destination-over';
    for (const P of edge) line(P, PAPER, 8.5);
    const pool = [[k.hip, 13], [k.belly, 12], [k.chest, 13], [k.head, 15], ...k.tail.map((q) => [q, 6]), ...Object.values(k.legs).map((L) => [L.paw, 6])];
    for (const grow of [0, 3, 6]) { const D = new Path2D(); for (const [[x, y, z], r] of pool) { const u = x + y * 0.45, v = (z + y * 0.12) * SE, R = max(1, r + grow - y * 0.05); D.moveTo(u + R, v); D.ellipse(u, v, R, R * SE, 0, 0, TAU); } fill(D, 'rgba(84,36,48,.09)'); }
    ctx.globalCompositeOperation = 'source-over';
    const [hx, hy] = flat(k.head);
    if (p.zzz > 0.02) for (let i = 0; i < 3; i++) { const u = (p.fx + i / 3) % 1; ctx.globalAlpha = p.zzz * sin(PI * u); text(ctx, 'z', hx + 18 + 16 * u + 3 * sin(u * 9), hy - 26 - 30 * u, 11 + 9 * u, INK); }
    if (p.stars > 0.02) for (let i = 0; i < 4; i++) { const a = (p.fx + i / 4) * TAU; ctx.globalAlpha = p.stars; text(ctx, '★', hx + 28 * cos(a), hy - 30 + 8 * sin(a), 13, '#d98a1c'); }
    if (p.woof > 0.02) { ctx.globalAlpha = clamp(p.woof); text(ctx, 'YIP!', hx, hy - 58 - 4 * p.woof, 16 + 4 * p.woof, '#14716f'); }
    ctx.restore();
  }

  // ---- clips: what a fox does like a dog comes from the Shiba
  const REST = { ...Dog.REST, curl: 0.5, lift: 0.15, hdY: 26, listen: 0, hear: 0 }; // listen: how much the ears follow hear, an angle from the way the head points
  const P = (o) => ({ ...REST, ...o }), like = (name, more = {}) => { const c = Dog.clips[name]; return { ...c, pose: (t) => { const q = c.pose(t); return { ...REST, ...q, curl: q.curl - 0.5, lift: q.lift - 0.75, hdY: q.hdY - 2 }; }, ...more }; };
  const CROUCH = P({ hipY: 27, chY: 25, hdY: 20, hdZ: 16, hdPitch: -0.2, flZ: 19, frZ: 19, blZ: -12, brZ: -12, listen: 1 });
  const UP = P({ y: 34, pitch: 0.62, flY: 7, frY: 7, flZ: 22, frZ: 22, blZ: -24, brZ: -24, blY: 2, brY: 2, hdPitch: -0.5, lift: -0.2, listen: 0.6 }), DOWN = P({ y: 16, pitch: -0.75, flZ: 26, frZ: 26, flY: 2, frY: 2, blY: 12, brY: 12, blZ: -22, brZ: -22, hdPitch: -0.4, lift: 0.9, ear: 0.5 });
  const HIT = P({ hipY: 36, chY: 22, chZ: 16, hdY: 12, hdZ: 19, hdPitch: -0.55, flZ: 31, frZ: 31, lift: 0.9, ear: 0.3 });
  const REAR = P({ hipY: 28, hipZ: -12, chY: 48, chZ: -1, hdY: 25, hdZ: 11, flY: 38, frY: 38, flZ: 18, frZ: 18 }), THUMP = P({ chY: 29, chZ: 15, hdY: 22, hdPitch: -0.2, ear: 0.5, flZ: 21, frZ: 21, hipY: 34 });
  const DIG = P({ hipY: 37, chY: 22, chZ: 12, hdY: 9, hdZ: 20, hdPitch: -0.6, lift: 0.9, ear: 0.35 }), BOW = P({ hipY: 37, chY: 20, chZ: 10, hdY: 20, hdZ: 16, hdPitch: 0.25, flZ: 32, frZ: 32, happy: 1, mouth: 0.7, lift: 0.8 });

  const clips = {
    idle: { label: 'Idle', dur: 4, loop: true, pose: (t) => plus(REST, { chY: 0.6 * S(t), hdY: 0.7 * S(t - 0.06), wag: 0.22 * S(2 * t), hdYaw: 0.1 * S(t), ear: 0.35 * bump(t, 0.3, 0.05) + 0.25 * bump(t, 0.42, 0.05), eye: -bump(t, 0.62, 0.03) }) },
    walk: like('walk', { dur: 0.6, travel: 30 }), run: like('run', { dur: 0.38, travel: 100 }), sit: like('sit'), loading: like('loading', { label: 'Chase its tail' }), lie: like('lie'), sleep: like('sleep'), wake: like('wake'), stretch: like('stretch'),
    pounce: { label: 'Pounce', dur: 0.75, pose: seq([0, REST], [0.22, CROUCH], [0.3, CROUCH], [0.48, UP], [0.64, DOWN], [0.74, HIT], [0.84, HIT], [1, REST]) },
    stomp: { label: 'Stomp', dur: 0.8, pose: seq([0, REST], [0.3, REAR], [0.46, THUMP], [0.6, THUMP], [1, REST]) },
    dig: { label: 'Dig', dur: 1.3, pose: (t) => { const k = smooth(t * 6) * smooth((1 - t) * 6); return plus(seq([0, REST], [0.16, DIG], [0.84, DIG], [1, REST])(t), { flZ: 8 * k * S(5 * t), frZ: -8 * k * S(5 * t), flY: 5 * k * max(0, C(5 * t)), frY: 5 * k * max(0, -C(5 * t)), hipX: 2 * k * S(5 * t), wag: 0.5 * k * S(3 * t) }); } },
    yip: { label: 'Yip', dur: 0.95, pose: (t) => { const k = bump(t, 0.25, 0.18) + bump(t, 0.65, 0.2); return plus(REST, { mouth: 1.1 * k, hdPitch: 0.5 * k, hdY: 3 * k, y: 3 * k, ear: 0.45 * k, eye: -0.8 * k, wag: 0.4 * S(3 * t), woof: k }); } },
    whirl: { label: 'Whirl', dur: 1.1, pose: (t) => { const k = smooth(t * 5) * smooth((1 - t) * 5); return plus(REST, { yaw: 3 * TAU * smooth(t), hipY: -5 * k, chY: -5 * k, hdYaw: 0.5 * k, ear: 0.7 * k, wag: 0.7 * k, lift: -0.1 * k, curl: -0.4 * k, happy: k }); } },
    play: { label: 'Play bow', dur: 1.5, pose: (t) => { const k = bump(t, 0.42, 0.34); return plus(seq([0, REST], [0.2, BOW], [0.62, BOW], [0.8, P({ y: 16, happy: 1, mouth: 0.8, flY: 4, frY: 4, ear: 0.4 })], [1, REST])(t), { wag: 0.9 * k * S(6 * t), hipX: 3 * k * S(6 * t), hdRoll: 0.2 * k * S(3 * t) }); } },
    dizzy: like('dizzy'),
  };
  // while it keeps still, ears and head turn to the sound
  function lean(s, p) {
    const on = s.sound && !s.action && ['idle', 'sit'].includes(s.state) ? smooth((s.still - 0.35) * 2.5) : 0; s.hark = (s.hark || 0) + (on - (s.hark || 0)) * 0.12; if (s.hark < 0.01 || !s.sound) return p;
    const to = wrap(atan2(s.sound[0] - s.x, (s.sound[1] - s.y) / SE) - s.yaw), head = clamp(to, -1.1, 1.1) * s.hark; return { ...p, listen: s.hark, hear: wrap(to) - head + 0.09 * sin(s.t * 23) * bump((s.t * 0.7) % 1, 0.3, 0.2), hdYaw: p.hdYaw * (1 - s.hark) + head, ear: p.ear * (1 - s.hark), eye: p.eye };
  }

  const api = {
    name: 'Fennec', clips, REST, solve, draw, lean, drawBones: (ctx, p) => Dog.drawBones(ctx, p), SE,
    reach: 50, scale: 0.72, at: { cursor: 165 / 240, view: 0.74, tile: 0.8 }, deep: 0,
    disc: ['#14716f', '#c99a68', '#ecd0a4'],
    on: { click: 'pounce', right: 'stomp', hold: 'dig', double: 'yip', scroll: 'whirl', soft: 'play', hard: 'dizzy' },
    pictures: { walk: 0.1, pounce: 0.5, stomp: 0.3, dig: 0.4, yip: 0.25, whirl: 0.42, play: 0.4, dizzy: 0.65, loading: 0.1, sleep: 0.2 },
  };
  if (typeof module !== 'undefined') module.exports = api; else g.Fennec = api;
})(typeof window !== 'undefined' ? window : globalThis);
