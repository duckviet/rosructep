/* The painted trees, and the wood and leaves they are made of, for every flat scene. Each draws on the 2D context it is given; nothing here needs the page.
   Light comes from the upper left. pine(c, n) and oak(c, leaves) are whole trees; wood, limb and foliage are for making others. */
const treesCode = function (g) { // named, as pixi/scene.js also runs it in a worker
  'use strict';
  const { sin, cos, PI, min, max, hypot, abs, floor } = Math, TAU = PI * 2;
  const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
  const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const oval = (c, x, y, rx, ry, col, a = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU); c.fill(); };
  const shape = (c, d, col, edge, w = 2) => { const P = new Path2D(d); c.fillStyle = col; c.fill(P); if (edge) { c.strokeStyle = edge; c.lineWidth = w; c.stroke(P); } };
  const pick = (list, u) => list[clamp(floor(u * list.length), 0, list.length - 1)];

  // one tapered blade, added to the open path; a = lean of its tip
  function blade(c, x, y, len, w, a) {
    const mx = x + sin(a * 0.3) * len * 0.58, my = y - len * 0.6;
    c.moveTo(x - w, y); c.quadraticCurveTo(mx - w, my, x + sin(a) * len, y - cos(a) * len); c.quadraticCurveTo(mx + w, my, x + w, y);
  }
  // foliage: puffs [x, y, radius] made of many small leaves, lit from the upper left. ramp: dark .. light
  function foliage(c, r, puffs, ramp, size, thick = 1) {
    const top = min(...puffs.map((p) => p[1] - p[2])), low = max(...puffs.map((p) => p[1] + p[2]));
    for (const [x, y, R] of puffs) {
      const lift = 0.24 * (1 - (y - top) / (low - top)), dabs = [];
      oval(c, x, y, R * 0.84, R * 0.78, ramp[1]);
      for (let i = 0; i < (R * R * 3.1 * thick) / (size * size); i++) {
        const a = r() * TAU, d = r() ** 0.45, u = cos(a) * d, v = sin(a) * d;
        dabs.push([x + u * R, y + v * R * 0.92, 0.36 + lift - 0.24 * u - 0.38 * v + (r() - 0.5) * 0.34, r() * PI, 0.7 + r() * 0.6]);
      }
      dabs.sort((p, q) => p[2] - q[2]); // the lit leaves lie on top
      for (const [X, Y, l, a, s] of dabs) oval(c, X, Y, size * s, size * 0.62 * s, pick(ramp, l), a);
    }
  }
  function limb(c, x0, y0, x1, y1, w0, w1, bow = 0) { // a branch: thick to thin, light on its left side
    const dx = x1 - x0, dy = y1 - y0, l = hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, mx = (x0 + x1) / 2 + nx * bow, my = (y0 + y1) / 2 + ny * bow, m = (w0 + w1) / 2;
    const part = (a, b, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x0 + nx * w0 * a, y0 + ny * w0 * a); c.quadraticCurveTo(mx + nx * m * a, my + ny * m * a, x1 + nx * w1 * a, y1 + ny * w1 * a); c.lineTo(x1 + nx * w1 * b, y1 + ny * w1 * b); c.quadraticCurveTo(mx + nx * m * b, my + ny * m * b, x0 + nx * w0 * b, y0 + ny * w0 * b); c.fill(); };
    const s = nx < 0 ? 1 : -1; part(-1, 1, '#76503c'); part(s, s * 0.25, '#94694d'); part(s * 0.95, s * 0.68, '#ab8060'); part(-s, -s * 0.62, '#5d3d2f');
  }
  // a trunk with its roots and branches: lines of [x, y, half width], covered in strands of bark, light on the left. Above y = dim the leaves shade it
  function wood(c, r, lines, dim) {
    const BARK = ['#38241d', '#4b3126', '#5f4031', '#76503c', '#8c6248', '#a37858', '#b98f6c'];
    for (const p of lines) {
      const n = p.length - 1, at = (t) => { // a smooth curve through the points
        const i = min(floor(t * n), n - 1), f = t * n - i, q = [p[max(i - 1, 0)], p[i], p[i + 1], p[min(i + 2, n)]];
        return [0, 1, 2].map((k) => { const [a, b, d, e] = q.map((v) => v[k]); return b + f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a))) / 2; });
      };
      const side = (t, u) => { const [x, y, w] = at(t), a = at(max(t - 0.01, 0)), b = at(min(t + 0.01, 1)), dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1; return [x - dy / l * w * u, y + dx / l * w * u]; };
      const rim = [...Array.from({ length: 41 }, (_, i) => side(i / 40, 1)), ...Array.from({ length: 41 }, (_, i) => side(1 - i / 40, -1))];
      c.fillStyle = BARK[2]; c.beginPath(); rim.forEach((q) => c.lineTo(...q)); c.fill();
      for (let i = 0; i < n * 75; i++) {
        const u = (r() * 2 - 1) * 0.94, t = r() * 0.96, len = (0.12 + r() * 0.3) / n, [, y] = at(t); // u = 1 is the right side, as the lines run upwards
        c.strokeStyle = pick(BARK, 0.52 - 0.4 * u + (r() - 0.5) * 0.36 - 0.4 * clamp((dim - y) / 50)); c.lineWidth = 0.7 + r() * 1.3;
        c.beginPath(); for (let k = 0; k <= 5; k++) c.lineTo(...side(min(t + len * k / 5, 1), u)); c.stroke();
      }
    }
  }

  const OAK = ['#16290f', '#22401a', '#325725', '#476f33', '#648b45', '#86a85a'], PINE = ['#0f2418', '#17321f', '#214429', '#2d5834', '#3f6d3f', '#5b8a4e'];
  function pine(c, n) { // 150 x 236, n = 0, 1, 2: taller and taller
    const r = random(40 + n), H = 150 + n * 14, top = 222 - H - 6; limb(c, 75, 228, 75, 150, 7, 5); c.fillStyle = 'rgba(16,20,8,.45)'; c.fillRect(66, 150, 18, 80);
    for (let i = 0; i < 10; i++) {
      const u = 1 - i / 10, y = top + 18 + u * (H - 44), half = 8 + 50 * u;
      shape(c, `M75 ${y - 30}L${75 - half * 0.8} ${y + 4}Q75 ${y + 15} ${75 + half * 0.8} ${y + 4}Z`, PINE[1]);
      const list = Array.from({ length: 78 }, (_, k) => { const v = (r() * 2 - 1) * (k % 3 ? 1 : 0.45); return [v, 0.34 + 0.3 * v + r() * 0.42]; }).sort((a, b) => a[1] - b[1]);
      for (const [v, l] of list) { c.fillStyle = pick(PINE, l); c.beginPath(); blade(c, 75 + v * half * 0.62, y - 14 + abs(v) * 9 + r() * 13, -13 - half * 0.2, 2.5, -1.1 * v + (r() - 0.5) * 0.3); c.fill(); } // negative length: the needles hang
    }
    for (let i = 0; i < 12; i++) { c.fillStyle = pick(PINE, 0.4 + r() * 0.5); c.beginPath(); blade(c, 75 + (r() - 0.5) * 6, top + 22, 20 + r() * 5, 2, (r() - 0.5) * 0.7); c.fill(); }
  }
  function oak(c, leaves = OAK) { // 360 x 320; leaves: six colours, dark .. light
    const r = random(8);
    foliage(c, r, [[96, 128, 50], [264, 124, 52], [180, 84, 62], [140, 166, 36], [226, 164, 36]], leaves.slice(0, 5), 5);
    wood(c, random(9), [ // each line runs from a root through the trunk into a branch, so there are no joints
      [[150, 206, 6], [140, 184, 5], [142, 150, 3]], [[208, 202, 6], [220, 180, 5], [216, 146, 3]],
      [[182, 314, 20], [179, 268, 19], [179, 222, 15], [186, 168, 8], [184, 100, 4]],
      [[130, 315, 2], [153, 304, 8], [167, 274, 13], [165, 234, 12], [142, 194, 9], [106, 160, 5], [88, 128, 3]],
      [[232, 315, 2], [207, 304, 8], [193, 274, 13], [193, 232, 12], [214, 194, 9], [248, 160, 5], [270, 126, 3]],
      [[160, 319, 2], [170, 308, 7], [177, 286, 8], [178, 246, 0.3]], [[204, 319, 2], [195, 309, 6], [187, 288, 7], [185, 250, 0.3]]
    ], 205);
    foliage(c, r, [[54, 156, 34], [306, 152, 36], [84, 96, 44], [276, 92, 44], [138, 52, 44], [222, 48, 46], [110, 160, 32], [252, 160, 31], [180, 112, 46], [160, 76, 36], [212, 104, 38]], leaves, 4.6, 0.95);
  }

  g.Trees = { clamp, random, oval, shape, pick, blade, foliage, limb, wood, pine, oak };
};
treesCode(window);
