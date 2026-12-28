/* The koi's Play view: the whole screen is water, and the water holds the sky. Its two signs: where the fish swims the sky breaks into zigzags and thin drawn lines, and heals behind it; and a slanting beam of light comes from where the next trial is.
   The sky in the water goes with the way made: dawn, rain, gold, dusk, and night for the dragon. What stands in the water is seen twice, the second time upside down and torn.
   Back to front: the water (drawn at less than full size), reflections, the shoal, what floats and the koi, rings, what stands, light, paper. The land comes from worlds.js, the rules from climb.js. */
(async () => {
  'use strict';
  const P = PIXI, { sin, cos, min, max, floor, hypot, abs, exp, atan2, PI } = Math, TAU = PI * 2, { sprite, glow, oval, shape, random, seedOf } = Scene.parts;
  const { area, program, map, cam, v, vec4, f32, quad, COMMON, PLACE, clamp, mod, ease, sharp } = Stage;
  const { app, art, box } = await Stage.open({ background: '#6fb0cf', art: ['pond-art.js', () => PondArt] });
  const land = Lands.Koi(), { tex, send } = Stage.pictures(), pic = (w, h, paint) => tex(sprite(w, h, paint).cv), put = (texture, w, h, more = {}) => new P.Sprite({ texture, anchor: 0.5, width: w, height: h, ...more });
  const SHEET = P.Texture.from(art), ART = {}; SHEET.source.autoGenerateMipmaps = true; for (const k in box) ART[k] = new P.Texture({ source: SHEET.source, frame: new P.Rectangle(...box[k]) });
  const WASH = (() => { const cv = document.createElement('canvas'), n = cv.width = cv.height = 220, c = cv.getContext('2d'), d = c.createImageData(n, n), r = random(21); for (let i = 0; i < n * n; i++) { const v = r(), dark = v < 0.5; d.data.set(dark ? [52, 44, 96, 60 * r() * r()] : [255, 250, 236, 84 * r() * r()], i * 4); } c.putImageData(d, 0, 0); return cv; })(); // pigment settled in the paper: laid over the animals
  const FILMS = ['red', 'kohaku'].map((coat) => Array.from({ length: 20 }, (_, i) => pic(210, 150, (c) => { c.translate(105, 66); const p = Koi.clips.walk.pose(i / 20); Koi.draw(c, { ...p, yaw: p.yaw + PI / 2 }, { coat, edge: false, wash: WASH }); })));

  // ---- the sky's colours: light, shallow, deep, blush; how strong the sun, the rain, the stars
  const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255), sky = (a, b, c, d, sun, rain, stars) => [...hex(a), sun, ...hex(b), rain, ...hex(c), stars, ...hex(d), 0];
  const DAWN = sky('#f1efe6', '#6fb0cf', '#4a72b0', '#b58bb5', 0, 0, 0), RAIN = sky('#d9e2e6', '#749db8', '#3f5f93', '#8a8db3', 0, 1, 0), GOLD = sky('#fff0cc', '#74b4cf', '#4a78b4', '#f7b391', 1, 0, 0), DUSK = sky('#ffd3ad', '#8f94cc', '#46549a', '#ee8f86', 0.8, 0, 0.25), NIGHT = sky('#a9bfe6', '#3c5798', '#16224f', '#5f4d90', 0, 0, 1);
  const SKIES = [DAWN, DAWN, RAIN, RAIN, GOLD, GOLD, GOLD, DUSK]; // by the number of scales

  // ---- the shaders
  const shared = new P.UniformGroup({ uView: vec4(), uTime: f32(), uSky: vec4(4), uBeam: vec4(), uRush: vec4(), uCoves: vec4(3), uIsles: vec4(8) }), U = shared.uniforms; // uBeam: side, strength; uRush: where the rapids are, how strong now
  const [CELL, WW, WH] = [10, 384, 256], torn = new Float32Array(WW * WH), wakes = new Uint8Array(WW * WH), WAKE = map(wakes, WW, WH, 'r8unorm', 'linear', 'repeat'); // for each 10 px of water, how broken it is. shortcut: it repeats after 3840 px, make WW larger for wider windows
  const NOISE = `${COMMON} uniform vec4 uBeam, uRush, uSky[4]; uniform sampler2D uWake;
    float zig(float v) { return abs(fract(v) * 2.0 - 1.0) * 2.0 - 1.0; }
    float broken(vec2 p) { return texture(uWake, p / vec2(${WW * CELL}.0, ${WH * CELL}.0)).r; }`;
  const mesh = (size, more, body) => new P.Shader({ glProgram: program(`in vec2 aAt; out vec2 vAt; uniform vec4 uView; ${PLACE} void main() { vAt = aAt; gl_Position = place(aAt * ${size}); }`,
    `in vec2 vAt; out vec4 color; ${NOISE} ${more} void main() { ${body} }`), resources: { shared, uWake: WAKE } });
  const water = new P.Mesh({ geometry: quad, shader: mesh('uView.zw', land.wet, `
    vec2 p = uView.xy + vAt * uView.zw, s = p - uView.xy * 0.86, D = vec2(0.788, 0.616); float t = uTime, torn = broken(p); vec2 shore = wet(p); // s: the sky is far away, so it stays while you swim
    float gust = noise(p / vec2(210.0, 120.0) + vec2(-t * 0.10, t * 0.03)), saw = zig(p.y / 27.0 + 0.7 * noise(vec2(p.x / 240.0 - t * 0.12, p.y / 130.0))); s.x += saw * (4.0 + 11.0 * gust * gust + 30.0 * torn);
    float a = dot(s, D), b = dot(s, vec2(-D.y, D.x)); // along the smear of the brush, and across
    float wide = noise(vec2(a / 760.0 + 3.0, b / 260.0 - t * 0.012)), fine = noise(vec2(a / 420.0, b / 38.0 + 9.0)), hair = noise(vec2(a / 260.0 - t * 0.02, b / 7.0));
    float k = 0.47 + 0.95 * (wide - 0.5) + 0.42 * (fine - 0.5) + 0.13 * (hair - 0.5) + 0.34 * (vAt.x - vAt.y) + 0.05 * sin(t * 0.13);
    vec3 c = mix(uSky[2].rgb, uSky[1].rgb, smoothstep(0.10, 0.44, k)); c = mix(c, uSky[0].rgb, smoothstep(0.46, 0.80, k)); c = mix(c, uSky[3].rgb, (0.62 + 0.30 * uSky[0].a) * smoothstep(0.50, 0.76, noise(vec2(a / 520.0 + 30.0, b / 230.0 + 4.0)) + 0.16 * (fine - 0.5)));
    vec2 o = vec2((vAt.x - 0.70) * uView.z, (vAt.y - 0.40) * uView.w); o.x += saw * (4.0 + 0.10 * abs(o.y) + 34.0 * torn); float disc = length(o * vec2(1.0, 0.92)), lit = max(uSky[0].a, uSky[2].a); // the sun, later the moon
    c = mix(c, mix(vec3(1.0, 0.86, 0.60), vec3(0.88, 0.92, 1.0), uSky[2].a), lit * (0.34 * smoothstep(330.0, 40.0, disc) + 0.80 * smoothstep(54.0, 49.0, disc + 5.0 * (hair - 0.5))));
    if (uSky[2].a > 0.02) { vec2 g = (s + vec2(4000.0)) / 46.0, i = floor(g), q = fract(g) - 0.2 - 0.6 * vec2(hash(i), hash(i + 7.0)); float h = hash(i + 31.0); c += uSky[2].a * step(0.55, h) * smoothstep(0.055 * h + 0.02, 0.0, length(q)) * (0.6 + 0.4 * sin(t * 2.0 + h * 40.0)); }
    float x = p.x + saw * (6.0 + 0.10 * shore.y + 20.0 * torn), crown = 26.0 + 120.0 * noise(vec2(x / 190.0, 3.0)) * noise(vec2(x / 610.0, 8.0)) + 34.0 * abs(zig(x / 47.0)) * noise(vec2(x / 90.0, 5.0)); // the wood on the far bank, only here to be seen
    c = mix(c, mix(uSky[2].rgb, uSky[3].rgb, 0.25) * vec3(0.72, 0.74, 0.82), step(0.0, shore.x) * smoothstep(crown, crown - 9.0, shore.y) * (0.46 - 0.0016 * shore.y) * (0.85 + 0.15 * saw));
    vec2 r = vec2(uBeam.x > 0.0 ? uView.z * (1.0 - vAt.x) : uView.z * vAt.x, uView.w * vAt.y) - vec2(-40.0, uView.w * 0.10), e = normalize(vec2(uView.z * 0.72, uView.w * 0.78)); float along = dot(r, e) / (0.78 * length(uView.zw)), across = dot(r, vec2(-e.y, e.x)) + 12.0 * torn * saw, thick = 25.0 * smoothstep(-0.02, 0.24, along) * pow(max(0.0, 1.0 - along), 1.3) + 0.6;
    float beam = smoothstep(thick, thick * 0.35, abs(across)) * step(along, 1.0) + 0.45 * smoothstep(2.4, 0.6, abs(across - 74.0 + 30.0 * along)) * smoothstep(0.75, 0.2, along) + 0.16 * smoothstep(130.0, 0.0, abs(across)) * smoothstep(1.0, 0.3, along); c = mix(c, vec3(0.965, 0.985, 0.915), clamp(beam, 0.0, 1.0) * uBeam.y);
    float run = noise(vec2((p.x - t * 85.0) / 150.0, p.y / 6.0 + 3.0 * gust)); c = mix(c, uSky[0].rgb, 0.42 * smoothstep(0.83, 0.90, run)); // the current
    float rush = smoothstep(430.0, 170.0, abs(p.x - uRush.x)); if (rush > 0.0) { float foam = noise(vec2((p.x - t * 430.0) / 120.0, p.y / 8.0 + 2.0 * noise(vec2((p.x - t * 300.0) / 90.0, p.y / 40.0)))) * 0.7 + 0.3 * noise(vec2((p.x - t * 520.0) / 40.0, p.y / 3.5)); c = mix(c, mix(uSky[0].rgb, vec3(1.0), 0.4), 0.85 * rush * smoothstep(0.74 - 0.24 * uRush.y, 0.84 - 0.18 * uRush.y, foam)); }
    c = mix(c, uSky[0].rgb, 0.30 * smoothstep(0.10, 0.75, torn) * smoothstep(0.35, 0.9, saw)); // light on the broken water, in even strokes
    float d = shore.x + 7.0 * (noise(p / 31.0) - 0.5) + 3.0 * (noise(p / 6.0) - 0.5); float pool = noise(p / vec2(210.0, 84.0) + 21.0); d = max(d, min((pool - 0.66) * 210.0, -d - 34.0)); vec3 paper = mix(vec3(0.955, 0.94, 0.89), uSky[0].rgb, 0.45); float moss = noise(p / vec2(250.0, 110.0) + 3.0) + 0.22 * (noise(p / vec2(34.0, 15.0)) - 0.5), wash = smoothstep(0.40, 0.50, moss) * (0.72 + 0.28 * smoothstep(0.50, 0.42, moss)); paper = mix(paper, vec3(0.90, 0.80, 0.60), 0.55 * smoothstep(0.46, 0.60, noise(p / vec2(310.0, 90.0) + 40.0))); paper = mix(paper, vec3(0.64, 0.73, 0.54), wash * smoothstep(-6.0, -26.0, d)); float blade = noise(vec2((p.x + 0.25 * p.y) / 2.6, p.y / 13.0)); paper = mix(paper, vec3(0.36, 0.50, 0.42), 0.42 * wash * smoothstep(0.66, 0.80, blade) * smoothstep(-10.0, -30.0, d) * smoothstep(0.35, 0.60, noise(p / vec2(70.0, 34.0) + 5.0))); paper *= mix(vec3(1.0), vec3(0.42, 0.47, 0.70), uSky[2].a); paper = mix(paper, uSky[1].rgb, 0.20 * noise(p / vec2(170.0, 60.0)) + 0.10 * smoothstep(-70.0, -4.0, d)); paper = mix(paper, uSky[3].rgb, 0.16 * smoothstep(0.5, 0.8, noise(p / vec2(260.0, 90.0) + 7.0))); // the shoals: bare paper, a wash dried at its edge
    c = mix(c, uSky[1].rgb, 0.35 * smoothstep(46.0, 0.0, d)); c *= 1.0 - 0.30 * smoothstep(9.0, 0.0, d); c = mix(paper, c, smoothstep(-1.2, 1.2, d));
    float line = smoothstep(1.5, 0.4, abs(d + 15.0 + 5.0 * noise(p / 60.0))) + 0.6 * smoothstep(1.4, 0.4, abs(d + 32.0 + 16.0 * noise(p / 80.0))) + 0.7 * smoothstep(1.6, 0.4, abs(d - 15.0 - 5.0 * sin(t * 0.8 + p.x / 90.0))); c = mix(c, d < 0.0 ? uSky[2].rgb : vec3(0.92, 0.98, 0.95), clamp(line, 0.0, 1.0) * (d < 0.0 ? 0.34 : 0.6) * smoothstep(0.30, 0.55, noise(p / 45.0 + 11.0)));
    color = vec4(c * (0.975 + 0.05 * hash(floor(p))), 1.0);`) });
  // what stands in the water, seen in it: upside down, torn into zigzags the further from its foot
  const mirror = new P.Shader({ glProgram: program(
    `in vec2 aAt; in vec2 aPic; in vec4 aBox; out vec2 vPic, vAt; out vec4 vBox; uniform mat3 uProjectionMatrix, uWorldTransformMatrix, uTransformMatrix; uniform vec4 uView; void main() { vPic = aPic; vBox = aBox; vec2 q = (uWorldTransformMatrix * uTransformMatrix * vec3(aAt, 1.0)).xy; vAt = q + uView.xy; gl_Position = vec4((uProjectionMatrix * vec3(q, 1.0)).xy, 0.0, 1.0); }`,
    `in vec2 vPic, vAt; in vec4 vBox; out vec4 color; uniform sampler2D uArt; ${NOISE} void main() { float v = vPic.y, saw = zig(vAt.y / 15.0 + 1.4 * noise(vec2(vAt.x / 80.0, vAt.y / 30.0 - uTime * 0.5))), u = vPic.x + saw * (0.012 + 0.075 * v + 0.5 * broken(vAt)); if (u < 0.0 || u > 1.0) discard;
      vec4 c = texture(uArt, vBox.xy + vBox.zw * vec2(u, 1.0 - v)); c.rgb = mix(c.rgb, uSky[2].rgb * c.a, 0.42); color = c * 0.62 * (1.0 - v) * (0.55 + 0.45 * smoothstep(0.36, 0.56, noise(vec2(vAt.x / 90.0, vAt.y / 5.0 - uTime * 0.7)))); }`), resources: { shared, uWake: WAKE, uArt: SHEET.source } });
  const seen = (k, w, h, flip) => { const [x, y, W, H] = box[k], { width: A, height: B } = SHEET.source, one = [x / A, y / B, W / A, H / B], a = flip ? 1 : 0; return new P.Mesh({ geometry: new P.Geometry({ attributes: { aAt: { buffer: new Float32Array([-w / 2, 0, w / 2, 0, w / 2, h, -w / 2, h]), format: 'float32x2' }, aPic: { buffer: new Float32Array([a, 0, 1 - a, 0, 1 - a, 1, a, 1]), format: 'float32x2' }, aBox: { buffer: new Float32Array([...one, ...one, ...one, ...one]), format: 'float32x4' } }, indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]) }), shader: mirror }); };
  const FALL = { w: 98, h: 318 }, pour = mesh(`vec2(${FALL.w}.0, ${FALL.h}.0)`, '', `float x = vAt.x * ${FALL.w}.0, y = vAt.y * ${FALL.h}.0, n = noise(vec2(x / 6.0 + 1.5 * noise(vec2(x / 14.0, y / 70.0)), y / 78.0 - uTime * 3.4)), m = noise(vec2(x / 3.0, y / 30.0 - uTime * 5.2)), a = smoothstep(0.0, 0.16, vAt.x) * smoothstep(1.0, 0.84, vAt.x) * smoothstep(0.0, 0.05, vAt.y); vec3 c = mix(vec3(0.52, 0.72, 0.86), vec3(0.97, 0.985, 0.96), smoothstep(0.30, 0.62, n)); a *= 0.35 + 0.55 * max(smoothstep(0.5, 0.7, n), smoothstep(0.6, 0.8, m)); color = vec4(mix(c, uSky[1].rgb, 0.18 + 0.3 * uSky[2].a), 1.0) * a;`);

  // ---- small pictures of our own
  const PUFF = pic(64, 64, (c) => glow(c, 32, 32, 32, 32, '248,252,246', 0.95)), GLOW = pic(128, 128, (c) => glow(c, 64, 64, 64, 64, '255,176,92', 0.8)), CRUMB = pic(22, 20, (c) => { oval(c, 11, 11, 9.5, 8, '#8a5a34'); oval(c, 10.5, 10, 8.2, 6.7, '#f6dba6'); });
  const SCALE_ = pic(40, 40, (c) => { glow(c, 20, 20, 20, 20, '255,232,150', 0.9); shape(c, 'M12 15Q20 9 28 15 29 26 20 31 11 26 12 15Z', '#e8b84a', '#9c6514', 1.4); shape(c, 'M15 16Q20 12 24 15L18 26Q14 22 15 16Z', '#fff0b8'); });
  const GRAIN = (() => { const cv = document.createElement('canvas'), n = cv.width = cv.height = 256, c = cv.getContext('2d'), d = c.createImageData(n, n), r = random(12); for (let i = 0; i < n * n; i++) { const v = 255 - 26 * r() * r() - (r() < 0.02 ? 16 : 0); d.data.set([v, v, v - 2, 255], i * 4); } c.putImageData(d, 0, 0); return new P.TilingSprite({ texture: P.Texture.from(cv), width: 1, height: 1, blendMode: 'multiply' }); })();

  const SAVED = 'cursor-Koi', STEP = 640, bed = P.RenderTexture.create({ width: innerWidth, height: innerHeight, resolution: 1 });
  window.Scene = class extends Stage.Play {
    constructor() {
      super();
      const layer = (sorted) => new P.Container({ sortableChildren: !!sorted }), r = random(3); Object.assign(this, { made: new Map(), rings: [], marks: [], stirred: 0, eased: null, mirrors: layer(), under: layer(), water: layer(true), stand: layer(true), high: layer(), light: layer(), waves: new P.Graphics(), ink: new P.Graphics(), hero: null });
      this.sky = new P.Sprite(bed); this.shoal = Array.from({ length: 14 }, (_, i) => ({ u: i * 0.618 % 1, v: 0.1 + 0.8 * ((i + 0.5) / 14), s: 0.66 + r() * 0.2, p: r() * 20, pace: 0.8 + r() * 0.4, off: 0, o: this.fish(i % 4 === 2 ? 1 : 0) })); for (const f of this.shoal) this.under.addChild(f.o);
      this.adrift = Array.from({ length: 11 }, (_, i) => { const w = 20 + r() * 14, o = this.water.addChild(put(ART.leaf, w, w * 0.8, { zIndex: 12 })); return { u: r(), v: 0.08 + 0.84 * r(), p: r() * 20, o }; });
      this.lights = Array.from({ length: 9 }, (_, i) => { const o = this.water.addChild(new P.Sprite({ texture: ART.lantern, anchor: { x: 0.5, y: 0.92 }, width: 30, height: 62, zIndex: 13, visible: false })); return { u: (i + r() * 0.6) / 9, v: 0.12 + 0.76 * mod(i * 0.618, 1), p: r() * 20, o }; });
      this.begin(); app.stage.addChild(this.sky, this.mirrors, this.under, this.water, this.waves, this.stand, this.light, this.high, GRAIN); this.resize(); app.renderer.texture.initSource(SHEET.source); send();
    }
    get area() { return this.quest.phase === 'dragon' ? { top: 60, bottom: this.h - 60 } : land.area(cam, this.h, typeof pet === 'undefined' ? { x: cam.x + this.w / 2 } : pet); }
    ring(x, y) { this.ripple(x + cam.x, y + cam.y, 46); this.tear(x + cam.x, y + cam.y, 46, 0.7); }
    ripple(x, y, size) { if (land.inside(x, y) > 0) { this.rings.push([x, y, 0, size, Math.random() * 9]); if (this.rings.length > 34) this.rings.shift(); } }
    resize() { super.resize(); bed.resize(this.w, this.h, [1, 0.65, 0.45][this.coarse]); this.sky.setSize(this.w, this.h); GRAIN.setSize(this.w, this.h); }
    pan(dt, x, y, on) {
      this.steer(dt, x, y, on); cam.x += v[0] * dt; cam.y += v[1] * dt; land.bound(cam, this.w, this.h, dt); return hypot(...v) > 12;
    }

    // ---- what lies along the stream
    add(list, k, w, x, y, { flip, to = 'stand', z = y, sway = 0, sink = 0, seen: twin = true, ...more } = {}) { // y: where it touches the water; sink: how much of the picture is below that
      const h = w * box[k][3] / box[k][2], o = new P.Sprite({ texture: ART[k], anchor: { x: 0.5, y: 1 }, x, y: y + sink, width: w, height: h, zIndex: z }); if (flip) o.scale.x *= -1; Object.assign(o, { sway, w, h, foot: y, at: x * 0.37 }, more); this[to].addChild(o); list.push(o);
      if (twin) { const m = seen(k, w, h * 0.86, flip); m.position.set(x, y - sink * 0.6); this.mirrors.addChild(m); list.push(m); } return o;
    }
    pad(list, x, y, s, n) { this.add(list, `pad${n % 3}`, 100 * s, x, y + 32 * s, { to: 'water', z: 10, seen: false, pad: s, flip: n % 2, mid: y }); }
    lantern(list, x, y, w = 34) { const o = this.add(list, 'lantern', w, x, y); o.lamp = [x, y - o.h * 0.48, w * 5]; }
    column(i) { // the banks between the landmarks
      const list = [], r = random(seedOf(i, 1, 61)), X = i * STEP, { top_, low_ } = land, near = land.marksIn(X, 0, X + STEP, 0, 520), clear = (x, d) => near.every((m) => abs(m.x - x) > d), any = () => X + r() * STEP;
      for (let k = 0; k < 7; k++) { const x = any(), up = r() < 0.5, w = 62 + r() * 44, f = r() < 0.5, d = r() * 14; if (near.every((m) => m.kind !== 'falls' || !up || abs(m.x - x) > 330)) this.add(list, 'reeds', w, x, up ? top_(x) + 4 + d : low_(x) + 26 - d, { flip: f, sway: 0.05, sink: 3 }); }
      for (const up of [true, false]) for (let k = 0; k < 5; k++) { // further from the water: thickets, mossy mounds, heaps of stones
        const x = X + (k + 0.15 + 0.7 * r()) * STEP / 5, d = 46 + r() * 175, what = r(), at = (dx, dy) => [x + dx, (up ? top_(x + dx) - d : low_(x + dx) + 30 + d) + dy], go = (k, w, dx, dy, more) => this.add(list, k, w, ...at(dx, dy), { flip: r() < 0.5, seen: false, ...more }); if (near.some((m) => abs(m.x - x) < (up && m.kind === 'falls' ? 440 : !up && m.kind === 'landing' ? 230 : 0))) continue;
        if (what < 0.42) for (let i = 0; i < 3 + r() * 2; i++) go('reeds', 54 + r() * 48, (i - 1.5) * 34 + r() * 14, r() * 26 - 10, { sway: 0.05 });
        else if (what < 0.76) { const w = 130 + r() * 110; go('islet', w, 0, 0); if (r() < 0.6) go('reeds', w * 0.36, w * (r() - 0.5) * 0.5, -w * 0.12, { sway: 0.05 }); if (r() < 0.5) go(`rock${floor(r() * 3)}`, 46 + r() * 30, w * 0.56, 8); }
        else { const w = 80 + r() * 60; go(`rock${floor(r() * 2)}`, w, 0, 0); go('rock2', w * 0.55, w * 0.62, 9); if (r() < 0.6) go('reeds', 62, -w * 0.5, 3, { sway: 0.05 }); }
      }
      for (let k = 0; k < 3; k++) { const x = any(), up = r() < 0.5, n = floor(r() * 3), w = [120, 100, 76][n] * (0.7 + r() * 0.5); if (clear(x, 360)) this.add(list, `rock${n}`, w, x, up ? top_(x) + 10 : low_(x) + 22, { flip: r() < 0.5, sink: 4 }); }
      for (let k = 0; k < 2; k++) { const x = any(), up = r() < 0.5, s = 0.55 + r() * 0.5, d = 46 + r() * 30, n = floor(r() * 3); if (clear(x, 640)) { this.pad(list, x, up ? top_(x) + d : low_(x) - d, s, n); this.pad(list, x + 62, (up ? top_(x + 62) + d : low_(x + 62) - d) + 14, s * 0.6, n + 1); } }
      if (r() < 0.45) { const x = any(); if (clear(x, 460)) this.lantern(list, x, top_(x) + 2); }
      if (r() < 0.2) { const x = any(); if (clear(x, 460)) this.add(list, 'heron', 74, x, top_(x) + 12, { sway: 0.01 }); } return list;
    }
    landmark(m) {
      const list = [], { x } = m, { mid, top_, low_ } = land, r = random(seedOf(floor(x), 2, 62)), add = (...a) => this.add(list, ...a);
      if (m.kind === 'torii') add('torii', 350, x, mid(x) + 60);
      if (m.kind === 'bridge') { add('bridge', 660, x, mid(x) + 6); this.lantern(list, x - 372, mid(x - 372) - 4, 38); this.lantern(list, x + 372, mid(x + 372) - 4, 38); }
      if (m.kind === 'lotus') m.pads.forEach(([X, Y, s], i) => { this.pad(list, X, Y, s, i); if (i % 4 === 1) add('bloom', 62 * s, X + 4, Y + 10 * s, { to: 'water', z: 11 }); });
      if (m.kind === 'rapids') { m.rocks.forEach(([X, Y, s], i) => add(`rock${i % 3}`, 84 * s + 14, X, Y + 24 * s, { flip: i % 2, sink: 4 })); add('heron', 84, x - 250, top_(x - 250) + 16); }
      if (m.kind === 'falls') { const [X, Y] = m.fall; add('cliff', 612, X, Y + 6, { sink: 14 }); const f = new P.Mesh({ geometry: quad, shader: pour }); f.position.set(X - 54, Y - 322); f.zIndex = Y + 1; this.stand.addChild(f); list.push(f); const foam = Array.from({ length: 12 }, () => { const o = this.stand.addChild(put(PUFF, 40, 30, { zIndex: Y + 2 })); list.push(o); return o; }); foam[0].foam = foam; foam[0].from = [X - 4, Y]; for (const [dx, n, w] of [[-352, 0, 150], [-300, 2, 84], [336, 0, 160], [276, 1, 104]]) add(`rock${n}`, w, X + dx, top_(X + dx) + 24, { sink: 4 }); }
      if (m.kind === 'landing') { add('jetty', 250, x - 6, low_(x) + 34, { flip: true }); this.lantern(list, x + 130, low_(x + 130) + 10, 40); }
      if (m.kind === 'fork' || m.kind === 'islets') for (const [n, e] of land.islesAt(x).filter((q) => abs(q.x - x) < 520).entries()) { // tussocks on the shoal, close enough to make one island
        const c = (X) => mid(X) + e.off, many = Math.ceil(e.rx / 120); for (let i = 0; i < many; i++) { const u = many === 1 ? 0 : (i / (many - 1)) * 2 - 1, X = e.x + u * (e.rx - 120), k = 1 - 0.3 * u * u; add('islet', (many === 1 ? 2.05 * e.rx : 290) * k, X, c(X) + e.ry * (many === 1 ? 0.8 : 0.35 + 0.3 * (i % 2)), { flip: i % 2, sink: 6 }); }
        const X = e.x + (n % 2 ? 26 : -30); if (many > 1) { for (const [dx, k, w] of [[-250, 'rock1', 110], [-120, 'reeds', 96], [40, 'rock0', 130], [190, 'reeds', 104], [300, 'rock2', 80]]) add(k, w, e.x + dx, c(e.x + dx) + 4 + r() * 20, { sway: k === 'reeds' ? 0.05 : 0, seen: false }); this.lantern(list, e.x - 40, c(e.x - 40) + 58, 42); } else if (n % 2) this.lantern(list, X, c(X) + 14, 32); else add('reeds', 74, X, c(X) + 10, { sway: 0.05, seen: false }); }
      return list;
    }
    load() {
      const a = floor((cam.x - 200) / STEP), b = floor((cam.x + this.w + 200) / STEP), marks = this.marks = land.marksIn(cam.x, 0, cam.x + this.w, 0, 700), now = [a, b, ...marks.map((m) => m.x)].join(); if (now === this.shown) return; this.shown = now; const want = new Set(marks); for (let i = a; i <= b; i++) want.add(i);
      for (const [k, list] of this.made) if (!want.has(k)) { for (const o of list) { if (o.geometry && o.geometry !== quad) o.geometry.destroy(true); o.destroy(); } this.made.delete(k); }
      for (const k of want) if (!this.made.has(k)) this.made.set(k, typeof k === 'number' ? this.column(k) : this.landmark(k));
    }
    fish(coat = 0) { // 0 red, 1 white and red; with its shadow on the bed below it
      const o = new P.Container(), one = (more) => o.addChild(new P.Sprite({ texture: FILMS[coat][0], anchor: { x: 0.5, y: 66 / 150 }, width: 210, height: 150, ...more })); o.dark = one({ tint: 0x1b2f5c, alpha: 0.26 }); o.skin = one({ alpha: 0.96 });
      o.wear = (n) => { o.skin.texture = o.dark.texture = FILMS[coat][mod(floor(n), 20)]; const a = o.rotation, x = 14 / o.scale.x, y = 34 / o.scale.y; o.dark.position.set(x * cos(a) + y * sin(a), y * cos(a) - x * sin(a)); }; return o;
    }

    // ---- the game and what it is drawn with
    begin() {
      const over = (x, y) => [...this.made.values()].some((list) => list.some((s) => (s.pad && hypot(s.x - x, (s.mid - y) * 1.3) < 46 * s.pad + 24) || (s.texture === ART.bridge && abs(s.x - x) < 300 && y < s.foot && y > s.foot - 170))) || this.quest.buds.some((b) => hypot(b.x - x, (b.y - y) * 1.3) < 66);
      const q = this.quest = new Climb(land.marksIn(-7800, -900, 8000, 900, 0), land, over), add = (to, texture, w, h, more) => to.addChild(put(texture, w, h, more)); this.recall(q); cam.x = q.start.x - innerWidth / 2; cam.y = q.start.y - innerHeight / 2;
      const draw = Koi.draw; Koi.draw = (c, p, look = {}) => draw(c, p, { ...look, wash: WASH, ...(look.coat ? {} : q.phase === 'free' ? { coat: 'gold' } : { gold: q.done.length / 7 }) });
      const swimmer = (x, y, s) => { const f = { x, y, s, p: Math.random() * 20, o: this.fish() }; this.under.addChild(f.o); return f; }; this.fry = q.fry.map(({ x, y }) => swimmer(x, y, 0.4)); this.hooked = swimmer(q.caught.x, q.caught.y, 0.8);
      this.logs = q.logs.map(([x, y], i) => add(this.water, ART.logs, 138, 74, { x, y, zIndex: 11, rotation: [0.5, -0.35, 0.1, -0.7][i % 4] })); this.crumbs = Array.from({ length: 10 }, () => add(this.water, CRUMB, 22, 20, { zIndex: 12, visible: false })); this.scale = add(this.stand, SCALE_, 42, 42, { zIndex: q.pearl.y + 60 });
      this.buds = q.buds.map(({ x, y }, i) => { const o = this.water.addChild(new P.Container({ x, y, zIndex: 11 })); add(o, ART[`pad${i}`], 122, 122 * box[`pad${i}`][3] / box[`pad${i}`][2]); o.bud = add(o, ART.bud, 27, 79, { y: 4, anchor: { x: 0.5, y: 1 } }); o.bloom = add(o, ART.bloom, 88, 72, { y: 14, anchor: { x: 0.5, y: 1 } }); o.k = o.bloom.scale.x; return o; });
      this.frog = add(this.water, ART.frog, 50, 42, { zIndex: 13, x: q.buds[1].x, y: q.buds[1].y }); this.frog.tall = this.frog.scale.y; this.leaves = Array.from({ length: 16 }, () => add(this.water, ART.leaf, 24, 21, { zIndex: 12 }));
      this.stand.addChild(this.ink).zIndex = 1e8; this.shade = add(this.under, ART.fly, 236, 137, { visible: false, tint: 0x1a2c60 }); this.heron = add(this.stand, ART.fly, 236, 137, { zIndex: 1e8, visible: false }); this.glows = Array.from({ length: 22 }, () => add(this.light, GLOW, 10, 10, { blendMode: 'add', visible: false })); this.flash = add(this.light, PUFF, 10, 10, { tint: 0xffefb0, blendMode: 'add', visible: false });
      const W = 860, H = 740, k = min(sharp(), 1.5), c = document.createElement('canvas').getContext('2d'); c.canvas.width = W * k; c.canvas.height = H * k; const skin = P.Texture.from(c.canvas); this.dragon = add(this.high, skin, W, H, { visible: false, tint: 0xf1e8f6 }); Object.assign(this.dragon, { c, k, W, H, body: null }); this.high.addChild(this.flash); this.wyrm = add(this.mirrors, skin, W, H, { visible: false, alpha: 0.32, tint: 0x9fb2ff }); this.wyrm.scale.y *= -1; // the dragon has a canvas of its own, drawn anew each frame like the pet's; the water holds it too
      addEventListener('pointerdown', (e) => { if (e.button === 0 && !e.target.closest('button, a')) q.hold(true); }); for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => q.hold(false));
    }
    draw(t, dt, pet) {
      const { w, h, quest: q } = this, cv = document.getElementById('pet'); if (!this.hero) { this.hero = new P.Sprite({ texture: P.Texture.from(cv), anchor: { x: 0.5, y: Pet.at.cursor }, zIndex: 5 }); this.water.addChild(this.hero); pet.x = q.start.x; pet.y = q.start.y; }
      q.update(dt, pet); if (!onMenu && q.phase === 'swim') { const d = q.push * dt; pet.x += d; cam.x += d; } if (q.phase === 'leap') { cam.x += (q.gate.x - w / 2 - cam.x) * min(1, dt * 8); cam.y += (q.gate.fall[1] - h * 0.6 - cam.y) * min(1, dt * 8); } this.load(); // the water takes you along, screen and all, or you would only have to point further
      pet.via = null; if (!q.free) {
        for (const m of this.marks) for (const [x, y, R] of m.walls) { const dx = pet.x - x, dy = pet.y - y, d = hypot(dx, dy); if (q.phase === 'swim' && d < R && d > 0) { pet.x = x + dx / d * R; pet.y = y + dy / d * R; } } // round the rocks, and never ashore
        if (q.phase === 'swim') { land.ashore(pet); pet.y = min(land.low_(pet.x) - 26, max(land.top_(pet.x) + 26, pet.y)); pet.via = land.via(pet, pet.aimX, pet.aimY, cam.x, cam.x + w); }
        this.tear(pet.x, pet.y + 6, 30 + min(26, pet.speed / 22), min(1, 0.10 + pet.speed / 420) * min(1, dt * 16)); this.stirred += dt; if (pet.speed > 70 && this.stirred > 0.5) { this.stirred = 0; this.ripple(pet.x, pet.y, 30 + min(34, pet.speed / 40)); } }
      pet.area = this.area; this.weather(t, dt); this.float(t, dt, pet); this.climb(t, dt, pet); this.sway(t, dt, pet); this.lines(dt, t);
      const src = this.hero.texture.source; if (src.pixelWidth !== cv.width) src.resize(cv.width, cv.height, 1); src.update(); this.hero.width = this.hero.height = 240; this.hero.position.set(pet.x, pet.y);
      const x = cam.x + w / 2; U.uTime = t % 3600; U.uView.set([cam.x, cam.y, w, h]); U.uCoves.fill(0); for (let i = 0; i < 3; i++) U.uCoves[i * 4 + 1] = 1; land.coves(x).forEach((c, i) => U.uCoves.set(c, i * 4)); U.uIsles.fill(0); land.islesAt(x).sort((a, b) => abs(a.x - x) - abs(b.x - x)).slice(0, 8).forEach((e, i) => U.uIsles.set([e.x, e.off, e.rx, e.ry], i * 4)); const R = this.marks.find((m) => m.kind === 'rapids'); U.uRush.set([R ? R.x : 1e6, R ? 0.35 + 0.65 * q.rush : 0, 0, 0]); shared.update();
      for (const o of [this.mirrors, this.under, this.water, this.waves, this.stand, this.high]) o.position.set(-cam.x, -cam.y); GRAIN.tilePosition.set(-cam.x, -cam.y); app.renderer.render({ container: water, target: bed, clear: true }); this.show();
    }
    tear(x, y, size, k) { // breaks the sky in the water round a place
      const r = size / CELL, X = x / CELL - 0.5, Y = y / CELL - 0.5; for (let j = floor(Y - r); j <= Y + r + 1; j++) for (let i = floor(X - r); i <= X + r + 1; i++) { const d = hypot(i - X, j - Y) / r; if (d < 1) { const at = mod(j, WH) * WW + mod(i, WW); torn[at] = min(1, torn[at] + k * (1 - d * d)); } }
    }
    weather(t, dt) { // the sky for the way made; the beam; the water heals
      const q = this.quest, n = q.done.length, k = q.night, day = q.phase === 'free' ? GOLD : SKIES[n], to = day.map((c, i) => c + (NIGHT[i] - c) * k); if (!this.eased) this.eased = [...to]; const e = ease(0.7, dt); to.forEach((c, i) => { this.eased[i] += (c - this.eased[i]) * e; }); U.uSky.set(this.eased); this.rain = this.eased[7]; this.dark = this.eased[11]; const dim = [0.44, 0.38, 0.14].map((c) => Math.round(255 * (1 - c * this.dark))), tint = dim[0] << 16 | dim[1] << 8 | dim[2]; for (const o of [this.water, this.stand]) o.tint = tint; this.under.tint = dim.reduce((v, c) => v << 8 | (c + 255 >> 1), 0); // the shoal keeps its red
      const go = q.guide(cam, this.w, this.h), side = go ? Math.sign(go.x - this.w / 2) || -1 : 0; U.uBeam[1] += ((go && side === U.uBeam[0] ? 0.92 : 0) - U.uBeam[1]) * ease(2.2, dt); if (side && U.uBeam[1] < 0.03) U.uBeam[0] = side;
      const keep = exp(-0.62 * dt); for (let i = 0; i < torn.length; i++) if (torn[i]) { const u = torn[i] * keep - 0.02 * dt; torn[i] = u > 0 ? u : 0; wakes[i] = torn[i] * 255; } WAKE.update(); if (Math.random() < this.rain * dt * 26) { const x = cam.x + Math.random() * this.w, y = cam.y + Math.random() * this.h; this.ripple(x, y, 16 + Math.random() * 40); this.tear(x, y, 24, 0.2); }
    }
    lines(dt, t) { // rings as a pencil draws them, and the drops that make them
      const g = this.waves; g.clear(); this.rings = this.rings.filter((q) => (q[2] += dt / 1.5) < 1); for (const [x, y, u, size, s] of this.rings) { const push = 50 * u; for (let k = 0; k < 3; k++) { const R = size * (0.25 + u) * (1 - 0.3 * k), a = (1 - u) ** 1.4 * (0.95 - 0.25 * k); if (R < 3) continue; for (let i = 0; i <= 22; i++) { const v = i / 22 * (TAU - 0.35 * k) + s + k, m = R * (1 + 0.05 * sin(v * 3 + s * 7) + 0.03 * sin(v * 5 + k * 2)); g[i ? 'lineTo' : 'moveTo'](x + push + cos(v) * m, y + sin(v) * m * 0.74); } g.stroke({ width: 1.7 - 0.3 * k, color: 0xe4f7ee, alpha: a }); } if (u < 0.14 && size < 57 && this.rain > 0.3) g.moveTo(x, y - 62 * (1 - u * 5)).lineTo(x, y - 34 * (1 - u * 7)).stroke({ width: 2, color: 0xf4fbf6, alpha: 0.8 }); }
    }
    sway(t, dt, pet) {
      for (const list of this.made.values()) for (const o of list) { if (o.sway) { const near = clamp(1 - hypot(o.x - pet.x, (o.foot - pet.y) * 1.2) / 95) * min(1, pet.speed / 300); o.push = (o.push || 0) + (near * 0.24 * (Math.sign(o.x - pet.x) || 1) - (o.push || 0)) * ease(near ? 9 : 2.5, dt); o.skew.x = -o.push + o.sway * sin(t * 1.2 + o.at); }
        if (o.foot && o.parent === this.stand) { const hides = o.foot > pet.y + 4 && abs(o.x - pet.x) < o.w * 0.46 && o.foot - pet.y < o.h * 0.86; o.alpha += ((hides ? o.w > 300 ? 0.78 : 0.45 : 1) - o.alpha) * min(1, dt * 6); }
        if (o.foam) o.foam.forEach((m, i) => { const u = mod(t * 0.5 + i * 0.618, 1), k = 26 + 58 * u; m.position.set(o.from[0] + 62 * sin(i * 2.4) * (0.7 + u * 0.6), o.from[1] + 2 - 46 * u * sin(i * 5.1) ** 2); m.width = k * 1.4; m.height = k * 0.8; m.alpha = 0.75 * (1 - u) * min(1, u * 6); }); }
    }
    follow(f, i, t, dt, pet) { // one that has turned round: behind you, in a loose wedge
      const a = atan2(cos(pet.yaw) * Koi.SE, sin(pet.yaw)), { top_, low_ } = land, row = 1 + floor(i / 3), side = (i % 3 - 1 + (row % 2 ? 0.25 : -0.25)) * (62 + 9 * row) + 12 * sin(t * 0.8 + f.p), d = 40 + row * 92 + (i % 3) * 18, deep = min(150, (low_(pet.x) - top_(pet.x)) / 3), mid = clamp(pet.y, top_(pet.x) + deep, low_(pet.x) - deep), W = { x: pet.x - cos(a) * d - sin(a) * side, y: mid - sin(a) * d * 0.45 + cos(a) * side }; if (f.x === undefined) { f.x = f.o.x; f.y = f.o.y; } if (f.a === undefined) f.a = f.o.rotation;
      if (this.quest.phase === 'dragon') { const u = i / 16, v = (i * 0.618) % 1; W.x = pet.x + (u - 0.5) * 660 + 40 * sin(t * 0.5 + f.p); W.y = top_(W.x) + 60 + v * (low_(W.x) - top_(W.x) - 120); } // all over the water under its light
      const { x, y } = f, k = ease(1.5 + 0.12 * (i % 5), dt); f.x += (W.x - x) * k; f.y += (W.y - y) * k; land.ashore(f); f.y = clamp(f.y, top_(f.x) + 30, low_(f.x) - 30); const vx = (f.x - x) / dt, vy = (f.y - y) / dt, go = hypot(vx, vy), to = go > 26 ? atan2(vy, vx) : a; f.a += atan2(sin(to - f.a), cos(to - f.a)) * min(1, dt * 5);
      f.beat = (f.beat || f.p) + (8 + min(18, go / 16)) * dt; f.o.position.set(f.x, f.y); f.o.rotation = f.a; f.o.scale.set(f.s); f.o.wear(f.beat); if (go > 60) this.tear(f.x, f.y, 24, dt * 1.6);
    }
    float(t, dt, pet) { // what goes with the current: red koi, leaves, and at night lanterns
      const W = this.w + 500, at = (u, go) => cam.x - 250 + mod(u * W + go - cam.x, W), fast = (v) => 0.45 + 0.55 * sin(PI * v), { top_, low_ } = land, q = this.quest, turned = q.done.length * 2, lost = !q.done.includes('fork') && q.at.fork;
      for (const [i, f] of this.shoal.entries()) {
        if (i < turned) { this.follow(f, i, t, dt, pet); continue; }
        f.go = (f.go || 0) + 40 * f.pace * (0.6 + 0.6 * fast(f.v)) * dt; const x = at(f.u, f.go), way = (X) => land.lane(X, f.v, 9 * sin(X / 170 + f.p)), a = top_(x) + 34, b = low_(x) - 34, y0 = way(x), dx = x - pet.x, dy = y0 + f.off - pet.y, d = hypot(dx, dy * 1.5), shy = d < 105 ? (1 - d / 105) * 46 * (dy < 0 ? -1 : 1) : 0; // they make way
        f.off += (shy - f.off) * ease(3.5, dt); f.o.position.set(x, clamp(y0 + f.off, a - 8, b + 8)); f.o.rotation = clamp((shy - f.off) * 0.012, -0.35, 0.35) + Math.atan((way(x + 24) - way(x - 24)) / 48) * 0.8; f.o.scale.set(f.s); f.o.wear(t * 13 * f.pace + f.p); this.tear(x, f.o.y, 22, dt * 0.45);
      }
      for (const p of [...this.adrift, ...this.lights]) { p.go = (p.go || 0) + 62 * fast(p.v) * dt; const x = at(p.u, p.go), lamp = p.o.texture === ART.lantern; p.o.position.set(x, land.lane(x, p.v, 6 * sin(x / 60 + p.p))); p.o.rotation = lamp ? 0.05 * sin(t * 1.3 + p.p) : p.p + 0.6 * sin(t * 0.5 + p.p) + x / 220; p.o.visible = lamp ? this.dark > 0.3 : !lost || abs(x - lost.x) > 640 || p.o.y < land.mid(x); if (lamp) p.o.alpha = clamp(this.dark * 1.6 - 0.45); } // no leaf comes down the blocked arm
    }
    climb(t, dt, pet) {
      const { quest: q, w, h, ink } = this, dragon = q.phase === 'dragon', has = (k) => q.done.includes(k);
      for (const [x, y, R] of q.bursts.splice(0)) { this.ripple(x, y, R); this.tear(x, y, R, 0.8); }
      this.fry.forEach((f, i) => { if (q.fry[i].found) return this.follow(f, 14 + i, t, dt, pet); const a = t * 1.6 + f.p; f.x = q.fry[i].x + 30 * cos(a); f.y = q.fry[i].y + 18 * sin(a); f.o.position.set(f.x, f.y); f.o.rotation = a + PI / 2; f.o.scale.set(f.s); f.o.wear(t * 14 + f.p); if (Math.random() < dt * 0.6) this.ripple(f.x, f.y, 30); });
      this.crumbs.forEach((o, i) => { const c = q.crumbs[i]; o.visible = !!c; if (c) { o.position.set(c.x, c.y + 2 * sin(t * 4 + i)); o.rotation = c.x / 60; } });
      this.scale.visible = !has('falls'); this.scale.alpha = 0.65 + 0.35 * sin(t * 3); this.scale.position.set(q.pearl.x + 14 * sin(t * 1.1), q.pearl.y - 34 + 4 * sin(t * 2.3));
      this.leaves.forEach((o, i) => { const x = q.at.fork.x - 420 + mod(t * 95 + i * 81, 1300); o.visible = !has('fork'); o.position.set(x, land.lane(x, 0.1 + 0.24 * mod(i * 0.618, 1), 7 * sin(x / 50 + i))); o.rotation = x / 90 + i; });
      this.buds.forEach((o, i) => { const u = q.buds[i].open; o.bud.alpha = 1 - u; o.bloom.visible = u > 0; o.bloom.scale.set(o.k * (0.3 + 0.7 * u + 0.18 * sin(PI * u))); o.rotation = 0.05 * sin(t * 0.7 + i); });
      { const o = this.frog, b = q.buds[q.frog]; o.visible = !!b; if (b) { const dx = b.x + 34 - o.x, dy = b.y - o.y, d = hypot(dx, dy); if (d > 400 && !o.off) o.position.set(b.x + 34, b.y); else if (d > 3) { const k = min(1, 420 * dt / d); o.x += dx * k; o.y += dy * k; } o.off = d > 3; o.scale.y = o.tall * (d > 3 ? 1.25 : 1 + 0.05 * sin(t * 5)); } }
      ink.clear(); const c = q.caught, L = q.at.landing, X = L.x - 123, Y = land.low_(L.x) - 148; if (c.tugs < 2) { const f = this.hooked; f.o.position.set(c.x + 9 * sin(t * 6), c.y + 5 * sin(t * 7.3)); f.o.rotation = 0.35 + 0.35 * sin(t * 5); f.o.scale.set(f.s); f.o.wear(t * 24); f.x = c.x; f.y = c.y; this.tear(c.x, c.y, 30, dt * 2); ink.moveTo(X, Y).quadraticCurveTo((X + c.x + 40) / 2, max(Y, c.y) + (c.tugs ? 34 : 12), f.o.x + 34, f.o.y + 8).stroke({ width: 1.6, color: 0x1b2430, alpha: 0.75 }); } else this.follow(this.hooked, 17, t, dt, pet);
      const H = q.heron, bird = this.heron, shade = this.shade; bird.visible = !!H && H.state === 'strike'; shade.visible = !!H && !bird.visible; if (H) { const left = H.x > pet.x + 6 ? -1 : 1, u = bird.visible ? min(1, H.t) : min(1, H.t / 3.6), o = bird.visible ? bird : shade, k = bird.visible ? 1 + 0.35 * u : 1.7 - 0.7 * u; o.position.set(H.x, H.y - (bird.visible ? 420 * u * u : 0)); o.alpha = bird.visible ? 1 - u * u : 0.15 + 0.5 * u; if (bird.visible || !o.way || u > 0.4 && abs(H.x - pet.x) > 30) o.way = left; o.setSize(236 * k, 137 * k * (1 + 0.12 * sin(t * 7))); o.scale.x = abs(o.scale.x) * o.way; if (!bird.visible) o.scale.y = -abs(o.scale.y); } // first it is seen in the water, upside down
      const home = q.phase === 'leap' ? this.stand : this.water; if (this.hero.parent !== home) { home.addChild(this.hero); this.hero.zIndex = home === this.stand ? 1e7 : 5; } this.hero.visible = !dragon;
      if (q.phase === 'leap') { const y = pet.y - 4, good = q.power >= 0.68; ink.circle(pet.x, y, 62).stroke({ width: 7, color: 0x1b2430, alpha: 0.5 }); if (q.power > 0.02) ink.moveTo(pet.x, y - 62).arc(pet.x, y, 62, -PI / 2, -PI / 2 + TAU * q.power).stroke({ width: 7, color: good ? 0xffcf4d : 0xf1efe6 }); if (Math.random() < dt * 5) this.ripple(q.gate.fall[0], q.gate.fall[1] + 70, 70); }
      const age = q.since, burst = dragon || q.phase === 'free' ? age : 9; this.flash.visible = burst < 1.6; if (burst < 1.6) { this.flash.position.set(pet.x, pet.y - 30); this.flash.width = this.flash.height = 500 + 2600 * burst; this.flash.alpha = (1 - burst / 1.6) ** 1.5; }
      this.dragon.visible = this.wyrm.visible = dragon; if (dragon) this.soar(t, dt, pet, min(1, 0.25 + age / 2.2)); else this.dragon.body = null;
      const spots = dragon ? [[pet.x, pet.y + 60, 520, 0.3]] : [], lamps = max(this.dark, 0.45 * this.rain); if (lamps > 0.05) { for (const list of this.made.values()) for (const o of list) if (o.lamp) spots.push([o.lamp[0], o.lamp[1], o.lamp[2], 0.62 * lamps]); if (this.dark > 0.3) for (const p of this.lights) spots.push([p.o.x, p.o.y - 26, 150, 0.62 * p.o.alpha]); }
      this.glows.forEach((o, i) => { const s = spots[i]; o.visible = !!s; if (s) { o.position.set(s[0] - cam.x, s[1] - cam.y); o.width = o.height = s[2]; o.alpha = s[3] * (0.8 + 0.08 * sin(t * 5 + i)); } });
      this.report(q);
    }
    soar(t, dt, pet, grown) {
      const o = this.dragon, { c, k, W, H } = o, y = pet.y + 56, body = o.body ||= new Dragon(pet.x, y, PI); body.move(pet.x, y, pet.yaw, dt); // so that its head, high up, is where the pointer leads
      const [a, b] = [0, 1].map((i) => { const v = body.links.map((p) => p[i]); return ((min(...v) + max(...v)) / 2 - v[0]) * grown * (i ? Koi.SE : 1); }); c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H); c.translate(W / 2 - a, H / 2 - b + 30); body.draw(c, t, grown); c.globalCompositeOperation = 'source-atop'; c.setTransform(k, 0, 0, k, 0, 0); for (let y = 0; y < H; y += 220) for (let x = 0; x < W; x += 220) c.drawImage(WASH, x, y); c.globalCompositeOperation = 'source-over'; o.position.set(pet.x + a, y + b - 30); this.wyrm.position.set(o.x, o.y + 190); o.texture.source.update(); this.tear(pet.x, pet.y + 130, 60, dt);
    }
  };
  Stage.start();
})();
