/* The penguin's Play view: a wide field of snow by a frozen sea, from a pale afternoon through a storm into a night with northern lights. Its own file, like sky.js and sea.js.
   Back to front: the snow, the lake, the crevasse and the sea (a shader, at less than full size) with all that is trodden into it, what stands on the snow with the penguins in between, the light of the hour, all that shines, falling snow, the storm, the northern lights. */
if (new URLSearchParams(location.search).get('pet') === 'penguin') (async () => {
  'use strict';
  const P = PIXI, { sin, cos, min, max, floor, hypot, abs, exp, atan2, PI } = Math, TAU = PI * 2, { sprite, glow, oval, shape, random, noise, pick, seedOf } = Scene.parts;
  const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mod = (a, n) => ((a % n) + n) % n, sharp = () => min(devicePixelRatio || 1, 2), ease = (rate, dt) => 1 - exp(-rate * dt), chance = Math.random, spread = (k) => (chance() - 0.5) * k;
  const app = new P.Application();
  try { await app.init({ width: innerWidth, height: innerHeight, resolution: sharp(), autoDensity: true, antialias: true, preference: 'webgl', autoStart: false, background: '#cfdff2' }); } catch { location.replace('../index.html'); return; } // no WebGL: the canvas version, which has no penguin
  app.canvas.id = 'stage'; document.getElementById('scene').append(app.canvas);
  await Winter.ready;
  const all = [], known = new Map(), tex = (cv) => { if (!known.has(cv)) { const t = P.Texture.from(cv); known.set(cv, t); all.push(t); } return known.get(cv); };
  const pic = (w, h, paint, foot = h - 8) => { const s = sprite(w, h, (c) => { c.lineCap = c.lineJoin = 'round'; paint(c); }); return { t: tex(s.cv), w, h, foot }; }; // foot: how far down it touches the ground
  const put = (q, k = 1, more = {}) => { const o = new P.Sprite({ texture: q.t, anchor: { x: 0.5, y: q.foot / q.h }, width: q.w * k, height: q.h * k, ...more }); o.sx = o.scale.x; o.sy = o.scale.y; return o; }, mid = (q, k = 1, more = {}) => put({ ...q, foot: q.h / 2 }, k, more);

  // ---- where everything is
  const HOME = { x: 0, y: 0 }, AT = { slope: { x: 1250, y: -650 }, ice: { x: -1200, y: 380 }, cave: { x: -480, y: -1480 }, pines: { x: -1400, y: -720 }, camp: { x: 1280, y: 480 }, snowman: { x: 700, y: -1500 }, floe: { x: 200, y: 0 } };
  const { coast, GAP, LAKE } = Huddle, WIDE = 2500, TOP = -2250, LOW = 2080, FLAT = Penguin.SE; // FLAT: what lies on the ground is this much shorter from top to bottom

  // ---- the shaders
  const HEAD = '#version 300 es\nprecision highp float;\n', LAMPS = 10, shared = new P.UniformGroup({ uView: { value: new Float32Array(4), type: 'vec4<f32>' }, uTime: { value: 0, type: 'f32' }, uMood: { value: new Float32Array(4), type: 'vec4<f32>' }, uIce: { value: new Float32Array(4), type: 'vec4<f32>' }, uLamps: { value: new Float32Array(LAMPS * 4), type: 'vec4<f32>', size: LAMPS } }), U = shared.uniforms; // uMood: evening, storm, night, filled crevasse; uIce: the penguin, how far the ice has cracked
  const quad = new P.Geometry({ attributes: { aAt: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' } }, indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]) });
  const f1 = (v) => (Number.isInteger(v) ? v + '.0' : String(v)), at2 = (o) => `vec2(${f1(o.x)}, ${f1(o.y)})`;
  // brush strokes, laid at random over a tile that repeats: every pixel knows how far it is from the middle of its stroke, so that a whole stroke can take one colour, that of its middle
  const BRUSH = (() => {
    const N = 512, px = new Uint8Array(N * N * 4), r = random(77), sway = noise(random(78)); for (let i = 0; i < 9000; i++) {
      const X = r() * N, Y = r() * N, turn = -0.62 + 2.6 * (sway(4 + 3 * cos(X / N * TAU) + 3 * sin(Y / N * TAU), 9 + 3 * sin(X / N * TAU) + 3 * cos(Y / N * TAU)) - 0.5) + (r() - 0.5) * 0.5, L = 10 + r() * 15, B = 2.6 + r() * 3.4, tone = r() * 255, [c, s] = [cos(turn), sin(turn)], hair = Array.from({ length: 16 }, () => [0.55 + 0.45 * r(), 0.55 + 0.45 * r(), (r() - 0.5) * 60]);
      for (let y = floor(Y - L); y < Y + L; y++) for (let x = floor(X - L); x < X + L; x++) { const dx = x - X, dy = y - Y, u = dx * c + dy * s, v = dy * c - dx * s; if (abs(v) > B) continue; const h = hair[floor((v / B + 1) * 7.9)]; if (u > L * h[0] || u < -L * h[1]) continue; const m = (mod(y, N) * N + mod(x, N)) * 4; px[m] = 128 + dx * 4; px[m + 1] = 128 + dy * 4; px[m + 2] = clamp(tone + h[2], 0, 255); px[m + 3] = 255; } // each hair of the brush ends where it likes
    } return new P.BufferImageSource({ resource: px, width: N, height: N, format: 'rgba8unorm', addressMode: 'repeat', scaleMode: 'nearest', alphaMode: 'no-premultiply-alpha' });
  })();
  // how deep the snow is trodden, one number for each 4 px round the camera; it wraps round, and what comes into view anew is untouched
  const [TW, TH, TC] = [768, 512, 4], deepness = new Uint8Array(TW * TH), TROD = new P.BufferImageSource({ resource: deepness, width: TW, height: TH, format: 'r8unorm', addressMode: 'repeat', scaleMode: 'linear', alphaMode: 'no-premultiply-alpha' }); // shortcut: a screen wider than 3000 px would see its tracks twice, enlarge TW and TH then
  const screen = (body, blend, more = '', textures = {}) => { const m = new P.Mesh({ geometry: quad, shader: new P.Shader({ glProgram: P.GlProgram.from({
    vertex: `${HEAD}in vec2 aAt; out vec2 vAt; uniform vec4 uView; uniform mat3 uProjectionMatrix, uWorldTransformMatrix, uTransformMatrix; void main() { vAt = aAt; gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aAt * uView.zw, 1.0)).xy, 0.0, 1.0); }`,
    fragment: `${HEAD}in vec2 vAt; out vec4 color; uniform vec4 uView, uMood, uIce; uniform float uTime; uniform vec4 uLamps[${LAMPS}]; ${Object.keys(textures).map((k) => `uniform sampler2D ${k};`).join(' ')}
      float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return abs(fract((p.x + p.y) * p.x * 7.13) * 2.0 - 1.0); } // there and back, as in sky.js
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
      ${more}
      void main() { vec2 p = uView.xy + vAt * uView.zw; ${body} }` }), resources: { shared, ...textures } }) }); if (blend) m.blendMode = blend; return m; };
  const ground = screen(`
    vec4 brush = texture(uBrush, p / 512.0); vec2 raw = p, off = (brush.xy - 0.502) * 64.0, near = p - off * 0.34; p -= off * 0.92; /* near: for what is small, or the strokes would tear it apart */ // painted: what follows is asked at the middle of the stroke
    vec2 sun = vec2(-0.75, -0.80); float edge = coast(p.x), sea = p.y - edge - 9.0 * (noise(vec2(p.x / 24.0, 3.0)) - 0.5);
    float h = hill(p), rise = h - hill(p + sun * 36.0), lit = 0.5 + rise * 2.5 + 0.10 * (noise(p / vec2(70.0, 26.0) + 20.0) - 0.5);
    float hole = trod(near), wall = hole - trod(near + sun * 9.0); lit += -0.85 * wall - 0.16 * hole; // the side towards the sun lies in the shade, the one across from it catches the light
    vec3 c = mix(vec3(0.625, 0.680, 0.925), vec3(0.775, 0.825, 0.975), smoothstep(0.16, 0.36, lit)); c = mix(c, vec3(0.905, 0.930, 0.995), smoothstep(0.34, 0.54, lit)); c = mix(c, vec3(1.0, 0.980, 0.930), smoothstep(0.62, 0.80, lit)); c = mix(c, vec3(0.925, 0.905, 0.985), 0.35 * smoothstep(0.5, 0.75, noise(p / 330.0 + 70.0))); c *= 0.965 + 0.07 * brush.z;
    float bare = smoothstep(0.66, 0.80, hole + 0.16 * (brush.z - 0.5)); c = mix(c, mix(mix(vec3(0.17, 0.17, 0.17), vec3(0.36, 0.34, 0.22), brush.z), vec3(0.70, 0.57, 0.32), step(0.80, brush.z)) * (1.0 - 0.45 * clamp(wall * 3.0, 0.0, 1.0)), bare); // down to last year's grass
    float spark = step(0.9975, hash(floor(raw / 2.6))) * smoothstep(0.42, 0.7, lit) * (1.0 - bare); c += spark * (0.18 + 0.5 * pow(0.5 + 0.5 * sin(uTime * 2.0 + hash(floor(raw / 2.6) + 5.0) * 40.0), 6.0));

    p = near; edge = coast(p.x); sea = p.y - edge - 9.0 * (noise(vec2(p.x / 24.0, 3.0)) - 0.5); // ice and water have cleaner edges than snow
    vec2 q = (p - ${at2(AT.ice)}) / vec2(${f1(LAKE[0])}, ${f1(LAKE[1])}); float d = length(q) + 0.10 * (noise(p / 62.0) - 0.5) + 0.03 * (noise(p / 14.0) - 0.5); // the frozen lake
    if (d < 1.06) { float bank = smoothstep(1.06, 1.0, d); c = mix(c, vec3(0.70, 0.80, 0.95), bank * 0.8);
      if (d < 1.0) { float deep = noise(p / 120.0 + 3.0) * 0.7 + noise(p / 38.0) * 0.3; vec3 ice = mix(vec3(0.27, 0.56, 0.78), vec3(0.58, 0.84, 0.93), deep); vec2 v = p + 22.0 * vec2(noise(p / 46.0), noise(p / 46.0 + 8.0));
        ice = mix(ice, vec3(0.90, 0.98, 1.0), 0.6 * smoothstep(0.012, 0.001, abs(noise(v / 230.0) * 0.8 + noise(v / 80.0 + 4.0) * 0.2 - 0.5))); ice += 0.13 * smoothstep(0.35, 0.8, noise(vec2((p.x + p.y * 1.7) / 70.0, 2.0))); // veins, and the sky in it
        ice = mix(ice, c, 0.75 * smoothstep(0.56, 0.72, noise(p / vec2(120.0, 40.0) + 60.0))); ice *= 1.0 - 0.38 * smoothstep(0.86, 1.0, d) * smoothstep(0.25, -0.5, q.y + q.x * 0.5);
        vec2 r = p - uIce.xy; float far = length(r), reach = uIce.z * 210.0; float ray = abs(noise(vec2(atan(r.y, r.x) * 3.2 + 9.0, far / 55.0)) - 0.5), web = abs(noise(r / 24.0 + 70.0) - 0.5); if (far < reach) ice = mix(ice, vec3(1.0), smoothstep(reach, reach * 0.5, far) * max(smoothstep(0.035, 0.012, ray), smoothstep(0.045, 0.015, web) * smoothstep(reach * 0.7, 0.0, far))); c = ice; } }

    q = (near - ${at2(AT.slope)}) / vec2(1.0, ${f1(GAP[1])}); d = length(q) + 15.0 * (noise(near / 30.0 + 50.0) - 0.5) + 6.0 * (noise(near / 9.0) - 0.5); float outer = ${f1(GAP[0] - 12)}, inner = 72.0, over = smoothstep(27.0, 22.0, abs(q.x + 7.0 * sin(near.y / 19.0))) * step(0.0, q.y) * uMood.w; // the crevasse, and later the snow that bridges it
    if (d < outer && d > inner && over < 0.5) { float rim = -sqrt(max(0.0, outer * outer - q.x * q.x)), isle = abs(q.x) < inner ? sqrt(inner * inner - q.x * q.x) : 1e5, t = clamp((q.y - (q.y > 0.0 && isle < 1e4 ? isle : rim)) / 105.0, 0.0, 1.0); /* how far below the edge above it */ float col = noise(vec2(near.x / 9.0, near.y / 70.0)) * 0.6 + noise(vec2(near.x / 25.0, 4.0)) * 0.4; c = mix(mix(vec3(0.62, 0.86, 0.97), vec3(0.22, 0.52, 0.80), smoothstep(0.0, 0.45, t)), vec3(0.04, 0.12, 0.30), smoothstep(0.30, 0.95, t)); c *= 0.82 + 0.36 * floor(col * 5.0) / 5.0; }
    else if (d >= outer && d < outer + 7.0 || d <= inner && d > inner - 6.0) c = mix(c, vec3(1.0), 0.7); if (over >= 0.5 && d < outer && d > inner) c *= 0.93 + 0.07 * smoothstep(20.0, 5.0, abs(q.x));

    if (sea > 0.0) { float tall = 44.0 + 14.0 * noise(vec2(p.x / 60.0, 1.0)); // the edge of the ice, and the water
      if (sea < tall) { float col = noise(vec2(p.x / 13.0, sea / 160.0)) * 0.6 + noise(vec2(p.x / 41.0, 7.0)) * 0.4; c = mix(vec3(0.38, 0.68, 0.88), vec3(0.80, 0.94, 1.0), floor(col * 5.0) / 5.0) * (1.0 - 0.35 * sea / tall); c = mix(c, vec3(1.0), smoothstep(6.0, 2.0, sea)); }
      else { float o = sea - tall; vec2 s = p * vec2(1.0, 1.7) + vec2(uTime * 6.0, 0.0); float a = noise(s / 74.0 + uTime * 0.05), b = noise(s / 21.0 - uTime * 0.13), e = abs(noise((p + 30.0 * vec2(a, b)) / vec2(58.0, 30.0) + uTime * 0.06) - 0.5); c = mix(vec3(0.07, 0.25, 0.42), vec3(0.16, 0.45, 0.60), a * 0.7 + b * 0.3); c += vec3(0.32, 0.42, 0.42) * smoothstep(0.035, 0.0, e) * 0.28;
        float crumbs = noise(p / vec2(46.0, 27.0) + vec2(uTime * 0.03, 0.0)) * 0.7 + noise(p / 14.0) * 0.3 - 0.18 * smoothstep(0.0, 420.0, o); c = mix(c, vec3(0.30, 0.60, 0.76), smoothstep(0.555, 0.60, crumbs)); c = mix(c, mix(vec3(0.66, 0.80, 0.93), vec3(0.97, 0.98, 0.98), smoothstep(0.30, 0.75, noise(p / vec2(30.0, 11.0) + 3.0) * 0.6 + crumbs * 0.5)), smoothstep(0.605, 0.625, crumbs)); c = mix(c, vec3(0.92, 0.98, 1.0), 0.85 * smoothstep(13.0 + 7.0 * sin(uTime * 0.9 + p.x / 50.0), 2.0, o)); c *= 1.0 - 0.3 * smoothstep(40.0, 0.0, o - 8.0); } }
    else c = mix(c, vec3(1.0, 0.99, 0.97), 0.7 * smoothstep(-16.0, -3.0, sea));
    vec3 lamp = vec3(0.0); for (int i = 0; i < ${LAMPS}; i++) { vec4 m = uLamps[i]; if (m.z > 0.0) { float k = max(0.0, 1.0 - length((p - m.xy) * vec2(1.0, 1.35)) / m.z); lamp += m.w * k * k; } } c *= mix(vec3(1.0), vec3(1.08, 0.90, 0.68), min(1.0, lamp.x)); color = vec4(c, 1.0);`, '', `
      float coast(float x) { return 1500.0 + 70.0 * sin(x / 330.0) + 34.0 * sin(x / 127.0 + 1.0); } // as in huddle.js
      float hill(vec2 p) { p.y *= 1.45; float a = noise(p / 470.0) * 0.60 + noise(p / 205.0 + 5.0) * 0.27 + noise(p / 78.0 + 11.0) * 0.07; vec2 w = mat2(0.80, 0.60, -0.60, 0.80) * p + 70.0 * vec2(noise(p / 150.0 + 3.0), noise(p / 150.0 + 33.0)); float crest = 1.0 - abs(noise(w / vec2(720.0, 250.0) + 60.0) * 2.0 - 1.0); return a + 0.20 * smoothstep(0.80, 1.0, crest); } // hills, and here and there a crest of drifted snow
      float trod(vec2 p) { return texture(uTrod, p / vec2(${f1(TW * TC)}, ${f1(TH * TC)})).r; }`, { uBrush: BRUSH, uTrod: TROD });
  const hour = screen(`
    vec3 c = mix(vec3(1.0, 0.992, 0.97), vec3(1.0, 0.83, 0.80), uMood.x * (1.0 - 0.5 * vAt.y)); c = mix(c, vec3(0.70, 0.77, 0.90), uMood.y * 0.85); c = mix(c, vec3(0.27, 0.36, 0.66), uMood.z); vec3 k = vec3(0.0);
    for (int i = 0; i < ${LAMPS}; i++) { vec4 m = uLamps[i]; if (m.z > 0.0) { float d = max(0.0, 1.0 - length((p - m.xy) * vec2(1.0, 1.3)) / m.z); k += m.w * d * d * (3.0 - 2.0 * d); } }
    vec2 v = vAt - vec2(0.46, 0.45); c *= 1.0 - (0.30 + 0.5 * uMood.z) * dot(v, v); color = vec4(mix(c, vec3(1.0, 0.95, 0.86), min(1.0, k.x) * max(uMood.z, 0.6 * uMood.y)), 1.0);`, 'multiply');
  const storm = screen(`
    vec2 q = p + vec2(-uTime * 1150.0, -uTime * 260.0); q = mat2(0.97, -0.22, 0.22, 0.97) * q; float s = noise(q / vec2(520.0, 74.0)) * 0.6 + noise(q / vec2(190.0, 21.0) + 5.0) * 0.4, rim = smoothstep(0.18, 0.72, length((vAt - vec2(0.5, 0.48)) * vec2(1.0, 0.95)));
    float a = uMood.y * clamp(0.10 + 0.42 * smoothstep(0.38, 0.75, s) + 0.62 * rim * (0.6 + 0.5 * s), 0.0, 0.96); color = vec4(vec3(0.93, 0.96, 1.0) * a, a);`, 'normal');
  const aurora = screen(`
    vec3 c = vec3(0.0); float asp = uView.z / uView.w; for (int i = 0; i < 3; i++) { float n = float(i), x = vAt.x * asp + n * 3.7 + uView.x * 0.00008, sway = 0.10 * sin(x * 1.7 + uTime * 0.13 + n * 2.0) + 0.16 * (noise(vec2(x * 1.3 - uTime * 0.05, n * 7.0 + uTime * 0.03)) - 0.5);
      float d = vAt.y - (0.20 + 0.15 * n + sway), ray = 0.45 + 0.75 * noise(vec2(x * 26.0 + 5.0 * sway, uTime * 0.35 + n)) * noise(vec2(x * 7.0 - uTime * 0.2, n + 3.0)), f = d < 0.0 ? exp(d * 6.5) : exp(-d * 42.0), on = smoothstep(0.22, 0.62, noise(vec2(x * 0.9 + uTime * 0.04, n * 5.0 + 1.0)));
      c += mix(vec3(0.16, 0.95, 0.60), vec3(0.62, 0.30, 0.95), smoothstep(0.02, 0.30, -d)) * f * ray * on * (0.80 - 0.18 * n); }
    c += vec3(0.05, 0.20, 0.17) * smoothstep(0.4, 0.75, noise(p / vec2(420.0, 200.0) + uTime * 0.08)) * smoothstep(0.3, 1.0, vAt.y); // what the snow gives back
    color = vec4(c * uMood.z, 0.0);`, 'add');

  // ---- pictures: what stands on the snow is painted in winter.js
  const casts = new Map(), cast = (q) => { if (!casts.has(q)) { const s = document.createElement('canvas'), c = s.getContext('2d'); s.width = q.w; s.height = q.h; c.filter = 'blur(1.6px)'; c.drawImage(q.cv, 0, 0, q.w, q.h); c.filter = 'none'; c.globalCompositeOperation = 'source-in'; c.fillStyle = '#7383cf'; c.fillRect(0, 0, q.w, q.h); casts.set(q, tex(s)); } return casts.get(q); }; // the shape of a thing, laid on the snow
  const from = (q) => ({ t: tex(q.cv), cv: q.cv, w: q.w, h: q.h, foot: q.foot }), many = (n, make) => Array.from({ length: n }, (_, i) => from(make(i)));
  const PINE = many(4, (n) => Winter.pine(n)), BARE = many(4, (n) => Winter.pine(n, true)), STONE = many(4, Winter.rock), DRIFT = many(3, Winter.drift), SPIRE = many(3, Winter.spire), TUFT = many(3, (n) => Winter.tuft(n)), EATEN = from(Winter.tuft(2, true)), PILLAR = many(3, Winter.pillar), TENT = many(2, Winter.tent), EGG = many(4, Winter.egg), WALL = many(2, Winter.wall), [CAVE, SLED, FLAG, LANTERN, SNOWMAN, FLOE, NEST, GATE, REED] = ['cave', 'sled', 'flag', 'lantern', 'snowman', 'floe', 'nest', 'gate', 'reed'].map((k) => from(Winter[k]()));
  const KIND = new Map([...PINE.map((q) => [q, 'pine']), ...[...TUFT, REED].map((q) => [q, 'plant'])]); // what gives way when it is touched
  const HALO = pic(128, 128, (c) => glow(c, 64, 64, 64, 64, '255,255,255', 0.9)), SHADE = pic(120, 60, (c) => glow(c, 60, 30, 60, 30, '46,78,150', 0.62)), PUFF = pic(48, 48, (c) => glow(c, 24, 24, 24, 24, '255,255,255', 1)), DOT = pic(14, 14, (c) => oval(c, 7, 7, 5, 5, '#fff')), SHARD = pic(18, 18, (c) => { shape(c, 'M3 9 9 1 16 7 11 17Z', '#7fbfe6'); shape(c, 'M3 9 9 1 10 10Z', '#eefaff'); }), DROP = pic(10, 14, (c) => shape(c, 'M5 0Q10 8 5 13 0 8 5 0Z', '#8fc8ea')), ZED = pic(30, 30, (c) => { c.font = '800 22px "Baloo 2", system-ui, sans-serif'; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = '#fff'; c.strokeText('z', 15, 21); c.fillStyle = '#26324f'; c.fillText('z', 15, 21); }), HEART = pic(26, 26, (c) => shape(c, 'M13 23Q1 13 4 7 9 1 13 8 17 1 22 7 25 13 13 23Z', '#e2503f', '#fff', 2));
  const STEP = pic(20, 16, (c) => { glow(c, 10, 8, 9, 7, '104,120,204', 0.7); c.strokeStyle = 'rgba(84,98,186,.6)'; c.lineWidth = 2.4; c.stroke(new Path2D('M5 8H15M6 5 15 3M6 11 15 13')); });

  // ---- what stands on the snow: from its place alone, so that it is there again when you come back
  const CELL = [330, 290], wood = noise(random(8)), PLACES = [HOME, ...Object.entries(AT).filter(([k]) => k !== 'floe').map(([, o]) => o)];
  function plan(i, j) {
    const r = random(seedOf(i, j, 5)), list = [], add = (q, s = 1, more = {}) => { const x = (i + r()) * CELL[0], y = (j + r()) * CELL[1], sea = y - coast(x); if (sea > -70 && !more.sea || more.sea && sea < 110 || PLACES.some((o) => hypot(x - o.x, (y - o.y) * 1.2) < 340)) return; list.push({ q, x, y, s: s * (0.8 + r() * 0.4), flip: r() < 0.5 && more.turns ? -1 : 1, p: r() * 9, ...more }); };
    const w = wood(i * 0.42 + 9, j * 0.42), y = (j + 0.5) * CELL[1];
    if (y > 1500) { if (r() < 0.6) add(FLOE, 0.35 + r() * 0.35, { sea: true }); return list; }
    if (w > 0.6) for (let k = 0; k < 1 + (w - 0.55) * 9; k++) add(pick(PINE, r()), 1, { tall: true }); else if (r() < 0.2) add(pick(PINE, r()), 0.85, { tall: true });
    if (r() < 0.6) add(pick(DRIFT, r()), 1); if (r() < 0.55) { add(pick(TUFT, r()), 0.8); if (r() < 0.6) add(pick(TUFT, r()), 0.7); } if (r() < 0.12) add(REED, 0.8); if (r() < 0.07) add(pick(WALL, r()), 0.8); if (r() < 0.3) add(pick(STONE, r()), 0.8); if (y > 900 && r() < 0.6 || y < -1100 && r() < 0.35) add(pick(SPIRE, r()), 0.8, { tall: true }); return list;
  }

  const cam = { x: HOME.x - innerWidth / 2, y: HOME.y - innerHeight / 2 }, v = [0, 0], bed = P.RenderTexture.create({ width: innerWidth, height: innerHeight, resolution: 0.5 }), BIRD = 190; // BIRD: a friend's own canvas, as the hero's in main.js
  window.Scene = class {
    constructor() {
      const layer = (sorted) => new P.Container({ sortableChildren: !!sorted }); Object.assign(this, { flats: layer(), tracks: layer(), things: layer(true), over: layer(), shine: layer(), air: layer(), made: new Map(), shown: '', t: 0, times: [], since: 0, coarse: 0, rings: [], specks: [], lamps: [], hero: null, halos: [], used: 0, prints: [], birds: new Map(), tick: 0 });
      this.sky = new P.Sprite(bed); this.tracks.scale.y = FLAT; const r = random(4);
      this.flakes = Array.from({ length: 150 }, (_, i) => { const near = i % 6 === 0, o = mid(near ? PUFF : DOT, near ? 0.3 + r() * 0.35 : 0.22 + r() * 0.35, { alpha: near ? 0.5 : 0.9 }); o.k = [r(), r(), near ? 1.6 : 0.8 + r() * 0.5, 0, 0]; this.air.addChild(o); return o; });
      this.begin(); app.stage.addChild(this.sky, this.flats, this.tracks, this.things, this.over, hour, this.shine, this.air, storm, aurora, this.top); this.resize(); for (const t of all) app.renderer.texture.initSource(t.source);
    }
    get cam() { return cam; }
    get roams() { return true; }
    get area() { return { top: 90, bottom: this.h - 130 }; }
    ring(x, y) { this.rings.push([x + cam.x, y + cam.y, 0]); }
    resize() { this.w = innerWidth; this.h = innerHeight; app.renderer.resize(this.w, this.h, this.coarse ? 1 : sharp()); bed.resize(this.w, this.h, [0.75, 0.5, 0.35][this.coarse]); this.sky.setSize(this.w, this.h); this.shown = ''; }
    pan(dt, x, y, on) { // as in scene.js
      const q = this.quest, pull = (p, lo, hi) => { const u = clamp((p - lo) / (hi - lo)) * 2 - 1, k = clamp((abs(u) - 0.42) / 0.5); return Math.sign(u) * k * k * (3 - 2 * k); }, k = ease(on ? 5 : 9, dt), go = on && !q.still ? [pull(x, 0, this.w) * 700, pull(y, 60, this.h - 130) * 580] : [0, 0];
      v[0] += (go[0] - v[0]) * k; v[1] += (go[1] - v[1]) * k; if (hypot(...v) < 2) v[0] = v[1] = 0;
      if (q.still) { const e = ease(1.8, dt); cam.x += (HOME.x - this.w / 2 - cam.x) * e; cam.y += (HOME.y + 10 - this.h / 2 - cam.y) * e; return false; }
      cam.x = clamp(cam.x + v[0] * dt, -WIDE, WIDE - this.w); cam.y = clamp(cam.y + v[1] * dt, TOP, LOW - this.h); return hypot(...v) > 12;
    }
    load() {
      const pad = 200, [a, b, c, d] = [floor((cam.x - pad) / CELL[0]), floor((cam.y - pad) / CELL[1]), floor((cam.x + this.w + pad) / CELL[0]), floor((cam.y + this.h + 300) / CELL[1])], now = [a, b, c, d].join(); if (now === this.shown) return; this.shown = now; const want = new Set(); for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) want.add(`${i},${j}`);
      for (const [key, list] of this.made) if (!want.has(key)) { for (const [, o] of list) { o.dark?.destroy(); o.destroy(); } this.made.delete(key); }
      for (const key of want) if (!this.made.has(key)) this.made.set(key, plan(...key.split(',').map(Number)).map((s) => { const o = this.stand(s.q, s.s, s); o.scale.x = o.sx *= s.flip; return [s, o]; }));
    }
    stand(q, k, at, { z = 0, dark = ![...DRIFT, ...TUFT, FLOE].includes(q) } = {}) { const o = put(q, k); Object.assign(o, { q, size: k, kind: KIND.get(q), lean: 0, swing: 0, spent: 0 }); o.position.set(at.x, at.y); o.zIndex = at.y + z; this.things.addChild(o); if (dark) { o.dark = new P.Sprite({ texture: cast(q), anchor: { x: 0.5, y: q.foot / q.h }, alpha: 0.62 }); o.dark.setSize(q.w * k, q.h * k); o.dark.scale.y *= -0.62; o.dark.skew.x = 1; o.dark.position.set(at.x, at.y - 3); this.flats.addChild(o.dark); } return o; } // its shadow falls to the right
    halo(x, y, size, color, a) { const o = this.halos[this.used] ||= this.shine.addChild(mid(HALO, 1, { blendMode: 'add' })); this.used++; o.visible = true; o.position.set(x, y); o.setSize(size); o.tint = color; o.alpha = a; }
    lamp(x, y, reach, k) { this.lamps.push([x, y, reach, k]); }
    speck(texture, x, y, size, vx, vy, life, { alpha = 1, grow = 0, spin = 0, tint = 0xffffff, fall = 0 } = {}) { this.specks.push({ o: this.over.addChild(mid(texture, size, { tint, alpha: 0 })), x, y, vx, vy, life, u: 0, alpha, grow, spin, fall }); }
    print(q, x, y, turn, size, alpha) { // one more track; the oldest make room
      const o = this.prints.length < 1100 ? this.tracks.addChild(mid(q, 1)) : this.prints.shift(); o.texture = q.t; o.setSize(q.w * size[0], q.h * size[1]); o.position.set(x, y / FLAT); o.rotation = turn; o.age = 0; o.full = alpha; this.prints.push(o);
    }
    tread(x, y, R, deep) { // press the snow down round a place
      const X = x / TC, Y = y / TC, rx = R / TC, ry = rx * 0.8; for (let j = floor(Y - ry); j <= Y + ry; j++) for (let i = floor(X - rx); i <= X + rx; i++) { const d = hypot((i - X) / rx, (j - Y) / ry); if (d >= 1) continue; const m = mod(j, TH) * TW + mod(i, TW), v = 255 * deep * min(1, (1 - d) * 2.2); if (v > deepness[m]) deepness[m] = v; }
    }
    snowfall(dt, wind) { // it fills up again, faster in the storm; and what the view leaves behind is forgotten
      const X = floor((cam.x + this.w / 2) / TC) - TW / 2, Y = floor((cam.y + this.h / 2) / TC) - TH / 2, [a, b] = this.view || [X, Y], nx = X - a, ny = Y - b; this.view = [X, Y];
      if (abs(nx) >= TW || abs(ny) >= TH) deepness.fill(0); else { for (let k = 0; k < abs(nx); k++) { const i = mod(nx > 0 ? a + TW + k : X + k, TW); for (let j = 0; j < TH; j++) deepness[j * TW + i] = 0; } for (let k = 0; k < abs(ny); k++) { const j = mod(ny > 0 ? b + TH + k : Y + k, TH); deepness.fill(0, j * TW, (j + 1) * TW); } }
      this.fallen = (this.fallen || 0) + dt * (8 + 45 * wind); if (this.fallen >= 2) { const n = floor(this.fallen); this.fallen -= n; for (let m = 0; m < deepness.length; m++) if (deepness[m]) deepness[m] = max(0, deepness[m] - n); } TROD.update();
    }
    trail(s, k) { // what an animal leaves behind: a groove when it slides, footprints when it waddles
      const d = s.mark ? hypot(s.x - s.mark[0], (s.y - s.mark[1]) / FLAT) : 1e9; if (d > 400) { s.mark = [s.x, s.y]; return; } const sliding = s.state === 'run' || s.state === 'spin', gap = sliding ? 11 : 13 * k; if (d < gap || s.y > coast(s.x)) return;
      const a = atan2((s.y - s.mark[1]) / FLAT, s.x - s.mark[0]), ice = hypot((s.x - AT.ice.x) / LAKE[0], (s.y - AT.ice.y) / LAKE[1]) < 0.98, n = min(12, sliding ? floor(d / gap) : 1), [x0, y0] = s.mark;
      for (let i = 1; i <= n; i++) { const u = i / n, x = x0 + (s.x - x0) * u, y = y0 + (s.y - y0) * u; if (sliding) { if (!ice) this.tread(x, y, 19 * k, 0.6); } else if (!ice) { s.foot = -(s.foot || 1); this.print(STEP, x - sin(a) * 7 * k * s.foot, y + cos(a) * 7 * k * s.foot * FLAT, a, [k, k], 0.8); } } s.mark = [s.x, s.y];
    }
    bird(s, coat, dt, seen = true) { // a friend, drawn like the hero but every other frame
      let b = this.birds.get(s); if (!b) { const cv = document.createElement('canvas'); cv.width = cv.height = BIRD * 1.5; const o = new P.Sprite({ texture: P.Texture.from(cv), anchor: { x: 0.5, y: 0.66 } }); o.setSize(BIRD); this.things.addChild(o); this.birds.set(s, b = { cv, o, c: cv.getContext('2d'), n: this.birds.size }); }
      const { cv, o, c } = b, X = s.x - cam.x, Y = s.y - cam.y; o.visible = seen && X > -90 && X < this.w + 90 && Y > -60 && Y < this.h + 120; if (!o.visible) return o; o.position.set(s.x, s.y); o.zIndex = s.y;
      if ((this.tick + b.n) % 2 === 0 || !b.drawn) { b.drawn = true; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.setTransform(1.5, 0, 0, 1.5, BIRD * 0.75, BIRD * 0.99); c.scale(s.scale, s.scale); const p = Pet.lean(s, s.pose); Pet.draw(c, { ...p, yaw: p.yaw + s.yaw }, { coat }); o.texture.source.update(); } return o;
    }
    begin() { // the game and what it is drawn with
      const q = this.quest = new Huddle(HOME, AT), stand = (g, k, x, y, more) => this.stand(g, k, { x, y }, more), flat = (g, k, x, y) => { const o = mid(g, k); o.position.set(x, y); this.flats.addChild(o); return o; }; try { q.restore(JSON.parse(localStorage.getItem('cursor-Penguin')) || []); } catch {} this.saved = q.count; document.getElementById('goal').hidden = false;
      flat(NEST, 0.75, HOME.x, HOME.y); this.egg = stand(EGG[0], 0.62, HOME.x, HOME.y + 8, { dark: false }); stand(WALL[0], 1, HOME.x - 212, HOME.y - 112); stand(GATE, 1, HOME.x - 4, HOME.y - 142); stand(WALL[1], 1, HOME.x + 134, HOME.y - 142); stand(STONE[2], 1, HOME.x + 262, HOME.y - 134); stand(REED, 1, HOME.x + 330, HOME.y - 96); [[-330, -14, 0], [-120, -84, 1], [262, -70, 1], [352, -40, 0]].forEach(([x, y, n]) => stand(TUFT[n], 1, HOME.x + x, HOME.y + y)); // an old wall against the wind
      this.pines = q.trees.map((t, i) => { const o = stand((t.bare ? BARE : PINE)[i % 4], 1.1, t.x, t.y); o.tall = true; return o; });
      this.cave = stand(CAVE, 1, AT.cave.x, AT.cave.y - 6); stand(SPIRE[1], 1, AT.cave.x - 250, AT.cave.y + 30); stand(SPIRE[2], 0.9, AT.cave.x + 252, AT.cave.y + 44); this.pillars = q.pillars.map((p) => stand(PILLAR[p.left], 0.72, p.x, p.y));
      this.tent = stand(TENT[0], 1, AT.camp.x, AT.camp.y); stand(SLED, 1, AT.camp.x - 215, AT.camp.y + 60); stand(FLAG, 1.1, AT.camp.x + 262, AT.camp.y - 60); this.lantern = stand(LANTERN, 1, AT.camp.x + 165, AT.camp.y + 62);
      stand(SNOWMAN, 1, AT.snowman.x, AT.snowman.y); stand(DRIFT[1], 1, AT.snowman.x - 170, AT.snowman.y - 60); stand(SPIRE[0], 0.9, AT.slope.x - 250, AT.slope.y - 120); stand(SPIRE[2], 1, AT.slope.x + 240, AT.slope.y - 150); stand(FLAG, 0.9, AT.slope.x - 235, AT.slope.y + 80); stand(STONE[1], 1, AT.ice.x - 390, AT.ice.y - 60); stand(PINE[2], 1, AT.ice.x + 330, AT.ice.y - 170); stand(PINE[0], 1, AT.ice.x + 400, AT.ice.y - 130);
      this.floe = stand(FLOE, 1, AT.floe.x, coast(AT.floe.x) + 190, { z: -40 }); stand(FLAG, 1, AT.floe.x + 230, coast(AT.floe.x + 230) - 50); this.shade = mid(SHADE, 0.8); this.flats.addChild(this.shade); this.ink = new P.Graphics(); this.top = new P.Container(); this.top.addChild(this.ink);
    }
    draw(t, dt, pet) {
      const { w, h, quest: q } = this; this.tick++; q.update(dt, pet); this.used = 0; this.lamps.length = 0; this.load(); pet.area = this.area;
      for (const list of this.made.values()) for (const [s, o] of list) {
        const X = s.x - cam.x, Y = s.y - cam.y; o.visible = X > -170 && X < w + 170 && Y > -60 && Y < h + 270; if (o.dark) o.dark.visible = o.visible; if (!o.visible) continue; if (s.sea) { o.y = s.y + 4 * sin(t * 0.8 + s.p); o.x = s.x + 14 * sin(t * 0.13 + s.p); o.rotation = 0.03 * sin(t * 0.7 + s.p); }
        if (s.tall) this.thin(o, pet, dt, s.s);
      }
      this.play(t, dt, pet); this.touch(t, dt, pet);

      const cv = document.getElementById('pet'); if (!this.hero) { this.hero = new P.Sprite({ texture: P.Texture.from(cv), anchor: { x: 0.5, y: Pet.at.cursor } }); this.things.addChild(this.hero); pet.x = HOME.x + 90; pet.y = HOME.y + 60; }
      const src = this.hero.texture.source; if (src.pixelWidth !== cv.width) src.resize(cv.width, cv.height, 1); src.update(); this.hero.setSize(240); this.hero.position.set(pet.x, pet.y - q.lift); this.hero.zIndex = pet.y + 0.5; this.shade.visible = q.lift > 0; this.shade.position.set(pet.x + 10, pet.y + 6);
      this.snowfall(dt, q.wind); if (!q.leap) this.trail(pet, 1); if (pet.state === 'run' && pet.speed > 240 && chance() < dt * 40) this.speck(PUFF, pet.x + spread(24), pet.y + 4 + spread(12), 0.35, spread(70) - sin(pet.yaw) * 60, -30 - chance() * 30, 0.7, { alpha: 0.85, grow: 1.6, fall: 90 }); // powder flies
      this.prints = this.prints.filter((o) => { o.age += dt * (1 + 5 * q.wind); if (o.age > 30) { o.destroy(); return false; } o.alpha = o.full * min(1, (30 - o.age) / 14); return true; });
      this.specks = this.specks.filter((s) => { s.u += dt / s.life; if (s.u >= 1) { s.o.destroy(); return false; } s.vy += s.fall * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.o.position.set(s.x, s.y); s.o.scale.set(s.o.sx * (1 + s.grow * s.u), s.o.sy * (1 + s.grow * s.u)); s.o.rotation += s.spin * dt; s.o.alpha = s.alpha * (1 - s.u * s.u) * min(1, s.u * 10); return true; });
      for (let i = this.used; i < this.halos.length; i++) this.halos[i].visible = false;

      const x = cam.x + w / 2, y = cam.y + h / 2, dusk = q.phase === 'free' ? 0 : q.found.length / 7; this.dusk = (this.dusk ?? dusk) + (dusk - (this.dusk ?? dusk)) * ease(0.6, dt); U.uTime = t; U.uView.set([cam.x, cam.y, w, h]); U.uMood.set([this.dusk * 0.85, q.wind, q.dark, q.has('slope') ? 1 : 0]); U.uIce.set([pet.x, pet.y, q.crack, 0]); U.uLamps.fill(0); this.lamps.sort((a, b) => hypot(a[0] - x, a[1] - y) - a[2] - hypot(b[0] - x, b[1] - y) + b[2]).slice(0, LAMPS).forEach((l, i) => U.uLamps.set(l, i * 4)); shared.update();
      storm.visible = q.wind > 0; aurora.visible = q.dark > 0; const calm = 1 - q.wind, many = 0.35 + 0.35 * this.dusk + q.wind; this.flakes.forEach((o, i) => { const k = o.k, W = w + 80, H = h + 80, s = k[2]; k[3] += (16 + 900 * q.wind) * s * dt; k[4] += (44 + 210 * q.wind) * s * dt; o.position.set(mod(k[0] * W + k[3] + calm * 16 * sin(t * 0.7 + i) - cam.x * s, W) - 40, mod(k[1] * H + k[4] - cam.y * s, H) - 40); o.visible = i / 150 < many * (1 - 0.6 * q.dark); });
      for (const o of [this.flats, this.tracks, this.things, this.over, this.shine, this.top]) o.position.set(-cam.x, -cam.y); app.renderer.render({ container: ground, target: bed, clear: true }); app.render(); this.watch();
    }
    touch(t, dt, pet) { // trees and plants give way to whoever brushes past them and to the pointer, and swing back
      const { quest: q, w, h } = this, e = min(dt, 1 / 30), X = pet.px + cam.x, Y = pet.py + cam.y, vx = dt && this.was ? clamp((pet.px - this.was) / dt, -1500, 1500) || 0 : 0, near = [pet, ...q.friends.filter((f) => f.state !== 'lost').map((f) => f.bird), ...(q.chick ? [q.chick] : [])]; this.was = pet.px;
      for (const o of this.things.children) {
        if (!o.kind) continue; const pine = o.kind === 'pine', x = o.x - cam.x, y = o.y - cam.y; if (x < -170 || x > w + 170 || y < -60 || y > h + 270) { if (o.spent && t > o.spent) { o.spent = 0; o.texture = o.q.t; } continue; } // snow and berries come back only while nobody looks
        const R = (pine ? 40 : 46) * o.size; let to = 0, hit = false; for (const s of near) { const dx = o.x - s.x, d = hypot(dx, (o.y - s.y) * 1.5); if (d > R) continue; hit = true; const away = dx < 0 ? -1 : 1; if (!pine) to = away * 0.95 * (1 - d / R) ** 0.6; else if (!o.hit && (s.speed || 0) > 60) { o.swing += away * 1.1; this.shower(o, 7); } } o.hit = hit;
        if (abs(vx) > 150 && abs(X - o.x) < o.q.w * o.size * 0.4 && Y < o.y && Y > o.y - o.q.foot * o.size) { o.swing += vx / 1500 * e * (pine ? 5 : 50); if (pine && chance() < e * 9) this.shower(o, 1); }
        o.swing += ((to - o.lean) * (pine ? 170 : 95) - o.swing * (pine ? 3.2 : 4.5)) * e; o.lean = clamp(o.lean + o.swing * e, -1.1, 1.1);
        const air = (pine ? 1 : 2.2) * ((0.012 + 0.05 * q.wind) * sin(t * (1 + 3 * q.wind) + o.x) - 0.05 * q.wind); o.skew.x = (this.pines.includes(o) ? o.skew.x : air) - o.lean; // those of the quest move by its rules as well
      }
    }
    shower(o, n) { if (!o.spent) for (let i = 0; i < n; i++) { const u = chance(); this.speck(chance() < 0.5 ? PUFF : DOT, o.x + spread(150 * u * o.size), o.y - (225 - 170 * u) * o.size, 0.25 + chance() * 0.4, spread(30), 10, 1, { fall: 260, grow: 0.4 }); } } // snow off the boughs
    knock(b, t) { // a stomp shakes all that is near, and bares a pine; a peck picks berries
      const far = (o) => hypot(o.x - b.x, (o.y - b.y) * 1.3), list = this.things.children.filter((o) => o.kind && far(o) < (b.kind === 'peck' ? 70 : 190)).sort((x, y) => far(x) - far(y));
      if (b.kind === 'peck') { const o = list.find((o) => o.q === TUFT[2] && !o.spent); if (list[0]?.kind === 'plant') list[0].swing += 4; if (!o) return; o.spent = t + 40; o.texture = EATEN.t; o.swing += 5; this.speck(HEART, b.x, b.y - 70, 0.7, 0, -40, 1.4); for (let i = 0; i < 9; i++) this.speck(DOT, o.x + spread(34), o.y - 18 - chance() * 26, 0.5, spread(130), -60 - chance() * 70, 0.8, { fall: 480, tint: 0xd8343a }); return; }
      for (const o of list) { o.swing += (o.x < b.x ? -1 : 1) * (1 - far(o) / 190) * (o.kind === 'pine' ? 2 : 8); if (o.kind !== 'pine' || o.spent || far(o) > 120 || this.pines.includes(o)) continue; this.shower(o, 34); o.spent = t + 40; o.texture = BARE[PINE.indexOf(o.q)].t; }
    }
    thin(o, pet, dt, k = 1) { const hides = abs(o.x - pet.x) < 62 * k && pet.y < o.y && pet.y > o.y - 215 * k; o.alpha += ((hides ? 0.35 : 1) - o.alpha) * ease(7, dt); } // never lose sight of the penguin
    play(t, dt, pet) {
      const { quest: q, w, h, ink } = this, has = (k) => q.has(k), show = (id, text) => { const e = document.getElementById(id); if (e.textContent !== text) e.textContent = text; return e; };
      show('goal', q.says).classList.toggle('seen', !q.says); const to = q.guide(cam, w, h), e = document.getElementById('guide'); e.hidden = !to; if (to) { show('guide-text', to.text); e.style.transform = `translate(${to.x}px, ${to.y}px) translate(-50%, -50%)`; e.lastElementChild.style.rotate = `${to.angle}rad`; }
      if (q.count !== this.saved) { this.saved = q.count; try { if (q.count < q.total) localStorage.setItem('cursor-Penguin', JSON.stringify(q.names)); else localStorage.removeItem('cursor-Penguin'); } catch {} }
      for (const b of q.bursts.splice(0)) {
        const some = (n, f) => { for (let i = 0; i < n; i++) f(i / n * TAU, 0.4 + 0.6 * chance()); };
        if (b.kind === 'snow' || b.kind === 'peck') this.knock(b, t); if (b.kind === 'snow') this.tread(b.x, b.y + 4, 62, 1); if (b.kind === 'ice') this.tread(b.x, b.y, 34, 0.8); if (b.kind === 'snow') some(14, (a, k) => this.speck(PUFF, b.x + 20 * cos(a), b.y + 12 * sin(a), 0.4, 120 * k * cos(a), 70 * k * sin(a) - 50, 0.8, { grow: 1.2, fall: 150 })); if (b.kind === 'fall') some(30, () => this.speck(chance() < 0.5 ? PUFF : DOT, b.x + spread(110), b.y - 40 - chance() * 170, 0.5 + chance() * 0.5, spread(40), 20, 1, { fall: 330, grow: 0.5 }));
        if (b.kind === 'ice') some(14, (a, k) => this.speck(SHARD, b.x, b.y - 40, 0.5 + 0.6 * k, 190 * k * cos(a), 130 * k * sin(a) - 130, 0.9, { fall: 620, spin: 9 * cos(a) })); if (b.kind === 'splash') some(24, (a, k) => this.speck(chance() < 0.3 ? PUFF : DROP, b.x + 26 * cos(a), b.y + 10 * sin(a), 0.8 + 0.5 * k, 130 * k * cos(a), -210 * k + 40 * sin(a), 1, { fall: 480, alpha: 0.95 }));
        if (b.kind === 'joy') { some(12, (a, k) => this.speck(HEART, b.x, b.y - 34, 0.6 + 0.4 * k, 110 * k * cos(a), 80 * k * sin(a) - 60, 1.5, { spin: cos(a) })); some(18, (a, k) => this.speck(PUFF, b.x, b.y - 10, 0.4, 170 * k * cos(a), 110 * k * sin(a), 0.9, { grow: 0.8 })); }
      }
      // the egg and those who keep it warm
      const n = q.friends.filter((f) => f.state === 'home').length, egg = this.egg; egg.visible = q.phase !== 'free'; egg.texture = EGG[q.hatch ? min(3, 1 + floor(q.hatch * 3)) : 0].t; egg.rotation = q.phase === 'hatch' ? (q.hatch ? 0.16 : 0.09) * sin(t * 17) * (sin(t * 2.6) > (q.hatch ? -0.6 : 0.35) ? 1 : 0) : 0;
      const warm = q.phase === 'storm' ? q.heat : 1; this.lamp(HOME.x, HOME.y, (170 + 32 * n) * (0.55 + 0.45 * warm) + (q.phase === 'free' ? 60 : 0), (0.30 + 0.07 * n) * (0.3 + 0.7 * warm)); if (egg.visible) this.halo(HOME.x, HOME.y - 14, 120 + 8 * sin(t * 2), 0xffb866, (0.12 + 0.25 * max(q.dark, q.wind)) * warm);
      for (const f of q.friends) { const s = f.bird, seen = f.state !== 'lost' || !['pines', 'camp'].includes(f.kind); this.bird(s, f.coat, dt, seen); if (f.state !== 'lost' && seen) this.trail(s, 0.8); } if (q.chick) { this.bird(q.chick, 'chick', dt); this.trail(q.chick, 0.5); this.lamp(q.chick.x, q.chick.y, 210, 0.6); }
      // pines, cave, camp, floe
      this.pines.forEach((o, i) => { const s = q.trees[i]; o.texture = (s.bare ? BARE : PINE)[i % 4].t; o.skew.x = 0.012 * sin(t + i) + 0.09 * s.shake * sin(t * 34) + (i === 2 && !has('pines') && sin(t * 1.9) > 0.55 ? 0.022 * sin(t * 42) : 0); this.thin(o, pet, dt, 1.1); if (i === 2 && !has('pines') && q.here === 'pines' && chance() < dt * 3) this.speck(DOT, o.x + spread(80), o.y - 60 - chance() * 120, 0.5, 0, 30, 1, { fall: 100 }); });
      this.pillars.forEach((o, i) => { o.texture = PILLAR[q.pillars[i].left].t; o.dark.visible = q.pillars[i].left > 0; if (!q.pillars[i].left) o.zIndex = o.y - 60; });
      const lit = q.calls > 0 || has('camp'); this.tent.texture = TENT[lit ? 1 : 0].t; if (lit) { this.lamp(AT.camp.x, AT.camp.y + 20, 260, 0.75); this.halo(AT.camp.x, AT.camp.y - 40, 170, 0xffc36a, 0.35); } this.lamp(this.lantern.x + 12, this.lantern.y - 10, 210, 0.6); this.halo(this.lantern.x + 12, this.lantern.y - 60, 80, 0xffc36a, 0.4 + 0.05 * sin(t * 7)); if (!has('camp') && q.here === 'camp' && chance() < dt * 1.5) this.speck(ZED, AT.camp.x - 42, AT.camp.y - 62, 0.7, 16 + spread(10), -34, 2.2, { grow: 0.7 });
      this.floe.y = coast(AT.floe.x) + 5 + 62 * q.drift + 3 * sin(t * 1.1); this.floe.zIndex = this.floe.y - 60;

      ink.clear(); if (q.phase === 'storm') { const k = q.heat, X = HOME.x, Y = HOME.y - 118; ink.roundRect(X - 82, Y - 9, 164, 18, 9).fill({ color: 0x26324f, alpha: 0.85 }); if (k > 0.04) ink.roundRect(X - 78, Y - 5, 156 * k, 10, 5).fill(k < 0.25 ? 0x6fb4ff : k < 0.55 ? 0xffc45a : 0xff8a4a); }
      this.rings = this.rings.filter((r) => { r[2] += dt / 0.5; if (r[2] >= 1) return false; ink.ellipse(r[0], r[1], 8 + 30 * r[2], 6 + 22 * r[2]).stroke({ color: 0x5b86cc, width: 3 * (1 - r[2]), alpha: 0.8 * (1 - r[2]) }); return true; });
    }
    watch() { // too slow, by the middle one of many frames: less sharp
      const now = performance.now(), real = (now - (this.last || now)) / 1000; this.last = now; if (++this.t === 4) { this.open = true; document.getElementById('cover').classList.add('gone'); } if (this.t < 5) return; this.times.push(real); this.since += real; if (this.since < 2 || this.times.length < 3) return;
      const mid = this.times.sort((a, b) => a - b)[this.times.length >> 1]; document.getElementById('fps').textContent = `${Math.round(1 / mid)} fps`; this.times = []; this.since = 0; if (mid > 1 / 42 && this.coarse < 2) { this.coarse++; this.resize(); }
    }
  };
  document.addEventListener('visibilitychange', () => { if (typeof scene !== 'undefined') Object.assign(scene, { t: 5, times: [], since: 0, last: 0 }); });
  const main = document.createElement('script'); main.src = '../main.js'; document.body.append(main);
})();
