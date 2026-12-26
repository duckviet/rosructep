/* Shiba: a 3D skeleton drawn as a flat sticker on a 2D canvas, plus its animation clips. No DOM: also runs in node.
   Space: +x = the dog's left, +y = up, +z = forward, floor at y = 0. The standing dog is about 100 units tall.
   A pose is a flat object of numbers, so any two poses can be blended. A clip maps t in 0..1 to a pose. */
(function (g) {
  'use strict';
  const { sin, cos, PI, hypot, sqrt, max, abs } = Math;
  const { TAU, SE, CE, add, sub, mul, dot, cross, nrm, mixV, clamp, smooth, flat, depth, basis, turn, poly, skin, ball, rimOf, paint, spot, arc, text, S, C, bump, seq, plus } =
    (g.sticker || require('./sticker.js'))(24);
  const COL = { fur: '#e8924a', rim: '#b8611f', cream: '#ffeacb', ink: '#2b1b14', pink: '#f0918a', paper: '#fffdf8' };

  // ---- pose ----
  const REST = {
    y: 0, yaw: 0, pitch: 0, roll: 0, pivot: 30, sq: 1,          // whole body; it rolls and pitches about the pivot height
    hipX: 0, hipY: 33, hipZ: -16, chX: 0, chY: 36, chZ: 12,     // the two ends of the spine
    hdX: 0, hdY: 28, hdZ: 12, hdYaw: 0, hdPitch: 0, hdRoll: 0,  // head, from the chest
    eye: 1, happy: 0, mouth: 0, ear: 0,                         // ear: 1 = folded back
    curl: 1, lift: 0.9, wag: 0,                                 // tail
    flX: 8, flY: 0, flZ: 15, frX: -8, frY: 0, frZ: 15, blX: 8.5, blY: 0, blZ: -17, brX: -8.5, brY: 0, brZ: -17,
    zzz: 0, stars: 0, woof: 0, fx: 0,                           // effects round the head, and their phase
  };

  // ---- skeleton ----
  function knee(hip, paw, len, pole) { // two equal bones; they stretch when the paw is out of reach
    const d = sub(paw, hip), L = hypot(...d), n = nrm(d), side = nrm(add(pole, n, -dot(pole, n)));
    return add(mixV(hip, paw, 0.5), side, sqrt(max(0, len * len - L * L / 4)));
  }
  function solve(p) {
    const B = basis(p.yaw, p.pitch, p.roll), w = 1 / sqrt(p.sq), F = [mul(B[0], w), mul(B[1], p.sq), mul(B[2], w)];
    const o = add([0, p.y + p.pivot * p.sq, 0], F[1], -p.pivot), at = (v) => add(o, turn(F, v));
    const hip = [p.hipX, p.hipY, p.hipZ], chest = [p.chX, p.chY, p.chZ], head = add(chest, [p.hdX, p.hdY, p.hdZ]);
    const legs = {};
    for (const n of ['fl', 'fr', 'bl', 'br']) {
      const s = n[1] === 'l' ? 1 : -1, front = n[0] === 'f';
      const top = front ? add(chest, [8 * s, -7, 1]) : add(hip, [8 * s, -4, 0]);
      const paw = [p[n + 'X'], p[n + 'Y'] + 5, p[n + 'Z']];
      legs[n] = { top: at(top), knee: at(knee(top, paw, 13.5, front ? [0.2 * s, 0, -1] : [0.35 * s, 0.1, 1])), paw: at(paw), toe: at(add(paw, [0, -0.4, 3])), front };
    }
    const tail = [], sit = 1 - smooth((p.hipY - 16) / 14); let q = add(hip, [0, 9 - 6 * sit, -10]), a = p.lift;
    for (let i = 0; i < 9; i++) {
      const pt = at(q); pt[1] = max(pt[1], 6.5); tail.push(pt);
      const side = p.wag * (0.4 + i / 9);
      q = add(q, [sin(side) * 6.3, sin(a) * cos(side) * 6.3, -cos(a) * cos(side) * 6.3]); a += p.curl * 0.62;
    }
    return { at, F, hip: at(hip), chest: at(chest), belly: at(add(mixV(hip, chest, 0.5), [0, 1.5, 0])), head: at(head), legs, tail, sit,
      H: basis(p.hdYaw, p.hdPitch, p.hdRoll).map((v) => turn(F, v)) };
  }

  /* Draws the pose with its floor point at the canvas origin; the caller sets the transform. The area must be empty:
     the sticker's edge and the shadow go in behind what is already there. */
  function draw(ctx, p) {
    const k = solve(p), edge = [];
    const fill = (P, c) => { if (P) { ctx.fillStyle = c; ctx.fill(P); } };
    const line = (P, c, w) => { if (P) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.stroke(P); } };
    const part = (P, c = COL.fur) => { fill(P, c); edge.push(P); };
    const crease = (P) => { ctx.globalCompositeOperation = 'source-atop'; line(P, COL.rim, 2.6); ctx.globalCompositeOperation = 'source-over'; };
    ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';

    const H = k.H, hd = (x, y, z) => add(k.head, turn(H, [x, y, z]));
    const jobs = [];
    // torso
    const neck = mixV(k.chest, k.head, 0.45);
    jobs.push([depth(k.belly), () => {
      part(skin([[k.hip, 14.6 + 2 * k.sit], [k.belly, 14.8 + k.sit], [k.chest, 15.6], [neck, 13]]));
      const ax = nrm(sub(k.chest, k.hip)), lat = nrm(k.F[0]), up = cross(ax, lat), T = [lat, up, ax];
      const under = [[-0.75, 0.55], [0, 0.8], [0.75, 0.6]].flatMap(([z, w]) => [[w, z]]);
      const side = (s) => under.map(([w, z]) => [s * sin(w) * sqrt(1 - z * z), -cos(w) * sqrt(1 - z * z), z]);
      const ring = [...side(1), [0, -0.2, 1], ...side(-1).reverse(), [0, -0.25, -1]], dense = [];
      ring.forEach((d, i) => { for (let j = 0; j < 6; j++) dense.push(mixV(d, ring[(i + 1) % ring.length], j / 6)); });
      fill(paint(ball(k.belly, T, [15, 15, hypot(...sub(k.chest, k.hip)) / 2 + 13]), dense), COL.cream);
      const C = nrm(mixV(sub(k.head, k.chest), k.F[2], 0.35)), lift = nrm(add(k.F[2], C, -dot(C, k.F[2]))); // bib: in front, under the chin
      fill(paint(ball(k.chest, [cross(C, lift), C, lift], [15.6, 17, 15.6]), spot([0, 0.02, 1], 0.62, 0.85)), COL.cream);
    }]);
    // legs
    for (const n in k.legs) {
      const L = k.legs[n], r = L.front ? 7.4 : 9.6 + 3 * k.sit;
      jobs.push([max(depth(L.paw), depth(mixV(L.top, L.paw, 0.5))), () => {
        const low = [[L.knee, L.front ? 6.3 : 6.8], [L.paw, 5.3]], foot = [[L.paw, 5.3], [L.toe, 5.5]];
        crease(skin(k.sit > 0.5 && !L.front ? [[mixV(L.top, L.knee, 0.5), r - 1], ...low, foot[1]] : [...low, foot[1]]));
        part(skin([[L.top, r], ...low, foot[1]]));
        fill(skin([[mixV(L.paw, L.knee, 0.22), 5.5], ...foot]), COL.cream);
      }]);
    }
    // tail
    const fat = (i) => 5.4 + 2.4 * sin(PI * clamp((i + 1) / 10));
    jobs.push([depth(k.tail[4]), () => {
      const b = k.tail.map((q, i) => [q, fat(i)]);
      crease(skin(b.slice(2))); part(skin(b.slice(0, 7))); crease(skin(b.slice(5))); part(skin(b.slice(5)));
      fill(skin(b.slice(7)), COL.cream);
    }]);
    // head
    const skull = ball(k.head, H, [20, 18.5, 18]), jowl = ball(hd(0, -5, 2), H, [23.5, 13.5, 16]), snout = ball(hd(0, -7.5, 13), H, [9.5, 7.2, 9.5]);
    const nose = () => {
      const P = rimOf(snout); part(P, COL.cream);
      if (p.mouth > 0.08) {
        fill(paint(snout, spot([0, -0.42, 0.9], 0.4, 0.42 * p.mouth)), COL.ink);
        fill(paint(snout, spot([0, -0.42 - 0.22 * p.mouth, 0.9], 0.27, 0.24 * p.mouth)), COL.pink);
      } else for (const s of [1, -1]) line(paint(snout, arc([0.24 * s, -0.12, 0.95], 0.24, -0.16), false), COL.ink, 1.3);
      fill(paint(snout, spot([0, 0.42, 0.9], 0.36, 0.25)), COL.ink);
    };
    const eyeOf = (s) => {
      const e = [0.54 * s, 0.25, 0.8];
      if (p.eye > 0.3 && p.happy < 0.5) {
        fill(paint(skull, spot(e, 0.125, 0.155 * p.eye)), COL.ink);
        const glint = nrm(add(e, [-0.04, 0.06 * p.eye, 0])); if (dot(glint, skull.eye) > 0.15) fill(paint(skull, spot(glint, 0.04, 0.045 * p.eye)), COL.paper);
      } else line(paint(skull, arc(p.happy >= 0.5 ? e : add(e, [0, -0.04, 0]), 0.14, p.happy >= 0.5 ? 0.13 : -0.1), false), COL.ink, 2);
    };
    // seen from the side the near eye lies in front of the snout
    const near = (s) => depth(turn(skull.A, nrm([0.54 * s, 0.25, 0.8]))) > depth(sub(snout.c, k.head)) + 8;
    jobs.push([depth(k.head) + 4, () => {
      const facing = depth(H[2]) > -0.25; // a little past side-on, so a nodding head in profile keeps its snout
      if (!facing) nose();
      const ears = [1, -1].map((s) => {
        const e = p.ear, tip = hd(s * (15.5 + 5 * e), 30 - 9 * e, -2 - 12 * e);
        return { s, tip, base: hd(s * 11.5, 11, -1), d: depth(tip) };
      }).sort((a, b) => a.d - b.d);
      for (const { s, tip, base } of ears) {
        const P = skin([[base, 8], [tip, 2.2]]); crease(P); part(P);
        const fwd = mul(H[2], 4), a = add(base, fwd), up = add(mixV(base, tip, 0.88), H[2], 1);
        if (facing) fill(poly([flat(add(a, H[0], 5)), flat(up), flat(add(a, H[0], -5))]), s ? COL.cream : COL.fur);
      }
      const R = rimOf(jowl); crease(R); part(rimOf(skull)); part(R);
      for (const s of [1, -1]) {
        if (!near(s)) eyeOf(s);
        fill(paint(jowl, spot([0.78 * s, -0.42, 0.5], 0.5, 0.5)), COL.cream);
        fill(paint(skull, spot([0.4 * s, 0.62, 0.7], 0.13, 0.085)), COL.cream);
        fill(paint(jowl, spot([0.8 * s, 0.02, 0.58], 0.12, 0.09)), COL.pink);
      }
      if (facing) nose();
      for (const s of [1, -1]) if (near(s)) eyeOf(s);
    }]);
    jobs.sort((a, b) => a[0] - b[0]).forEach((j) => j[1]());

    // behind: the sticker's edge, then the shadow (light from the upper left)
    ctx.globalCompositeOperation = 'destination-over';
    for (const P of edge) line(P, COL.paper, 9);
    const pool = [[k.hip, 15], [k.belly, 15], [k.chest, 15], [k.head, 17], ...k.tail.map((q) => [q, 5]), ...Object.values(k.legs).map((L) => [L.paw, 7])];
    for (const grow of [0, 3, 6]) {
      const S = new Path2D();
      for (const [[x, y, z], r] of pool) { const u = x + y * 0.4, v = (z + y * 0.12) * SE, R = max(1, r + grow - y * 0.05); S.moveTo(u + R, v); S.ellipse(u, v, R, R * SE, 0, 0, TAU); }
      fill(S, 'rgba(40,50,30,.06)');
    }
    ctx.globalCompositeOperation = 'source-over';

    // effects
    const [hx, hy] = flat(k.head);
    if (p.zzz > 0.02) for (let i = 0; i < 3; i++) { const u = (p.fx + i / 3) % 1; ctx.globalAlpha = p.zzz * sin(PI * u); text(ctx, 'z', hx + 16 + 16 * u + 3 * sin(u * 9), hy - 22 - 30 * u, 11 + 9 * u, COL.ink); }
    if (p.stars > 0.02) for (let i = 0; i < 4; i++) { const a = (p.fx + i / 4) * TAU; ctx.globalAlpha = p.stars; text(ctx, '★', hx + 28 * cos(a), hy - 26 + 8 * sin(a), 13, '#e0a21b'); }
    if (p.woof > 0.02) { ctx.globalAlpha = clamp(p.woof); text(ctx, 'WOOF!', hx, hy - 42 - 4 * p.woof, 17 + 4 * p.woof, '#b93a22'); }
    ctx.restore();
  }
  function drawBones(ctx, p, tail = 9) {
    const k = solve(p), chains = [[k.tail[0], k.hip, k.belly, k.chest, k.head], k.tail.slice(0, tail), ...Object.values(k.legs).map((L) => [L.front ? k.chest : k.hip, L.top, L.knee, L.paw, L.toe])];
    ctx.save(); ctx.strokeStyle = ctx.fillStyle = '#1d5fd1'; ctx.lineWidth = 1.6;
    for (const c of chains) { ctx.stroke(poly(c.map(flat), false)); ctx.fill(skin([[c[0], 2.2]])); for (const q of c.slice(1)) ctx.fill(skin([[q, 2.2]])); }
    ctx.restore();
  }

  // ---- clips ----
  const P = (o) => ({ ...REST, ...o });

  const SIT = P({ hipY: 17, hipZ: -11, chY: 37, chZ: 4, hdY: 27, hdZ: 9, flX: 7, frX: -7, flZ: 11, frZ: 11, blX: 13, brX: -13, blZ: 3, brZ: 3 });
  const LIE = P({ hipY: 16, hipZ: -15, chY: 17, chZ: 11, hdY: 25, hdZ: 12, flZ: 33, frZ: 33, blX: 15, brX: -15, blZ: -4, brZ: -4 });
  const NAP = { ...LIE, hdY: 7, hdZ: 24, hdRoll: 0.16, hdYaw: 0.25, eye: 0, ear: 0.45, flX: 13, frX: -13, flZ: 28, frZ: 28, chY: 16 };
  const BOW = P({ hipY: 38, chY: 19, chZ: 10, hdY: 19, hdZ: 16, hdPitch: 0.25, flZ: 34, frZ: 34, happy: 1, mouth: 0.7 });
  const TUCK = P({ pivot: 18, hipY: 18, chY: 19, hdY: 15, hdZ: 17, flY: 1, frY: 1, blY: 1, brY: 1, flZ: 19, frZ: 19, blZ: -12, brZ: -12, blX: 12, brX: -12 });
  const REAR = P({ hipY: 27, hipZ: -12, chY: 50, chZ: -1, hdY: 26, hdZ: 11, flY: 42, frY: 42, flZ: 20, frZ: 20, flX: 13, frX: -13, happy: 1, mouth: 0.8 });

  // feet on the ground slide back at a constant speed, then swing forward
  function gait(p, t, phase, stride, lift, duty) {
    for (const n in phase) {
      const u = (t + phase[n]) % 1, w = (u - duty) / (1 - duty);
      p[n + 'Z'] += u < duty ? stride - 2 * stride * u / duty : -stride + 2 * stride * smooth(w);
      p[n + 'Y'] += u < duty ? 0 : lift * sin(PI * w);
    }
    return p;
  }
  const swat = (n, s) => {
    const up = P({ [n + 'Y']: 40, [n + 'Z']: 27, [n + 'X']: 11 * s, chY: 39, chX: -3 * s, hdRoll: 0.15 * s, mouth: 0.4 });
    const hit = P({ [n + 'Y']: 9, [n + 'Z']: 42, [n + 'X']: 4 * s, chY: 32, chZ: 16, hdPitch: -0.25, mouth: 0.4 });
    return seq([0, REST], [0.35, up], [0.55, hit], [0.7, hit], [1, REST]);
  };
  const flop = { ...TUCK, yaw: 2 * TAU, roll: 1.4, stars: 1, eye: 0, mouth: 0.8, hdY: 22, hdZ: 12, ear: 0.6, curl: 0.4 };

  const clips = {
    idle: { label: 'Idle', dur: 4, loop: true, pose: (t) => plus(REST, { chY: 0.7 * S(t), hdY: 0.8 * S(t - 0.06), wag: 0.3 * S(4 * t), hdYaw: 0.12 * S(t), eye: -bump(t, 0.62, 0.03) }) },
    walk: { label: 'Walk', dur: 0.72, loop: true, travel: 33, pose: (t) => gait(plus(REST, { y: 0.9 * C(2 * t), hipX: 1.2 * S(t), chX: -1.2 * S(t), hdY: C(2 * t - 0.1), hdRoll: 0.04 * S(t), wag: 0.35 * S(t), mouth: 0.4 }), t, { bl: 0, fl: 0.75, br: 0.5, fr: 0.25 }, 10, 8, 0.6) },
    run: { label: 'Run', dur: 0.42, loop: true, travel: 95, pose: (t) => gait(plus(REST, { y: 5 + 4 * S(t + 0.1), pitch: 0.13 * S(t - 0.1), hipZ: 3 * C(t), chZ: 5 - 3 * C(t), hdY: -5, hdZ: 7, ear: 0.7 + 0.2 * S(t), mouth: 0.9, curl: -0.4, lift: -0.4 + 0.12 * S(t) }), t, { bl: 0, br: 0.9, fl: 0.52, fr: 0.42 }, 18, 13, 0.38) },
    sit: { label: 'Sit', dur: 4, loop: true, pose: (t) => plus(SIT, { chY: 0.6 * S(2 * t), hdYaw: 0.4 * S(t), hdRoll: 0.22 * bump(t, 0.3, 0.2), wag: 0.45 * S(6 * t), eye: -bump(t, 0.55, 0.03) }) },
    loading: { label: 'Loading', dur: 0.95, loop: true, pose: (t) => gait(plus(REST, { yaw: t * TAU, hdYaw: 1.15, hdX: 9, hdZ: -5, hdY: -5, chX: 5, hipX: 4, wag: 0.9, curl: -0.55, lift: -0.3, mouth: 0.6 + 0.3 * S(4 * t), y: 1.5 * abs(S(2 * t)) }), (t * 2) % 1, { bl: 0, fl: 0.5, br: 0.5, fr: 0 }, 6, 8, 0.55) },
    lie: { label: 'Lie down', dur: 1.4, from: 0.55, // when followed by `sit`, the first part is skipped
      pose: seq([0, REST], [0.4, SIT], [0.55, SIT], [1, LIE]) },
    sleep: { label: 'Sleep', dur: 3.2, loop: true, pose: (t) => ({ ...plus(NAP, { hipY: 0.9 * S(t), chY: 1.1 * S(t), hdY: 0.6 * S(t - 0.05) }), zzz: 1, fx: t }) },
    wake: { label: 'Wake up', dur: 1.5, pose: seq([0, NAP], [0.2, { ...LIE, eye: 0.5 }], [0.5, { ...BOW, happy: 0, eye: 0, mouth: 1 }], [0.7, { ...BOW, happy: 0, eye: 0, mouth: 1 }], [1, REST]) },
    pawLeft: { label: 'Left paw', dur: 0.55, pose: swat('fl', 1) },
    pawRight: { label: 'Right paw', dur: 0.55, pose: swat('fr', -1) },
    pawBoth: { label: 'Both paws', dur: 1.3, pose: (t) => { const b = seq([0, REST], [0.25, REAR], [0.75, REAR], [1, REST])(t), k = bump(t, 0.5, 0.35); return plus(b, { flY: 6 * k * S(3 * t), frY: -6 * k * S(3 * t), wag: 0.5 * S(5 * t) }); } },
    dizzy: { label: 'Spin and fall', dur: 2.6, pose: (t) => ({ ...seq([0, REST], [0.38, { ...TUCK, yaw: 2 * TAU, hipY: 30, chY: 30, hdY: 24 }], [0.5, flop], [0.8, flop], [0.9, { ...TUCK, yaw: 2 * TAU }], [1, P({ yaw: 2 * TAU })])(t), fx: (t * 4) % 1 }) },
    happy: { label: 'Happy wag', dur: 1.2, pose: (t) => { const k = smooth(t * 6) * smooth((1 - t) * 6); return plus(REST, { happy: k, mouth: 0.9 * k, y: 5 * k * abs(S(2 * t)), hipX: 4 * k * S(4 * t), wag: 0.95 * k * S(4 * t - 0.1), hdRoll: 0.16 * k * S(2 * t), ear: 0.6 * k }); } },
    stretch: { label: 'Stretch', dur: 2, pose: (t) => plus(seq([0, REST], [0.3, BOW], [0.75, BOW], [1, REST])(t), { wag: 0.7 * S(6 * t) * bump(t, 0.5, 0.4) }) },
    bark: { label: 'Bark', dur: 0.9, pose: (t) => { const k = bump(t, 0.25, 0.2) + bump(t, 0.65, 0.2); return plus(REST, { mouth: 1.1 * k, hdPitch: 0.35 * k, hdZ: 4 * k, y: 4 * k, ear: 0.3 * k, wag: 0.4 * S(3 * t), woof: k }); } },
    roll: { label: 'Roll over', dur: 1.3, pose: (t) => { const b = seq([0, REST], [0.2, TUCK], [0.8, TUCK], [1, REST])(t); b.roll = TAU * smooth((t - 0.15) / 0.7); const k = bump(t, 0.5, 0.35); return plus(b, { happy: k, y: 9 * k, hdY: -8 * k, ear: k }); } },
  };

  const api = {
    name: 'Shiba', clips, REST, solve, gait, draw, drawBones, SE,
    reach: 52, scale: 0.78,                                  // units from its middle to the ball; size as a cursor
    at: { cursor: 165 / 240, view: 0.74, tile: 0.77 }, deep: 0, // where its floor point sits in each canvas; depth of the turntable
    disc: ['#b93a22', '#93a489', '#c7d5bf'],
    on: { click: 'pawLeft', right: 'pawRight', hold: 'pawBoth', double: 'bark', scroll: 'roll', soft: 'happy', hard: 'dizzy' },
    pictures: { walk: 0.1, pawLeft: 0.38, pawRight: 0.38, pawBoth: 0.5, bark: 0.25, roll: 0.45, happy: 0.45, dizzy: 0.65, loading: 0.1, sleep: 0.2 },
  };
  if (typeof module !== 'undefined') module.exports = api; else g.Shiba = api;
})(typeof window !== 'undefined' ? window : globalThis);
