/* The fennec's Play view: canyon, dunes and dry plain, through which a stream finds its way in the fennec's own tracks; then night, thunder and rain. Its own file, like snow.js, whose brush, tracks and shadows it shares in kind.
   Back to front: the ground (a shader, at less than full size) with the crevice, the lake, the stream and the green that follows it, what stands on it with the animals in between, the light of the hour, all that shines, the rain. */
(async () => {
  'use strict';
  const P = PIXI, { sin, cos, min, max, floor, hypot, abs, atan2, PI } = Math, TAU = PI * 2, { sprite, glow, oval, shape, random, noise, pick, seedOf } = Scene.parts;
  const { area, map, cam, v, vec4, f32, f1, at2, clamp, mod, ease } = Stage, smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, chance = Math.random, spread = (k) => (chance() - 0.5) * k;
  const { app, art, box } = await Stage.open({ background: '#e7a868', art: ['sand-art.js', () => SandArt] });
  const { tex, put, mid, send } = Stage.pictures();
  const pic = (w, h, paint, foot = h / 2) => { const s = sprite(w, h, (c) => { c.lineCap = c.lineJoin = 'round'; paint(c); }); return { t: tex(s.cv), cv: s.cv, w, h, foot }; }; // foot: how far down it touches the ground

  // ---- where everything is
  const HOME = { x: 0, y: -80 }, AT = { spring: { x: -450, y: -1500 }, rock: { x: 400, y: -1150 }, crack: { x: 1250, y: -700 }, dune: { x: 1500, y: 150 }, dam: { x: 650, y: 650 }, turtle: { x: -450, y: 560 }, thorns: { x: -1200, y: 1050 }, lake: { x: -150, y: 1500 } };
  const { CRACK, LAKE } = Creek, WIDE = 2350, TOP = -2150, LOW = 2250, FLAT = Fennec.SE;

  // ---- the shaders
  const LAMPS = 10, shared = new P.UniformGroup({ uView: vec4(), uTime: f32(), uMood: vec4(), uPool: vec4(), uLamps: vec4(LAMPS) }), U = shared.uniforms; // uMood: evening, rain, night, bloom; uPool: the lake, lightning, what is left of the dune
  const BRUSH = Looks.brush(41, { turn: -0.22, sway: 1.9, stray: 0.4, long: [11, 17], wide: [2.4, 3.2] }), TRACKS = Looks.tracks();
  // the whole land, one point for each 8 px: how near the stream is (1: its middle, 0: BANK px away), how green it has become, which way the water runs
  const [WX, WY, WC, WW, WH, BANK] = [-2640, -2400, 8, 660, 600, 180], land = new Uint8Array(WW * WH * 4), LAND = map(land, WW, WH, 'rgba8unorm', 'linear', 'clamp-to-edge'), read = (x, y, k) => { const i = floor((x - WX) / WC), j = floor((y - WY) / WC); return i < 0 || j < 0 || i >= WW || j >= WH ? 0 : land[(j * WW + i) * 4 + k] / 255; };
  for (let m = 0; m < land.length; m += 4) land[m + 2] = land[m + 3] = 128;
  const screen = (body, blend, more = '', textures = {}) => area({ body, blend, more: `uniform vec4 uMood, uPool, uLamps[${LAMPS}]; ${more}`, shared, textures });
  const ground = screen(`
    vec4 brush = texture(uBrush, p / 512.0); vec2 raw = p, off = (brush.xy - 0.502) * 64.0, near = p - off * 0.34; p -= off * 0.92; // painted: what follows is asked at the middle of the stroke; near: for what is small
    vec2 sun = vec2(-0.75, -0.80); float canyon = smoothstep(-560.0, -900.0, p.y + 260.0 * (noise(p / 310.0) - 0.5)), plain = smoothstep(340.0, 700.0, p.y + 300.0 * (noise(p / 290.0 + 9.0) - 0.5)), sandy = (1.0 - canyon) * (1.0 - plain);
    float h = hill(p), rise = h - hill(p + sun * 34.0), ripple = sin((p.x * 0.42 + p.y) / 6.5 + 7.0 * noise(p / 120.0 + 4.0) + 2.0 * noise(p / 34.0)), lit = 0.5 + rise * (1.5 + 1.3 * sandy) + 0.10 * (noise(p / vec2(90.0, 30.0) + 20.0) - 0.5) + 0.055 * sandy * ripple * smoothstep(0.3, 0.6, noise(p / 210.0 + 31.0));
    float hole = trod(near), wall = hole - trod(near + sun * 9.0); lit += -0.75 * wall - 0.14 * hole;
    vec3 dark = mix(mix(vec3(0.735, 0.440, 0.310), vec3(0.560, 0.330, 0.300), canyon), vec3(0.660, 0.455, 0.365), plain), body = mix(mix(vec3(0.905, 0.620, 0.365), vec3(0.795, 0.475, 0.350), canyon), vec3(0.840, 0.625, 0.450), plain), bright = mix(mix(vec3(0.985, 0.790, 0.510), vec3(0.925, 0.655, 0.460), canyon), vec3(0.945, 0.775, 0.570), plain);
    vec3 c = mix(dark, body, smoothstep(0.18, 0.42, lit)); c = mix(c, bright, smoothstep(0.52, 0.76, lit)); c = mix(c, vec3(0.80, 0.46, 0.38), 0.38 * smoothstep(0.52, 0.78, noise(p / 280.0 + 70.0))); c = mix(c, vec3(0.90, 0.66, 0.34), 0.30 * smoothstep(0.55, 0.80, noise(p / 190.0 + 40.0))); c *= 0.955 + 0.09 * brush.z;
    c = mix(c, dark * 0.92, 0.34 * smoothstep(0.84, 0.90, noise(near / 6.0)) * (canyon + 0.5 * plain)); // grit

    vec2 s = (near - ${at2(AT.lake)}) / vec2(${f1(LAKE[0])}, ${f1(LAKE[1])}); float shore = length(s) + 0.13 * (noise(near / 84.0) - 0.5) + 0.05 * (noise(near / 21.0) - 0.5), pan = smoothstep(1.10, 0.98, shore);
    if (plain > 0.02 || pan > 0.0) { float e = clay(near / mix(54.0, 40.0, pan)); c = mix(c, mix(vec3(0.80, 0.60, 0.46), vec3(0.88, 0.71, 0.55), noise(p / 60.0)), pan * 0.75); c = mix(c, vec3(0.45, 0.28, 0.24), smoothstep(0.075, 0.02, e) * max(pan * 0.75, 0.5 * plain * smoothstep(0.5, 0.66, noise(p / 170.0 + 13.0)))); c *= 1.0 - 0.22 * pan * smoothstep(0.75, 1.05, shore) * smoothstep(0.35, -0.6, s.y + s.x * 0.5); } // clay, cracked with drought

    vec2 q = (near - ${at2(AT.crack)}) / vec2(${f1(CRACK[0])}, ${f1(CRACK[1])}); float d = length(q) + 0.16 * (noise(near / 26.0 + 50.0) - 0.5) * (1.0 + abs(q.y)) + 0.06 * (noise(near / 8.0) - 0.5); // the crevice
    if (d < 0.93) { float top = sqrt(max(0.0, 0.87 - q.x * q.x)), under = (q.y + top) * ${f1(CRACK[1])}, across = sqrt(max(0.0, 0.87 - q.y * q.y)), east = (across - q.x) * ${f1(CRACK[0])}, west = (across + q.x) * ${f1(CRACK[0])}; // px below the rim, and from the walls to the right, which has the sun, and to the left
      float t = min(under / 120.0, east / 62.0), band = floor(5.0 * noise(vec2((near.x + 0.3 * near.y) / 70.0, (min(under, 400.0) + 1.1 * east) / 15.0))) / 5.0; vec3 rock = mix(vec3(0.86, 0.52, 0.37), vec3(0.40, 0.20, 0.23), smoothstep(0.0, 1.0, t)) * (0.74 + 0.42 * band); c = mix(rock, vec3(0.19, 0.10, 0.15), smoothstep(0.45, 1.05, t)); c = mix(c, vec3(0.30, 0.15, 0.19), 0.8 * smoothstep(22.0, 6.0, west)); }
    else if (d < 1.01) c = mix(c, bright, 0.55);

    vec4 w = texture(uLand, (near - vec2(${WX}.0, ${WY}.0)) / vec2(${WW * WC}.0, ${WH * WC}.0)); float wide = w.r + 0.035 * (noise(near / 19.0) - 0.5) + 0.03 * (noise(near / 52.0 + 8.0) - 0.5), pool = uPool.x * 1.10 - 0.07 - shore;
    float lush = max(max(w.g, uMood.w * (0.25 + 0.85 * noise(p / 230.0 + 5.0)) * (1.0 - 0.45 * canyon)), uPool.x * smoothstep(1.62, 1.08, shore)) * step(0.93, d); lush = smoothstep(0.18, 0.62, lush + 0.34 * (brush.z - 0.5) + 0.28 * (noise(p / 30.0) - 0.5));
    vec3 grass = mix(vec3(0.40, 0.47, 0.19), vec3(0.73, 0.75, 0.33), clamp(brush.z * 0.75 + (lit - 0.4) * 0.8, 0.0, 1.0)); grass = mix(grass, vec3(0.80, 0.70, 0.34), 0.4 * smoothstep(0.5, 0.8, noise(p / 95.0 + 77.0))); c = mix(c, grass, lush * 0.92);
    float petal = step(0.985, hash(floor(near / 5.0))) * uMood.w * lush; c = mix(c, hash(floor(near / 5.0) + 9.0) > 0.5 ? vec3(0.98, 0.62, 0.68) : vec3(1.0, 0.92, 0.66), petal);
    float bed = max(smoothstep(0.700, 0.775, wide), smoothstep(-0.10, -0.01, pool)); c = mix(c, vec3(0.36, 0.25, 0.20) * (0.85 + 0.35 * brush.z), 0.80 * bed); // wet earth
    float water = max(smoothstep(0.790, 0.803, wide), step(0.0, pool)); if (water > 0.0) {
      vec2 way = (w.ba - 0.502) * 2.0 * step(pool, 0.0); float t = uTime * 0.55, a = fract(t), b = fract(t + 0.5), m = abs(a * 2.0 - 1.0); vec2 across = vec2(-way.y, way.x), g = near + off * 0.2; vec2 one = g - way * a * 95.0, two = g - way * b * 95.0 + 37.0, still = g + vec2(8.0 * uTime, 3.0 * sin(uTime * 0.5));
      float run = mix(streak(one, way), streak(two, way), m), calm = noise(still / vec2(64.0, 17.0)) * 0.6 + noise(still / vec2(23.0, 8.0) + 4.0) * 0.4, f = mix(calm, run, step(0.2, length(way)) * step(pool, 0.0)), deep = max(smoothstep(0.80, 0.93, wide), smoothstep(0.0, 0.35, pool));
      vec3 v = mix(vec3(0.33, 0.50, 0.44), vec3(0.09, 0.31, 0.39), deep); v = mix(v, vec3(0.38, 0.68, 0.74), 0.75 * smoothstep(0.50, 0.74, f)); v = mix(v, vec3(0.86, 0.95, 0.93), 0.7 * smoothstep(0.73, 0.80, f)); v = mix(v, vec3(0.80, 0.91, 0.86), 0.55 * smoothstep(0.835, 0.80, wide) * step(pool, 0.0) * smoothstep(0.35, 0.6, f)); v *= 1.0 - 0.28 * smoothstep(0.10, 0.0, pool) * step(0.0, pool);
      if (uMood.y > 0.0) { vec2 cell = floor(near / 26.0), o = fract(near / 26.0) - 0.5; float age = fract(uTime * 1.3 + hash(cell) * 9.0); v += 0.35 * uMood.y * (1.0 - age) * smoothstep(0.07, 0.0, abs(length(o * vec2(1.0, 1.8)) - 0.45 * age)); } c = mix(c, v, water); }
    c *= 1.0 - 0.16 * uMood.y; color = vec4(c, 1.0);`, '', `
      float hill(vec2 p) { vec2 k = (p - ${at2(AT.dune)}) / vec2(190.0, 104.0); k.y += 0.35 * k.x * k.x - 0.1; float heap = uPool.z * 1.15 * smoothstep(1.0, 0.0, length(k) + 0.12 * (noise(p / 40.0) - 0.5)); p.y *= 1.45; float a = noise(p / 520.0) * 0.60 + noise(p / 215.0 + 5.0) * 0.25 + noise(p / 82.0 + 11.0) * 0.06; vec2 w = mat2(0.90, 0.44, -0.44, 0.90) * p + 90.0 * vec2(noise(p / 190.0 + 3.0), noise(p / 190.0 + 33.0)); float crest = 1.0 - abs(noise(w / vec2(860.0, 270.0) + 60.0) * 2.0 - 1.0); return a + heap + 0.24 * smoothstep(0.70, 1.0, crest); } // dunes, and the one that lies in the way
      ${TRACKS.TROD}
      float streak(vec2 p, vec2 way) { vec2 q = vec2(dot(p, way), dot(p, vec2(-way.y, way.x))); return noise(q / vec2(58.0, 9.0)) * 0.6 + noise(q / vec2(24.0, 5.0) + 7.0) * 0.4; }
      float clay(vec2 p) { vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), o = g + 0.15 + 0.7 * vec2(hash(i + g), hash(i + g + 57.0)) - f; float d = length(o); if (d < a) { b = a; a = d; } else b = min(b, d); } return b - a; }`, { uBrush: BRUSH, uTrod: TRACKS.source, uLand: LAND });
  const hour = screen(`
    vec3 c = mix(vec3(1.0, 0.995, 0.97), vec3(1.0, 0.86, 0.74), uMood.x * (1.0 - 0.4 * vAt.y)); c = mix(c, vec3(0.42, 0.47, 0.80), uMood.z); c = mix(c, c * vec3(0.80, 0.86, 0.95), uMood.y * (1.0 - uMood.z)); vec3 k = vec3(0.0);
    for (int i = 0; i < ${LAMPS}; i++) { vec4 m = uLamps[i]; if (m.z > 0.0) { float d = max(0.0, 1.0 - length((p - m.xy) * vec2(1.0, 1.3)) / m.z); k += m.w * d * d * (3.0 - 2.0 * d); } }
    vec2 v = vAt - vec2(0.46, 0.45); c *= 1.0 - (0.28 + 0.4 * uMood.z) * dot(v, v); c = mix(c, vec3(1.0, 0.95, 0.80), min(1.0, k.x) * uMood.z); color = vec4(mix(c, vec3(1.0), uPool.y * 0.8), 1.0);`, 'multiply');
  const rain = screen(`
    float a = uPool.y * 0.22; for (int i = 0; i < 3; i++) { float n = float(i), z = 1.0 + 0.45 * n; vec2 q = p * z; q.x += q.y * 0.16; q.y -= uTime * (1500.0 + 300.0 * n); vec2 cell = floor(q / vec2(13.0, 190.0)), f = fract(q / vec2(13.0, 190.0)); float r = hash(cell + n * 31.0); f.y = fract(f.y + r); a += uMood.y * step(0.62, r) * smoothstep(0.16, 0.0, abs(f.x - 0.5)) * smoothstep(0.0, 0.25, f.y) * smoothstep(0.42, 0.25, f.y) * (0.34 - 0.07 * n); }
    a += uMood.y * 0.07; color = vec4(vec3(0.80, 0.88, 1.0) * a, a);`, 'normal');

  // ---- pictures, cut from the painted sheet
  const cut = (k, size, sink = 6, more) => { const [X, Y, w, h] = box[k], W = Math.ceil(w * size) + 16, H = Math.ceil(h * size) + 16; return pic(W, H, (c) => { glow(c, W / 2 + 4, H - 8 - sink, w * size * 0.42, 5 + 10 * size, '96,44,44', 0.34); c.imageSmoothingQuality = 'high'; c.drawImage(art, X, Y, w, h, 8, 8, w * size, h * size); if (more) more(c, W, H); }, H - 8 - sink); };
  const recolor = (c, f) => { const d = c.getImageData(0, 0, c.canvas.width, c.canvas.height), p = d.data; for (let i = 0; i < p.length; i += 4) if (p[i + 3]) f(p, i); c.putImageData(d, 0, 0); }, green = (c) => recolor(c, (p, i) => { const [r, g, b] = [p[i], p[i + 1], p[i + 2]]; if (r < 1.12 * b) return; p[i] = r * 0.60; p[i + 1] = g * 1.02; p[i + 2] = b * 0.62; });
  const leaves = (n, blooms, seed) => (c, W, H) => { // leaves and blossoms where there were bare twigs
    const r = random(seed), k = c.canvas.width / W, d = c.getImageData(0, 0, c.canvas.width, c.canvas.height).data, on = (x, y) => d[(floor(y * k) * c.canvas.width + floor(x * k)) * 4 + 3] > 130; for (let i = 0, tries = 0; i < n + blooms && tries < 9000; tries++) { const x = 8 + r() * (W - 16), y = 6 + r() * H * 0.66; if (!on(x, y)) continue; i++; if (i <= n) oval(c, x + (r() - 0.5) * 5, y + (r() - 0.5) * 4, 2 + r() * 2.2, 1.3 + r(), pick(['#4d6a25', '#6f8c31', '#93aa45', '#bccb68'], 0.75 - 0.5 * (x / W) - 0.2 * (y / H) + r() * 0.3), r() * 3); else { const col = pick(['#e8788f', '#f7a7a6', '#ffd9c2'], r()); for (let j = 0; j < 5; j++) oval(c, x + 2 * cos(j * TAU / 5), y + 1.7 * sin(j * TAU / 5), 1.7, 1.5, col); oval(c, x, y, 1.1, 1.1, '#f5c14a'); } } };
  const CLIFF = cut('cliff', 0.8, 34), CAVE = cut('cave', 0.76, 46), ACACIA = cut('acacia', 0.66, 8), DEAD = cut('dead', 0.62, 10), ALIVE = cut('dead', 0.62, 10, leaves(260, 26, 5)), STONE = [cut('stone0', 0.56, 12), cut('stone1', 0.56, 12), cut('heap', 0.4, 8)], BALL = cut('ball', 0.66, 14), HEAP = cut('heap', 0.62, 12), DAM = cut('dam', 0.74, 26), DEN = cut('den', 0.86, 26), VINE = cut('vine', 0.92, 60), GRASS = [cut('grass0', 0.4), cut('grass1', 0.4)], FRESH = [cut('grass0', 0.4, 6, green), cut('grass1', 0.4, 6, green)], THORN = cut('thorn', 0.5), ROSY = cut('thorn', 0.5, 6, leaves(150, 26, 9)), REEDS = cut('reeds', 0.44, 8), BLOOM = cut('bloom', 0.42), ASLEEP = cut('asleep', 0.6, 8), AWAKE = cut('awake', 0.6, 8), JERBOA = cut('jerboa', 0.36, 5);
  const ALT = new Map([[GRASS[0], FRESH[0]], [GRASS[1], FRESH[1]], [THORN, ROSY], [DEAD, ALIVE]]), KIND = new Map([...[ACACIA, DEAD].map((q) => [q, 'tree']), ...[...GRASS, ...FRESH, THORN, REEDS, BLOOM].map((q) => [q, 'plant'])]); // what turns green, into what; what gives way when it is touched
  const casts = new Map(), cast = (q) => { if (!casts.has(q)) casts.set(q, tex(Looks.outline(q.cv, q.w, q.h, '#6d3550', 1.6))); return casts.get(q); }; // the shape of a thing, laid on the sand
  const HALO = pic(128, 128, (c) => glow(c, 64, 64, 64, 64, '255,255,255', 0.9)), SHADE = pic(120, 60, (c) => glow(c, 60, 30, 60, 30, '96,40,52', 0.6)), PUFF = pic(48, 48, (c) => glow(c, 24, 24, 24, 24, '255,255,255', 1)), DOT = pic(14, 14, (c) => oval(c, 7, 7, 5, 5, '#fff')), CHIP = pic(18, 18, (c) => { shape(c, 'M3 9 9 2 16 7 12 16Z', '#a85f43'); shape(c, 'M3 9 9 2 11 10Z', '#eab080'); }), TWIG = pic(34, 12, (c) => { c.strokeStyle = '#5e4238'; c.lineWidth = 4; c.stroke(new Path2D('M4 8 18 5 30 6')); c.strokeStyle = '#a98468'; c.lineWidth = 1.4; c.stroke(new Path2D('M5 6.500 18 4 29 5')); }), DROP = pic(10, 14, (c) => shape(c, 'M5 0Q10 8 5 13 0 8 5 0Z', '#bfe6e4')), HEART = pic(26, 26, (c) => shape(c, 'M13 23Q1 13 4 7 9 1 13 8 17 1 22 7 25 13 13 23Z', '#e2503f', '#fff', 2)), ZED = pic(30, 30, (c) => { c.font = '800 22px "Baloo 2", system-ui, sans-serif'; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = '#fff'; c.strokeText('z', 15, 21); c.fillStyle = '#5a3325'; c.fillText('z', 15, 21); });
  const PAW = pic(16, 14, (c) => { c.fillStyle = 'rgba(112,56,50,.62)'; for (const [x, y, a, b] of [[6, 7, 3.2, 3], [11, 3.6, 1.5, 1.3], [12.6, 7, 1.5, 1.3], [11, 10.4, 1.5, 1.3]]) { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, TAU); c.fill(); } }), SAND = 0xf0bd84;

  // ---- what stands about: from its place alone, so that it is there again when you come back
  const CELL = [330, 290], wood = noise(random(18)), PLACES = [HOME, ...Object.values(AT)];
  function plan(i, j) {
    const r = random(seedOf(i, j, 6)), list = [], add = (q, s = 1, room = 250) => { const x = (i + r()) * CELL[0], y = (j + r()) * CELL[1], k = s * (0.8 + r() * 0.4), p = r(); if (PLACES.some((o) => hypot(x - o.x, (y - o.y) * 1.2) < (o === AT.lake ? 520 : room))) return; list.push({ q, x, y, s: k, p }); }, w = wood(i * 0.42 + 9, j * 0.42), y = (j + 0.5) * CELL[1], dune = y > -760 && y < 420;
    if (y < -700) { if (r() < 0.16) add(CLIFF, 0.85, 560); for (let k = 0; k < 2; k++) if (r() < 0.6) add(STONE[floor(r() * 3)], 0.9); if (r() < 0.5) add(GRASS[floor(r() * 2)], 0.8); if (r() < 0.25) add(THORN, 0.9); if (r() < 0.12) add(DEAD, 0.9); return list; }
    if (dune) { if (r() < 0.4) add(GRASS[floor(r() * 2)], 0.75); if (r() < 0.16) add(STONE[floor(r() * 3)], 0.7); if (r() < 0.12) add(THORN, 0.8); return list; }
    for (let k = 0; k < 1 + w * 3; k++) add(GRASS[floor(r() * 2)], 0.95); if (r() < 0.5) add(THORN, 1); if (r() < 0.3) add(STONE[floor(r() * 3)], 0.8); if (r() < 0.2) add(DEAD, 1); if (w > 0.6 && r() < 0.5) add(ACACIA, 0.95); return list;
  }

  Object.assign(cam, { x: HOME.x - innerWidth / 2, y: HOME.y - innerHeight / 2 });
  const bed = P.RenderTexture.create({ width: innerWidth, height: innerHeight, resolution: 0.5 }), KIT = 190;
  window.Scene = class extends Stage.Play {
    constructor() {
      super();
      const layer = (sorted) => new P.Container({ sortableChildren: !!sorted }); Object.assign(this, { flats: layer(), tracks: layer(), things: layer(true), over: layer(), shine: layer(), top: layer(), ink: new P.Graphics(), made: new Map(), rings: [], specks: [], lamps: [], hero: null, halos: [], used: 0, prints: [], animals: new Map(), tick: 0, run: 0, grown: 0, soon: [], sprouts: [], wait: 0, dune: 1 });
      this.sky = new P.Sprite(bed); this.tracks.scale.y = FLAT; this.top.addChild(this.ink); this.flies = Array.from({ length: 22 }, (_, i) => ({ x: chance(), y: chance(), p: i * 1.7 }));
      this.begin(); app.stage.addChild(this.sky, this.flats, this.tracks, this.things, this.over, hour, this.shine, rain, this.top); this.resize(); send();
    }
    ring(x, y) { this.rings.push([x + cam.x, y + cam.y, 0]); }
    resize() { super.resize(); bed.resize(this.w, this.h, [0.75, 0.5, 0.35][this.coarse]); this.sky.setSize(this.w, this.h); }
    pan(dt, x, y, on) {
      const q = this.quest; this.steer(dt, x, y, on && !q.still, 720, 600);
      if (q.still) { const e = ease(1.8, dt); cam.x += (AT.lake.x - this.w / 2 - cam.x) * e; cam.y += (AT.lake.y - 10 - this.h / 2 - cam.y) * e; return false; }
      cam.x = clamp(cam.x + v[0] * dt, -WIDE, WIDE - this.w); cam.y = clamp(cam.y + v[1] * dt, TOP, LOW - this.h); return hypot(...v) > 12;
    }
    load() {
      const [a, b, c, d] = [floor((cam.x - 380) / CELL[0]), floor((cam.y - 200) / CELL[1]), floor((cam.x + this.w + 380) / CELL[0]), floor((cam.y + this.h + 330) / CELL[1])], now = [a, b, c, d].join(); if (now === this.shown) return; this.shown = now; const want = new Set(); for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) want.add(`${i},${j}`);
      for (const [key, list] of this.made) if (!want.has(key)) { for (const o of list) { o.dark?.destroy(); o.destroy(); } this.made.delete(key); }
      for (const key of want) if (!this.made.has(key)) this.made.set(key, plan(...key.split(',').map(Number)).map((s) => this.stand(s.q, s.s, s, { p: s.p })));
    }
    stand(q, k, at, { dark = q !== VINE, p = 0.5, z = 0 } = {}) { const o = put(q, k); Object.assign(o, { q, size: k, kind: KIND.get(q), lean: 0, swing: 0, p, pop: 0, tall: [ACACIA, DEAD, CLIFF, CAVE].includes(q) }); o.position.set(at.x, at.y); o.zIndex = at.y + z; this.things.addChild(o); if (dark) { o.dark = new P.Sprite({ texture: cast(q), anchor: { x: 0.5, y: q.foot / q.h }, alpha: 0.5 }); o.dark.setSize(q.w * k, q.h * k); o.dark.scale.y *= -0.55; o.dark.skew.x = 0.95; o.dark.sx = o.dark.scale.x; o.dark.sy = o.dark.scale.y; this.flats.addChild(o.dark); this.place(o); } return o; }
    place(o, x = o.x, y = o.y) { o.position.set(x, y); o.zIndex = y; if (o.dark) { o.dark.position.set(x, y - 3); o.dark.visible = o.visible; } }
    grow(o, k) { o.scale.set(o.sx * k, o.sy * k); if (o.dark) o.dark.scale.set(o.dark.sx * k, o.dark.sy * k); }
    halo(x, y, size, color, a) { const o = this.halos[this.used] ||= this.shine.addChild(mid(HALO, 1, { blendMode: 'add' })); this.used++; o.visible = true; o.position.set(x, y); o.setSize(size); o.tint = color; o.alpha = a; }
    speck(texture, x, y, size, vx, vy, life, { alpha = 1, grow = 0, spin = 0, tint = 0xffffff, fall = 0 } = {}) { this.specks.push({ o: this.over.addChild(mid(texture, size, { tint, alpha: 0 })), x, y, vx, vy, life, u: 0, alpha, grow, spin, fall }); }
    dust(x, y, n, k = 1) { for (let i = 0; i < n; i++) { const a = chance() * TAU, r = 0.4 + 0.6 * chance(); this.speck(PUFF, x + 16 * k * cos(a), y + 9 * k * sin(a), 0.4 * k, 110 * k * r * cos(a), 60 * k * r * sin(a) - 55 * k, 0.9, { grow: 1.3, fall: 130, tint: SAND, alpha: 0.85 }); } }
    print(x, y, turn, size) { const o = this.prints.length < 900 ? this.tracks.addChild(mid(PAW, 1)) : this.prints.shift(); o.setSize(PAW.w * size, PAW.h * size); o.position.set(x, y / FLAT); o.rotation = turn; o.age = 0; this.prints.push(o); }
    trail(s, k, deep) { // a furrow when it runs, paws when it walks
      const d = s.mark ? hypot(s.x - s.mark[0], (s.y - s.mark[1]) / FLAT) : 1e9; if (d > 400) { s.mark = [s.x, s.y]; return; } const fast = s.state === 'run' || s.state === 'whirl', gap = fast ? 11 : 15 * k; if (d < gap) return; const a = atan2((s.y - s.mark[1]) / FLAT, s.x - s.mark[0]), n = min(12, fast ? floor(d / gap) : 1), [x0, y0] = s.mark; s.mark = [s.x, s.y]; if (this.wet(s.x, s.y)) return;
      for (let i = 1; i <= n; i++) { const u = i / n, x = x0 + (s.x - x0) * u, y = y0 + (s.y - y0) * u; if (fast) TRACKS.press(x, y, (deep ? 19 : 13) * k, deep ? 0.75 : 0.4); else { s.foot = -(s.foot || 1); this.print(x - sin(a) * 5 * k * s.foot, y + cos(a) * 5 * k * s.foot * FLAT, a, k); } }
    }
    wet(x, y) { return read(x, y, 0) > 0.80 || this.quest.lake * 1.10 - 0.11 > hypot((x - AT.lake.x) / LAKE[0], (y - AT.lake.y) / LAKE[1]); }
    // ---- the stream: what it has run is drawn into the land, then green spreads from it
    stamp(x, y, R, f) { const X = (x - WX) / WC, Y = (y - WY) / WC, r = R / WC; for (let j = max(0, floor(Y - r)); j <= min(WH - 1, Y + r); j++) for (let i = max(0, floor(X - r)); i <= min(WW - 1, X + r); i++) { const d = hypot(i + 0.5 - X, j + 0.5 - Y) / r; if (d < 1) f((j * WW + i) * 4, d); } this.fresh = true; }
    pour(dt, quick) {
      const q = this.quest; while (this.run < q.flow - 8) {
        const s = this.run += 8, [x, y] = q.spot(s), [a, b] = q.spot(s - 14), [c, d] = q.spot(s + 14), l = hypot(c - a, d - b) || 1, ux = (c - a) / l, uy = (d - b) / l, wide = BANK * (0.92 + 0.13 * sin(s / 83) + 0.09 * sin(s / 37)); this.stamp(x, y, wide, (m, e) => { const v = 255 * (1 - e); if (v > land[m]) { land[m] = v; land[m + 2] = 128 + 127 * ux; land[m + 3] = 128 + 127 * uy; } });
        if (s % 32 === 0) this.soon.push({ x, y, u: quick ? 1 : 0, R: 105 + 75 * wood(x / 90, y / 90) });
        if (s % 40 === 0) { const r = random(seedOf(floor(x), floor(y), 7)), side = r() < 0.5 ? -1 : 1, off = 50 + r() * r() * 75, X = x - uy * off * side, Y = y + ux * off * side, crack = hypot((X - AT.crack.x) / CRACK[0], (Y - AT.crack.y) / CRACK[1]) < 1.15; if (!crack && read(X, Y, 0) < 0.77 && hypot(X - AT.spring.x, Y - AT.spring.y) > 90) this.sprouts.push({ x: X, y: Y, q: pick([REEDS, FRESH[0], FRESH[1], FRESH[1], BLOOM], r()), k: 0.62 + r() * 0.45, u: quick ? 1 : -0.4 - r() * 1.2, o: null }); }
      }
      if ((this.wait -= dt) <= 0 && this.soon.length) { this.wait = 0.12; for (const o of this.soon) { o.u = min(1, o.u + 0.12 / 5); const g = 1 - (1 - o.u) ** 2; this.stamp(o.x, o.y, o.R * (0.3 + 0.7 * g), (m, e) => { const v = 255 * min(1, (1 - e) * 2) * g; if (v > land[m + 1]) land[m + 1] = v; }); } this.soon = this.soon.filter((o) => o.u < 1); }
      if (this.fresh) { LAND.update(); this.fresh = false; }
      for (const s of this.sprouts) { if (s.u >= 1 && s.o) continue; s.u = min(1, s.u + dt / 1.4); if (s.u <= 0) continue; s.o ||= this.stand(s.q, s.k, s); const u = s.u, k = u === 1 ? 1 : 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2; this.grow(s.o, max(0.01, k)); }
    }
    animal(s, coat, dt, k = s.scale) { // one of the family, drawn like the hero but every other frame
      let b = this.animals.get(s); if (!b) { const cv = document.createElement('canvas'); cv.width = cv.height = KIT * 1.5; const o = new P.Sprite({ texture: P.Texture.from(cv), anchor: { x: 0.5, y: 0.7 } }); o.setSize(KIT); this.things.addChild(o); this.animals.set(s, b = { cv, o, c: cv.getContext('2d'), n: this.animals.size }); }
      const { cv, o, c } = b, X = s.x - cam.x, Y = s.y - cam.y; o.visible = X > -90 && X < this.w + 90 && Y > -60 && Y < this.h + 120; if (!o.visible) return; o.position.set(s.x, s.y); o.zIndex = s.y; if ((this.tick + b.n) % 2 && b.drawn) return;
      b.drawn = true; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.setTransform(1.5, 0, 0, 1.5, KIT * 0.75, KIT * 1.05); c.scale(k, k); const p = Pet.lean(s, s.pose); Pet.draw(c, { ...p, yaw: p.yaw + s.yaw }, { coat }); o.texture.source.update();
    }
    begin() { // the game and what it is drawn with
      const q = this.quest = new Creek(HOME, AT), stand = (g, k, x, y, more) => this.stand(g, k, { x, y }, more); this.recall(q); this.pour(1, true); this.dune = q.has('dune') ? 0 : 1;
      stand(DEN, 1, HOME.x, HOME.y - 70); stand(ACACIA, 1, HOME.x + 270, HOME.y - 120); for (const [g, k, x, y] of [[GRASS[1], 0.9, -170, -30], [GRASS[0], 0.8, 150, 60], [STONE[0], 0.8, -290, -130], [GRASS[0], 0.8, 330, -60], [THORN, 0.9, -330, 60]]) stand(g, k, HOME.x + x, HOME.y + y);
      const { spring, rock, crack, dam, turtle, thorns, lake } = AT; stand(CAVE, 1, spring.x + 18, spring.y + 2, { z: -30 }); stand(CLIFF, 1, spring.x - 400, spring.y - 50); stand(CLIFF, 0.9, spring.x + 390, spring.y - 90); stand(CLIFF, 0.85, rock.x + 330, rock.y - 250); stand(CLIFF, 0.8, crack.x + 420, crack.y - 260); stand(CLIFF, 0.8, crack.x - 150, crack.y - 420); this.heap = stand(HEAP, 1, spring.x, spring.y + 34);
      this.ball = stand(BALL, 1.15, rock.x, rock.y); stand(STONE[1], 1, rock.x - 130, rock.y - 50); stand(STONE[0], 0.9, rock.x + 150, rock.y + 70); this.vine = stand(VINE, 1, crack.x, crack.y + 66); this.dam = stand(DAM, 1, dam.x, dam.y + 14); stand(DEAD, 1.1, dam.x + 170, dam.y - 60); stand(DEAD, 0.9, dam.x - 190, dam.y + 40);
      this.turtle = stand(ASLEEP, 1.15, turtle.x, turtle.y); stand(ACACIA, 1.1, turtle.x - 200, turtle.y - 110); this.bushes = [[-92, -14, 1.1], [84, 4, 1], [-20, 52, 0.95], [18, -58, 1]].map(([x, y, k]) => stand(THORN, k, thorns.x + x, thorns.y + y)); this.jerboa = stand(JERBOA, 1, thorns.x + 6, thorns.y + 8);
      for (const [g, k, x, y] of [[ACACIA, 1.15, 470, -150], [ACACIA, 0.95, -500, -90], [DEAD, 1, -430, 190], [GRASS[1], 1, 430, 120], [GRASS[0], 1, -290, -230], [GRASS[1], 1, 260, -250], [STONE[0], 0.9, 440, 210], [THORN, 1, 330, 260], [GRASS[1], 1.1, -260, 270], [GRASS[0], 1, 60, 290]]) stand(g, k, lake.x + x, lake.y + y);
      this.rolled = q.has('rock') ? 1 : 0; this.span = q.has('crack') ? 1 : 0; this.dammed = 1; this.woke = q.has('turtle') ? 1 : 0; this.fled = q.has('thorns') ? 1 : 0; this.shade = mid(SHADE, 0.7); this.flats.addChild(this.shade);
    }
    draw(t, dt, pet) {
      const { w, h, quest: q } = this; this.tick++; q.update(dt, pet); this.used = 0; this.lamps.length = 0; this.load(); pet.area = this.area; pet.x = clamp(pet.x, -WIDE + 40, WIDE - 40); pet.y = clamp(pet.y, TOP + 60, LOW - 30);
      this.pour(dt); this.play(t, dt, pet); this.touch(t, dt, pet);

      const cv = document.getElementById('pet'); if (!this.hero) { this.hero = new P.Sprite({ texture: P.Texture.from(cv), anchor: { x: 0.5, y: Pet.at.cursor } }); this.things.addChild(this.hero); pet.x = HOME.x + 40; pet.y = HOME.y + 60; }
      const src = this.hero.texture.source; if (src.pixelWidth !== cv.width) src.resize(cv.width, cv.height, 1); src.update(); this.hero.setSize(240); this.hero.position.set(pet.x, pet.y - q.lift); this.hero.zIndex = pet.y + 0.5; this.shade.visible = q.lift > 0; this.shade.position.set(pet.x + 10, pet.y + 6);
      const paddles = this.wet(pet.x, pet.y); if (paddles && !q.leap && (this.lap = (this.lap || 0) - dt * (pet.speed > 30 ? 3 : 1)) <= 0) { this.lap = 1; this.rings.push([pet.x, pet.y, 0]); } if (!q.leap) this.trail(pet, 1, q.phase === 'lead'); TRACKS.settle(cam, this.w, this.h, dt * (7 + 40 * q.rain)); if (pet.speed > 200 && !q.leap && chance() < dt * 40) paddles ? this.speck(chance() < 0.3 ? PUFF : DROP, pet.x + spread(24), pet.y - 4, 0.8, spread(150), -110 - chance() * 90, 0.6, { fall: 520 }) : this.speck(PUFF, pet.x + spread(20), pet.y + 4 + spread(10), 0.32, spread(60) - sin(pet.yaw) * 60, -24 - chance() * 26, 0.8, { alpha: 0.7, grow: 1.8, fall: 70, tint: SAND });
      this.prints = this.prints.filter((o) => { o.age += dt * (1 + 5 * q.rain); if (o.age > 26) { o.destroy(); return false; } o.alpha = min(1, (26 - o.age) / 12); return true; });
      this.specks = this.specks.filter((s) => { s.u += dt / s.life; if (s.u >= 1) { s.o.destroy(); return false; } s.vy += s.fall * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.o.position.set(s.x, s.y); s.o.scale.set(s.o.sx * (1 + s.grow * s.u), s.o.sy * (1 + s.grow * s.u)); s.o.rotation += s.spin * dt; s.o.alpha = s.alpha * (1 - s.u * s.u) * min(1, s.u * 10); return true; });
      if (q.dark > 0.3) this.flies.forEach((o, i) => { const X = cam.x + mod(o.x * (w + 100) + 60 * sin(t * 0.31 + o.p) + t * 6 - cam.x * 0.98, w + 100) - 50, Y = cam.y + mod(o.y * (h + 80) + 44 * sin(t * 0.43 + o.p * 2) - cam.y * 0.98, h + 80) - 40, on = max(0, sin(t * 1.4 + o.p * 3)) * (q.dark - 0.3) / 0.7 * (1 - q.rain); this.halo(X, Y, 44, 0xd8ff7a, 0.75 * on); this.halo(X, Y, 9, 0xffffff, on); if (i < 7) this.lamps.push([X, Y, 110, 0.4 * on]); }); // fireflies
      if (q.dark > 0) this.lamps.push([pet.x, pet.y - 20, 260, 0.75]); for (const o of q.kin) this.lamps.push([o.s.x, o.s.y, 170, 0.55]);
      for (let i = this.used; i < this.halos.length; i++) this.halos[i].visible = false;

      const evening = q.phase === 'free' && !q.dark ? 0.1 : q.n / 7; this.eve = (this.eve ?? evening) + (evening - (this.eve ?? evening)) * ease(0.5, dt); this.dune += ((q.has('dune') ? 0 : q.kind === 'dune' && q.phase === 'wake' ? q.left / 3 : 1) - this.dune) * ease(3, dt); U.uTime = t; U.uView.set([cam.x, cam.y, w, h]); U.uMood.set([this.eve, q.rain, q.dark, q.bloom]); U.uPool.set([q.lake, q.flash * (0.6 + 0.4 * sin(q.flash * 40)), this.dune, 0]); U.uLamps.fill(0); this.lamps.slice(0, LAMPS).forEach((l, i) => U.uLamps.set(l, i * 4)); shared.update();
      rain.visible = q.rain > 0 || q.flash > 0; for (const o of [this.flats, this.tracks, this.things, this.over, this.shine, this.top]) o.position.set(-cam.x, -cam.y); app.renderer.render({ container: ground, target: bed, clear: true }); this.show();
    }
    touch(t, dt, pet) { // plants give way to whoever brushes past them and to the pointer, as in snow.js; and what stands near water turns green
      const { quest: q, w, h } = this, e = min(dt, 1 / 30), X = pet.px + cam.x, Y = pet.py + cam.y, vx = dt && this.was ? clamp((pet.px - this.was) / dt, -1500, 1500) || 0 : 0, near = [pet, ...q.kin.map((o) => o.s)]; this.was = pet.px;
      for (const o of this.things.children) {
        if (!o.q) continue; const x = o.x - cam.x, y = o.y - cam.y, far = o.q === CLIFF ? 330 : 190; if (o.q !== CLIFF || o.tall) o.renderable = x > -far && x < w + far && y > -60 && y < h + 330; if (o.dark) o.dark.renderable = o.renderable; if (!o.renderable) continue;
        if (o.tall) { const W = o.q.w * o.size * 0.42, H = o.q.h * o.size * 0.88, hides = abs(o.x - pet.x) < W && pet.y < o.y - 4 && pet.y > o.y - H; o.alpha += ((hides ? 0.4 : 1) - o.alpha) * ease(7, dt); } if (!o.kind) continue;
        const alt = ALT.get(o.q); if (alt && !o.green && (read(o.x, o.y, 1) > 0.42 || q.bloom > 0.15 + 0.8 * o.p || o.y > 1100 && q.lake > 0.9 && hypot((o.x - AT.lake.x) / LAKE[0], (o.y - AT.lake.y) / LAKE[1]) < 1.6)) { o.green = true; o.texture = alt.t; o.pop = 1; } if (alt || o.kind) { const gone = read(o.x, o.y, 0) > 0.82; o.alpha += ((gone ? 0 : 1) - o.alpha) * ease(gone ? 4 : 7, dt) * (o.tall && !gone ? 0 : 1); if (o.dark) o.dark.alpha = 0.5 * min(1, o.alpha); } // the stream carries away what grew in its bed
        if (o.pop > 0) { o.pop = max(0, o.pop - dt * 1.6); this.grow(o, 1 + 0.16 * sin(PI * 3 * o.pop) * o.pop); }
        const tree = o.kind === 'tree', R = (tree ? 34 : 46) * o.size; let to = 0; for (const s of near) { const dx = o.x - s.x, d = hypot(dx, (o.y - s.y) * 1.5); if (d < R) { const away = dx < 0 ? -1 : 1; if (!tree) to = away * 0.95 * (1 - d / R) ** 0.6; else if ((s.speed || 0) > 60 && abs(o.swing) < 0.2) o.swing += away; } }
        if (abs(vx) > 150 && abs(X - o.x) < o.q.w * o.size * 0.4 && Y < o.y && Y > o.y - o.q.foot * o.size) o.swing += vx / 1500 * e * (tree ? 5 : 50); o.swing += ((to - o.lean) * (tree ? 170 : 95) - o.swing * (tree ? 3.2 : 4.5)) * e; o.lean = clamp(o.lean + o.swing * e, -1.1, 1.1);
        o.skew.x = (tree ? 1 : 2.4) * ((0.012 + 0.03 * q.rain) * sin(t * (1.1 + 2 * q.rain) + o.x) - 0.03 * q.rain) - o.lean;
      }
    }
    knock(b, k, R) { for (const o of this.things.children) { if (!o.kind) continue; const d = hypot(o.x - b.x, (o.y - b.y) * 1.3); if (d < R) o.swing += (o.x < b.x ? -1 : 1) * (1 - d / R) * k * (o.kind === 'tree' ? 0.25 : 1); } }
    play(t, dt, pet) {
      const { quest: q, w, h, ink } = this, has = (k) => q.has(k), show = (id, text) => { const e = document.getElementById(id); if (e.textContent !== text) e.textContent = text; return e; }, now = q.phase === 'wake' ? q.kind : null, part = (k) => (has(k) ? 0 : now === k ? q.left / Creek.TRIALS[k].times : 1);
      this.report(q);
      for (const b of q.bursts.splice(0)) {
        const some = (n, f) => { for (let i = 0; i < n; i++) f(i / n * TAU, 0.4 + 0.6 * chance()); }, bits = (g, n, y = -20) => some(n, (a, k) => this.speck(g, b.x + spread(50), b.y + y, 0.6 + 0.6 * k, 190 * k * cos(a), 120 * k * sin(a) - 150, 0.9, { fall: 620, spin: 9 * cos(a) }));
        if (b.kind === 'pounce') { this.dust(b.x, b.y, 8, 0.8); this.knock(b, 7, 110); } if (b.kind === 'stomp' || b.kind === 'land') { this.dust(b.x, b.y, 14); TRACKS.press(b.x, b.y + 4, 46, 0.9); this.knock(b, 8, 190); } if (b.kind === 'dig') { this.dust(b.x, b.y, 14, 0.9); TRACKS.press(b.x + sin(pet.yaw) * 26, b.y + cos(pet.yaw) * 12, 34, 1); } if (b.kind === 'whirl') { some(26, (a, k) => this.speck(PUFF, b.x + 30 * cos(a), b.y + 14 * sin(a), 0.5, -190 * k * sin(a), 90 * k * cos(a) - 50, 1.1, { grow: 1.6, fall: 60, tint: SAND, alpha: 0.8 })); this.knock(b, 9, 170); }
        if (b.kind === 'spring') bits(CHIP, 14); if (b.kind === 'rock') { bits(CHIP, 8, -4); this.dust(b.x, b.y, 12, 1.2); } if (b.kind === 'dune') this.dust(b.x, b.y - 20, 34, 2.4); if (b.kind === 'dam') bits(TWIG, 12); if (b.kind === 'turtle') this.knock(b, 2, 100); if (b.kind === 'thorns') this.knock(b, 9, 170);
        if (b.kind === 'joy') { some(12, (a, k) => this.speck(HEART, b.x, b.y - 34, 0.6 + 0.4 * k, 110 * k * cos(a), 80 * k * sin(a) - 60, 1.5, { spin: cos(a) })); some(26, (a, k) => this.speck(chance() < 0.3 ? PUFF : DROP, b.x + 20 * cos(a), b.y + 10 * sin(a), 0.8 + 0.5 * k, 140 * k * cos(a), -220 * k + 40 * sin(a), 1, { fall: 480, alpha: 0.95 })); }
      }
      // the seven things in the way
      const heap = part('spring'); this.heap.visible = heap > 0; this.grow(this.heap, 0.55 + 0.45 * heap); this.place(this.heap); if (!has('spring') && chance() < dt * 1.6) this.speck(DROP, AT.spring.x + spread(30), AT.spring.y - 24, 0.6, 0, 20, 0.6, { fall: 300 });
      const loose = part('rock') === 0.5; if (has('rock')) this.rolled = min(1, this.rolled + dt / 1.6); const r = 1 - (1 - this.rolled) ** 2; this.ball.rotation = 2.6 * r + (loose ? 0.05 * sin(t * 9) : 0); this.place(this.ball, AT.rock.x - 175 * r, AT.rock.y + 75 * r - 18 * sin(PI * min(1, r * 2)) * (1 - r)); this.ball.dark.rotation = 0; if (r > 0 && r < 0.95 && chance() < dt * 30) this.dust(this.ball.x, this.ball.y, 2, 0.8);
      if (has('crack')) this.span = min(1, this.span + dt / 0.7); const s = 1 - (1 - this.span) ** 3; this.vine.scale.x = this.vine.sx * (0.34 + 0.66 * s); this.vine.x = AT.crack.x - 104 * (1 - s); this.vine.skew.x = 0.02 * sin(t * 1.3); this.vine.zIndex = AT.crack.y - 40;
      this.dammed += (part('dam') - this.dammed) * ease(9, dt); this.dam.visible = this.dammed > 0.04; this.grow(this.dam, 0.35 + 0.65 * this.dammed); this.dam.alpha = min(1, this.dammed * 3); this.place(this.dam);
      const late = q.still || q.phase === 'free', walk = (o, x, y, pace) => { const dx = x - o.x, dy = y - o.y, d = hypot(dx, dy); if (d < 3) return false; const m = min(d, pace * dt); this.place(o, o.x + dx / d * m, o.y + dy / d * m); if (abs(dx) > 4) o.scale.x = abs(o.scale.x) * (dx > 0 ? 1 : -1) * (o === this.jerboa ? -1 : 1); return true; }; // who has been helped comes to the lake as well
      if (late && !this.late && q.phase !== 'free') { this.late = true; this.place(this.turtle, AT.lake.x + 1000, AT.lake.y - 60); this.place(this.jerboa, AT.lake.x - 1000, AT.lake.y + 60); } const T = this.turtle; if (has('turtle')) { T.texture = AWAKE.t; const goes = late ? walk(T, AT.lake.x + 460, AT.lake.y - 30, 90) : walk(T, AT.turtle.x + 150, AT.turtle.y - 95, 42); T.rotation = goes ? 0.035 * sin(t * 7) : 0; } else { T.rotation = loose ? 0 : 0.012 * sin(t * 1.6); if (part('turtle') === 0.5) T.rotation = 0.04 * sin(t * 13); else if (chance() < dt * 1.1) this.speck(ZED, T.x + 34, T.y - 56, 0.7, 16 + spread(10), -34, 2.2, { grow: 0.7 }); }
      const J = this.jerboa; if (has('thorns')) { const goes = late ? walk(J, AT.lake.x - 430, AT.lake.y + 90, 260) : walk(J, AT.thorns.x - 170, AT.thorns.y + 60, 170), hop = goes || q.joy > 0 ? abs(sin(t * 9)) : max(0, sin(t * 1.3) * 8 - 7); J.anchor.y = JERBOA.foot / JERBOA.h + 0.42 * hop; } else J.rotation = q.here && now === 'thorns' ? 0.05 * sin(t * 21) : 0;
      for (const o of q.kin) { this.animal(o.s, o.coat, dt); this.trail(o.s, 0.6, false); }

      ink.clear(); if (pet.hark > 0.3 && pet.sound) { const X = pet.x, Y = pet.y - 78, a = atan2(pet.sound[1] - pet.y, pet.sound[0] - pet.x), near = clamp(1 - hypot(pet.sound[0] - pet.x, pet.sound[1] - pet.y) / 2600, 0.15, 1); for (let i = 0; i < 3; i++) { const u = mod(-t * (0.5 + 0.7 * near) + i / 3, 1), R = 48 + 62 * u; ink.moveTo(X + R * cos(a - 0.42), Y + R * sin(a - 0.42) * 0.9).arc(X, Y, R, a - 0.42, a + 0.42).stroke({ color: q.dark > 0.5 ? 0xcfe9ff : 0xfffdf3, width: 3.2, alpha: 0.95 * pet.hark * sin(PI * u), cap: 'round' }); } } // what the ears hear, and from where: quicker the nearer it is
      this.rings = this.rings.filter((o) => { o[2] += dt / 0.5; if (o[2] >= 1) return false; ink.ellipse(o[0], o[1], 8 + 30 * o[2], 6 + 22 * o[2]).stroke({ color: 0xfff6e0, width: 3 * (1 - o[2]), alpha: 0.85 * (1 - o[2]) }); return true; });
    }
  };
  Stage.start();
})();
