/* What every animal shares: vectors, flat sticker shapes seen from a camera `degrees` above the horizon, and keyframes. */
(function (g) {
  'use strict';
  const { sin, cos, PI, hypot, atan2, acos, min, max, abs } = Math;
  const TAU = PI * 2;
  const sticker = (degrees) => {
  const ELEV = degrees * PI / 180, SE = sin(ELEV), CE = cos(ELEV);

  // ---- vectors ----
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const sub = (a, b) => add(a, b, -1);
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const nrm = (a) => mul(a, 1 / (hypot(...a) || 1));
  const mixV = (a, b, t) => add(mul(a, 1 - t), b, t);
  const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
  const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const wrap = (a) => atan2(sin(a), cos(a));
  const VIEW = [0, SE, CE];
  const flat = (p) => [p[0], p[2] * SE - p[1] * CE];
  const depth = (p) => dot(p, VIEW);

  // roll, then pitch (nose up), then yaw (0 = facing the viewer, +90deg = facing right)
  const basis = (yaw, pitch, roll) => [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(([x, y, z]) => {
    [x, y] = [x * cos(roll) - y * sin(roll), x * sin(roll) + y * cos(roll)];
    [y, z] = [y * cos(pitch) + z * sin(pitch), z * cos(pitch) - y * sin(pitch)];
    return [x * cos(yaw) + z * sin(yaw), y, z * cos(yaw) - x * sin(yaw)];
  });
  const turn = (B, v) => add(add(mul(B[0], v[0]), B[1], v[1]), B[2], v[2]);

  // ---- shapes ----
  const CIRCLE = Array.from({ length: 40 }, (_, i) => [cos(i / 40 * TAU), sin(i / 40 * TAU)]);
  const poly = (pts, close = true) => { const P = new Path2D(); pts.forEach((q, i) => (i ? P.lineTo(...q) : P.moveTo(...q))); if (close) P.closePath(); return P; };
  // the skin round a chain of balls [point, radius]
  function skin(balls) {
    const P = new Path2D();
    for (let i = 0; i < max(1, balls.length - 1); i++) {
      const [a, r] = balls[i], [b, s] = balls[min(i + 1, balls.length - 1)], [x, y] = flat(a), [u, v] = flat(b), d = hypot(u - x, v - y);
      if (d <= abs(r - s) + 1e-6) { const [cx, cy, R] = r > s ? [x, y, r] : [u, v, s]; P.moveTo(cx + R, cy); P.arc(cx, cy, R, 0, TAU); continue; }
      const t = atan2(v - y, u - x), k = acos((r - s) / d);
      P.moveTo(x + r * cos(t + k), y + r * sin(t + k));
      P.arc(x, y, r, t + k, t + TAU - k); P.arc(u, v, s, t - k, t + k); P.closePath();
    }
    return P;
  }
  // ellipsoid: centre + three axes scaled by its radii. eye = the view direction in its unit-ball space
  function ball(c, B, r) {
    const A = B.map((v, i) => mul(v, r[i]));
    return { c, A, eye: nrm(A.map((v) => dot(v, VIEW) / dot(v, v))) };
  }
  const onBall = (e, d) => flat(add(e.c, turn(e.A, d)));
  function rimOf(e) {
    const u = nrm(cross(e.eye, abs(e.eye[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), v = cross(e.eye, u);
    return poly(CIRCLE.map(([c, s]) => onBall(e, add(mul(u, c), v, s))));
  }
  // something painted on an ellipsoid; the part that is round the edge is folded onto the edge. null = out of sight
  function paint(e, dirs, close = true) {
    let seen = false;
    const pts = dirs.map((d) => { d = nrm(d); const k = dot(d, e.eye); if (k > 0) seen = true; else d = nrm(add(d, e.eye, -k)); return onBall(e, d); });
    return seen ? poly(pts, close) : null;
  }
  const spot = (d, rx, ry) => { d = nrm(d); const u = nrm(cross(abs(d[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0], d)), v = cross(d, u); return CIRCLE.map(([c, s]) => add(add(d, u, c * rx), v, s * ry)); };
  const arc = (d, w, h) => [-1, -0.6, -0.2, 0.2, 0.6, 1].map((k) => add(d, [k * w, h * (1 - k * k), 0]));
  const text = (ctx, s, x, y, size, c) => { ctx.font = `800 ${size}px "Baloo 2", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = '#fffdf8'; ctx.strokeText(s, x, y); ctx.fillStyle = c; ctx.fillText(s, x, y); };

  // ---- keyframes ----
  const S = (t) => sin(t * TAU), C = (t) => cos(t * TAU);
  const mixPose = (a, b, t) => { const o = {}; for (const k in a) o[k] = a[k] + (b[k] - a[k]) * t; return o; };
  const bump = (t, c, w) => { const d = abs(t - c) / w; return d >= 1 ? 0 : (1 + cos(d * PI)) / 2; };
  const seq = (...keys) => (t) => { let i = 0; while (i < keys.length - 2 && t >= keys[i + 1][0]) i++; const [a, p] = keys[i], [b, q] = keys[i + 1]; return mixPose(p, q, smooth((t - a) / (b - a))); };
  const plus = (p, o) => { const r = { ...p }; for (const k in o) r[k] += o[k]; return r; };

  return { TAU, SE, CE, add, sub, mul, dot, cross, nrm, mixV, clamp, smooth, wrap, flat, depth, basis, turn, poly, skin, ball, onBall, rimOf, paint, spot, arc, text, S, C, bump, seq, plus, mixPose };
  };
  if (typeof module !== 'undefined') module.exports = sticker; else g.sticker = sticker;
})(typeof window !== 'undefined' ? window : globalThis);
