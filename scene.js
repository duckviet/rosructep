/* The place behind the animal on the Play view: a garden for the Shiba, a stream for the koi, a meadow for the sheep.
   Layers, back to front: #bed and #water (stream only), #land (drawn once per size), #back (every frame), the animal, #over (every frame). */
const sceneCode = function (g) { // named, as pixi/scene.js also runs it in a worker
  'use strict';
  const { sin, cos, PI, min, max, hypot, abs, floor } = Math, TAU = PI * 2;
  const { Trees } = g, { clamp, random, oval, shape, pick, blade, foliage, limb, wood } = Trees; // trees.js
  const el = (id) => document.getElementById(id);
  const dpr = () => min(devicePixelRatio || 1, 2);
  function sized(cv, w, h, r = dpr()) { const c = cv.getContext('2d'); cv.width = Math.round(w * r); cv.height = Math.round(h * r); c.setTransform(r, 0, 0, r, 0, 0); c.lineCap = c.lineJoin = 'round'; return c; }
  // a thing that stands on the ground: drawn once; its foot is at the middle of the lower edge
  const sprite = (w, h, paint) => { const cv = document.createElement('canvas'); paint(sized(cv, w, h)); return { cv, w, h }; };

  // ---- plants, stones and light (which comes from the upper left) ----
  const GREEN = ['#5f8f4b', '#6d9d54', '#7dac5e', '#8dba69', '#9dc676', '#aed085'];
  // smooth random hills, 0..1: decides where the grass is lush, dry or in flower
  function noise(r) {
    const n = 64, v = Array.from({ length: n * n }, r), at = (x, y) => v[((y % n + n) % n) * n + (x % n + n) % n], s = (u) => u * u * (3 - 2 * u);
    const one = (x, y) => { const i = floor(x), j = floor(y), a = s(x - i), b = s(y - j); return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; };
    return (x, y) => one(x, y) * 0.68 + one(x * 2.3 + 9, y * 2.3 + 5) * 0.32;
  }
  // a soft pool of light or shade. col: 'r,g,b'
  function glow(c, x, y, rx, ry, col, a) {
    const f = c.createRadialGradient(0, 0, 0, 0, 0, 1); f.addColorStop(0, `rgba(${col},${a})`); f.addColorStop(0.55, `rgba(${col},${a * 0.6})`); f.addColorStop(1, `rgba(${col},0)`);
    c.save(); c.translate(x, y); c.scale(rx, ry); c.fillStyle = f; c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fill(); c.restore();
  }
  const shade = (c, x, y, rx, ry, a = 0.34) => glow(c, x, y, rx, ry, '38,66,30', a);

  // a clump: dark blades behind, lighter ones in front, the outer ones shorter and leaning away
  function clump(r, x, y, size, tone, n = 7) {
    const list = [];
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, back = i % 2;
      list.push({ dx: u * size * 0.34 + (r() - 0.5) * 3, dy: back ? -1.5 : 1, len: size * (1.12 - 0.42 * abs(u)) * (0.72 + r() * 0.5), w: 0.95 + size * 0.032, lean: u * 0.62 + (r() - 0.5) * 0.3, tone: clamp(floor(tone * 3 + (back ? 0 : 1) + r() * 1.7), 0, 5) });
    }
    return { x, y, h: size, blades: list };
  }
  function drawClumps(c, list, bend, pal = GREEN) { // one path per colour keeps this cheap
    const paths = pal.map(() => []);
    for (const k of list) { k.a = bend(k); for (const b of k.blades) paths[b.tone].push(k, b); }
    paths.forEach((p, i) => { if (!p.length) return; c.fillStyle = pal[i]; c.beginPath(); for (let j = 0; j < p.length; j += 2) { const k = p[j], b = p[j + 1]; blade(c, k.x + b.dx, k.y + b.dy, b.len, b.w, b.lean + k.a); } c.fill(); });
  }
  // turf: a painted ground of short blades whose colour drifts from place to place
  function turf(c, r, lush, w, y0, y1, scale = () => 1, pal = GREEN, light = ['222,232,140', '66,122,62']) {
    for (let i = 0; i < (w * (y1 - y0)) / 15000; i++) { const x = r() * w, y = y0 + r() * (y1 - y0), v = lush(x / 210, y / 105); glow(c, x, y, 90 + r() * 130, 34 + r() * 42, light[v > 0.5 ? 0 : 1], 0.2); }
    nap(c, r, lush, 0, y0, w, y1 - y0, scale, pal);
  }
  function nap(c, r, lush, x0, y0, w, h, scale, pal) {
    const paths = pal.map(() => new Path2D()), n = min(30000, (w * h) / 42);
    for (let i = 0; i < n; i++) {
      const x = x0 + r() * w, y = y0 + r() * h, v = clamp((lush(x / 210, y / 105) - 0.5) * 1.5 + 0.62 + (r() - 0.5) * 0.55), k = scale(y);
      blade(paths[clamp(floor(1 + v * 5), 1, 5)], x, y, (4 + r() * 6) * k, 0.85 * k, (r() - 0.5) * 1.5);
    }
    c.globalAlpha = 0.5; paths.forEach((p, i) => { c.fillStyle = pal[i]; c.fill(p); }); c.globalAlpha = 1;
  }
  // an uneven stone lying on the ground
  function stone(c, r, x, y, rx, ry, moss = 0, cols = ['#8b8f86', '#abaea3', '#c5c7bb']) {
    const k = Array.from({ length: 9 }, () => 0.86 + r() * 0.2), ring = (s, ox, oy) => {
      const p = k.map((q, i) => [x + ox + cos(i / 9 * TAU) * rx * q * s, y + oy + sin(i / 9 * TAU) * ry * q * s]), P = new Path2D(), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      P.moveTo(...mid(p[8], p[0])); p.forEach((q, i) => P.quadraticCurveTo(...q, ...mid(q, p[(i + 1) % 9]))); return P;
    };
    c.fillStyle = cols[0]; c.fill(ring(1, 0, ry * 0.2)); const topside = ring(0.95, -rx * 0.02, -ry * 0.1); c.fillStyle = cols[1]; c.fill(topside);
    c.save(); c.clip(topside); glow(c, x - rx * 0.35, y - ry * 0.5, rx * 0.95, ry * 0.95, '255,255,240', 0.6);
    for (let i = 0; i < rx * 0.9; i++) oval(c, x + (r() - 0.5) * 2 * rx, y + (r() - 0.5) * 2 * ry, 0.5 + r() * 1.1, 0.5 + r() * 0.6, i % 3 ? 'rgba(80,84,74,.26)' : 'rgba(255,255,245,.5)');
    if (moss) for (let i = 0; i < rx * 3.4; i++) { const a = r() * 2.2 - 0.5, d = 1 - r() * r() * moss; oval(c, x + cos(a) * rx * d, y + sin(a) * ry * d - ry * 0.1, 1.5 + r() * 1.6, 1 + r(), pick(['#6d9550', '#83a95f', '#9dbd74'], r())); }
    c.restore();
  }
  const flower = (kind) => sprite(18, 18, (c) => {
    if (kind === 'daisy') { for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; oval(c, 9 + cos(a) * 4.3, 9 + sin(a) * 3.7, 3.1, 1.25, i % 2 ? '#fffdf5' : '#ebe9df', a); } oval(c, 9, 9, 2.3, 2, '#e9ae2f'); oval(c, 8.5, 8.4, 1.2, 0.9, '#fbd766'); }
    if (kind === 'buttercup') { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3; oval(c, 9 + cos(a) * 2.6, 9 + sin(a) * 2.3, 2.7, 2.2, i < 2 ? '#e5b428' : '#f7d04b', a); } oval(c, 9, 9, 1.3, 1.1, '#c98d1b'); }
    if (kind === 'poppy') { for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.5; oval(c, 9 + cos(a) * 2.9, 9 + sin(a) * 2.4, 3.9, 3.2, i % 2 ? '#c42f1c' : '#e2472c', a); } oval(c, 9, 9, 1.9, 1.6, '#2a1512'); }
    if (kind === 'bell') for (let i = 0; i < 8; i++) oval(c, 9 + (i % 2 ? 1.9 : -1.9) * (1 - i / 11), 16 - i * 1.9, 2.2, 1.5, i % 3 ? '#9d8ad6' : '#bcaeea', i % 2 ? 0.5 : -0.5);
  });

  // Plants and things that stand on the ground, each list sorted by y. What is nearer than the animal goes over it,
  // so it can walk behind things and through the grass.
  const growth = (clumps, blooms, things, pal = GREEN, stem = '#6a9850') => function (c, t, pet, front, seen = () => true) {
      const side = (b) => (b.y > pet.y) === front && seen(b), wind = (b) => {
        const dx = b.x - pet.x, d = hypot(dx, (b.y - pet.y) * 2.2), push = d < 62 ? (1 - d / 62) * (dx < 0 ? -1 : 1) : 0;
        return 0.05 + 0.13 * sin(t * 1.4 - b.x * 0.011 + b.y * 0.017) + 0.05 * sin(t * 3.6 + b.x * 0.05) + push; // gusts roll across the lawn
      };
      const plants = (from, to) => { // everything that grows between two depths
        const in_ = (b) => b.y >= from && b.y < to && side(b), list = blooms.filter(in_); drawClumps(c, clumps.filter(in_), wind, pal);
        c.strokeStyle = stem; c.lineWidth = 1.3; c.beginPath();
        for (const b of list) { const a = wind(b); b.tx = b.x + sin(a) * b.h; b.ty = b.y - cos(a) * b.h; c.moveTo(b.x, b.y); c.quadraticCurveTo(b.x, b.y - b.h * 0.5, b.tx, b.ty); }
        c.stroke(); for (const b of list) c.drawImage(b.art, b.tx - b.s / 2, b.ty - b.s * b.tip, b.s, b.s);
      };
      let done = -1e9;
      for (const s of things) if (side(s)) {
        plants(done, s.y); done = s.y;
        const hides = front && abs(s.x - pet.x) < (s.hideW || s.w * 0.5) && s.y - pet.y < (s.hideH || s.h * 0.8); // never lose sight of the animal
        s.seen = (s.seen ?? 1) + ((hides ? 0.45 : 1) - (s.seen ?? 1)) * 0.15; c.globalAlpha = front ? s.seen : 1;
        const parts = s.frames ? [s.frames[floor(t * s.pace + s.at) % s.frames.length]] : s.parts;
        parts.forEach((cv, i) => { c.save(); c.translate(s.x, s.y - (s.lift || 0)); c.transform(1, 0, (s.sway || 0) * (0.5 + i) * sin(t * 1.1 + s.x + i * 0.7), 1, 0, 0); c.drawImage(cv, -(s.ox ?? s.w / 2), -(s.oy ?? s.h - 8), s.w, s.h); c.restore(); });
        if (s.draw) { c.save(); c.translate(s.x, s.y); s.draw(c, t); c.restore(); }
        c.globalAlpha = 1;
      }
      plants(done, 1e9);
    };

  // frames of an animal drawn beforehand, for the ones that are many and only in the background
  const films = {};
  const film = (key, Pet, clip, n, yaw, coat, [w, h, ox, oy]) => films[key] ||= Array.from({ length: n }, (_, i) => sprite(w, h, (c) => { c.translate(ox, oy); const p = Pet.clips[clip].pose(i / n); Pet.draw(c, { ...p, yaw: p.yaw + yaw }, { coat, edge: false }); }).cv);

  // ================================================================ meadow: one black sheep in a pale herd, under a low sun from the right.
  // It has no edge. The ground is made in square chunks as the camera comes near them, and dropped when it is far; what stands where
  // follows from the position alone, so a place looks the same when you come back. Landmarks sit on a coarser grid.
  const DARK = ['#1a3013', '#223e18', '#2b4b1d', '#375b25', '#466c2e', '#5f8440'];
  const CHUNK = 512, STEP = [1500, 1050], MARGIN = 48; // size of a chunk; distance between landmarks; how far the moving layers reach past the screen
  const seedOf = (x, y, k) => { let v = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k + 1, 1440662683); v = Math.imul(v ^ (v >>> 13), 1274126177); return v ^ (v >>> 16); };
  const mod = (a, n) => ((a % n) + n) % n;
  const mirrored = (w, h, paint) => sprite(w, h, (c) => { c.translate(w, 0); c.scale(-1, 1); paint(c); }); // light from the other side
  const once = {}, keep = (key, make) => (once[key] ||= make());

  const pine = (n) => keep('pine' + n, () => sprite(150, 236, (c) => Trees.pine(c, n))), oak = () => keep('oak', () => mirrored(360, 320, Trees.oak));
  const bale = (n) => keep('bale' + n, () => sprite(96, 78, (c) => {
    const r = random(60 + n), straw = ['#8a6a2c', '#a98438', '#c7a04a', '#dfbd66', '#f0d68c'];
    shape(c, 'M30 8H66Q90 12 90 40T66 70H30Z', straw[1]);
    for (let i = 0; i < 260; i++) { const y = 9 + r() * 60, x = 30 + r() * 54; if (hypot((x - 60) / 32, (y - 39) / 32) > 1) continue; c.strokeStyle = pick(straw, 0.85 - (y - 8) / 80 + (r() - 0.5) * 0.4); c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 5 + r() * 9, y + (r() - 0.5) * 2.4); c.stroke(); }
    oval(c, 31, 39, 23, 31, straw[1]); oval(c, 31, 39, 21, 29, straw[2]); c.lineWidth = 1.5;
    for (let i = 1; i < 8; i++) { c.strokeStyle = pick(straw, i % 2 ? 0.25 : 0.85); c.beginPath(); c.ellipse(31, 39, 21 * i / 8, 29 * i / 8, 0, r() * 6, r() * 6 + 5); c.stroke(); }
  }));
  const menhir = (n) => keep('menhir' + n, () => sprite(80, 120, (c) => { // a rough slab, lit on its right side
    const r = random(80 + n), t = [20, 34, 12, 42][n], l = 25 - n * 2, q = 55 + n * 2, d = `M${l - 3} 110L${l + 1} ${t + 34} ${l + 5} ${t + 9} ${l + 14} ${t} ${q - 7} ${t + 5} ${q - 1} ${t + 20} ${q + 1} ${t + 52} ${q + 4} 110Q40 116 ${l - 3} 110Z`, P = new Path2D(d);
    c.fillStyle = '#7d8379'; c.fill(P); c.save(); c.clip(P); shape(c, `M${q - 13} ${t - 4}L${q - 9} ${t + 24} ${q - 13} ${t + 60} ${q - 8} 116H80V0Z`, '#aeb2a2'); shape(c, `M0 0H${l + 8}L${l + 6} ${t + 30} ${l + 9} 120H0Z`, '#5c6359');
    for (let i = 0; i < 150; i++) oval(c, r() * 80, r() * 120, 0.6 + r() * 1.6, 0.5 + r() * 0.8, i % 3 ? 'rgba(48,54,44,.3)' : 'rgba(236,238,220,.35)');
    c.strokeStyle = 'rgba(40,46,36,.4)'; c.lineWidth = 1; for (let i = 0; i < 4; i++) { const x = l + 6 + r() * 22, y = t + 16 + r() * 50; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 3 - r() * 6, y + 9); c.lineTo(x + 2, y + 17); c.stroke(); }
    for (let i = 0; i < 90; i++) { const u = r(); oval(c, i % 3 ? l - 2 + r() * 38 : l + 4 + r() * 24, i % 3 ? 112 - u * u * 24 : t + 4 + u * u * 16, 1.9, 1.4, pick(['#38561f', '#4c7030', '#6b8f45'], r())); } c.restore();
  }));
  const tower = () => keep('tower', () => sprite(200, 270, (c) => {
    const r = random(9), body = new Path2D('M52 262 70 84H130L148 262Q100 272 52 262Z');
    c.fillStyle = '#cdbd9c'; c.fill(body); c.save(); c.clip(body);
    for (let y = 84, j = 0; y < 270; y += 11, j++) for (let x = 44 + (j % 2) * 9; x < 156; x += 18) { c.fillStyle = pick(['#c3b28f', '#d6c7a7', '#e0d3b6', '#b9a884'], r()); c.fillRect(x + 0.7, y + 0.7, 16.6, 9.6); }
    const light = c.createLinearGradient(52, 0, 148, 0); light.addColorStop(0, 'rgba(30,30,18,.55)'); light.addColorStop(0.55, 'rgba(30,30,18,.08)'); light.addColorStop(1, 'rgba(255,240,190,.35)'); c.fillStyle = light; c.fillRect(0, 0, 200, 270);
    for (let i = 0; i < 160; i++) { const u = r(); oval(c, 48 + u * 56, 266 - r() * r() * 70 * (1 - u), 2.6, 1.9, pick(DARK.slice(1), r())); } c.restore();
    shape(c, 'M82 264V226Q82 210 99 210T116 226V265Z', '#6d4d33'); shape(c, 'M86 264V227Q86 214 99 214T112 227V265Z', '#4a3322'); shape(c, 'M90 150V138Q90 130 98 130T106 138V150Z', '#3b2c20'); shape(c, 'M93 148V139Q93 133 98 133T103 139V148Z', '#ffd98a');
    shape(c, 'M62 88Q70 34 100 30 130 34 138 88 100 98 62 88Z', '#8d3f2d'); shape(c, 'M100 30Q130 34 138 88 122 94 104 94 112 60 100 30Z', '#b4573d'); c.strokeStyle = 'rgba(60,20,12,.35)'; c.lineWidth = 1.2;
    for (const x of [74, 86, 112, 125]) { c.beginPath(); c.moveTo(100, 31); c.quadraticCurveTo((x + 100) / 2 + (x < 100 ? -7 : 7), 58, x, 92); c.stroke(); }
  }));
  function sails(c, t) { // on the tower, turning slowly; the origin is its foot
    c.translate(-1, -186); c.scale(0.94, 1); c.rotate(t * 0.55);
    for (let i = 0; i < 4; i++) {
      c.rotate(PI / 2); c.fillStyle = '#e9ddc0'; c.fillRect(4, 24, 25, 96); c.strokeStyle = '#8b6d49'; c.lineWidth = 1.3; c.beginPath();
      for (let y = 24; y <= 120; y += 16) { c.moveTo(4, y); c.lineTo(29, y); } for (const x of [12.5, 21, 29]) { c.moveTo(x, 24); c.lineTo(x, 120); } c.stroke();
      c.strokeStyle = '#5e432c'; c.lineWidth = 4.5; c.beginPath(); c.moveTo(0, 0); c.lineTo(3, 122); c.stroke();
    }
    oval(c, 0, 0, 7.5, 7.5, '#4a3322'); oval(c, 1.5, -1.5, 3.5, 3.5, '#8b6d49');
  }
  function duck(c, x, y, way, t) {
    c.save(); c.translate(x, y + 0.8 * sin(t * 2.2 + x)); c.scale(way, 1); oval(c, -3, 6, 17, 4, 'rgba(12,45,42,.35)');
    shape(c, 'M-17-5Q-10 0 2-3 13-4 13 1 10 7-2 7-14 6-17-5Z', '#f3ead6'); shape(c, 'M-9-1Q0-5 7 0 0 5-9-1Z', '#d8caa9'); shape(c, 'M6 0Q6-13 12-13 18-13 17-7 16-3 13 2Z', '#f3ead6'); shape(c, 'M16-10 24-8 16-6Z', '#e39a34'); oval(c, 13, -9.5, 1.1, 1.3, '#17120c'); c.restore();
  }

  let world = null; // kept when the window changes size
  function makeWorld(herd = true) { // herd: also make the pictures of the sheep
    const lush = noise(random(52)), herds = noise(random(91)), art = { daisy: flower('daisy').cv, buttercup: flower('buttercup').cv, poppy: flower('poppy').cv };
    const box = [178, 132, 112, 112], [look, eat, rest] = [['look', 'idle', 0.36], ['eat', 'sit', 0.4], ['rest', 'sleep', 0.36]].map(([key, clip, yaw]) => (herd ? film(key, g.Sheep, clip, 24, -PI * yaw, 'cream', box) : []));
    const trackY = (x) => 610 + 150 * sin(x / 620) + 55 * sin(x / 233 + 1); // a dirt track, from one end of the world to the other
    const tuft = (r, x, y, size, n = 6) => clump(r, x, y, size, lush(x / 210, y / 105) * 0.8, n);
    const bloom = (r, x, y, kind, tall = 9) => ({ x, y, h: tall + r() * 6, art: art[kind], s: (kind === 'poppy' ? 12.5 : 9.5) * (0.85 + r() * 0.3), tip: 0.5 });
    const sheep = (r, x, y, frames, k = 0.92) => { k *= 0.94 + r() * 0.12; return { x, y, w: box[0] * k, h: box[1] * k, ox: box[2] * k, oy: box[3] * k, hideW: 52 * k, hideH: 95 * k, frames, pace: 6, at: r() * 24, hop: 0, herd: true, low: frames !== look }; };
    const long = (c, x, y, w, l, a = 0.5) => { glow(c, x - l * 0.45, y + 2, l * 0.62, w * 0.42, '6,18,4', a); glow(c, x, y + 1, w * 0.7, w * 0.26, '6,18,4', a); }; // shadow of something tall

    // ---- landmarks. ground: painted into the chunks; things, clumps, blooms: like those of a chunk; live: drawn anew each time, under the animals
    const kinds = {
      windmill(m, r) {
        m.r = 190; const bales = [[-175, 60, 0], [-215, 88, 1], [150, 78, 1]];
        m.ground = (c) => { long(c, m.x, m.y, 130, 330, 0.62); for (const [x, y] of bales) long(c, m.x + x, m.y + y, 60, 80); c.save(); c.globalAlpha = 0.75; glow(c, m.x, m.y + 26, 120, 34, '128,112,72', 0.9); c.restore(); };
        m.things = [{ parts: [tower().cv], w: 200, h: 270, x: m.x, y: m.y, hideW: 70, hideH: 190, draw: sails }, ...bales.map(([x, y, n]) => ({ parts: [bale(n).cv], w: 96, h: 78, x: m.x + x, y: m.y + y }))];
        for (let i = 0; i < 16; i++) m.clumps.push(tuft(r, m.x - 52 + i * 7, m.y + 4 + 6 * sin(i / 15 * PI), 9 + r() * 9));
      },
      pond(m, r) {
        const RX = 270, RY = 122, edge = (a) => 1 + 0.11 * sin(3 * a + m.x) + 0.06 * sin(5 * a + 2), ring = (s, dy = 0) => { const P = new Path2D(); for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU; P[i ? 'lineTo' : 'moveTo'](m.x + cos(a) * RX * edge(a) * s, m.y + dy + sin(a) * RY * edge(a) * s); } P.closePath(); return P; };
        m.r = 320; m.water = (x, y) => { const a = Math.atan2((y - m.y) / RY, (x - m.x) / RX); return hypot((x - m.x) / RX, (y - m.y) / RY) < edge(a) * 0.94; };
        const rocks = Array.from({ length: 11 }, () => { const a = r() * TAU, k = edge(a) * 1.02; return [m.x + cos(a) * RX * k, m.y + sin(a) * RY * k, 9 + r() * 15, r()]; }), pads = Array.from({ length: 8 }, (_, i) => [m.x + (i < 4 ? -150 : 130) + r() * 80 - 40, m.y + (i < 4 ? 30 : -38) + r() * 40 - 20, 11 + r() * 9, r() * 6]);
        m.ground = (c) => {
          for (const [s, col] of [[1.1, 'rgba(98,98,52,.35)'], [1.06, 'rgba(120,108,66,.6)'], [1.02, '#7d7148'], [0.99, '#3b6f66']]) { c.fillStyle = col; c.fill(ring(s)); }
          c.save(); c.clip(ring(0.99, 5)); c.fillStyle = '#4f8f84'; c.fill(ring(0.99, 5)); glow(c, m.x - 30, m.y + 10, RX * 0.95, RY * 0.95, '24,74,74', 0.85); glow(c, m.x + 120, m.y - 60, 190, 60, '190,226,196', 0.5); c.restore();
          for (const [x, y, s, a] of pads) { c.save(); c.translate(x, y); c.scale(1, 0.46); for (const [d, col, R] of [[4, 'rgba(8,40,36,.45)', s], [0, '#54813f', s], [-1, '#729c50', s * 0.86]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, d); c.arc(0, d, R, a + 0.25, a + TAU - 0.25); c.fill(); } c.restore(); }
          for (const [x, y, s, q] of rocks) { shade(c, x - s * 0.8, y + 3, s * 1.7, s * 0.6, 0.6); stone(c, random(floor(q * 1e6)), x, y, s, s * 0.6, 0.4, ['#5f665c', '#8a9085', '#aeb3a5']); }
        };
        for (let i = 0; i < 34; i++) { const a = r() * TAU, k = edge(a) * (1.02 + r() * 0.1), tall = sin(a) < 0.3 && r() < 0.6, q = tuft(r, m.x + cos(a) * RX * k, m.y + sin(a) * RY * k + 3, tall ? 26 + r() * 20 : 11 + r() * 8); if (tall) for (const b of q.blades) { b.dx *= 0.5; b.lean *= 0.7; b.w = 1.8; } m.clumps.push(q); }
        m.live = (c, t) => {
          c.strokeStyle = '#d9f0dc'; c.lineWidth = 1.6;
          for (let i = 0; i < 13; i++) { const x = m.x - 190 + i * 32, y = m.y - 62 + (i * 53 % 124), l = 11 + i % 4 * 6; if (!m.water(x - l - 8, y) || !m.water(x + l + 8, y)) continue; c.globalAlpha = 0.34 * (0.5 + 0.5 * sin(t * 1.2 + i * 1.9)); c.beginPath(); c.moveTo(x - l, y); c.quadraticCurveTo(x, y - 2.5 * sin(t + i), x + l, y); c.stroke(); }
          c.globalAlpha = 1; for (const k of [0, 1]) { const q = t * 0.13 + k * 0.55, x = m.x + 120 * sin(q), y = m.y + 14 + 34 * cos(q * 1.7 + k), way = cos(q) > 0 ? 1 : -1; c.globalAlpha = 0.4; c.beginPath(); c.moveTo(x - way * 14, y + 5); c.lineTo(x - way * 44, y - 1); c.moveTo(x - way * 14, y + 6); c.lineTo(x - way * 44, y + 13); c.stroke(); c.globalAlpha = 1; duck(c, x, y, way, t); }
        };
      },
      pines(m, r) {
        m.r = 330; const list = []; for (let k = 0; k < 400 && list.length < 17; k++) { const a = r() * TAU, d = Math.sqrt(r()), x = m.x + cos(a) * d * 330, y = m.y + sin(a) * d * 170; if (list.every((q) => hypot(q.x - x, (q.y - y) * 1.6) > 74)) list.push({ x, y, n: floor(r() * 4), k: 0.85 + r() * 0.4 }); }
        m.ground = (c) => { glow(c, m.x - 40, m.y, 430, 230, '8,22,8', 0.55); for (const q of list) long(c, q.x, q.y, 80 * q.k, 200 * q.k, 0.42); };
        m.things = list.map((q) => ({ parts: [pine(q.n).cv], w: 150 * q.k, h: 236 * q.k, x: q.x, y: q.y, sway: 0.018, hideW: 48, hideH: 190 }));
        for (const q of list) for (let i = 0; i < 3; i++) m.clumps.push(tuft(r, q.x + (r() - 0.5) * 50, q.y + 3 + r() * 6, 8 + r() * 7));
      },
      poppies(m, r) {
        m.r = 120; m.ground = (c) => glow(c, m.x, m.y, 330, 150, '96,120,44', 0.5);
        for (let i = 0; i < 240; i++) { const a = r() * TAU, d = r() ** 0.62, x = m.x + cos(a) * d * 320, y = m.y + sin(a) * d * 145; m.blooms.push(bloom(r, x, y, r() < 0.8 ? 'poppy' : 'daisy', 11)); if (i % 3 === 0) m.clumps.push(tuft(r, x + 5, y, 10 + r() * 8)); }
      },
      oak(m, r) {
        m.r = 210; m.ground = (c) => { glow(c, m.x - 120, m.y + 6, 260, 74, '6,18,4', 0.72); long(c, m.x, m.y, 90, 170, 0.4); for (let i = 0; i < 22; i++) glow(c, m.x - 120 + sin(i * 7.3) * 190, m.y + 6 + cos(i * 5.1) * 46, 10, 4, '190,206,110', 0.35); };
        m.things = [{ parts: [oak().cv], w: 360, h: 320, x: m.x, y: m.y, sway: 0.012, hideW: 130, hideH: 210 }, ...[[-150, 34], [-70, 66], [110, 48], [-215, -14]].map(([x, y]) => sheep(r, m.x + x, m.y + y, rest))];
        for (let i = 0; i < 12; i++) m.clumps.push(tuft(r, m.x - 44 + i * 8, m.y + 3 + 5 * sin(i / 11 * PI), 9 + r() * 9));
      },
      stones(m, r) {
        m.r = 210; const list = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU + 0.2; return { x: m.x + cos(a) * 165, y: m.y + sin(a) * 74, n: i * 3 % 4 }; });
        m.ground = (c) => { glow(c, m.x, m.y, 170, 78, '128,140,70', 0.4); for (const q of list) long(c, q.x, q.y, 48, 105, 0.6); };
        m.things = list.map((q) => ({ parts: [menhir(q.n).cv], w: 80, h: 120, x: q.x, y: q.y })); for (const q of list) for (let i = 0; i < 4; i++) m.clumps.push(tuft(r, q.x - 18 + i * 12, q.y + 3 + r() * 4, 9 + r() * 8));
        for (let i = 0; i < 26; i++) m.blooms.push(bloom(r, m.x + (r() - 0.5) * 220, m.y + (r() - 0.5) * 90, 'daisy'));
      },
      hay(m, r) {
        m.r = 200; const list = [[-130, -40, 0], [-20, -66, 1], [95, -34, 0], [-75, 34, 1], [50, 42, 0], [165, 40, 1]];
        m.ground = (c) => { c.save(); c.globalAlpha = 0.8; glow(c, m.x, m.y, 300, 130, '140,124,58', 0.55); c.restore(); for (const [x, y] of list) long(c, m.x + x, m.y + y, 60, 85); };
        m.things = list.map(([x, y, n]) => ({ parts: [bale(n).cv], w: 96, h: 78, x: m.x + x, y: m.y + y }));
        for (const [x, y] of list) for (let i = 0; i < 4; i++) m.clumps.push(tuft(r, m.x + x - 24 + i * 16, m.y + y + 5, 7 + r() * 7));
      },
    };
    const near = { '1,0': 'windmill', '-1,0': 'pond', '0,-1': 'pines', '0,1': 'poppies', '1,1': 'oak', '-1,-1': 'stones', '1,-1': 'hay', '-1,1': 'oak' }, names = Object.keys(kinds), marks = new Map();
    function mark(i, j) { // the start itself is open meadow
      const key = `${i},${j}`; if (marks.has(key)) return marks.get(key);
      let m = null; if (i || j) { const r = random(seedOf(i, j, 5)); m = { x: 650 + i * STEP[0] + (r() - 0.5) * 380, y: 400 + j * STEP[1] + (r() - 0.5) * 260, clumps: [], blooms: [], things: [], kind: near[key] || pick(names, r()) }; if (m.kind !== 'pond' || abs(m.y - trackY(m.x)) > 260) { kinds[m.kind](m, r); } else { m.y = trackY(m.x) - 300; kinds.pond(m, r); } }
      marks.set(key, m); return m;
    }
    function marksIn(x0, y0, x1, y1, pad) { const out = []; for (let j = floor((y0 - 1100) / STEP[1]); j <= (y1 + 700) / STEP[1]; j++) for (let i = floor((x0 - 1400) / STEP[0]); i <= (x1 + 300) / STEP[0]; i++) { const m = mark(i, j); if (m && m.x > x0 - pad && m.x < x1 + pad && m.y > y0 - pad && m.y < y1 + pad) out.push(m); } return out; }

    // ---- chunks
    const chunks = new Map();
    function chunk(cx, cy) {
      const key = `${cx},${cy}`; if (chunks.has(key)) return chunks.get(key);
      const r = random(seedOf(cx, cy, 1)), X = cx * CHUNK, Y = cy * CHUNK, around = marksIn(X, Y, X + CHUNK, Y + CHUNK, 420), q = { cx, cy, clumps: [], blooms: [], things: [] };
      const free = (x, y, pad = 0) => abs(y - trackY(x)) > 26 + pad && around.every((m) => hypot((x - m.x) / m.r, (y - m.y) / (m.r * 0.58)) > 1);
      for (let i = 0; i < 100; i++) { const x = X + r() * CHUNK, y = Y + r() * CHUNK, size = 8 + r() * 9; if (lush(x / 90 + 7, y / 50) > 0.5 + r() * 0.14 && free(x, y)) q.clumps.push(tuft(r, x, y, size)); }
      for (let x = X; x < X + CHUNK; x += 26 + r() * 40) for (const s of [-1, 1]) { const y = trackY(x) + s * (22 + r() * 7); if (y >= Y && y < Y + CHUNK && around.every((m) => m.kind !== 'pond' || !m.water(x, y))) q.clumps.push(tuft(r, x, y, 7 + r() * 8)); }
      for (let i = 0; i < 3; i++) { const bx = X + r() * CHUNK, by = Y + r() * CHUNK, kind = pick(['daisy', 'daisy', 'buttercup'], r()), n = 3 + r() * 6; for (let k = 0; k < n; k++) { const x = bx + (r() - 0.5) * 80, y = by + (r() - 0.5) * 34; if (free(x, y)) q.blooms.push(bloom(r, x, y, kind, 7)); } }
      // the herd: thick round the start, elsewhere in groups, with empty grass between
      for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) {
        const x = X + (i + (j % 2 ? 0.2 : 0.7)) * 256 + (r() - 0.5) * 60, y = Y + (j + 0.5) * 128 + (r() - 0.5) * 46, grazing = r() < 0.4, home = hypot(x - 650, (y - 400) * 1.4) < 900, chance = r();
        if (free(x, y, 18) && hypot(x - 650, y - 400) > 110 && (home || (herds(x / 900, y / 700) > 0.52 && chance < 0.85))) q.things.push(sheep(r, x, y, grazing ? eat : look));
      }
      chunks.set(key, q); return q;
    }
    function paint(q) { // the ground of one chunk: whatever reaches over its edge is painted by the neighbours too, so no seam shows
      const cv = document.createElement('canvas'); cv.getContext('2d', { alpha: false }); // opaque: much cheaper to lay under the rest
      const c = sized(cv, CHUNK + 1, CHUNK + 1, min(dpr(), 1.5)), X = q.cx * CHUNK, Y = q.cy * CHUNK;
      cv.style.cssText = `left:${X}px;top:${Y}px;width:${CHUNK + 1}px;height:${CHUNK + 1}px`; c.translate(-X, -Y); c.fillStyle = '#2c4b20'; c.fillRect(X, Y, CHUNK + 1, CHUNK + 1);
      for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const r = random(seedOf(q.cx + i, q.cy + j, 2)); for (let k = 0; k < 17; k++) { const x = (q.cx + i + r()) * CHUNK, y = (q.cy + j + r()) * CHUNK; glow(c, x, y, 90 + r() * 130, 34 + r() * 42, lush(x / 210, y / 105) > 0.5 ? '120,150,60' : '10,26,8', 0.2); } }
      nap(c, random(seedOf(q.cx, q.cy, 3)), lush, X, Y, CHUNK, CHUNK, () => 1, DARK);
      const track = new Path2D(); for (let x = X - 40; x <= X + CHUNK + 40; x += 16) track[x === X - 40 ? 'moveTo' : 'lineTo'](x, trackY(x));
      if (abs(trackY(X + 256) - Y - 256) < 560) {
        for (const [w, col] of [[46, 'rgba(98,92,48,.28)'], [38, 'rgba(112,100,58,.45)'], [30, 'rgba(134,117,72,.6)']]) { c.lineWidth = w; c.strokeStyle = col; c.stroke(track); }
        const r = random(seedOf(q.cx, 0, 4)); for (let i = 0; i < 230; i++) { const x = X + r() * CHUNK, y = trackY(x) + (r() + r() - 1) * 22, s = 0.8 + r() * r() * 3; oval(c, x, y, s, s * 0.6, pick(['#5f5636', '#9c8c60', '#b7a87c', '#46501f'], r())); }
        c.lineWidth = 5; c.strokeStyle = 'rgba(66,74,30,.38)'; c.stroke(track); // grass down the middle, between the wheels
      }
      for (const m of marksIn(X, Y, X + CHUNK, Y + CHUNK, 560)) if (m.ground) m.ground(c);
      q.cv = cv; el('world').append(cv);
    }
    return { chunks, chunk, paint, marksIn, kinds };
  }

  function meadow(w, h) {
    world ||= { ...makeWorld(), cam: { x: 0, y: 0 }, v: [0, 0] };
    const { chunks, chunk, paint, marksIn, cam, v } = world;
    const r = random(3), seeds = Array.from({ length: 16 }, () => ({ u: r(), y: r(), s: 0.6 + r() * 0.7 })), rings = [];
    let shown = '', layer = null, herd = [], marks = [], since = 0;
    const range = (pad) => [floor((cam.x - pad) / CHUNK), floor((cam.y - pad) / CHUNK), floor((cam.x + w + pad) / CHUNK), floor((cam.y + h + pad) / CHUNK)];
    function load() {
      const [x0, y0, x1, y1] = range(0); let spare = 1; // what is in sight at once; the ring around it one by one, ahead of time
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const q = chunk(x, y); if (!q.cv) { paint(q); spare = 0; } }
      const [a, b, c, d] = range(CHUNK * 0.8); for (let y = b; y <= d && spare; y++) for (let x = a; x <= c && spare; x++) { const q = chunk(x, y); if (!q.cv) { paint(q); spare = 0; } }
      const now = [a, b, c, d].join(); if (now === shown) return; shown = now;
      for (const [key, q] of chunks) if (q.cx < a - 1 || q.cx > c + 1 || q.cy < b - 1 || q.cy > d + 1) { if (q.cv) q.cv.remove(); chunks.delete(key); }
      const all = []; for (let y = b; y <= d; y++) for (let x = a; x <= c; x++) all.push(chunk(x, y));
      marks = marksIn(cam.x, cam.y, cam.x + w, cam.y + h, 960); const from = [...all, ...marks], sorted = (k) => from.flatMap((q) => q[k]).sort((p, q) => p.y - q.y);
      herd = sorted('things'); layer = growth(sorted('clumps'), sorted('blooms'), herd, DARK, '#4c7434');
    }
    return {
      area: { top: 110, bottom: h - 150 }, cam, margin: MARGIN,
      pan(dt, x, y, on) { // the pointer pulls the view along when it is well away from the middle
        const pull = (p, lo, hi) => { const u = clamp((p - lo) / (hi - lo)) * 2 - 1, k = clamp((abs(u) - 0.42) / 0.5); return Math.sign(u) * k * k * (3 - 2 * k); };
        const k = 1 - Math.exp(-(on ? 5 : 9) * dt), go = on ? [pull(x, 0, w) * 640, pull(y, 60, h - 130) * 520] : [0, 0];
        v[0] += (go[0] - v[0]) * k; v[1] += (go[1] - v[1]) * k; if (hypot(...v) < 2) v[0] = v[1] = 0;
        cam.x += v[0] * dt; cam.y += v[1] * dt; load(); el('world').style.transform = `translate(${-cam.x}px, ${-cam.y}px)`;
        return hypot(...v) > 12;
      },
      draw(back, over, t, dt, pet) {
        const seen = (s) => s.x > cam.x - 220 && s.x < cam.x + w + 220 && s.y > cam.y - 60 && s.y < cam.y + h + 330;
        for (const s of herd) if (s.herd) { // it gives them a start when it comes running past
          if (!s.hop && pet.speed > 150 && hypot(s.x - pet.x, (s.y - pet.y) * 2) < 95) s.hop = 1;
          s.hop = max(0, s.hop - dt / 0.42); s.lift = 15 * sin(PI * s.hop);
        }
        for (const m of marks) if (m.live) m.live(back, t);
        // wading: rings, and the water in front of its feet
        const wet = marks.some((m) => m.water && m.water(pet.x, pet.y)); since += dt;
        if (wet && since > (pet.speed > 14 ? 0.16 : 0.9)) { since = 0; rings.push({ x: pet.x, y: pet.y, u: 0 }); }
        back.strokeStyle = '#e4f6e2'; for (let i = rings.length; i--;) { const q = rings[i]; q.u += dt / 1.1; if (q.u >= 1) { rings.splice(i, 1); continue; } back.globalAlpha = 0.6 * (1 - q.u); back.lineWidth = 2.2 * (1 - q.u) + 0.4; back.beginPath(); back.ellipse(q.x, q.y, 18 + 44 * q.u, 7 + 18 * q.u, 0, 0, TAU); back.stroke(); }
        back.globalAlpha = 1;
        layer(back, t, pet, false, seen);
        if (wet) { glow(over, pet.x, pet.y + 1, 46, 13, '66,128,118', 0.95); over.strokeStyle = 'rgba(228,246,226,.5)'; over.lineWidth = 1.4; over.beginPath(); over.ellipse(pet.x, pet.y - 1, 30, 9, 0, 0.1, PI - 0.1); over.stroke(); }
        layer(over, t, pet, true, seen);
        for (const p of seeds) { const W = w + 60, x = cam.x + mod(p.u * W - t * 17 * p.s - cam.x, W) - 30, y = cam.y + mod(p.y * h + 22 * sin(t * 0.6 + p.y * 30) - cam.y, h); over.globalAlpha = 0.7; oval(over, x, y, 1.7 * p.s, 1.7 * p.s, '#fbf1cf'); } // seeds adrift in the light
        over.globalAlpha = 1;
      },
    };
  }

  // ================================================================ garden
  const LAWN = 126;
  const pathX = (y, w, h) => w * 0.6 + sin(y / h * 4.2) * w * 0.09;
  const PINK = ['#c9728c', '#dc8fa5', '#ebabbc', '#f5c4d0', '#fbdbe2', '#fff2f3'], LEAF = ['#44703d', '#557f47', '#699352', '#7fa75f', '#98bb70', '#b5cf88'];
  const TREE = { w: 340, h: 270 };
  function cherry(ramp = PINK) { // in two halves that sway a little apart: wood and the far blossom, then the near blossom
    const r = random(12), far = sprite(TREE.w, TREE.h, (c) => {
      foliage(c, r, [[92, 92, 42], [250, 88, 44], [170, 58, 50], [128, 120, 30], [222, 122, 30]], ramp.slice(0, 5), 4.4);
      wood(c, random(13), [
        [[128, 134, 4.5], [104, 120, 3], [74, 112, 1.8]], [[208, 138, 4.5], [236, 126, 3], [266, 120, 1.8]], [[170, 128, 4], [158, 104, 3], [140, 82, 1.5]],
        [[170, 263, 15], [168, 226, 14], [168, 184, 11], [172, 128, 6], [172, 70, 3]],
        [[132, 264, 2], [150, 255, 6], [160, 230, 10], [158, 194, 9], [138, 150, 7], [104, 104, 4]],
        [[210, 264, 2], [191, 255, 6], [180, 230, 10], [179, 194, 9], [202, 146, 7], [236, 98, 4]],
        [[154, 267, 2], [162, 258, 5], [167, 240, 6], [168, 212, 0.3]], [[188, 267, 2], [180, 259, 5], [175, 242, 5], [173, 216, 0.3]]
      ], 175);
      for (let i = 0; i < 34; i++) oval(c, 153 + r() * 11, 226 + r() * 34, 1.8, 1.3, pick(['#6d9550', '#8bb066'], r())); // moss on the shaded foot
    });
    const near = sprite(TREE.w, TREE.h, (c) => {
      foliage(c, r, [[56, 112, 27], [288, 106, 29], [86, 66, 36], [262, 62, 36], [132, 38, 35], [212, 34, 38], [104, 116, 25], [246, 116, 24], [172, 84, 37], [150, 62, 30], [206, 76, 32]], ramp, 3.9, 0.95);
      if (ramp === PINK) for (let i = 0; i < 70; i++) { const a = r() * TAU, d = Math.sqrt(r()), x = 172 + cos(a) * d * 128, y = 74 + sin(a) * d * 54; c.globalAlpha = 0.9; for (let k = 0; k < 5; k++) oval(c, x + cos(k * TAU / 5) * 2.3, y + sin(k * TAU / 5) * 2.1, 2, 1.7, '#fff4f5'); oval(c, x, y, 1, 1, '#d8788f'); }
    });
    return [far.cv, near.cv];
  }
  const kennel = () => sprite(150, 140, (c) => {
    const r = random(2), boards = (d, y0, y1, col) => { c.save(); c.clip(new Path2D(d)); c.fillStyle = col; c.fillRect(0, 0, 150, 140); for (let y = y0; y < y1; y += 11) { c.fillStyle = 'rgba(120,80,40,.24)'; c.fillRect(0, y, 150, 1.6); c.fillStyle = 'rgba(255,250,225,.35)'; c.fillRect(0, y + 1.6, 150, 1.4); } for (let i = 0; i < 46; i++) { c.fillStyle = 'rgba(130,86,44,.18)'; c.fillRect(r() * 140, y0 + r() * (y1 - y0), 5 + r() * 14, 0.8); } c.restore(); };
    boards('M24 60H126V128H24Z', 60, 128, '#ecd3a6'); boards('M75 26 128 71H22Z', 34, 72, '#e4c794');
    c.fillStyle = 'rgba(100,60,30,.28)'; c.fill(new Path2D('M24 70H126V77L24 74Z')); c.fillStyle = 'rgba(100,60,30,.13)'; c.fillRect(108, 70, 18, 58);
    shape(c, 'M47 128V98Q47 73 75 73T103 98V128Z', '#c79a62'); shape(c, 'M52 128V99Q52 79 75 79T98 99V128Z', '#4a3024'); glow(c, 78, 128, 22, 26, '20,10,6', 0.6);
    shape(c, 'M75 10 142 63 133 75 75 31Z', '#b34a35'); shape(c, 'M75 10 8 63 17 75 75 31Z', '#d0634a'); c.strokeStyle = 'rgba(255,215,190,.5)'; c.lineWidth = 1.6; c.stroke(new Path2D('M10 63 75 12 140 63'));
    c.strokeStyle = 'rgba(110,35,20,.35)'; c.lineWidth = 1.2; for (let i = 1; i < 6; i++) for (const s of [1, -1]) { const x = 75 + s * i * 11, y = 12 + i * 8.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x - s * 1.5, y + 17); c.stroke(); }
    for (const [x, y] of [[66, 52], [66, 57.500], [84, 52], [84, 57.500]]) oval(c, x, y, 3.8, 3.8, '#fffaf0'); c.fillStyle = '#fffaf0'; c.fillRect(66, 52, 18, 5.5);
  });
  const lantern = () => sprite(84, 130, (c) => {
    const r = random(6), cut = (d, col) => { const P = new Path2D(d); c.fillStyle = col; c.fill(P); c.save(); c.clip(P); c.fillStyle = 'rgba(255,255,240,.28)'; c.fillRect(0, 0, 36, 130); c.fillStyle = 'rgba(50,56,46,.2)'; c.fillRect(52, 0, 40, 130); for (let i = 0; i < 110; i++) oval(c, r() * 84, r() * 130, 0.5 + r() * 0.8, 0.6, i % 2 ? 'rgba(60,64,54,.3)' : 'rgba(255,255,245,.35)'); c.restore(); };
    cut('M16 124 22 109H62L68 124Z', '#9a9d92'); cut('M34 110 36 77H48L50 110Z', '#a7aa9f'); cut('M20 78 26 67H58L64 78Z', '#969a8e'); cut('M27 68V44H57V68Z', '#a7aa9f');
    shape(c, 'M34 64V49H50V64Z', '#ffd77a'); glow(c, 42, 57, 24, 20, '255,214,110', 0.6); c.fillStyle = '#878a7e'; c.fillRect(41, 49, 2, 15);
    cut('M6 47Q34 40 42 20 50 40 78 47 60 52 42 52T6 47Z', '#92968a'); cut('M37 21Q36 13 42 8 48 13 47 21Z', '#a7aa9f');
    for (let i = 0; i < 90; i++) { const u = r(); oval(c, i % 2 ? 9 + u * 40 : 18 + u * 34, i % 2 ? 47 - 14 * u * u - r() * 3 : 122 - r() * 5, 1.7, 1.2, pick(['#6d9550', '#83a95f', '#9dbd74'], r())); }
  });
  const bush = (seed, bloom, ramp = LEAF) => sprite(170, 104, (c) => {
    const r = random(seed);
    foliage(c, r, [[36, 74, 23], [134, 74, 24], [62, 56, 28], [108, 54, 30], [86, 44, 27], [58, 78, 21], [112, 78, 22], [85, 72, 26]], ramp, 4);
    for (let i = 0; i < 30; i++) { const a = r() * TAU, d = Math.sqrt(r()), x = 86 + cos(a) * d * 62, y = 56 + sin(a) * d * 30, s = 0.8 + r() * 0.5; for (let k = 0; k < 5; k++) oval(c, x + cos(k * TAU / 5 + i) * 2.8 * s, y + sin(k * TAU / 5 + i) * 2.3 * s, 2.5 * s, 1.9 * s, k < 2 ? bloom[0] : bloom[1], k * TAU / 5 + i); oval(c, x, y, 1.1, 1, '#f3d27a'); }
  });

  function garden(w, h) {
    const c = sized(el('land'), w, h), r = random(11), lush = noise(random(77)), far = (y) => 0.75 + 0.55 * clamp((y - LAWN) / 600);
    const sky = c.createLinearGradient(0, 0, 0, LAWN); sky.addColorStop(0, '#b9dfe9'); sky.addColorStop(1, '#f0f5e2'); c.fillStyle = sky; c.fillRect(0, 0, w, LAWN);
    for (let i = 0; i < w / 260; i++) { const x = r() * w, y = 16 + r() * 24; for (let k = 0; k < 6; k++) glow(c, x + (k - 2.5) * 22, y + (k % 2) * 5, 34, 13, '255,255,255', 0.65); }
    // trees far off, pale; then the hedge behind the fence
    const row = (gap, y, R, seed) => { const q = random(seed), l = []; for (let x = -30; x < w + 40; x += gap * (0.7 + q() * 0.6)) l.push([x, y - q() * R * 0.7, R * (0.7 + q() * 0.6)]); return l; };
    foliage(c, r, row(40, 96, 31, 5), ['#93bba0', '#9fc4a6', '#accdad', '#b9d6b5', '#c8dfbf'], 5, 0.7);
    c.fillStyle = LEAF[1]; c.fillRect(0, 108, w, 24);
    foliage(c, r, row(27, 114, 22, 9), LEAF.slice(0, 5), 4.2, 0.8);

    const ground = c.createLinearGradient(0, LAWN, 0, h); ground.addColorStop(0, '#8fba6b'); ground.addColorStop(1, '#a6ca7d'); c.fillStyle = ground; c.fillRect(0, LAWN, w, h);
    turf(c, r, lush, w, LAWN + 4, h + 8, far);
    // fence: its shadow, rails, then boards that are none quite alike
    const f = c.createLinearGradient(0, 126, 0, 152); f.addColorStop(0, 'rgba(38,66,30,.4)'); f.addColorStop(1, 'rgba(38,66,30,0)'); c.fillStyle = f; c.fillRect(0, 126, w, 26);
    for (const y of [89, 111]) { c.fillStyle = '#c9a97d'; c.fillRect(0, y, w, 7); c.fillStyle = '#dcc199'; c.fillRect(0, y, w, 2.5); }
    for (let x = 4; x < w; x += 26) {
      const t = 72 + r() * 4, s = (r() - 0.5) * 1.6, d = `M${x} 131L${x + s} ${t + 8}Q${x + 8 + s} ${t - 7} ${x + 17 + s} ${t + 8}L${x + 17} 131Z`; shape(c, d, pick(['#efdcbc', '#f3e3c7', '#e9d4b1'], r()));
      c.save(); c.clip(new Path2D(d)); c.fillStyle = 'rgba(140,100,58,.24)'; c.fillRect(x + 13.500, 60, 6, 80); c.fillStyle = 'rgba(255,253,240,.6)'; c.fillRect(x - 1, 60, 3.5, 80);
      c.strokeStyle = 'rgba(150,110,66,.3)'; c.lineWidth = 0.8; for (let i = 0; i < 3; i++) { const X = x + 4 + i * 4 + r(); c.beginPath(); c.moveTo(X, 76 + r() * 16); c.quadraticCurveTo(X + 1.5, 100, X, 116 + r() * 14); c.stroke(); }
      for (const y of [92, 114]) oval(c, x + 8.500, y, 1.1, 1.1, '#9a7a52'); glow(c, x + 8, 134, 14, 13, '70,105,50', 0.5); c.restore();
    }
    const clumps = [], tuft = (x, y, size, n) => clumps.push(clump(r, x, y, size * far(y), lush(x / 210, y / 105), n));
    for (let x = -4; x < w; x += 9 + r() * 13) tuft(x, 133 + r() * 6, 9 + r() * 8, 5);

    // stepping stones, sunk into the turf
    for (let y = LAWN + 30, i = 0; y < h + 20; y += 43 + (y - LAWN) * 0.02, i++) {
      const x = pathX(y, w, h) + (i % 2 ? 15 : -15) + (r() - 0.5) * 8, s = far(y), R = (31 + r() * 7) * s;
      shade(c, x + 5, y + 6 * s, R * 1.25, 18 * s, 0.5); stone(c, r, x, y, R, 13.5 * s, 0.22);
      if (y < h - 165) for (let k = 0; k < 4; k++) { const a = r() * PI; tuft(x + cos(a) * R * 1.02, y + sin(a) * 14 * s + 3, 6 + r() * 5, 4); }
    }

    const narrow = w < 700, houseY = max(275, h * 0.42), lampY = max(300, h * 0.52), bushY = max(380, h * 0.74);
    const treeX = w * (narrow ? 0.46 : 0.37), treeY = 252, wood = cherry(), one = (s) => ({ parts: [s.cv], w: s.w, h: s.h });
    const things = [
      { parts: wood, ...TREE, x: treeX, y: treeY, sway: 0.016, foot: 40 },
      { ...one(bush(3, ['#e07f9b', '#f3a9bc'])), x: w * 0.82, y: 192, sway: 0.02, foot: 66 }, { ...one(bush(8, ['#e6e4d8', '#fffdf6'])), x: w * 0.055, y: bushY, sway: 0.02, foot: 66 },
      { ...one(kennel()), x: w * (narrow ? 0.1 : 0.12), y: houseY, foot: 54 }, { ...one(lantern()), x: w * 0.9, y: lampY, foot: 28 }].sort((a, b) => a.y - b.y);
    glow(c, treeX + 34, treeY + 2, 165, 44, '38,66,30', 0.42); // the crown's shade, with sunlight falling through
    for (let i = 0; i < 26; i++) { const a = r() * TAU, d = Math.sqrt(r()); glow(c, treeX + 34 + cos(a) * d * 135, treeY + 2 + sin(a) * d * 34, 8 + r() * 9, 3 + r() * 3, '232,240,160', 0.4); }
    for (const s of things) { shade(c, s.x + s.foot * 0.3, s.y + 1, s.foot * 1.35, 15, 0.55); for (let i = 0; i < s.foot / 5; i++) { const u = r() * 2 - 1; tuft(s.x + u * s.foot * 1.05, s.y + 5 * Math.sqrt(1 - u * u) + r() * 3, 8 + r() * 8, 6); } }
    for (let i = 0; i < 150; i++) { const a = r() * TAU, d = r() ** 0.7; oval(c, treeX + 24 + cos(a) * d * 190, treeY + 10 + sin(a) * d * 58, 2.7, 1.6, pick(['#eeabbc', '#f8cbd5', '#fde4e9'], r()), r() * 3); } // fallen petals

    // wild grass in drifts, flowers in families, not one by one
    const free = (x, y) => abs(x - pathX(y, w, h)) > 62, want = clumps.length + min(210, (w * (h - LAWN)) / 5000);
    for (let tries = 0; clumps.length < want && tries < 9000; tries++) { const x = r() * w, y = LAWN + 24 + r() * max(60, h - LAWN - 175); if (free(x, y) && lush(x / 95 + 20, y / 55) > 0.5 + r() * 0.16) tuft(x, y, 9 + r() * 11, 6 + floor(r() * 4)); }
    const art = { daisy: flower('daisy'), buttercup: flower('buttercup'), bell: flower('bell') }, blooms = [];
    for (let i = 0; i < clamp(w / 95, 5, 17); i++) {
      const kind = ['daisy', 'buttercup', 'daisy', 'bell'][i % 4], X = r() * w, Y = LAWN + 50 + r() * max(40, h - LAWN - 230); if (!free(X, Y)) continue;
      for (let k = 0; k < 4 + r() * 6; k++) { const x = X + (r() + r() - 1) * 58, y = Y + (r() + r() - 1) * 24; if (!free(x, y)) continue; if (k % 2 === 0) tuft(x, y, 8 + r() * 5, 5); blooms.push({ x: x + (r() - 0.5) * 6, y: y + 1, h: (11 + r() * 9) * far(y), art: art[kind].cv, s: (kind === 'bell' ? 15 : 12) * far(y) * (0.85 + r() * 0.3), tip: kind === 'bell' ? 0.85 : 0.5 }); }
    }
    clumps.sort((a, b) => a.y - b.y); blooms.sort((a, b) => a.y - b.y);
    const petals = Array.from({ length: 18 }, () => ({ u: r(), x: r(), s: 0.7 + r() * 0.6 }));

    const lawnLayer = growth(clumps, blooms, things);
    return {
      area: { top: LAWN + 42, bottom: h },
      draw(back, over, t, dt, pet) {
        lawnLayer(back, t, pet, false); lawnLayer(over, t, pet, true);
        for (const p of petals) { // blossom coming down from the tree
          const u = (p.u + t * 0.05 * p.s) % 1, x = treeX + (p.x - 0.5) * 250 + u * 190 + 16 * sin(t * 1.3 + p.x * 20), y = 120 + u * (h * 0.5);
          over.globalAlpha = min(1, u * 9, (1 - u) * 5); oval(over, x, y, 3.8 * p.s, 1.3 + 1.3 * abs(sin(t * 2.1 + p.x * 9)), p.x > 0.5 ? '#f4b2c1' : '#fbd3dc', t * 0.9 + p.x * 12);
        }
        over.globalAlpha = 1;
        for (const [k, col, rim] of [[0, '#f6ab45', '#c9742a'], [1, '#8fbfe6', '#5b8cc0']]) { // butterflies
          const q = t * 0.23 + k * 9, x = w * (0.5 + 0.4 * sin(q * 1.3 + k)), y = LAWN + 110 + (h - LAWN - 300) * (0.5 + 0.45 * sin(q * 1.9)) + 9 * sin(t * 3.1 + k), f = 0.25 + 0.75 * abs(sin(t * 9 + k));
          shade(over, x + 9, y + 44, 9, 3.5, 0.3);
          for (const s of [1, -1]) { oval(over, x + s * 4 * f, y + 3, 3.6 * f, 3.8, rim, -s * 0.4); oval(over, x + s * 5.2 * f, y - 2.5, 5.4 * f, 4.8, rim, s * 0.5); oval(over, x + s * 4.7 * f, y - 2.3, 4 * f, 3.5, col, s * 0.5); }
          oval(over, x, y, 1, 4.6, '#3b2a22');
        }
      },
    };
  }

  // ================================================================ stream, running from left to right
  const TOP = 84, LOW = 132, SQ = 0.74; // depth of the two banks; how flat a circle on the water looks
  const topEdge = (x) => TOP + 9 * sin(x / 130) + 5 * sin(x / 47 + 1), lowEdge = (x, h) => h - LOW + 8 * sin(x / 150 + 2) + 4 * sin(x / 41);

  function caustics() { // a net of light that repeats seamlessly
    const n = 256, r = random(21), pts = [], cv = document.createElement('canvas'); cv.width = cv.height = n;
    const c = cv.getContext('2d'), im = c.createImageData(n, n), gap = (d) => { d = abs(d); return min(d, n - d); };
    for (let i = 0; i < 900; i++) { const p = [r() * n, r() * n]; if (pts.every((q) => hypot(gap(p[0] - q[0]), gap(p[1] - q[1])) > 34)) pts.push(p); } // two close together would make a white blot
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let a = 1e9, b = 1e9; const X = x + 7 * sin(y / n * TAU * 2), Y = y + 7 * sin(x / n * TAU * 2);
      for (const [u, v] of pts) { const d = hypot(gap((X - u + n) % n), gap((Y - v + n) % n)); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      const i = (y * n + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = 255 * clamp(1 - (b - a) / 13) ** 2.2;
    }
    c.putImageData(im, 0, 0); return cv.toDataURL();
  }
  const rock = (c, r, x, y, s) => { glow(c, x + 7 * s, y + 9 * s, 42 * s, 17 * s, '20,70,78', 0.45); stone(c, r, x, y, 29 * s, 16 * s, 0.5, ['#69766f', '#94a099', '#b4beb5']); };

  function stream(w, h) {
    const r = random(4), bed = sized(el('bed'), w, h), mid = (TOP + h - LOW) / 2, high = max(80, h - LOW - TOP);
    const deep = bed.createLinearGradient(0, TOP, 0, h - LOW); for (const [s, col] of [[0, '#b5e0d2'], [0.28, '#94d1c3'], [0.6, '#88c8bb'], [1, '#aedccd']]) deep.addColorStop(s, col);
    bed.fillStyle = deep; bed.fillRect(0, 0, w, h);
    for (let i = 0; i < w * high / 2600; i++) { const s = 5 + r() * 15, x = r() * w, y = TOP + r() * high; oval(bed, x + 2, y + 3, s, s * 0.7, 'rgba(30,95,95,.08)', r()); oval(bed, x, y, s, s * 0.68, ['rgba(196,228,210,.34)', 'rgba(108,180,168,.26)', 'rgba(232,226,190,.3)', 'rgba(132,196,182,.3)'][i % 4], r()); }
    if (!el('water').children.length) { const url = `url(${caustics()})`; for (let i = 0; i < 2; i++) { const d = document.createElement('i'); d.style.backgroundImage = url; el('water').append(d); } }

    // banks
    const c = sized(el('land'), w, h);
    const bank = (edge, end, off) => { c.beginPath(); c.moveTo(-20, end); for (let x = -20; x <= w + 20; x += 10) c.lineTo(x, edge(x) + off); c.lineTo(w + 20, end); c.closePath(); c.fill(); };
    const low = (x) => lowEdge(x, h);
    for (const [col, off] of [['rgba(30,95,100,.16)', 21], ['rgba(30,95,100,.2)', 14], ['#a8946a', 8], ['#c7b68a', 5], ['#7d9a58', 1], ['#9cc375', -3]]) { c.fillStyle = col; bank(topEdge, -20, off); bank(low, h + 20, -off * 0.7); }
    const lush = noise(random(31));
    for (const [edge, end, y0, y1] of [[topEdge, -20, 0, TOP + 16], [low, h + 20, h - LOW - 14, h + 8]]) { // turf, kept inside its bank
      c.save(); c.beginPath(); c.moveTo(-20, end); for (let x = -20; x <= w + 20; x += 10) c.lineTo(x, edge(x) + (end < 0 ? -3 : 3)); c.lineTo(w + 20, end); c.clip(); turf(c, r, lush, w, y0, y1); c.restore();
    }
    const rocks = [[0.05, 0, 1.1], [0.09, 0, 0.7], [0.31, 0, 0.9], [0.55, 0, 0.75], [0.7, 0, 1.15], [0.745, 0, 0.7], [0.97, 0, 1], [0.02, 1, 1], [0.2, 1, 0.75], [0.245, 1, 1.15], [0.48, 1, 0.8], [0.66, 1, 1], [0.93, 1, 1.2], [0.98, 1, 0.8]]
      .filter((_, i) => w > 700 || i % 2).map(([u, below, s]) => ({ x: u * w, y: below ? low(u * w) - 3 : topEdge(u * w) + 6, s }));
    for (const q of rocks) rock(c, r, q.x, q.y, q.s);

    // grass along the water's edge, long arching reeds in stands, cattails among them
    const fringe = [], heads = [];
    for (const [edge, dy] of [[topEdge, 3], [low, 5]]) for (let x = -5; x < w + 5; x += 7 + r() * 15) if (lush(x / 80, dy * 9) > 0.36) fringe.push(clump(r, x, edge(x) + dy, 9 + r() * 10, lush(x / 90, dy), 6));
    for (const [u, below] of [[0.015, 1], [0.13, 1], [0.35, 1], [0.58, 1], [0.8, 1], [0.86, 1], [0.24, 0], [0.42, 0], [0.62, 0], [0.88, 0]]) for (let i = 0; i < 5; i++) {
      const x = u * w + (r() - 0.5) * 50, y = below ? low(x) + 6 : topEdge(x) + 4, k = clump(r, x, y, (below ? 42 : 25) + r() * 16, 0.1 + r() * 0.5, 5);
      for (const b of k.blades) { b.dx *= 0.45; b.lean *= 0.75; b.w = below ? 2.1 : 1.6; } fringe.push(k);
      if (below && i < 3) heads.push({ x: x + 3, y, h: 44 + r() * 18, lean: (r() - 0.5) * 0.22 });
    }
    fringe.sort((a, b) => a.y - b.y);
    const lines = Array.from({ length: Math.round(clamp(w / 34, 14, 46)) }, () => ({ x: r() * (w + 300), v: r(), len: 40 + r() * 110, s: 0.7 + r() * 0.6, p: r() * 9 }));
    const adrift = Array.from({ length: 8 }, (_, i) => ({ x: r() * (w + 100), v: 0.12 + r() * 0.76, s: 0.8 + r() * 0.5, p: r() * 9, leaf: i % 3 === 0 }));
    const pads = [[0.07, 0.25, 44, 0.5], [0.125, 0.42, 30, 2.4, 1], [0.9, 0.2, 34, 4], [0.945, 0.36, 46, 1.2, 1], [0.8, 0.86, 40, 5.4], [0.855, 0.75, 27, 3], [0.28, 0.88, 36, 0.2, 1]]
      .filter((_, i) => w > 700 || i % 2 === 0).map(([u, v, s, a, lotus]) => ({ x: u * w, y: TOP + 14 + v * (high - 28), r: s * (w > 700 ? 1 : 0.75), a, lotus, ox: 0, oy: 0 }));
    const swim = film('swim', g.Koi, 'walk', 20, PI / 2, 'red', [210, 150, 105, 66]); // the shoal goes with the current; you go where you like
    const many = Math.round(clamp(w * high / 52000, 5, 17)), shoal = Array.from({ length: many }, (_, i) => ({ x: (i * 0.618 % 1) * (w + 240), v: 0.1 + 0.8 * ((i + 0.5) / many), s: 0.66 + r() * 0.2, p: r() * 20, pace: 0.8 + r() * 0.4, off: 0 })).sort((a, b) => a.v - b.v);
    const rings = []; let since = 0;
    const current = (v) => 0.45 + 0.55 * sin(PI * v); // faster in the middle

    return {
      area: { top: TOP + 48, bottom: h - LOW - 40 },
      ring(x, y, size = 46) { if (y > topEdge(x) && y < low(x)) rings.push({ x, y, u: 0, size }); },
      draw(back, over, t, dt, pet) {
        // threads of the current
        back.strokeStyle = '#fff'; back.lineWidth = 2;
        for (const l of lines) {
          const at = (l.x + t * 95 * l.s * current(l.v)) % (w + 300) - 150, y = TOP + 26 + l.v * (high - 52), k = (at + 150) / (w + 300);
          back.globalAlpha = 0.42 * min(1, sin(PI * k) * 3) * (0.6 + 0.4 * sin(t * 0.9 + l.p)); back.beginPath();
          for (let i = 0; i <= 8; i++) { const x = at + l.len * (i / 8 - 0.5); back[i ? 'lineTo' : 'moveTo'](x, y + 5 * sin(x / 48 + l.p) + 2 * sin(t * 1.4 + i * 0.5)); }
          back.stroke();
        }
        // foam at the banks and round the stones
        for (const [edge, dir] of [[topEdge, 1], [low, -1]]) for (const k of [0, 1]) {
          back.globalAlpha = 0.6 - 0.32 * k; back.lineWidth = 2.6 - k; back.beginPath();
          for (let x = -10; x <= w + 10; x += 9) back[x < 0 ? 'moveTo' : 'lineTo'](x, edge(x) + dir * (11 + 9 * k + 2.4 * sin(x / 21 - t * 2.1 + k * 2) + 1.6 * sin(t * 1.2 + k)));
          back.stroke();
        }
        for (const q of rocks) { const u = (t * 0.45 + q.x) % 1; back.globalAlpha = 0.5 * (1 - u); back.lineWidth = 2; back.beginPath(); back.ellipse(q.x + 9 * u, q.y + 4 * q.s, (30 + 16 * u) * q.s, (13 + 8 * u) * q.s, 0, -0.9, 1.3); back.stroke(); }
        back.globalAlpha = 1;
        for (const f of shoal) {
          f.x = (f.x + 40 * f.pace * (0.6 + 0.6 * current(f.v)) * dt) % (w + 240); const x = f.x - 120, wave = x / 170 + f.p, y0 = TOP + 34 + f.v * (high - 68) + 9 * sin(wave);
          const dx = x - pet.x, dy = y0 + f.off - pet.y, d = hypot(dx, dy * 1.5), shy = d < 105 ? (1 - d / 105) * 46 * (dy < 0 ? -1 : 1) : 0; // they make way
          f.off += (shy - f.off) * (1 - Math.exp(-3.5 * dt)); const y = clamp(y0 + f.off, TOP + 30, h - LOW - 24);
          back.save(); back.translate(x, y); back.rotate(0.07 * cos(wave) + clamp((shy - f.off) * 0.012, -0.35, 0.35)); back.drawImage(swim[floor(t * 13 * f.pace + f.p) % 20], -105 * f.s, -66 * f.s, 210 * f.s, 150 * f.s); back.restore();
        }
        // rings behind the fish
        since += dt; if (pet.speed > 70 && since > 0.16) { since = 0; this.ring(pet.x, pet.y, 34 + min(34, pet.speed / 40)); }
        for (let i = rings.length; i--;) { const q = rings[i]; q.u += dt / 1.15; q.x += 34 * dt; if (q.u >= 1) { rings.splice(i, 1); continue; } back.globalAlpha = 0.6 * (1 - q.u); back.lineWidth = 2.5 * (1 - q.u) + 0.5; back.beginPath(); back.ellipse(q.x, q.y, q.size * (0.2 + q.u), q.size * (0.2 + q.u) * SQ, 0, 0, TAU); back.stroke(); }
        back.globalAlpha = 1;
        for (const p of pads) oval(back, p.x + p.ox + 12, p.y + p.oy + 22, p.r, p.r * SQ, 'rgba(20,80,90,.2)');
        const wind = (b) => 0.06 + 0.1 * sin(t * 1.3 - b.x * 0.012) + 0.04 * sin(t * 3.1 + b.x * 0.05);
        for (const b of heads) { const a = b.lean + wind(b) * 0.8, x = b.x + sin(a) * b.h, y = b.y - cos(a) * b.h; back.strokeStyle = '#6f934f'; back.lineWidth = 1.7; back.beginPath(); back.moveTo(b.x, b.y); back.quadraticCurveTo(b.x + sin(a * 0.3) * b.h * 0.5, b.y - b.h * 0.5, x, y - 7); back.stroke(); oval(back, x, y + 4, 3.3, 9, '#6b4129', a); oval(back, x - 1, y + 2.5, 1.2, 6.5, '#9a6a45', a); }
        drawClumps(back, fringe, wind);

        // on the surface, over the fish
        for (const p of adrift) {
          const x = (p.x + t * 62 * current(p.v)) % (w + 100) - 50, y = TOP + 24 + p.v * (high - 48) + 6 * sin(x / 60 + p.p), a = p.p + 0.6 * sin(t * 0.5 + p.p) + x / 220;
          over.save(); over.translate(x, y); over.scale(1, SQ); over.rotate(a); over.scale(p.s, p.s);
          if (p.leaf) { shape(over, 'M-11 0Q0-10 12 0 0 10-11 0Z', '#e08b3e'); shape(over, 'M-15 0H8', 'transparent', '#b9652a', 1.3); } else shape(over, 'M-6 0Q-2-7 6-4L4 0 6 4Q-2 7-6 0Z', '#f7b7c6');
          over.restore();
        }
        for (const p of pads) { // they give way a little when the fish comes by, and rock on the water
          const dx = p.x - pet.x, dy = (p.y - pet.y) / SQ, d = hypot(dx, dy) || 1, k = d < p.r + 45 ? (1 - d / (p.r + 45)) * 16 : 0, ease = 1 - Math.exp(-3 * dt);
          p.ox += (dx / d * k + 3 * sin(t * 0.7 + p.a) - p.ox) * ease; p.oy += (dy / d * k * SQ + 2 * sin(t * 0.9 + 2 * p.a) - p.oy) * ease;
          over.save(); over.translate(p.x + p.ox, p.y + p.oy); over.scale(1, SQ); const a = p.a + 0.06 * sin(t * 0.6 + p.a);
          const leaf = (R, col) => { over.fillStyle = col; over.beginPath(); over.moveTo(cos(a) * R * 0.1, sin(a) * R * 0.1); over.arc(0, 0, R, a + 0.2, a + TAU - 0.2); over.closePath(); over.fill(); };
          over.translate(0, 3); leaf(p.r, '#4f8a55'); over.translate(0, -3); leaf(p.r, '#6ba35f'); leaf(p.r * 0.93, '#7db36c'); glow(over, -p.r * 0.3, -p.r * 0.35, p.r * 0.75, p.r * 0.7, '205,232,150', 0.5);
          over.strokeStyle = 'rgba(196,226,160,.6)'; over.lineWidth = 1.2; over.beginPath(); for (let i = 1; i < 9; i++) { const q = a + i * TAU / 9; over.moveTo(0, 0); over.lineTo(cos(q) * p.r * 0.78, sin(q) * p.r * 0.78); } over.stroke();
          if (p.lotus) { over.translate(-cos(a) * p.r * 0.25, -sin(a) * p.r * 0.25 - 4); for (const [n, R, W, col] of [[8, 13, 5.5, '#f29db4'], [7, 9, 4.6, '#f9c4d0'], [5, 5, 3.4, '#fde6ea']]) for (let i = 0; i < n; i++) { const q = i * TAU / n + n; oval(over, cos(q) * R * 0.75, sin(q) * R * 0.75, R * 0.72, W, col, q); } oval(over, 0, 0, 4, 4, '#ffd25e'); }
          over.restore();
        }
      },
    };
  }

  g.Scene = class {
    constructor(name) { this.make = { Koi: stream, Sheep: meadow, Shiba: garden }[name]; this.resize(); }
    resize() {
      this.w = innerWidth; this.h = innerHeight; this.now = this.make(this.w, this.h); this.layers();
    }
    layers() {
      this.wait = 1;
      const m = this.m = this.now.margin || 0, sharp = this.slow ? 1 : min(dpr(), 1.5); // the moving layers are the costly ones: a little less sharp on fine screens
      [this.back, this.over] = ['back', 'over'].map((id) => { const cv = el(id); cv.style.cssText = `left:${-m}px;top:${-m}px;width:${this.w + 2 * m}px;height:${this.h + 2 * m}px`; return sized(cv, this.w + 2 * m, this.h + 2 * m, sharp); });
      this.at = { ...this.cam };
    }
    get area() { return this.now.area; }
    get roams() { return !!this.now.pan; }
    get cam() { return this.now.cam || { x: 0, y: 0 }; } // where the upper left corner of the screen is in the world
    pan(dt, x, y, on) { return this.now.pan ? this.now.pan(dt, x, y, on) : false; }
    ring(x, y) { if (this.now.ring) this.now.ring(x, y); }
    draw(t, dt, pet) { // 30 times a second is plenty for wind and water, and halves the work; in between, the layers just shift with the camera
      this.pace = (this.pace ?? 1 / 60) * 0.98 + dt * 0.02; // a computer that cannot keep up gets coarser scenery, redrawn less often
      if (!this.slow && this.pace > 1 / 38) { this.slow = true; this.layers(); }
      const { cam, m, back, over } = this; this.wait += dt;
      if (this.wait >= (this.slow ? 0.06 : 0.03) || abs(cam.x - this.at.x) > m || abs(cam.y - this.at.y) > m) {
        for (const c of [back, over]) { c.clearRect(0, 0, this.w + 2 * m, this.h + 2 * m); c.save(); c.translate(m - cam.x, m - cam.y); }
        this.now.draw(back, over, t, this.wait, pet); for (const c of [back, over]) c.restore();
        this.wait = 0; this.at = { ...cam };
      }
      if (this.now.cam) for (const c of [back, over]) c.canvas.style.transform = `translate(${this.at.x - cam.x}px, ${this.at.y - cam.y}px)`;
    }
  };
  g.Scene.parts = { makeWorld, tower, CHUNK, GREEN, DARK, LEAF, PINK, TREE, sails, duck, sprite, glow, shade, oval, shape, clump, drawClumps, random, noise, nap, pick, foliage, limb, stone, flower, film, cherry, kennel, lantern, bush, seedOf }; // for pixi/, which shows the same places through PixiJS
};
sceneCode(window);
