/* Sheep: walks on the Shiba's skeleton (same poses, see shiba.js) in its own skin: a barrel of wool on thin legs.
   The sun is low and to the right, so its shadow falls long to the left. */
(function (g) {
  'use strict';
  const { sin, cos, PI, sqrt, max, abs, hypot } = Math;
  const { TAU, SE, add, sub, mul, dot, cross, nrm, mixV, clamp, smooth, flat, depth, turn, poly, skin, ball, onBall, rimOf, paint, spot, arc, text, S, C, bump, seq, plus } =
    (g.sticker || require('./sticker.js'))(24);
  const Dog = g.Shiba || require('./shiba.js'), { solve, gait } = Dog;
  // wool runs from shade to light. ring: the pale part of the eye, needed on a dark face
  const COATS = {
    black: { wool: ['#211e26', '#2f2b35', '#403b46', '#544e59', '#6b646f'], curl: '#8b8390', skin: '#1d1a20', muzzle: '#302b33', rim: '#5a5360', hoof: '#6e5a49', line: '#cdbb9d', ring: '#f2c14e', ear: '#8a5650', blush: '#a2554f', band: '#c93f2e', bell: '#f0b73a' },
    cream: { wool: ['#a48d68', '#c4ae88', '#dccaa6', '#eee0c3', '#faf2dd'], curl: '#b39b74', skin: '#ecd9bc', muzzle: '#f6e8d0', rim: '#a88c66', hoof: '#4b3b2b', line: '#54412d', ring: null, ear: '#d9a58c', blush: '#e0a58e' },
  };
  const SUN = nrm([0.62, 0.66, 0.42]);
  const dirs = (n) => Array.from({ length: n }, (_, i) => { const y = 1 - (i + 0.5) / n * 2, r = sqrt(1 - y * y), a = i * 2.39996; return [cos(a) * r, y, sin(a) * r]; });
  const PUFFS = dirs(38), CURLS = dirs(26);
  const disc = (P, [x, y], r) => { P.moveTo(x + r, y); P.arc(x, y, r, 0, TAU); };

  function draw(ctx, p, look = {}) {
    const k = solve(p), K = COATS[look.coat || 'black'], edge = [], jobs = [];
    const fill = (P, c) => { if (P) { ctx.fillStyle = c; ctx.fill(P); } };
    const line = (P, c, w) => { if (P) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(P); } };
    const crease = (P) => { ctx.globalCompositeOperation = 'source-atop'; line(P, K.rim, 2); ctx.globalCompositeOperation = 'source-over'; };
    const part = (P, c) => { fill(P, c); edge.push(P); };
    const tone = (n) => clamp(Math.floor((dot(n, SUN) * 0.5 + 0.5) * 5.2), 0, 4);
    // wool on an ellipsoid: puffs over its surface, the far ones first, then little curls
    function wool(e, puffs, r, curls) {
      const at = (d, s) => add(e.c, turn(e.A, d), s), n = (d) => nrm(turn(e.A.map((v) => mul(v, 1 / dot(v, v))), d));
      const list = puffs.map((d) => ({ q: at(d, 0.87), n: n(d) })).map((o) => ({ ...o, z: depth(o.q) })).sort((a, b) => a.z - b.z);
      const base = rimOf(e); fill(base, K.wool[1]); edge.push(base);
      for (const o of list) { // each lock: its shaded underside, then the lit top
        const P = new Path2D(), L = new Path2D(), [x, y] = flat(o.q), i = tone(o.n); disc(P, [x, y], r); disc(L, [x + r * 0.1, y - r * 0.13], r * 0.87); fill(P, K.wool[max(0, i - 1)]); fill(L, K.wool[i]); edge.push(P);
      }
      const P = new Path2D();
      curls.forEach((d, i) => { if (dot(d, e.eye) < 0.12) return; const [x, y] = flat(at(d, 1)), a = i * 1.7; P.moveTo(x + 2.4 * cos(a), y + 2.4 * sin(a)); P.arc(x, y, 2.4, a, a + 3.4); });
      ctx.globalAlpha = 0.7; line(P, K.curl, 1.2); ctx.globalAlpha = 1;
    }
    ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';

    // body, with the neck and the stub of a tail
    const ax = nrm(sub(k.chest, k.hip)), lat = nrm(k.F[0]), T = [lat, cross(ax, lat), ax], half = hypot(...sub(k.chest, k.hip)) / 2;
    const body = ball(k.belly, T, [18, 17, half + 15]), mid = depth(k.belly);
    const neck = mixV(k.chest, k.head, 0.55), nz = depth(neck);
    jobs.push([mid, () => {
      const t = ball(add(add(k.hip, ax, -15), T[1], 1), T, [5, 7, 5]);
      const back = depth(t.c) < mid; if (back) wool(t, PUFFS.slice(18, 28), 3.6, []);
      wool(body, PUFFS, 7.4, CURLS);
      if (!back) wool(t, PUFFS.slice(18, 28), 3.6, []);
    }]);
    jobs.push([nz > mid ? mid + 0.5 : mid - 0.5, () => {
      const P = skin([[k.chest, 13], [neck, 10.5], [k.head, 8]]); part(P, K.wool[2]);
      wool(ball(mixV(k.chest, k.head, 0.14), T, [15, 15, 13]), PUFFS, 6.2, CURLS.slice(0, 18)); wool(ball(neck, T, [11, 11.5, 10]), PUFFS, 5.2, []);
      if (K.bell) { // a red band with a bell
        const f = nrm(sub(k.head, k.chest)), side = lat, front = nrm(cross(side, f)), c = mixV(k.chest, k.head, 0.5), B = ball(c, [side, front, f], [13.5, 14, 3.4]), R = rimOf(B); part(R, K.band);
        const q = add(add(c, front, 14.5), [0, -4, 0]); if (depth(sub(q, c)) > 0) { const [x, y] = flat(q), D = new Path2D(), H = new Path2D(); disc(D, [x, y], 4.8); disc(H, [x - 1.5, y - 1.6], 1.3); line(D, '#8a5a12', 1.6); fill(D, K.bell); edge.push(D); fill(H, '#fff3c4'); line(poly([[x - 3, y + 1.4], [x + 3, y + 1.4]], false), '#8a5a12', 1.2); }
      }
    }]);
    // legs: wool hides their tops, unless they are held out in front
    for (const n in k.legs) {
      const L = k.legs[n], out = depth(L.paw) > mid + 15;
      jobs.push([out ? mid + 1 : mid - 1 + depth(L.paw) / 100, () => {
        const P = skin([[L.top, 5.6], [L.knee, 3.9], [L.paw, 3.3]]); crease(P); part(P, K.skin);
        part(skin([[add(L.paw, sub(L.toe, L.paw), 0.1), 3.7], [L.toe, 4]]), K.hoof);
      }]);
    }
    // head
    const H = k.H, hd = (x, y, z) => add(k.head, turn(H, [x, y, z]));
    const skull = ball(k.head, H, [12.4, 12.6, 13]), snout = ball(hd(0, -6, 10.5), H, [8.4, 7.6, 9.6]), facing = depth(H[2]) > -0.25;
    const nose = () => {
      const P = rimOf(snout); part(P, K.muzzle);
      if (p.mouth > 0.08) { fill(paint(snout, spot([0, -0.45, 0.9], 0.36, 0.4 * p.mouth)), '#3a1714'); fill(paint(snout, spot([0, -0.45 - 0.2 * p.mouth, 0.9], 0.24, 0.2 * p.mouth)), '#e08579'); }
      else { for (const s of [1, -1]) line(paint(snout, arc([0.2 * s, -0.26, 0.95], 0.2, -0.14), false), K.line, 1.2); }
      fill(paint(snout, [[-0.3, 0.42, 0.86], [0, 0.5, 0.86], [0.3, 0.42, 0.86], [0.12, 0.12, 0.98], [0, 0.02, 1], [-0.12, 0.12, 0.98]]), K.blush);
    };
    jobs.push([depth(k.head) + (facing ? 6 : -4), () => {
      if (!facing) nose();
      const ears = [1, -1].map((s) => { const e = p.ear, pts = [hd(10 * s, 5, -2), hd(18 * s, 5 - 4 * e, -3), hd(26 * s, 2 - 11 * e, -3 - 3 * e)]; return { s, pts, d: depth(pts[2]) }; }).sort((a, b) => a.d - b.d);
      for (const { pts } of ears) { const P = skin([[pts[0], 3], [pts[1], 4.9], [pts[2], 2]]); line(P, K.rim, 1.6); part(P, K.skin); if (facing) { const f = mul(H[2], 2.4); fill(skin([[add(pts[0], f), 1], [add(pts[1], f), 2.7], [add(pts[2], f), 0.6]]), K.ear); } }
      const P = rimOf(skull); line(P, K.rim, 1.4); part(P, K.skin);
      const eyes = (when) => { for (const s of [1, -1]) {
        const e = [0.7 * s, 0.08, 0.7], near = depth(turn(skull.A, nrm(e))) > depth(sub(snout.c, k.head)) + 5; if (near !== when) continue;
        if (p.eye > 0.3 && p.happy < 0.5) {
          if (K.ring) fill(paint(skull, spot(e, 0.3, 0.32 * p.eye)), K.ring);
          fill(paint(skull, spot(e, K.ring ? 0.215 : 0.21, (K.ring ? 0.24 : 0.24) * p.eye)), '#15110d');
          const shine = nrm(add(e, [0.05, 0.09 * p.eye, 0])); if (dot(shine, skull.eye) > 0.1) fill(paint(skull, spot(shine, 0.085, 0.085 * p.eye)), '#fffdf8');
        } else line(paint(skull, arc(e, 0.19, p.happy >= 0.5 ? 0.17 : -0.12), false), K.line, 2);
        fill(paint(skull, spot([0.72 * s, -0.34, 0.6], 0.15, 0.1)), K.blush);
      } };
      eyes(false); if (facing) nose(); eyes(true);
      wool(ball(hd(0, 9.5, -5), H, [9, 5.6, 8.8]), PUFFS.slice(0, 28), 4.8, []); // the mop on its head
    }]);
    jobs.sort((a, b) => a[0] - b[0]).forEach((j) => j[1]());

    ctx.globalCompositeOperation = 'destination-over';
    if (look.edge !== false) for (const P of edge) line(P, '#fffdf8', 8);
    const pool = [[k.hip, 17], [k.belly, 18], [k.chest, 17], [neck, 12], [mixV(neck, k.head, 0.5), 11], [k.head, 12], ...Object.values(k.legs).flatMap((L) => [[L.paw, 5], [mixV(L.paw, L.top, 0.5), 4]])];
    for (const grow of [-2, 1, 4]) {
      const P = new Path2D();
      for (const [[x, y, z], r] of pool) { const u = x - y * 0.85, v = (z - y * 0.1) * SE, R = max(1, r + grow); P.moveTo(u + R, v); P.ellipse(u, v, R, R * SE * 0.95, 0, 0, TAU); }
      fill(P, 'rgba(6,16,4,.17)');
    }
    ctx.globalCompositeOperation = 'source-over';
    const [hx, hy] = flat(k.head);
    if (p.zzz > 0.02) for (let i = 0; i < 3; i++) { const u = (p.fx + i / 3) % 1; ctx.globalAlpha = p.zzz * sin(PI * u); text(ctx, 'z', hx + 16 + 16 * u + 3 * sin(u * 9), hy - 22 - 30 * u, 11 + 9 * u, '#1d2a14'); }
    if (p.stars > 0.02) for (let i = 0; i < 4; i++) { const a = (p.fx + i / 4) * TAU; ctx.globalAlpha = p.stars; text(ctx, '★', hx + 26 * cos(a), hy - 22 + 8 * sin(a), 13, '#e0a21b'); }
    if (p.woof > 0.02) { ctx.globalAlpha = clamp(p.woof); text(ctx, 'BAA!', hx, hy - 32 - 4 * p.woof, 17 + 4 * p.woof, '#2f5424'); }
    ctx.restore();
  }

  // ---- clips ----
  const REST = { ...Dog.REST, hipY: 37, hipZ: -14, chY: 38, chZ: 11, hdY: 21, hdZ: 19, flX: 7.5, frX: -7.5, blX: 7.5, brX: -7.5, flZ: 13, frZ: 13, blZ: -16, brZ: -16 };
  const P = (o) => ({ ...REST, ...o });
  const GRAZE = P({ chY: 35, hipY: 38, hdY: -17, hdZ: 25, hdPitch: -0.75, ear: 0.35 });
  const LIE = P({ hipY: 17, chY: 18, hdY: 24, hdZ: 18, flX: 9, frX: -9, flZ: 24, frZ: 24, blX: 14, brX: -14, blZ: -6, brZ: -6 });
  const NAP = { ...LIE, hdY: 6, hdZ: 25, hdYaw: 0.3, hdRoll: 0.12, eye: 0, ear: 0.7 };
  const TUCK = P({ pivot: 20, hipY: 20, chY: 20, hdY: 9, hdZ: 20, flY: 4, frY: 4, blY: 4, brY: 4, flZ: 15, frZ: 15, blZ: -12, brZ: -12 });
  const REAR = P({ hipY: 32, hipZ: -10, chY: 54, chZ: 0, hdY: 22, hdZ: 15, flY: 40, frY: 40, flZ: 20, frZ: 20, ear: -0.2, mouth: 0.4 });
  const CHARGE = P({ hipZ: -20, chZ: 3, chY: 35, hdY: 7, hdZ: 19, hdPitch: -0.55, ear: 0.6 }), RAM = P({ hipZ: -7, chZ: 22, chY: 37, hdY: 10, hdZ: 21, hdPitch: -0.6, ear: 0.9, eye: 0, flZ: 20, frZ: 22 });
  const FLOP = { ...TUCK, yaw: 2 * TAU, roll: 1.35, stars: 1, eye: 0, mouth: 0.6, hdY: 16, hdZ: 16, ear: 0.6, flZ: 22, frZ: 20, flY: -4, blY: -4 };
  const STAMP = P({ frY: 21, frZ: 19, chX: 2.5, hdY: 23, ear: 0.2 }), HIT = P({ frY: 0, frZ: 21, chX: 1, chY: 35, hdY: 16, hdPitch: -0.2, ear: 0.4 });

  const clips = {
    idle: { label: 'Idle', dur: 4, loop: true, pose: (t) => plus(REST, { chY: 0.6 * S(t), hdY: 0.8 * S(t - 0.06), hdYaw: 0.1 * S(t), mouth: 0.14 * max(0, S(5 * t)), ear: 0.4 * bump(t, 0.3, 0.05) + 0.4 * bump(t, 0.4, 0.05), eye: -bump(t, 0.65, 0.03) }) },
    walk: { label: 'Walk', dur: 0.8, loop: true, travel: 30, pose: (t) => gait(plus(REST, { y: 0.8 * C(2 * t), hipX: 1.1 * S(t), chX: -1.1 * S(t), hdY: 1.8 * C(2 * t - 0.1), hdZ: 1.5 * S(2 * t), ear: 0.15 + 0.12 * S(2 * t) }), t, { bl: 0, fl: 0.75, br: 0.5, fr: 0.25 }, 9, 7, 0.6) },
    run: { label: 'Run', dur: 0.44, loop: true, travel: 84, pose: (t) => gait(plus(REST, { y: 6 + 5 * S(t + 0.1), pitch: 0.17 * S(t - 0.1), chZ: 3, hdY: 2 * S(t), ear: 0.35 + 0.5 * S(t + 0.3), mouth: 0.3 }), t, { bl: 0, br: 0.93, fl: 0.5, fr: 0.43 }, 15, 13, 0.4) },
    sit: { label: 'Graze', dur: 4, loop: true, pose: (t) => plus(GRAZE, { hdX: 5 * S(t), hdY: 1.6 * S(5 * t), hdZ: 1.2 * S(5 * t + 0.25), hdYaw: 0.25 * S(t), mouth: 0.22 * max(0, S(10 * t)), ear: 0.3 * bump(t, 0.4, 0.06), eye: -bump(t, 0.7, 0.03) }) },
    loading: { label: 'Loading', dur: 1.2, loop: true, pose: (t) => gait(plus(REST, { yaw: t * TAU, hdYaw: 0.75, hdX: 7, hdZ: -3, chX: 4, hipX: 3, y: 4 * abs(S(2 * t)), ear: 0.4 + 0.3 * S(4 * t), happy: 1 }), (t * 2) % 1, { bl: 0, fl: 0.5, br: 0.5, fr: 0 }, 6, 9, 0.55) },
    lie: { label: 'Lie down', dur: 1.4, pose: seq([0, REST], [0.45, P({ chY: 21, hdY: 26, flZ: 6, frZ: 6 })], [1, LIE]) }, // sheep go down on their knees first
    sleep: { label: 'Sleep', dur: 3.6, loop: true, pose: (t) => ({ ...plus(NAP, { hipY: 0.8 * S(t), chY: S(t), hdY: 0.6 * S(t - 0.05) }), zzz: 1, fx: t }) },
    wake: { label: 'Wake up', dur: 1.2, pose: (t) => plus(seq([0, NAP], [0.3, LIE], [0.6, P({ chY: 24, hdY: 25, flZ: 8, frZ: 8 })], [1, REST])(t), { hdRoll: 0.35 * S(4 * t) * bump(t, 0.4, 0.25), ear: 0.6 * S(5 * t) * bump(t, 0.4, 0.25) }) },
    butt: { label: 'Headbutt', dur: 0.65, pose: seq([0, REST], [0.35, CHARGE], [0.52, RAM], [0.64, RAM], [1, REST]) },
    stamp: { label: 'Stamp', dur: 0.75, pose: seq([0, REST], [0.2, STAMP], [0.33, HIT], [0.42, HIT], [0.6, STAMP], [0.72, HIT], [0.8, HIT], [1, REST]) },
    rear: { label: 'Rear up', dur: 1.3, pose: (t) => { const k = bump(t, 0.5, 0.35); return plus(seq([0, REST], [0.28, REAR], [0.72, REAR], [1, REST])(t), { flY: 7 * k * S(3 * t), frY: -7 * k * S(3 * t), flZ: 4 * k * C(3 * t), ear: 0.4 * k * S(3 * t) }); } },
    baa: { label: 'Baa', dur: 1.1, pose: (t) => { const k = smooth(t * 6) * smooth((1 - t) * 4); return plus(REST, { mouth: k * (0.95 + 0.15 * S(12 * t)), hdPitch: 0.32 * k, hdY: 3 * k + 0.5 * k * S(12 * t), hdZ: 3 * k, ear: 0.5 * k, eye: -0.9 * k, woof: k * (0.95 + 0.1 * S(12 * t)) }); } },
    roll: { label: 'Roll over', dur: 1.2, pose: (t) => { const b = seq([0, REST], [0.2, TUCK], [0.8, TUCK], [1, REST])(t), k = bump(t, 0.5, 0.4); b.roll = TAU * smooth((t - 0.14) / 0.72); return plus(b, { happy: k, ear: 0.8 * k, y: 3 * k }); } },
    hop: { label: 'Happy hop', dur: 1.3, pose: (t) => { const k = smooth(t * 7) * smooth((1 - t) * 7), a = abs(S(1.5 * t)); return plus(REST, { y: 24 * k * a, flY: 5 * k * a, frY: 5 * k * a, blY: 5 * k * a, brY: 5 * k * a, pitch: 0.16 * k * S(3 * t), roll: 0.12 * k * S(1.5 * t), happy: k, mouth: 0.6 * k, ear: 0.8 * k * S(3 * t + 0.1) }); } },
    dizzy: { label: 'Spin and faint', dur: 2.7, pose: (t) => ({ ...seq([0, REST], [0.38, { ...TUCK, yaw: 2 * TAU, hipY: 34, chY: 34, hdY: 18, blY: 0, brY: 0, flY: 0, frY: 0 }], [0.5, FLOP], [0.8, FLOP], [0.9, { ...TUCK, yaw: 2 * TAU }], [1, P({ yaw: 2 * TAU })])(t), fx: (t * 4) % 1 }) },
    stretch: { label: 'Shake wool', dur: 1.4, pose: (t) => { const k = smooth(t * 5) * smooth((1 - t) * 5); return plus(REST, { roll: 0.17 * k * S(7 * t), hdRoll: -0.4 * k * S(7 * t - 0.12), hipX: 2.5 * k * S(7 * t), ear: 0.9 * k * S(7 * t), eye: -k, hipY: -2 * k, chY: -3 * k }); } },
  };

  const api = {
    name: 'Sheep', clips, REST, solve, draw, drawBones: (ctx, p) => Dog.drawBones(ctx, p, 2), SE,
    reach: 54, scale: 0.8, at: { cursor: 165 / 240, view: 0.74, tile: 0.77 }, deep: 0,
    disc: ['#2f5424', '#87ab80', '#b9d4b5'],
    on: { click: 'butt', right: 'stamp', hold: 'rear', double: 'baa', scroll: 'roll', soft: 'hop', hard: 'dizzy' },
    pictures: { walk: 0.1, butt: 0.36, stamp: 0.2, rear: 0.5, baa: 0.4, roll: 0.42, hop: 0.18, dizzy: 0.65, loading: 0.1, sleep: 0.2 },
  };
  if (typeof module !== 'undefined') module.exports = api; else g.Sheep = api;
})(typeof window !== 'undefined' ? window : globalThis);
