/* The Play view drawn by the graphics card, with PixiJS. The lands come from worlds.js, most pictures from ../scene.js; ../main.js runs the page as ever.
   Back to front: the painted ground with moving water, then all the grass at once, then every thing and animal, with the grass that grows before its feet once more over them, then clouds and light. */
if (!['swallow', 'octopus'].includes(new URLSearchParams(location.search).get('pet'))) (async () => { // those have sky.js and sea.js
  'use strict';
  const P = PIXI, { sin, cos, min, max, floor, hypot, abs, PI } = Math, { CHUNK, sails, duck, sprite, glow, oval, shape, clump, drawClumps, random } = Scene.parts;
  const wanted = new URLSearchParams(location.search).get('pet'), kind = { koi: 'Koi', sheep: 'Sheep' }[wanted] || 'Shiba'; // as main.js reads it
  // 2D canvases here only make pictures for WebGL. Kept in ordinary memory they are sent straight over; otherwise each is first fetched back, a visible hitch
  const plain = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, o) { return plain.call(this, kind, kind === '2d' ? { ...o, willReadFrequently: true } : o); };
  const clamp = (v) => min(1, max(0, v)), mod = (a, n) => ((a % n) + n) % n, seen = new WeakMap();
  // all pictures share a few large sheets: changing textures or shaders between things is what costs the most
  const SHEET = 2048, sheets = [], flora = []; // flora: one sheet for clumps and flowers only
  function tex(cv, into = sheets) {
    if (seen.has(cv)) return seen.get(cv); const w = cv.width + 4, h = cv.height + 4; let s, shelf;
    for (s of into) if ((shelf = s.shelves.find((q) => q.h >= h && q.h < h * 1.4 && q.x + w <= SHEET) || (s.y + h <= SHEET && s.shelves[s.shelves.push({ x: 0, y: s.y, h }) - 1]))) break;
    if (!shelf) { const c = document.createElement('canvas'); c.width = c.height = SHEET; s = { c: c.getContext('2d'), source: new P.CanvasSource({ resource: c }), y: 0, shelves: [shelf = { x: 0, y: 0, h }] }; into.push(s); }
    if (shelf.y === s.y) s.y += shelf.h; s.c.drawImage(cv, shelf.x + 2, shelf.y + 2); s.fresh = true;
    const t = new P.Texture({ source: s.source, frame: new P.Rectangle(shelf.x + 2, shelf.y + 2, cv.width, cv.height) }); shelf.x += w; seen.set(cv, t); return t;
  }
  const sized = (w, h) => { const c = document.createElement('canvas').getContext('2d'), k = sharp(); c.canvas.width = w * k; c.canvas.height = h * k; c.scale(k, k); return c; };
  const pic = (w, h, paint, into) => tex(sprite(w, h, paint).cv, into);

  const app = new P.Application(), sharp = () => min(devicePixelRatio || 1, 2);
  try { await app.init({ width: innerWidth, height: innerHeight, resolution: sharp(), autoDensity: true, antialias: true, preference: 'webgl', autoStart: false, background: '#2c4b20' }); } catch { location.replace('../index.html' + location.search); return; } // no WebGL: the canvas version
  app.canvas.id = 'stage'; document.getElementById('scene').append(app.canvas);

  const land = Lands[kind](), PAL = land.pal, vec = (a) => `vec3(${a.map((v) => v.toFixed(3))})`, num = (v) => v.toFixed(3);

  // ---- shaders. Positions are in the world, in CSS pixels
  // uView: corner, size. uHero: place, speed, wading. uPonds: middle, phase; their shore is the line of the painted pond (or: middle of rapids). uRings: middle, age 0..1, size
  // wet(): how deep into the water a place is, in pixels
  const NOISE = `
    // hash: there and back, as a jump from 1 to 0 would let a rounding error show as a hard edge
    uniform vec4 uView; uniform vec4 uHero; uniform vec4 uPonds[3]; uniform vec4 uRings[8]; uniform vec4 uFalls[2]; uniform float uTime; uniform float uNight; uniform vec4 uLamps[12];
    float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return abs(fract((p.x + p.y) * p.x * 7.13) * 2.0 - 1.0); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
    vec2 seat(vec2 i) { return vec2(hash(i), hash(i + 19.7)); }
    float net(vec2 p, float t) { vec2 i = floor(p), f = fract(p); float a = 8.0, b = 8.0; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), s = seat(i + g), q = g + 0.5 + 0.42 * sin(t + 6.283 * s) - f; float d = dot(q, q); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return smoothstep(0.34, 0.0, sqrt(b) - sqrt(a)); }
    float shore(vec4 m, vec2 p) { vec2 q = (p - m.xy) / vec2(270.0, 122.0); float a = atan(q.y, q.x + 1e-5); return length(q) / (1.0 + 0.11 * sin(3.0 * a + m.z) + 0.06 * sin(5.0 * a + 2.0)); }
    ${land.wet || 'float wet(vec2 p) { return (0.985 - min(shore(uPonds[0], p), min(shore(uPonds[1], p), shore(uPonds[2], p)))) * 122.0; }'}
    ${land.grow}`;
  const HEAD = '#version 300 es\nprecision highp float;\n', PLACE = 'uniform mat3 uProjectionMatrix, uWorldTransformMatrix, uTransformMatrix; vec4 place(vec2 p) { return vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(p, 1.0)).xy, 0.0, 1.0); }';
  const shared = new P.UniformGroup({ uView: { value: new Float32Array(4), type: 'vec4<f32>' }, uHero: { value: new Float32Array(4), type: 'vec4<f32>' }, uPonds: { value: new Float32Array(12), type: 'vec4<f32>', size: 3 }, uRings: { value: new Float32Array(32), type: 'vec4<f32>', size: 8 }, uFalls: { value: new Float32Array(8), type: 'vec4<f32>', size: 2 }, ...(land.coves && { uCoves: { value: new Float32Array(12).fill(1), type: 'vec4<f32>', size: 3 }, uIsles: { value: new Float32Array(32), type: 'vec4<f32>', size: 8 } }), uTime: { value: 0, type: 'f32' }, uNight: { value: 0, type: 'f32' }, uLamps: { value: new Float32Array(48), type: 'vec4<f32>', size: 12 } }), U = shared.uniforms;
  const program = (vertex, fragment) => P.GlProgram.from({ vertex: HEAD + vertex, fragment: HEAD + fragment });

  const ground = P.RenderTexture.create({ width: innerWidth, height: innerHeight, resolution: sharp() });
  const quad = new P.Geometry({ attributes: { aAt: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' } }, indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]) });
  const screen = (body, blend) => { const m = new P.Mesh({ geometry: quad, shader: new P.Shader({ glProgram: program(`in vec2 aAt; out vec2 vAt; ${NOISE} ${PLACE} void main() { vAt = aAt; gl_Position = place(aAt * uView.zw); }`, `in vec2 vAt; out vec4 color; uniform sampler2D uGround; ${NOISE} void main() { vec2 p = uView.xy + vAt * uView.zw; ${body} }`), resources: { shared, uGround: ground.source } }) }); if (blend) m.blendMode = blend; return m; };

  const floorLayer = screen(`
    float deep = wet(p), in_ = smoothstep(0.0, 6.7, deep); vec2 at = vAt; vec3 c;
    if (in_ > 0.0) {
      float t = uTime; vec2 g = p; float lip = 0.0; ${land.flow ? 'for (int i = 0; i < 2; i++) { vec4 f = uFalls[i]; if (f.w > 0.0 && brook_(f, p) > 0.0) { g = vec2(p.y * 1.3, p.x - f.x); lip = smoothstep(46.0, 0.0, f.y - 204.0 - p.y); } }' : ''} // a brook runs down, not across
      vec2 w = (g - vec2(t * ${num(land.flow || 0)}, 0.0)) * vec2(1.0, ${land.flow ? '1.35' : '2.0'}); float a = noise(w / 46.0 + vec2(t * 0.35, t * 0.2)), b = noise(w / 19.0 - vec2(t * 0.5, -t * 0.3)); vec2 bend = vec2(a - 0.5, b - 0.5);
      c = texture(uGround, at + bend * 7.0 * in_ / uView.zw).rgb;
      float lit = net(w / 92.0 + bend * 0.7, t * 0.7) * 0.6 + net(w / 57.0 - bend * 0.6 + 4.0, t * 0.9 + 2.0) * 0.4; lit = lit * lit * smoothstep(0.25, 0.8, noise(w / 210.0 + vec2(t * 0.04, 3.0)));
      float spark = smoothstep(0.62, 0.95, noise(w / vec2(26.0, 4.5) + vec2(t * 0.5, t * 0.35)) * (0.55 + 0.6 * b)) * smoothstep(0.45, 0.8, a);
      vec2 q = (p - uHero.xy) * vec2(1.0, 2.4); float d = length(q), ring = uHero.w * smoothstep(0.5, 1.0, sin(d * 0.27 - t * 6.5)) * smoothstep(105.0, 20.0, d) * smoothstep(10.0, 24.0, d);
      c = mix(c, c * 0.86 + vec3(0.02, 0.09, 0.09), in_ * 0.6) + in_ * (vec3(0.62, 0.86, 0.72) * lit * 0.32 + vec3(1.0, 0.98, 0.85) * spark * 0.45 + vec3(0.85, 0.97, 0.9) * ring * 0.45);
      for (int i = 0; i < 8; i++) { vec4 r = uRings[i]; if (r.w > 0.0) c += in_ * vec3(0.85, 0.97, 0.9) * 0.5 * (1.0 - r.z) * smoothstep(3.2 - 1.8 * r.z, 0.0, abs(length((p - r.xy) * vec2(1.0, ${num(1 / (land.squash || 0.42))})) - r.w * (0.2 + r.z))); }
      ${land.flow ? `float rush = 0.0; for (int i = 0; i < 3; i++) rush = max(rush, smoothstep(360.0, 120.0, abs(p.x - uPonds[i].x)) * uPonds[i].w);
      float y = g != p ? g.y * 1.6 : p.y - mid_(p.x) + 7.0 * sin(p.x / 140.0); for (int i = 0; i < 8; i++) { vec4 e = uIsles[i]; if (e.w > 0.0) { vec2 q = vec2((p.x - e.x) / e.z, (p.y - mid_(p.x) - e.y) / e.w); y -= q.y * e.w * min(1.0, 1.0 / dot(q, q)); } } // round the islands
      vec2 s = vec2((g.x - t * 125.0) / 300.0, y / 15.0), z = vec2((p.x - t * 290.0) / 85.0, y / 10.0);
      float thread = noise(s) * noise(vec2(s.x * 0.45 + 7.0, s.y * 0.23)), foam = rush > 0.0 ? noise(z) * noise(z * 0.6 + 7.0) : 0.0;
      c += in_ * vec3(0.75, 0.95, 0.9) * (0.13 * smoothstep(0.3, 0.75, thread) + rush * 0.4 * smoothstep(0.36, 0.62, foam)) + vec3(0.8, 1.0, 0.96) * lip * (0.12 + 0.5 * smoothstep(0.35, 0.8, noise(vec2(p.x / 5.0, p.y / 34.0 - t * 3.2))));
      for (int i = 0; i < 2; i++) { vec4 f = uFalls[i]; if (f.w <= 0.0) continue; vec2 q = (p - f.xy - vec2(0.0, 4.0)) * vec2(1.0, 1.55); float d = length(q); if (d > 260.0) continue; float a = atan(q.x, q.y + 1e-4); // boiling below the falls, then rings
        float boil = noise(vec2(d / 15.0 - t * 3.4, a * 5.0 + 40.0)) * 0.6 + noise(p / 8.0 + vec2(t * 1.7, -t * 2.3)) * 0.4; c += in_ * vec3(0.86, 1.0, 0.97) * (0.75 * smoothstep(0.32, 0.7, boil + 0.35 * smoothstep(90.0, 20.0, d)) * smoothstep(150.0, 45.0, d) + 0.16 * smoothstep(0.3, 1.0, sin(d * 0.15 - t * 4.6)) * smoothstep(260.0, 90.0, d)); }` : ''}
      c += vec3(0.8, 0.95, 0.85) * 0.3 * smoothstep(3.7, 0.0, abs(deep - 5.5 - 1.5 * sin(t * 1.3 + p.x * 0.05)));
    } else c = texture(uGround, at).rgb;
    color = vec4(c, 1.0);`);
  const CLOUD = 'float n = noise(p / vec2(620.0, 330.0) + vec2(uTime * 0.035, uTime * 0.008)) * 0.7 + noise(p / vec2(210.0, 120.0) + vec2(uTime * 0.05, 0.0)) * 0.3;';
  const shadeLayer = screen(`${CLOUD} float dim = smoothstep(0.5, 0.74, n), v = length((vAt - 0.5) * vec2(1.0, 0.85)); color = vec4(mix(${land.left ? 'vec3(1.0, 0.97, 0.88)' : 'vec3(1.0, 0.99, 0.94)'}, ${vec(land.dim)}, dim) * (1.0 - ${num(land.edge)} * smoothstep(0.42, 0.78, v)), 1.0);`, 'multiply');
  const lightLayer = screen(`${CLOUD} vec2 q = vAt * vec2(uView.z / uView.w, 1.0); float beams = smoothstep(0.45, 0.85, noise(vec2((q.x ${land.left ? '-' : '+'} q.y * 0.62) * 5.0 + uTime * 0.03, uTime * 0.05))); float sun = smoothstep(1.25, 0.0, distance(vAt, vec2(${land.left ? '-0.02' : '1.02'}, -0.08)));
    float k = (0.1 * beams * smoothstep(1.0, 0.1, vAt.y) + 0.2 * sun * sun) * (1.0 - 0.7 * smoothstep(0.5, 0.74, n)); color = vec4(${land.left ? 'vec3(1.0, 0.8, 0.44)' : 'vec3(1.0, 0.9, 0.58)'} * k * ${num(land.sun)}, 0.0);`, 'add');

  // the night at the end of a game: it takes the colour out of everything but what stands in the light. uLamps: foot, reach, strength
  const nightLayer = () => screen(`float k = 0.0; for (int i = 0; i < 12; i++) { vec4 m = uLamps[i]; if (m.w > 0.0) { float d = max(0.0, 1.0 - length((p - m.xy) * vec2(1.0, 1.35)) / m.z); k += m.w * d * d * (3.0 - 2.0 * d); } }
    color = vec4(mix(vec3(1.0), mix(${kind === 'Shiba' ? 'vec3(0.42, 0.49, 0.75)' : 'vec3(0.29, 0.37, 0.63)'}, vec3(1.0, 0.93, 0.78), 1.0 - exp(-1.7 * k)), uNight), 1.0);`, 'multiply');

  // grass: one field of tufts, three blades each, that wraps round with the camera; each takes the colour of the ground it stands on
  const grassProgram = program(`
    in vec3 aBlade; in vec4 aSeat; out vec4 vColor; uniform sampler2D uGround; uniform vec2 uSpan; ${NOISE} ${PLACE}
    void main() {
      vec2 p = aSeat.xy * uSpan; p += uSpan * floor((uView.xy + uView.zw * 0.5 - p) / uSpan + 0.5); float x = p.x;
      float lush = noise(p / vec2(120.0, 62.0)) * 0.7 + noise(p / vec2(31.0, 17.0)) * 0.45, grow_ = grow(p, aSeat.z);
      float tall = (5.0 + 13.0 * lush * lush + 3.5 * aSeat.z) * grow_, up = aBlade.y, gust = noise(p / vec2(230.0, 120.0) + vec2(uTime * 0.62, uTime * 0.12));
      vec2 q = (p - uHero.xy) * vec2(1.0, 2.2); float d = length(q), near = smoothstep(58.0, 14.0, d) * mix(0.25, 1.0, smoothstep(20.0, 260.0, uHero.z));
      float lean = aSeat.w - 0.15 - 0.95 * gust * gust + 0.12 * sin(uTime * 3.1 + x * 0.06 + p.y * 0.04) + near * (q.x < 0.0 ? -1.0 : 1.0) * 1.1; tall *= 1.0 - 0.45 * near;
      vec2 at = p + vec2(aBlade.x + sin(lean) * tall * up * up, -cos(lean * 0.75) * tall * up);
      vec3 base = textureLod(uGround, (p - uView.xy) / uView.zw, 0.0).rgb; float shine = up * up * (0.3 + 0.55 * gust);
      vColor = vec4(mix(base * mix(0.87, 1.3, up), ${vec(land.tip)}, shine * 0.42) * (0.9 + 0.2 * aSeat.z), 1.0) * smoothstep(0.0, 1.5, tall); gl_Position = tall < 1.0 ? vec4(2.0, 2.0, 0.0, 1.0) : place(at);
    }`, 'in vec4 vColor; out vec4 color; void main() { color = vColor; }');
  const own = new P.UniformGroup({ uSpan: { value: new Float32Array(2), type: 'vec2<f32>' } }); let grass = null, field = null;
  function sow(room) { // further tufts first, so that the nearer ones cover them
    const X = max(2600, innerWidth + 200), Y = max(1200, innerHeight + 80), n = floor(X * Y / room), r = random(5), seat = new Float32Array(n * 4), blades = [], index = []; own.uniforms.uSpan.set([X, Y]); own.update();
    for (let i = 0; i < n; i++) seat.set([r(), i / n, r(), (r() - 0.5) * 0.5], i * 4);
    for (const [x, h, w] of [[-2.6, 0.8, 0.9], [0, 1.1, 1.05], [2.8, 0.7, 0.85]]) { const k = blades.length / 3; blades.push(x - w, 0, 0, x + w, 0, 0, x - w * 0.8, h * 0.5, 0, x + w * 0.8, h * 0.5, 0, x, h, 0); index.push(k, k + 1, k + 3, k, k + 3, k + 2, k + 2, k + 3, k + 4); }
    const tufts = (seat, n) => new P.Geometry({ attributes: { aBlade: { buffer: new Float32Array(blades), format: 'float32x3' }, aSeat: { buffer: seat, format: 'float32x4', instance: true } }, indexBuffer: new Uint32Array(index), instanceCount: n });
    grass = tufts(seat, n); field = { X, Y, n, seat, tufts };
  }
  // the tufts of the field that grow before the feet of whoever stands at x, y: [distance to the side, then its seat]
  function before(x, y, half) {
    const { X, Y, n, seat } = field, out = [], from = Math.ceil((y + 7) / Y * n), to = floor((y + 19) / Y * n);
    for (let i = from; i <= to; i++) { const k = mod(i, n) * 4, dx = mod(seat[k] * X - x + X / 2, X) - X / 2; if (abs(dx) < half) out.push([dx, seat[k], seat[k + 1], seat[k + 2], seat[k + 3]]); } return out;
  }

  // clumps and flowers: pictures too, but bent by the shader. One of them: foot, size, place in the sheet
  const floraProgram = program(`in vec2 aAt; in vec4 aFoot; in vec4 aPic; out vec2 vPic; ${NOISE} ${PLACE}
    void main() { vec2 p = aFoot.xy, q = (p - uHero.xy) * vec2(1.0, 2.2); float up = 1.0 - aAt.y, d = length(q), gust = noise(p / vec2(230.0, 120.0) + vec2(uTime * 0.62, uTime * 0.12)), lean = -0.05 - 0.55 * gust * gust + 0.05 * sin(uTime * 3.6 + p.x * 0.05) + smoothstep(62.0, 10.0, d) * (q.x < 0.0 ? -0.9 : 0.9);
      vPic = aPic.xy + aAt * aPic.zw; gl_Position = place(p + vec2((aAt.x - 0.5) * aFoot.z + sin(lean) * up * aFoot.w, -cos(lean) * up * aFoot.w)); }`, 'in vec2 vPic; out vec4 color; uniform sampler2D uFlora; void main() { color = texture(uFlora, vPic); }');

  // ---- pictures made once
  const GLOW = pic(128, 128, (c) => { glow(c, 64, 64, 64, 64, '255,164,62', 0.26); glow(c, 64, 64, 22, 20, '255,206,120', 0.3); });
  const SEED = pic(8, 8, (c) => glow(c, 4, 4, 4, 4, '255,246,214', 1)), BIT = pic(8, 4, (c) => { c.fillStyle = land.bit; c.beginPath(); c.ellipse(4, 2, 4, 1.4, 0, 0, 7); c.fill(); });
  const SAILS = pic(270, 270, (c) => { c.translate(135, 135); c.scale(1 / 0.94, 1); c.translate(1, 186); sails(c, 0); }), DUCK = pic(56, 40, (c) => { c.translate(26, 26); duck(c, 0, 0, 1, 0); }), WADE = pic(110, 44, (c) => { glow(c, 55, 22, 46, 14, '66,128,118', 0.95); c.strokeStyle = 'rgba(228,246,226,.6)'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(55, 19, 30, 9, 0, 0.1, PI - 0.1); c.stroke(); });
  const SHADE = pic(64, 64, (c) => glow(c, 32, 32, 32, 32, '6,18,4', 0.7));
  const PUFF = pic(64, 64, (c) => glow(c, 32, 32, 32, 32, '236,252,248', 0.8));
  const VEIL = pic(150, 222, (c) => { const g = c.createLinearGradient(0, 0, 0, 222); g.addColorStop(0, 'rgba(46,128,130,.85)'); g.addColorStop(0.07, 'rgba(214,248,240,.55)'); g.addColorStop(0.2, 'rgba(120,200,194,.12)'); g.addColorStop(0.7, 'rgba(220,250,244,0)'); g.addColorStop(1, 'rgba(236,255,250,.85)'); c.fillStyle = g; c.fillRect(0, 0, 150, 222); });
  let cascade = null; const falling = () => cascade ||= (() => { // a strip of falling water that joins on to itself; not in a sheet, as it repeats
    const cv = document.createElement('canvas'), W = 128, H = 256, r = random(12); cv.width = W; cv.height = H; const c = cv.getContext('2d'), g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#3a8f93'); g.addColorStop(0.5, '#62b6b2'); g.addColorStop(1, '#3a8f93'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.lineCap = 'round';
    for (let i = 0; i < 150; i++) { const x = r() * W, y = r() * H, l = 40 + r() * 120; c.strokeStyle = r() < 0.72 ? `rgba(240,255,252,${0.12 + r() * 0.5})` : `rgba(28,110,116,${0.1 + r() * 0.25})`; c.lineWidth = 1 + r() * 4; for (const dy of [0, -H]) { c.beginPath(); c.moveTo(x, y + dy); c.lineTo(x, y + l + dy); c.stroke(); } }
    const t = P.Texture.from(cv); t.source.addressMode = 'repeat'; return t;
  })();
  const PETAL = pic(12, 12, (c) => shape(c, 'M1 6Q4 0 11 3L9 6 11 9Q4 12 1 6Z', '#f7b7c6')), LEAF = pic(28, 20, (c) => { c.translate(15, 10); shape(c, 'M-11 0Q0-10 12 0 0 10-11 0Z', '#e08b3e'); c.strokeStyle = '#b9652a'; c.lineWidth = 1.3; c.stroke(new Path2D('M-15 0H8')); });
  const WING = [['#f6ab45', '#c9742a'], ['#8fbfe6', '#5b8cc0'], ['#fff6d8', '#d9b95a']].map(([col, rim]) => pic(16, 20, (c) => { oval(c, 5, 14, 4.5, 4.5, rim, 0.4); oval(c, 8, 7, 7, 5.5, rim, -0.5); oval(c, 7.5, 7, 5, 3.8, col, -0.5); oval(c, 5, 14, 2.8, 2.8, col); }));
  const tall = (k) => min(57, max(9, Math.round(k.h / 3) * 3)), tufts = {};
  const tuft = (k) => { const n = abs(floor(k.x)) % 2, tone = Math.round(k.blades.reduce((s, b) => s + b.tone, 0) / k.blades.length); return painted(tall(k), tone, n); };
  const painted = (h, tone, n) => { // a clump, by height and tone
    const key = [h, tone, n].join(); return (tufts[key] ||= pic(h * 2.4, h * 1.7, (c) => { const q = clump(random(h * 31 + n), h * 1.2, h * 1.7 - 2, h, tone / 5, 6); if (h > 24) for (const b of q.blades) { b.dx *= 0.5; b.lean *= 0.7; b.w = 1.8; } drawClumps(c, [q], () => 0, PAL); }, flora)); };
  const bloomed = new Map(), flower = (art) => { if (!bloomed.has(art)) bloomed.set(art, pic(18, 34, (c) => { c.strokeStyle = land.stem; c.lineWidth = 1.5; c.beginPath(); c.moveTo(9, 34); c.quadraticCurveTo(8, 20, 9, 9); c.stroke(); c.drawImage(art, 0, 0, 18, 18); }, flora)); return bloomed.get(art); };

  // The ground is painted in a worker, as one square takes longer than a frame. A page opened from a file may only start it from its own text.
  let painter = null; const arrived = [];
  try {
    const setting = { innerWidth, innerHeight, devicePixelRatio }, code = `Object.assign(self, ${JSON.stringify(setting)}, { window: self, matchMedia: () => ({ matches: false }) });
      const plain = OffscreenCanvas.prototype.getContext; OffscreenCanvas.prototype.getContext = function (kind, o) { return plain.call(this, kind, { ...o, willReadFrequently: true }); };
      self.document = { createElement: () => Object.assign(new OffscreenCanvas(1, 1), { style: {}, remove() {} }), getElementById: () => ({ append() {} }) };
      (${treesCode})(self); (${sceneCode})(self); (${landsCode})(); const land = Lands.${kind}(true);
      onmessage = ({ data: [x, y] }) => { const q = land.chunk(x, y); land.paint(q); const b = q.cv.transferToImageBitmap(); q.cv = null; if (land.chunks.size > 400) land.chunks.clear(); postMessage([x, y, b], [b]); };`;
    painter = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
    painter.onmessage = ({ data }) => arrived.push(data);
    painter.onerror = () => { painter = null; for (const q of land.chunks.values()) q.asked = false; }; // then it is painted here, as slowly as that may be
  } catch { painter = null; }

  const SAVED = `cursor-${kind}`; // what has been brought home, till all of it is
  const world = land, cam = { x: 0, y: 0 }, v = [0, 0];
  window.Scene = class {
    constructor() {
      this.tiles = new P.Container(); this.stand = new P.Container({ sortableChildren: true }); this.water = new P.Container({ sortableChildren: true }); this.under = new P.Container(); this.bed = new P.Container(); this.bed.addChild(this.tiles, this.under); this.made = new Map(); this.shown = ''; this.marks = []; this.t = 0; this.wet = 0; this.bits = []; this.rings = []; this.since_ = 0; this.times = []; this.since = 0; this.coarse = 0;
      const air = this.air = new P.Container(), r = random(3), { kind: drift, n, motes = 0 } = land.drift; this.seeds = Array.from({ length: n + motes }, (_, i) => { const what = i < n ? drift : 'seed'; const s = new P.Sprite({ texture: what === 'seed' ? SEED : PETAL, anchor: 0.5 }); s.k = [r(), r(), 0.6 + r() * 0.8]; s.width = s.height = (what === 'seed' ? 5 : 8) * s.k[2]; s.alpha = 0.75; s.size = s.scale.y; s.leafy = what !== 'seed'; air.addChild(s); return s; });
      this.flies = Array.from({ length: land.butterflies || 0 }, (_, i) => { const o = new P.Container(); for (const s of [1, -1]) { const g = new P.Sprite({ texture: WING[i % 3], anchor: { x: 0, y: 0.5 }, width: 12, height: 15 }); g.side = s * g.scale.x; o.addChild(g); } air.addChild(o); return o; });
      this.hero = new P.Container(); this.skin = null; this.wade = new P.Sprite({ texture: WADE, anchor: 0.5, width: 110, height: 44 }); this.hero.addChild(this.wade); this.bare = 0; this.hero.zIndex = 5; (land.swims ? this.water : this.stand).addChild(this.hero);
      if (land.swims) { // red koi going with the current, and leaves upon it
        this.shoal = Array.from({ length: land.shoal }, (_, i) => ({ u: i * 0.618 % 1, v: 0.1 + 0.8 * ((i + 0.5) / land.shoal), s: 0.66 + r() * 0.2, p: r() * 20, pace: 0.8 + r() * 0.4, off: 0, o: this.fish(0.45 + r() * 0.55) }));
        this.adrift = Array.from({ length: 12 }, (_, i) => ({ u: r(), v: 0.12 + r() * 0.76, p: r() * 9, o: new P.Sprite({ texture: i % 3 ? PETAL : LEAF, anchor: 0.5, zIndex: 12 }) })); for (const a of this.adrift) { const k = 0.8 + r() * 0.5; a.o.width = (a.o.texture === LEAF ? 28 : 12) * k; a.o.height = (a.o.texture === LEAF ? 20 : 12) * k; } this.under.addChild(...this.shoal.map((f) => f.o)); this.water.addChild(...this.adrift.map((f) => f.o));
      }
      if (kind === 'Sheep') { // the lost one is drawn anew each frame, as the hero is
        this.quest = new Quest(world.marksIn(-1700, -1500, 3200, 2100, 0), (x, y) => [...world.chunk(floor(x / CHUNK), floor(y / CHUNK)).blooms, ...this.marks.flatMap((m) => m.blooms)].filter((b) => hypot(b.x - x, (b.y - y) * 1.6) < 90).map((b) => b.art));
        const K = 1.3, lamps = [[62, 204], [122, 208], [240, 206], [302, 202]]; // the oak they are led to is like no other: larger, golden, hung with lanterns
        Object.assign(this.quest.home.things[0], { w: 360 * K, h: 320 * K, hideW: 130 * K, hideH: 210 * K, light: lamps.map(([x, y]) => [(x - 180) * K, (y - 320) * K + 8, 74]), parts: [sprite(360 * K, 320 * K, (c) => {
          c.scale(K, K); c.save(); c.translate(360, 0); c.scale(-1, 1); Trees.oak(c, ['#5c3d14', '#85591c', '#b07b26', '#d19c36', '#e8bd55', '#f8de8c']); c.restore();
          for (const [x, y] of lamps) { c.strokeStyle = '#4a3322'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y - 34); c.lineTo(x, y - 9); c.stroke(); oval(c, x, y, 8, 9.5, '#c9502f'); oval(c, x, y, 5, 8.5, '#f08a3c'); oval(c, x, y + 1, 2.6, 6, '#ffe7a0'); c.fillStyle = '#4a3322'; c.fillRect(x - 4, y - 11, 8, 3); c.fillRect(x - 4, y + 8, 8, 2.5); }
        }).cv] });
        this.lambs = this.quest.lost.map((q) => { const o = new P.Container(), c = sized(240, 240); Object.assign(o, { q, c, drawn: -1, skin: new P.Sprite({ texture: P.Texture.from(c.canvas), anchor: { x: 0.5, y: Sheep.at.cursor }, width: 240, height: 240 }), wade: new P.Sprite({ texture: WADE, anchor: 0.5, width: 110, height: 44, alpha: 0 }) }); o.addChild(o.skin, o.wade); this.stand.addChild(o); return o; });
        this.garland = [[-13, -40], [4, -47], [15, -37], [-4, -34], [-21, -31], [9, -28]].map(([x, y]) => { const o = new P.Sprite({ anchor: 0.5, x, y, visible: false }); this.hero.addChild(o); return o; });
      }
      if (kind === 'Shiba') this.pack();
      if (kind === 'Koi') this.spawn();
      if (this.quest) {
        this.night = nightLayer(); this.glowing = Array.from({ length: 46 }, () => new P.Sprite({ texture: GLOW, anchor: 0.5, blendMode: 'add' })); document.getElementById('goal').hidden = false;
        try { this.quest.restore(JSON.parse(localStorage.getItem(SAVED)) || []); } catch {} this.saved = this.quest.count; // storage may be shut, or hold something else
        if (this.quest.start) { const { x, y } = this.quest.start; cam.x = x - innerWidth / 2; cam.y = y - innerHeight / 2; pet.x = x; pet.y = y; }
      }
      app.stage.addChild(floorLayer, this.water, this.stand, shadeLayer, lightLayer, air); if (this.quest) app.stage.addChild(this.night, ...this.glowing, ...(this.door ? [this.door] : []), ...(this.moon ? [this.moon, this.flash] : [])); this.resize();
    }
    fish(near) { // near the surface 1, near the bed 0: the deeper, the more it takes the colour of the water, and the closer its shadow
      const o = new P.Container(), one = () => new P.Sprite({ texture: tex(land.frames()[0]), anchor: { x: 0.5, y: 66 / 150 }, width: 210, height: 150 }), mix = (a, b) => Math.round(a + (b - a) * near); o.dark = one(); o.dark.tint = 0x052a30; o.dark.alpha = 0.34; o.fall = 10 + 34 * near; o.skin = one(); o.skin.tint = (mix(205, 255) << 16) | (mix(190, 235) << 8) | mix(180, 220); o.skin.alpha = mix(66, 90) / 100; o.addChild(o.dark, o.skin);
      o.wear = (cv) => { o.skin.texture = o.dark.texture = tex(cv); const a = o.rotation, x = o.fall * 0.45 / abs(o.scale.x), y = o.fall / o.scale.y; o.dark.position.set((x * cos(a) + y * sin(a)) * Math.sign(o.scale.x), y * cos(a) - x * sin(a)); }; return o;
    }
    get cam() { return cam; }
    get roams() { return true; }
    get area() { return land.area(cam, this.h, typeof pet === 'undefined' ? { x: this.w / 2 } : pet); }
    ring(x, y) { this.ripple(x + cam.x, y + cam.y, 46); }
    ripple(x, y, size) { if (land.inside ? land.inside(x, y) > 0 : this.marks.some((m) => m.water && m.water(x, y))) { this.rings.push([x, y, 0, size]); if (this.rings.length > 8) this.rings.shift(); } }
    resize() {
      this.w = innerWidth; this.h = innerHeight; const k = this.coarse ? 1 : sharp(); app.renderer.resize(this.w, this.h, k); ground.resize(this.w, this.h, this.coarse ? 1 : k);
      if (this.field) { this.field.destroy(); grass.destroy(true); } sow(this.coarse > 1 ? 255 : 85);
      this.field = new P.Mesh({ geometry: grass, shader: new P.Shader({ glProgram: grassProgram, resources: { shared, own, uGround: ground.source } }) }); app.stage.addChildAt(this.field, 2);
      for (const m of this.fronts || []) { m.geometry.destroy(true); m.destroy(); } this.fronts = land.feet ? [96, 2400].map((most) => { const m = new P.Mesh({ geometry: field.tufts(new Float32Array(most * 4), 1), shader: this.field.shader }); m.most = most; this.stand.addChild(m); return m; }) : []; this.shown = '';
    }
    pan(dt, x, y, on) { // as in the canvas version
      const pull = (p, lo, hi) => { const u = clamp((p - lo) / (hi - lo)) * 2 - 1, k = clamp((abs(u) - 0.42) / 0.5); return Math.sign(u) * k * k * (3 - 2 * k); }, k = 1 - Math.exp(-(on ? 5 : 9) * dt), go = on ? [pull(x, 0, this.w) * 640, pull(y, 60, this.h - 130) * 520] : [0, 0];
      v[0] += (go[0] - v[0]) * k; v[1] += (go[1] - v[1]) * k; if (hypot(...v) < 2) v[0] = v[1] = 0; cam.x += v[0] * dt; cam.y += v[1] * dt; land.bound(cam, this.w, this.h, dt); this.load(); return hypot(...v) > 12;
    }
    load() {
      const range = (pad) => [floor((cam.x - pad) / CHUNK), max(land.top ?? -1e9, floor((cam.y - pad) / CHUNK)), floor((cam.x + this.w + pad) / CHUNK), floor((cam.y + this.h + pad) / CHUNK)], { chunks, chunk, marksIn } = world; let spare = 1;
      const lay = (q, cv) => { q.cv = cv; q.tile = new P.Sprite(P.Texture.from(cv)); q.tile.position.set(q.cx * CHUNK, q.cy * CHUNK); q.tile.width = q.tile.height = CHUNK + 1; this.tiles.addChild(q.tile); };
      const ask = (x, y) => { const q = chunk(x, y); if (q.tile || q.asked) return; if (painter) { q.asked = true; painter.postMessage([x, y]); } else if (spare) { spare = 0; world.paint(q); q.cv.remove?.(); lay(q, q.cv); } };
      for (let k = this.open ? 1 : 99; k && arrived.length; k--) { const [x, y, bitmap] = arrived.shift(), q = chunks.get(`${x},${y}`); if (q && !q.tile) lay(q, bitmap); else bitmap.close(); }
      const [x0, y0, x1, y1] = range(0), [a, b, c, d] = range(CHUNK * 0.8); let bare = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { ask(x, y); if (!chunk(x, y).tile) bare++; } for (let y = b; y <= d; y++) for (let x = a; x <= c; x++) ask(x, y);
      if (!this.open && !bare && this.t > 2) { this.open = true; document.getElementById('cover').classList.add('gone'); }
      const now = [a, b, c, d].join(); if (now === this.shown) { const [e, f, g, h] = range(CHUNK * 1.7); for (let y = f; y <= h; y++) for (let x = e; x <= g; x++) if (!chunks.has(`${x},${y}`)) { chunk(x, y); return; } return; } this.shown = now; // meanwhile, lay out what comes next, one square a frame
      for (const [key, q] of chunks) if (q.cx < a - 1 || q.cx > c + 1 || q.cy < b - 1 || q.cy > d + 1) { if (q.tile) { q.tile.destroy({ texture: true, textureSource: true }); q.cv.close?.(); } chunks.delete(key); }
      const from = []; for (let y = b; y <= d; y++) for (let x = a; x <= c; x++) from.push(chunk(x, y)); this.marks = marksIn(cam.x, cam.y, cam.x + this.w, cam.y + this.h, 960); from.push(...this.marks);
      this.plant(from.flatMap((q) => [...(q.kind ? [] : q.clumps), ...q.blooms])); const want = new Set(from.flatMap((q) => [...(q.kind ? q.clumps : []), ...q.things])); // the clumps at a landmark stand before its walls, as things
      for (const m of this.marks) if (m.kind === 'pond') for (const s of (m.ducks ||= (m.fish ? [0, 1, 2, 3] : [0, 1]).map((k) => ({ k, m, x: m.x, y: m.y, duck: true })))) want.add(s);
      if (this.quest?.bale) want.add(this.quest.bale);
      for (const [s, o] of this.made) if (!want.has(s)) { o.destroy({ children: true }); this.made.delete(s); }
      for (const s of want) if (!this.made.has(s)) { const o = this.make(s); o.position.set(s.x, s.y); o.zIndex = s.pad ? 10 : s.over ? s.y + 400 : s.y; this.made.set(s, o); (s.pad ? this.water : s.duck && s.m.fish ? this.under : this.stand).addChild(o); }
    }
    plant(list) {
      list.sort((a, b) => a.y - b.y); const foot = new Float32Array(list.length * 4), pics = new Float32Array(list.length * 4);
      list.forEach((s, i) => { const t = (s.pick ||= s.blades ? tuft(s) : flower(s.art)), f = t.frame, h = tall(s); foot.set(s.blades ? [s.x, s.y, h * 2.4, h * 1.7] : [s.x, s.y, s.s, s.s / 2 + s.h], i * 4); pics.set([f.x / SHEET, f.y / SHEET, f.width / SHEET, f.height / SHEET], i * 4); });
      const old = this.flora; this.flora = new P.Mesh({ geometry: new P.Geometry({ attributes: { aAt: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' }, aFoot: { buffer: foot, format: 'float32x4', instance: true }, aPic: { buffer: pics, format: 'float32x4', instance: true } }, indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]), instanceCount: list.length }), shader: new P.Shader({ glProgram: floraProgram, resources: { shared, uFlora: flora[0].source } }) });
      app.stage.addChildAt(this.flora, app.stage.getChildIndex(this.stand)); if (old) { old.geometry.destroy(true); old.destroy(); }
    }
    make(s) {
      if (s.pad) { const o = new P.Sprite({ texture: tex(s.pic.cv), anchor: { x: 0.5, y: 0.58 }, width: 116 * s.s, height: 100 * s.s }); return o; }
      if (s.duck && s.m.fish) { const o = this.fish(0.8); o.scale.set(0.4); return o; }
      if (s.duck) return new P.Sprite({ texture: DUCK, anchor: { x: 26 / 56, y: 26 / 40 }, width: 56, height: 40 });
      if (s.blades) { const t = tuft(s), h = tall(s); return new P.Sprite({ texture: t, anchor: { x: 0.5, y: 1 }, width: h * 2.4, height: h * 1.7 }); }
      const o = new P.Container(); o.layers = (s.frames ? [s.frames[0]] : s.parts).map((cv) => new P.Sprite({ texture: tex(cv), anchor: { x: (s.ox ?? s.w / 2) / s.w, y: (s.oy ?? s.h - 8) / s.h }, width: s.w, height: s.h })); o.body = o.layers[0]; if (s.prop) o.addChild(new P.Sprite({ texture: SHADE, anchor: 0.5, x: -14, width: 130, height: 38 })); o.addChild(...o.layers); // the shadows of the others are painted on the ground
      if (s.fall) { // the water bends over the edge, frays at its sides and spreads a little as it falls
        const sheet = (alpha, k) => { const f = new P.TilingSprite({ texture: falling(), width: 150, height: 222, x: -75, y: -214, alpha }); f.tileScale.set(k); return f; }, side = (d) => Array.from({ length: 21 }, (_, i) => { const u = i / 20; return [d * (48 + 13 * u + 3.5 * sin(u * 17 + d) + 2 * sin(u * 41 + d * 2)), -202 + 204 * u]; });
        const shape = new P.Graphics().poly([...[-32, -16, 0, 16, 32].map((x) => [x, -209 + x * x / 180]), ...side(1), [30, 7], [0, 9], [-30, 7], ...side(-1).reverse()].flat()).fill(0xffffff), water = new P.Container(); o.fall = [sheet(1, 0.94), sheet(0.4, 1.5)]; water.addChild(...o.fall, new P.Sprite({ texture: VEIL, x: -75, y: -214, width: 150, height: 222 }), shape); water.mask = shape; o.addChildAt(water, 0);
        o.mist = Array.from({ length: 20 }, () => o.addChild(new P.Sprite({ texture: PUFF, anchor: 0.5 }))); }
      o.lamps = (s.light || []).map(([x, y, R]) => o.addChild(new P.Sprite({ texture: GLOW, anchor: 0.5, x, y, width: R * 1.6, height: R * 1.6, blendMode: 'add' })));
      if (s.draw) { const hub = new P.Container(); hub.position.set(-1, -186); hub.scale.x = 0.94; o.sails = new P.Sprite({ texture: SAILS, anchor: 0.5, width: 270, height: 270 }); hub.addChild(o.sails); o.addChild(hub); } return o;
    }
    draw(t, dt, pet) {
      if (kind === 'Koi') this.carry(dt, pet);
      const { w, h, hero } = this, wet = this.marks.some((m) => m.water && m.water(pet.x, pet.y)); this.wet += ((wet ? 1 : 0) - this.wet) * min(1, dt * 8);
      U.uTime = t; U.uView.set([cam.x, cam.y, w, h]); U.uHero.set([pet.x, pet.y, pet.speed, this.wet]); const ponds = this.marks.filter((m) => m.kind === 'pond' || m.rush); for (let i = 0; i < 3; i++) U.uPonds.set(ponds[i] ? [ponds[i].x, ponds[i].y, mod(ponds[i].x, PI * 2), ponds[i].rush ? 0.5 + this.quest.rush : 1] : [1e6, 1e6, 0, 0], i * 4); for (const q of this.rings) { q[2] += dt / 1.15; q[0] += (land.flow ? 34 : 0) * dt; } this.rings = this.rings.filter((q) => q[2] < 1); U.uFalls.fill(0); this.marks.filter((m) => m.fall).slice(0, 2).forEach((m, i) => U.uFalls.set([...m.fall, 0, 1], i * 4));
      if (land.coves) { const x = cam.x + w / 2; U.uCoves.fill(0); for (let i = 0; i < 3; i++) U.uCoves[i * 4 + 1] = 1; land.coves(x).forEach((q, i) => U.uCoves.set(q, i * 4)); U.uIsles.fill(0); land.islesAt(x).sort((a, b) => abs(a.x - x) - abs(b.x - x)).slice(0, 8).forEach((e, i) => U.uIsles.set([e.x, e.off, e.rx, e.ry], i * 4)); } // shortcut: one landmark to each side of the middle, enough for windows up to about 3000 px
      U.uRings.fill(0); this.rings.forEach((q, i) => U.uRings.set(q, i * 4)); shared.update();
      if (land.swims) {
        if (!this.quest.free) for (const m of this.marks) for (const [x, y, R] of m.walls) { const dx = pet.x - x, dy = pet.y - y, d = hypot(dx, dy); if (d < R && d > 0) { pet.x = x + dx / d * R; pet.y = y + dy / d * R; } } // round the rocks, and never ashore
        pet.via = null; if (!this.quest.free) { land.ashore(pet); pet.y = min(land.low_(pet.x) - 26, max(land.top_(pet.x) + 26, pet.y)); pet.via = land.via(pet, pet.aimX, pet.aimY, cam.x, cam.x + w); } this.since_ += dt; if (!this.quest.free && pet.speed > 70 && this.since_ > 0.16) { this.since_ = 0; this.ripple(pet.x, pet.y, 34 + min(34, pet.speed / 40)); } this.float(t, dt, pet);
      }
      pet.area = this.quest?.phase === 'dragon' ? { top: 60, bottom: h - 60 } : this.area;

      const wind = (x, y) => -0.05 - 0.13 * (1 + sin(t * 1.4 + x * 0.011 + y * 0.017)) + 0.05 * sin(t * 3.6 + x * 0.05), left = cam.x - 230, right = cam.x + w + 230, top = cam.y - 60, low = cam.y + h + 330, rows = [[], []]; if (kind === 'Sheep') this.lead(t, dt, pet, rows[1]); if (kind === 'Shiba') this.fetch(t, dt, pet); if (kind === 'Koi') this.climb(t, dt, pet);
      for (const [s, o] of this.made) {
        if (s.x < left || s.x > right || s.y < top || s.y > low) continue;
        if (s.blades) { const dx = s.x - pet.x, d = hypot(dx, (s.y - pet.y) * 2.2); o.skew.x = wind(s.x, s.y) + (d < 62 ? (1 - d / 62) * (dx < 0 ? -1 : 1) : 0); continue; }
        if (s.pad) { const dx = s.x - pet.x, dy = (s.y - pet.y) / 0.74, R = 46 * s.s + 45, d = hypot(dx, dy) || 1, k = d < R ? (1 - d / R) * 18 : 0, e = 1 - Math.exp(-3 * dt); s.ox += (dx / d * k + 3 * sin(t * 0.7 + s.a) - s.ox) * e; s.oy += (dy / d * k * 0.74 + 2 * sin(t * 0.9 + 2 * s.a) - s.oy) * e; o.position.set(s.x + s.ox, s.y + s.oy); o.rotation = 0.05 * sin(t * 0.6 + s.a); continue; }
        if (s.duck && s.m.fish) { const q = t * (0.2 + 0.03 * s.k) + s.k * 1.7, R = 0.45 + 0.09 * s.k; o.position.set(s.m.x + 250 * R * sin(q), s.m.y + 110 * R * cos(q * 1.3 + s.k)); o.scale.x = abs(o.scale.x) * (cos(q) > 0 ? 1 : -1); o.wear(land.frames()[floor(t * 11 + s.k * 5) % 20]); continue; }
        if (s.duck) { const q = t * 0.13 + s.k * 0.55; o.position.set(s.m.x + 120 * sin(q) + (s.m === this.quest?.pond ? 70 - 140 * this.quest.ducks : 0), s.m.y + 14 + 34 * cos(q * 1.7 + s.k) + 0.8 * sin(t * 2.2 + s.k)); o.scale.x = abs(o.scale.x) * (cos(q) > 0 ? 1 : -1); o.zIndex = floor(o.y); continue; }
        if (s.herd) { if (!s.hop && ((pet.speed > 150 && !(this.quest?.count > 3) && hypot(s.x - pet.x, (s.y - pet.y) * 2) < 95) || (this.quest?.cheer > 0 && Math.random() < dt * 3))) s.hop = 1; s.hop = max(0, s.hop - dt / 0.42); o.body.y = -15 * sin(PI * s.hop);
          if (s.on !== field) { s.on = field; s.tufts = before(s.x, s.y, 36).filter(([dx]) => !s.low || dx > 4); } // a head that is down lies before the grass on its side
          if (!s.hop) { const over = pet.y > s.y && pet.y - s.y < 90; for (const q of s.tufts) if (!over || abs(s.x + q[0] - pet.x) > 36) rows[1].push(q); } }
        if (s.frames) o.body.texture = tex(s.frames[floor(t * s.pace + s.at) % s.frames.length]);
        if (s.sway) o.layers.forEach((b, i) => { b.skew.x = s.sway * (0.7 + i * 0.7) * sin(t * 1.1 + s.x + i * 0.7) + (s.shake ? 0.07 * s.shake * sin(s.shake * 34) : 0); }); if (s.bob) { o.rotation = 0.03 * sin(t * 0.9); o.y = s.y + 2 * sin(t * 1.3); } if (o.sails) o.sails.rotation = t * 0.55;
        if (o.fall) { o.fall[0].tilePosition.y = t * 250; o.fall[1].tilePosition.y = t * 390; o.fall[1].tilePosition.x = 30; o.mist.forEach((m, i) => { const u = mod(t * 0.42 + i * 0.618, 1), k = 34 + 62 * u; m.position.set(78 * sin(i * 2.4) * (0.7 + u * 0.7), 4 - 70 * u * (0.5 + 0.5 * sin(i * 5.1) ** 2)); m.width = k * 1.3; m.height = k; m.alpha = 0.8 * (1 - u) * min(1, u * 6); }); }
        const hides = s.y > pet.y && abs(s.x - pet.x) < (s.hideW || s.w * 0.5) && s.y - pet.y < (s.hideH || s.h * 0.8); o.alpha += ((hides ? 0.45 : 1) - o.alpha) * min(1, dt * 6);
      }

      const cv = document.getElementById('pet'); if (!this.skin) { this.skin = new P.Sprite({ texture: P.Texture.from(cv), anchor: { x: 0.5, y: Pet.at.cursor } }); hero.addChildAt(this.skin, 0); }
      const src = this.skin.texture.source; if (src.pixelWidth !== cv.width) src.resize(cv.width, cv.height, 1); src.update(); this.skin.width = this.skin.height = 240; hero.position.set(pet.x, pet.y); if (!land.swims && abs(hero.zIndex - pet.y) >= 1) hero.zIndex = pet.y; this.wade.alpha = this.wet;
      if (land.feet) { // none over its head when that is down, nor under a leap
        this.bare += ((pet.pose.y > 6 || pet.pose.chY + pet.pose.hdY < 45 ? 1 : 0) - this.bare) * min(1, dt * 10); rows[0] = before(pet.x, pet.y, 32).filter((q) => q[3] > this.bare * 1.1 - 0.05);
        this.fronts.forEach((m, k) => { const b = m.geometry.getBuffer('aSeat'), n = min(m.most, rows[k].length); for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) b.data[i * 4 + c] = rows[k][i][c + 1]; b.update(); m.geometry.instanceCount = n; m.visible = n > 0; m.zIndex = k ? 1e9 : pet.y + 0.5; });
      }

      if (!wet && !land.swims && pet.speed > 260 && this.bits.length < 40 && Math.random() < dt * 34) { const o = new P.Sprite({ texture: BIT, anchor: 0.5, width: 6, height: 3 }); this.stand.addChild(o); this.bits.push({ o, x: pet.x + (Math.random() - 0.5) * 30, y: pet.y, up: 4, vx: (Math.random() - 0.5) * 130, vy: 90 + Math.random() * 90, u: 0 }); } // torn grass
      this.bits = this.bits.filter((b) => { b.u += dt / 0.8; if (b.u >= 1) { b.o.destroy(); return false; } b.vy -= 320 * dt; b.up = max(0, b.up + b.vy * dt); b.x += b.vx * dt; b.o.position.set(b.x, b.y - b.up); b.o.zIndex = floor(b.y) + 2; b.o.rotation += dt * 9; b.o.alpha = 1 - b.u * b.u; return true; });
      for (const s of this.seeds) { const { leafy, k: [u, y, k] } = s, W = w + 60; s.position.set(mod(u * W + t * (leafy ? 26 : -19) * k - cam.x, W) - 30, mod(y * (h + 40) + (leafy ? t * 30 * k : 0) + 24 * sin(t * 0.6 + y * 30) - cam.y, h + 40) - 20); if (leafy) { s.rotation = t * 0.9 + u * 12; s.scale.y = s.size * (0.35 + 0.65 * abs(sin(t * 2.1 + u * 9))); } }
      this.flies.forEach((o, i) => { const q = t * 0.2 + i * 9; o.position.set(mod(i * 317 + 260 * sin(q * 1.3 + i) - cam.x, w + 80) - 40, mod(i * 211 + 170 * sin(q * 1.9) + 9 * sin(t * 3.1 + i) - cam.y, h + 80) - 40); o.visible = o.y + cam.y > 120; for (const g of o.children) g.scale.x = g.side * (0.25 + 0.75 * abs(sin(t * 9 + i))); });

      for (const s of [...sheets, ...flora]) if (s.fresh) { s.source.update(); s.fresh = false; }
      this.tiles.position.set(-cam.x, -cam.y); this.field.position.set(-cam.x, -cam.y); this.flora.position.set(-cam.x, -cam.y); this.water.position.set(-cam.x, -cam.y); this.under.position.set(-cam.x, -cam.y); this.stand.position.set(-cam.x, -cam.y); app.renderer.render({ container: this.bed, target: ground, clear: true, clearColor: land.base }); app.render(); this.watch();
    }
    lead(t, dt, pet, low) { // the lost sheep, what there is to do, and the way
      const { quest: q, w, h } = this; q.update(dt, pet);
      const solid = [pet, ...q.lost.map((o) => o.sheep), ...[...this.made.keys()].filter((m) => m.parts || m.herd)]; // what may stand before a sheep: the grass at its feet, drawn last, must not show through
      for (const o of this.lambs) {
        const s = o.q.sheep, { c } = o; o.visible = abs(s.x - cam.x - w / 2) < w / 2 + 120 && abs(s.y - cam.y - h / 2) < h / 2 + 170; if (!o.visible) continue;
        if (s.state !== 'sleep' || abs(t - o.drawn) > 0.12) { o.drawn = t; c.clearRect(0, 0, 240, 240); c.save(); c.translate(120, 240 * Sheep.at.cursor); c.scale(s.scale, s.scale); Sheep.draw(c, { ...s.pose, yaw: s.pose.yaw + s.yaw }, { coat: 'cream', edge: false }); c.restore(); o.skin.texture.source.update(); } // a sleeper hardly moves
        o.position.set(s.x + (o.q.kind === 'windmill' && o.q.state === 'lost' ? sin(t * 38) : 0), s.y); if (abs(o.zIndex - s.y) >= 1) o.zIndex = s.y; o.wade.alpha += ((this.marks.some((m) => m.water && m.water(s.x, s.y)) ? 1 : 0) - o.wade.alpha) * min(1, dt * 8);
        if (s.pose.y < 6 && s.pose.chY + s.pose.hdY > 45 && !solid.some((m) => m.y > s.y && m.y - s.y < 110 && abs(m.x - s.x) < 80)) low.push(...before(s.x, s.y, 32));
      }
      const bale = this.made.get(q.bale); if (bale) { bale.y = q.bale.y; bale.zIndex = q.bale.y; bale.body.rotation = 0.05 * sin(q.bale.go * 12) * (1 - q.bale.go); }
      this.garland.forEach((o, i) => { const art = q.flowers[i]; o.visible = !!art && pet.action !== 'roll' && pet.action !== 'dizzy'; if (o.visible) { o.texture = tex(art); o.width = o.height = 12; o.y = [-40, -47, -37, -34, -31, -28][i] - pet.pose.y * 0.7 + (Sheep.REST.chY - pet.pose.chY) * 0.6; } });
      const k = this.tell(q); if (k) this.shine(q.home.things[0].light.map(([x]) => [q.home.x + x, q.home.y + 20, 270, 0.75]));
      this.glowing.forEach((o, i) => { o.visible = k > 0; if (!k) return;
        if (i < 20) { const [x, y] = q.home.things[0].light[i % 4]; o.position.set(q.home.x - cam.x + x, q.home.y - cam.y + y); o.width = o.height = [230, 90, 60, 44, 44][i >> 2]; o.alpha = k * (0.92 + 0.08 * sin(t * 5 + i % 4 * 2)); return; } // the lanterns shine through the night; the rest are fireflies
        const a = t * (0.16 + i % 5 * 0.03) + i * 2.4, size = 30 + 16 * sin(t * 1.7 + i * 1.3); o.position.set(q.home.x - cam.x + (90 + i * 17) * sin(a), q.home.y - cam.y - 20 + (40 + i * 7) * cos(a * 1.3 + i) - 40); o.width = o.height = size; o.alpha = k * (0.55 + 0.45 * sin(t * 2.3 + i * 2)); });
    }
    tell(q) { // what there is to do, the way, the night at the end; and keep what has been done
      const { w, h } = this, k = q.night, show = (id, text) => { const e = document.getElementById(id); if (e.textContent !== text) e.textContent = text; return e; }; this.night.visible = k > 0; U.uNight = k;
      show('goal', q.says).classList.toggle('seen', !q.says); const to = q.guide(cam, w, h), e = document.getElementById('guide'); e.hidden = !to;
      if (to) { show('guide-text', to.text); e.style.transform = `translate(${to.x}px, ${to.y}px) translate(-50%, -50%)`; e.lastElementChild.hidden = to.angle === null; e.lastElementChild.style.rotate = `${to.angle}rad`; }
      if (q.count !== this.saved) { this.saved = q.count; try { if (q.count < q.total) localStorage.setItem(SAVED, JSON.stringify(q.names)); else localStorage.removeItem(SAVED); } catch {} }
      return k;
    }
    shine(lamps) { // [x, y, reach, strength]: the nearest to the middle of the screen light the night
      const x = cam.x + this.w / 2, y = cam.y + this.h / 2; U.uLamps.fill(0); lamps.sort((a, b) => hypot(a[0] - x, a[1] - y) - hypot(b[0] - x, b[1] - y)).slice(0, 12).forEach((q, i) => U.uLamps.set(q, i * 4));
    }
    pack() { // the things the wind took, and what hides them
      const q = this.quest = new Fetch(world.marksIn(-3200, 0, 4400, 1700, 0)), add = (texture, w, h, more = {}) => { const o = new P.Sprite({ texture, anchor: 0.5, width: w, height: h, ...more }); this.stand.addChild(o); return o; }, r = random(8), RED = ['#a83a22', '#c9512b', '#dd7235', '#eb9645', '#f6bd62'];
      Shiba.lean = (f, p) => ({ ...p, wag: f.state === 'sleep' ? p.wag : p.wag * 0.3 + q.wag, mouth: q.held ? 0.2 : p.mouth }); // the tail tells how near it is
      const line = (c, d, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.stroke(new Path2D(d)); }, ART = {
        sandal: (c) => { for (const [x, y] of [[0, 0], [13, 9]]) { shape(c, `M${7 + x} ${16 + y}h4v6h-4ZM${19 + x} ${16 + y}h4v6h-4Z`, '#7a4e2c'); shape(c, `M${3 + x} ${12 + y}Q${3 + x} ${8 + y} ${8 + x} ${8 + y}H${23 + x}Q${28 + x} ${9 + y} ${27 + x} ${14 + y}Q${15 + x} ${19 + y} ${4 + x} ${17 + y}Z`, '#c99258', '#7a4e2c', 1); line(c, `M${10 + x} ${8 + y}Q${15 + x} ${5 + y} ${21 + x} ${12 + y}Q${14 + x} ${11 + y} ${11 + x} ${16 + y}`, '#d23f34', 2.4); } },
        fan: (c) => { shape(c, 'M20 37 3 17Q20-3 37 17Z', '#fff4dd', '#b5483a', 1.4); shape(c, 'M20 37 14 30Q20 26 26 30Z', '#8a5a33'); for (const x of [8, 14, 20, 26, 32]) line(c, `M20 34L${x} ${x === 20 ? 8 : 10 + Math.abs(x - 20) * 0.4}`, 'rgba(150,90,60,.45)', 1); oval(c, 20, 15, 5.5, 5.5, '#d8452f'); },
        chime: (c) => { line(c, 'M20 2V8M20 20V27', '#7a6a58', 1.4); shape(c, 'M9 20Q8 7 20 7T31 20Q20 24 9 20Z', 'rgba(170,222,236,.95)', '#4f8fa8', 1.4); oval(c, 15, 13, 2.4, 4, 'rgba(255,255,255,.9)', 0.4); oval(c, 24, 16, 2.6, 2, '#d8452f'); shape(c, 'M16 26H24V38H16Z', '#fff4dd', '#c98a4a', 1); line(c, 'M20 28V35', '#d8452f', 1.6); },
        ball: (c) => { oval(c, 20, 20, 14, 14, '#c93b46'); for (const [a, col] of [[0, '#f6d365'], [1.05, '#fff4dd'], [2.1, '#5fa8a0']]) { c.strokeStyle = col; c.lineWidth = 2.6; c.beginPath(); c.ellipse(20, 20, 13, 5, a, 0, 7); c.stroke(); } oval(c, 15, 13, 3.4, 2.4, 'rgba(255,255,255,.55)', -0.6); },
        scarf: (c) => { shape(c, 'M4 16Q12 7 21 13T36 12Q38 20 30 22T12 25Q4 25 4 16Z', '#3f63a8', '#28406f', 1.2); shape(c, 'M26 20 35 34 28 37 21 23Z', '#5a80c6', '#28406f', 1.2); for (const [x, y] of [[10, 17], [18, 18], [27, 16], [28, 30]]) oval(c, x, y, 1.9, 1.7, '#fff4dd'); },
        lantern: (c) => { shape(c, 'M13 5H27V9H13ZM13 31H27V35H13Z', '#33302d'); shape(c, 'M13 9H27Q36 20 27 31H13Q4 20 13 9Z', '#e2553a'); shape(c, 'M16 9H24Q29 20 24 31H16Q11 20 16 9Z', '#f6a04d'); for (const y of [14, 20, 26]) line(c, `M9 ${y}Q20 ${y + 3} 31 ${y}`, 'rgba(120,34,20,.5)', 1); },
      };
      this.pieces = q.things.map((k) => add(pic(40, 40, ART[k.name]), 40, 40, { anchor: { x: 0.5, y: 0.86 } }));
      const SOIL = pic(90, 40, (c) => { glow(c, 45, 24, 44, 15, '30,18,8', 0.55); for (let i = 0; i < 90; i++) { const a = r() * 7, d = Math.sqrt(r()); oval(c, 45 + cos(a) * d * 28, 24 + sin(a) * d * 8 - (1 - d) * 11, 3 + r() * 2.5, 2 + r() * 1.5, ['#5b4030', '#6d4e39', '#7d5b43', '#4a3325'][i % 4]); } }), HOLE = pic(90, 40, (c) => { for (let i = 0; i < 70; i++) { const a = r() * 7; oval(c, 45 + cos(a) * (30 + r() * 9), 21 + sin(a) * (11 + r() * 5), 3 + r() * 3, 2 + r() * 1.6, ['#6d4e39', '#7d5b43', '#8d6a4e'][i % 3]); } oval(c, 45, 20, 29, 10, '#2a1a12'); oval(c, 45, 23, 24, 6.5, '#3d281c'); });
      this.holes = q.spots.map((s) => [add(HOLE, 90, 40, { x: s.x, y: s.y, zIndex: s.y - 22 }), add(SOIL, 90, 40, { x: s.x, y: s.y, zIndex: s.y - 21 })]);
      const PILE = pic(130, 70, (c) => { glow(c, 65, 52, 62, 16, '8,26,12', 0.6); for (let i = 0; i < 330; i++) { const a = r() * 7, d = Math.sqrt(r()); oval(c, 65 + cos(a) * d * 50, 46 + sin(a) * d * 13 - (1 - d * d) * 25, 5, 2.8, RED[floor(r() * 5)], r() * 3); } }); this.heaps = q.piles.map((s) => add(PILE, 130, 70, { x: s.x, y: s.y - 12, zIndex: s.y }));
      const BODY = pic(70, 44, (c) => { shape(c, 'M6 27 20 20Q34 12 48 17 56 10 62 17L70 20 62 23Q58 32 42 33 26 34 18 28L4 33Z', '#23242e'); shape(c, 'M22 21Q36 15 48 19 40 26 24 25Z', '#3b3e50'); oval(c, 58, 17, 1.6, 1.8, '#ffd77a'); }), FLAP = pic(44, 50, (c) => shape(c, 'M30 48Q16 40 2 8L10 14 12 4 20 14 24 3 30 16 36 8Q44 30 42 46Z', '#2c2e3b', '#1a1b24', 1.2));
      this.bird = new P.Container({ visible: false }); this.wings = [0, 1].map((i) => new P.Sprite({ texture: FLAP, anchor: { x: 0.75, y: 0.95 }, x: i * 5 - 1, y: -4, width: 44, height: 50 })); this.bird.addChild(this.wings[0], new P.Sprite({ texture: BODY, anchor: 0.5, width: 70, height: 44 }), this.wings[1]); this.gloom = add(SHADE, 60, 18, { visible: false }); this.stand.addChild(this.bird);
      this.scents = Array.from({ length: 16 }, () => add(PUFF, 18, 18, { tint: 0xffd9a0, zIndex: 1e8 })); this.wisps = Array.from({ length: 5 }, (_, i) => { const o = new P.Container({ zIndex: 1e8 }); for (const n of [1, -1]) { const g = new P.Sprite({ texture: WING[i % 3], anchor: { x: 0, y: 0.5 }, width: 12, height: 15 }); g.side = n * g.scale.x; o.addChild(g); } this.stand.addChild(o); return o; });
      this.door = add(pic(56, 78, (c) => { const f = c.createLinearGradient(0, 0, 0, 78); f.addColorStop(0, '#ffdf9a'); f.addColorStop(1, '#ffb95c'); c.fillStyle = f; c.fillRect(0, 0, 56, 78); shape(c, 'M15 78Q14 46 21 38L28 35 35 38Q42 46 41 78Z', '#4a2f26'); oval(c, 28, 27, 8, 9.5, '#4a2f26'); oval(c, 28, 16.5, 5, 4, '#4a2f26'); shape(c, 'M37 42 49 28 52 31 42 50Z', '#4a2f26'); shape(c, 'M16 55H40V61H16Z', '#6b4334'); }), 56, 78, { alpha: 0 }); // it goes over the night, see below
      this.dirt = pic(8, 6, (c) => oval(c, 4, 3, 3.6, 2.6, '#6d4e39')); this.fall = pic(12, 8, (c) => oval(c, 6, 4, 5.5, 3, '#dd7235')); 
    }
    fetch(t, dt, pet) { // what became of them; the crow; the scent; the lights
      const { quest: q } = this; q.update(dt, pet);
      for (const b of q.bursts.splice(0)) { if (b.kind === 'splash') { this.ripple(b.x, b.y, 60); this.ripple(b.x, b.y, 34); continue; } for (let i = 0; i < 9; i++) { const soil = b.kind === 'soil', o = new P.Sprite({ texture: soil ? this.dirt : this.fall, anchor: 0.5, width: soil ? 8 : 12, height: soil ? 6 : 8 }); this.stand.addChild(o); this.bits.push({ o, x: b.x + (Math.random() - 0.5) * 40, y: b.y + 4, up: b.up || 4, vx: (Math.random() - 0.5) * 190, vy: (b.up > 99 ? 20 : 120) + Math.random() * 90, u: 0 }); } }
      const p = { ...pet.pose, yaw: pet.pose.yaw + pet.yaw }, k = Shiba.solve(p), CE = Math.sqrt(1 - Shiba.SE ** 2), at = [0, 1, 2].map((i) => k.head[i] - 15 * k.H[1][i] + 24 * k.H[2][i]); // its mouth
      q.things.forEach((s, i) => {
        const o = this.pieces[i], held = s.state === 'held', afloat = s.name === 'ball' && s.state === 'hidden', home = o.parent === this.hero; o.visible = s.state !== 'hidden' || afloat || s.name === 'fan';
        if (held !== home) (held ? this.hero : this.stand).addChild(o);
        if (held) { o.position.set(at[0] * Pet.scale, (at[2] * Shiba.SE - at[1] * CE) * Pet.scale + 14); o.zIndex = k.H[2][2] * CE + k.H[2][1] * Shiba.SE > -0.1 ? 1 : -1; /* behind the head when it looks away */ o.rotation = 0.12 * sin(t * 9) * min(1, pet.speed / 200); return; }
        o.position.set(s.x, s.y - s.z + (afloat ? 4 + 2 * sin(t * 2.4) : 0)); o.rotation = afloat ? 0.2 * sin(t * 1.3) + s.x * 0.03 : s.name === 'fan' && s.state === 'hidden' ? 2.7 + 0.1 * sin(t * 1.5) : 0; o.zIndex = s.state === 'home' ? q.house.y + 31 : s.state === 'beak' ? s.y + 401 : s.name === 'fan' && s.state === 'hidden' ? s.y : s.y + 1;
      });
      q.spots.forEach((s, i) => { const [hole, heap] = this.holes[i], u = s.dug / 6; hole.visible = u > 0; hole.scale.set(hole.scale.x + ((90 / hole.texture.width) * (0.45 + 0.55 * u) - hole.scale.x) * min(1, dt * 14)); hole.alpha = min(1, u * 2); heap.visible = !!s.mound && u < 1; heap.alpha = 1 - u; });
      q.piles.forEach((s, i) => { const o = this.heaps[i]; o.visible = s.gone < 1; o.alpha = 1 - s.gone; });
      const c = q.crow; this.bird.visible = this.gloom.visible = !!c; if (c) { this.bird.position.set(c.x, c.y - c.z); this.bird.scale.x = c.way; this.bird.zIndex = c.y + 400; const beat = sin(t * 17); this.wings[0].scale.y = this.wings[1].scale.y = 50 / this.wings[0].texture.height * (0.15 + 0.85 * beat); this.gloom.position.set(c.x, c.y); this.gloom.zIndex = c.y - 1; this.gloom.alpha = max(0, 1 - c.z / 320); }
      this.scents.forEach((o, i) => { const u = mod(t * 0.42 + i / 16, 1), d = 30 + min(270, max(0, q.reach - 50)) * u, a = q.scent || 0, side = 13 * sin(u * 9 + t * 1.5 + i % 2 * 2); o.visible = q.sniff > 0.02; o.position.set(pet.x + cos(a) * d - sin(a) * side, pet.y - 16 + sin(a) * d * 0.9 + cos(a) * side); o.alpha = q.sniff * 0.95 * sin(PI * u); o.width = o.height = 15 + 12 * u; });
      const L = q.things[5]; this.wisps.forEach((o, i) => { o.visible = L.state === 'hidden'; const a = t * (0.8 + i * 0.13) + i * 1.3; o.position.set(L.x + (16 + i * 5) * sin(a), L.y - 30 + (9 + i * 2) * cos(a * 1.4) + 3 * sin(t * 5 + i)); for (const n of o.children) n.scale.x = n.side * (0.25 + 0.75 * abs(sin(t * 9 + i))); });
      const dark = this.tell(q), open = q.count === q.total, inFront = abs(pet.x - q.house.x + 37) < 62 && pet.y > q.house.y - 30 && pet.y < q.house.y + 60; this.door.position.set(q.house.x - 37 - cam.x, q.house.y - 34 - cam.y); this.door.alpha += ((!open || q.since < 4 ? 0 : inFront ? 0.3 : 1) - this.door.alpha) * min(1, dt * 1.5);
      const spots = [], glow = this.door.alpha, lamps = [[q.house.x - 37, q.house.y + 50, 300, 0.8 * glow]];
      for (const [s, o] of this.made) if (s.light) { const on = q.lit(s.x, s.y) ? 1 : 0.12; o.shine = (o.shine ?? on) + (on - (o.shine ?? on)) * min(1, dt * 1.2); for (const g of o.lamps) g.alpha = o.shine; for (const [x, y, R] of s.light) { spots.push([s.x + x, s.y + y, R * 1.7, 0.4], [s.x + x, s.y + y, R * 0.6, 1]); lamps.push([s.x + x, y < -65 ? s.y + 14 : s.y - 14, 290, 0.95 * o.shine]); } }
      if (dark) this.shine(lamps);
      this.glowing.forEach((o, i) => { const s = spots[i]; o.visible = dark > 0 && !!s; if (!o.visible) return; o.position.set(s[0] - cam.x, s[1] - cam.y); o.width = o.height = s[2]; o.alpha = dark * s[3] * (0.93 + 0.07 * sin(t * 5 + i)); });
    }
    spawn() { // the koi's way up: what its trials are made of, the heron, the dragon
      const over = (x, y) => [...this.made.keys()].some((s) => (s.pad && hypot(s.x + s.ox - x, (s.y + s.oy - y) * 1.3) < 46 * s.s + 24) || (s.over && abs(s.x - x) < 95)) || this.quest.buds.some((b) => hypot(b.x - x, (b.y - y) * 1.3) < 66);
      const q = this.quest = new Climb(world.marksIn(-7800, -900, 8000, 900, 0), land, over), put = (to, texture, w, h, more = {}) => { const o = new P.Sprite({ texture, anchor: 0.5, width: w, height: h, ...more }); to.addChild(o); return o; }, r = random(6);
      const draw = Koi.draw; Koi.draw = (c, p, look = {}) => draw(c, p, look.coat ? look : q.phase === 'free' ? { ...look, coat: 'gold' } : { ...look, gold: q.done.length / 7 });
      const swimmer = (k, s) => { const f = { s, p: r() * 20, pace: 1.2, o: this.fish(0.9) }; Object.assign(f, k); this.under.addChild(f.o); return f; };
      this.fry = q.fry.map(({ x, y }) => swimmer({ x, y }, 0.36)); this.hooked = swimmer({ x: q.caught.x, y: q.caught.y }, 0.8);
      const LOG = pic(110, 74, (c) => { glow(c, 58, 44, 52, 24, '8,40,46', 0.6); c.lineCap = 'round'; for (const [x, y, u, v, w] of [[14, 52, 96, 30, 21], [30, 20, 82, 56, 15]]) { for (const [col, k, d] of [['#4a3322', 1, 2], ['#7a5536', 0.8, 0], ['#a07a50', 0.35, -3]]) { c.strokeStyle = col; c.lineWidth = w * k; c.beginPath(); c.moveTo(x, y + d); c.lineTo(u, v + d); c.stroke(); } oval(c, x, y, w * 0.32, w * 0.42, '#d0a874'); } c.strokeStyle = '#5d8a3a'; c.lineWidth = 4; c.stroke(new Path2D('M46 40Q54 34 62 38')); });
      this.logs = q.logs.map(([x, y], i) => put(this.water, LOG, 110, 74, { x, y, zIndex: 11, rotation: (i % 3 - 1) * 0.35 }));
      const CRUMB = pic(14, 12, (c) => { oval(c, 7, 7, 6, 4.6, '#b98443'); oval(c, 6.5, 6, 5, 3.6, '#f0cf94'); }); this.crumbs = Array.from({ length: 10 }, () => put(this.water, CRUMB, 14, 12, { zIndex: 12, visible: false }));
      this.scale = put(this.stand, pic(34, 34, (c) => { glow(c, 17, 17, 17, 17, '255,226,130', 0.8); shape(c, 'M9 12Q17 6 25 12 26 23 17 28 8 23 9 12Z', '#f0bd45', '#a86f16', 1.4); shape(c, 'M12 13Q17 9 21 12L15 23Q11 19 12 13Z', '#ffe9a3'); }), 34, 34, { x: q.pearl.x, y: q.pearl.y, zIndex: q.pearl.y + 60 });
      const LEAF_ = pic(120, 92, (c) => { c.translate(60, 46); c.scale(1, 0.74); for (const [R, y, col] of [[54, 4, '#3f7a4a'], [54, 0, '#5f9a57'], [49, 0, '#78b068']]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, y); c.arc(0, y, R, 0.75, PI * 2 + 0.35); c.closePath(); c.fill(); } }), petals = (c, list) => { for (const [k, L, W, D, col] of list) for (let i = 0; i < k; i++) { const a = i * PI * 2 / k + k; oval(c, 35 + cos(a) * L, 35 + sin(a) * L * 0.8, D, W, col, a); } };
      const BUD = pic(30, 40, (c) => { shape(c, 'M15 3Q28 18 23 32 15 39 7 32 2 18 15 3Z', '#d9628a', '#a83e66', 1.2); shape(c, 'M15 3Q21 20 15 35 9 20 15 3Z', '#f7a9c0'); shape(c, 'M5 27Q15 34 25 27L22 36Q15 41 8 36Z', '#5f9a57'); }), BLOOM = pic(70, 70, (c) => { petals(c, [[9, 20, 8, 14, '#e87a9f'], [8, 14, 7, 11, '#f7a9c0'], [6, 8, 5.5, 8, '#ffdbe5']]); oval(c, 35, 35, 6, 5, '#ffd25e'); });
      this.buds = q.buds.map(({ x, y }) => { const o = new P.Container({ x, y, zIndex: 11 }); this.water.addChild(o); put(o, LEAF_, 120, 92); o.bud = put(o, BUD, 30, 40, { y: -16 }); o.bloom = put(o, BLOOM, 70, 70, { y: -10 }); o.k = o.bloom.scale.x; return o; });
      this.frog = put(this.water, pic(44, 38, (c) => { for (const s of [-1, 1]) { shape(c, `M${22 + s * 8} 26Q${22 + s * 22} 20 ${22 + s * 17} 33L${22 + s * 7} 33Z`, '#4f8f35', '#2f5f22', 1); } shape(c, 'M22 8Q35 12 33 27 22 37 11 27 9 12 22 8Z', '#79bb45', '#2f5f22', 1.4); oval(c, 22, 26, 7, 5, '#cfe79a'); for (const s of [-1, 1]) { oval(c, 22 + s * 7, 9, 5, 5, '#79bb45'); oval(c, 22 + s * 7, 8, 3, 3, '#fffdf8'); oval(c, 22 + s * 7, 8.5, 1.6, 2, '#17222b'); } c.strokeStyle = '#2f5f22'; c.lineWidth = 1.4; c.stroke(new Path2D('M16 18Q22 22 28 18')); }), 44, 38, { zIndex: 13, x: q.buds[1].x, y: q.buds[1].y }); this.frog.tall = this.frog.scale.y;
      this.petals = Array.from({ length: 16 }, (_, i) => put(this.water, PETAL, 15, 15, { zIndex: 12, visible: false }));
      this.ink = new P.Graphics({ zIndex: 1e8 }); this.stand.addChild(this.ink); // the fishing line, the ring of strength
      const BIRD = pic(220, 170, (c) => { // from below: long neck, broad wings with fingers, legs trailing
        for (const k of [-1, 1]) { shape(c, `M110 66Q${110 + k * 34} 46 ${110 + k * 66} 54 ${110 + k * 92} 62 ${110 + k * 106} 84L${110 + k * 95} 82 ${110 + k * 97} 96 ${110 + k * 85} 89 ${110 + k * 84} 102 ${110 + k * 72} 93Q${110 + k * 40} 88 110 104Z`, '#fff'); shape(c, `M${110 + k * 2} 104L${110 + k * 4} 164 ${110 + k * 7} 164 ${110 + k * 7} 104Z`, '#fff'); }
        shape(c, 'M103 70Q110 58 117 70L118 104 110 124 102 104Z', '#fff'); shape(c, 'M106 70Q100 52 108 40 112 32 107 24L111 2 115 26Q119 36 113 46 109 56 115 70Z', '#fff'); }); this.heron = put(this.stand, BIRD, 220, 170, { zIndex: 1e8, visible: false }); this.heron.k = this.heron.scale.x;
      this.wyrm(); this.moon = new P.Sprite({ texture: PUFF, anchor: 0.5, width: 170, height: 110, blendMode: 'add', visible: false }); this.flash = new P.Sprite({ texture: PUFF, anchor: 0.5, tint: 0xffefb0, visible: false, blendMode: 'add' });
    }
    wyrm() { // the dragon has a canvas of its own, drawn anew each frame like the pet's
      const W = 860, H = 740, k = min(sharp(), 1.5), c = document.createElement('canvas').getContext('2d'); c.canvas.width = W * k; c.canvas.height = H * k;
      this.dragon = new P.Sprite({ texture: P.Texture.from(c.canvas), anchor: 0.5, width: W, height: H, zIndex: 1e7, visible: false }); Object.assign(this.dragon, { c, k, W, H, body: null }); this.stand.addChild(this.dragon);
      addEventListener('pointerdown', (e) => { if (e.button === 0 && !e.target.closest('button, a')) this.quest.hold(true); }); for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => this.quest.hold(false));
    }
    carry(dt, pet) { // the rules, and the water that takes you along: screen and all, or you would only have to point further
      const { quest: q } = this; q.update(dt, pet); if (!onMenu && q.phase === 'swim') { const d = q.push * dt; pet.x += d; cam.x += d; } if (q.phase === 'leap') { cam.x += (q.gate.x - this.w / 2 - cam.x) * min(1, dt * 8); }
    }
    follow(f, i, t, dt, pet) { // one that has turned round: behind you, in a loose wedge
      const a = Math.atan2(cos(pet.yaw) * Koi.SE, sin(pet.yaw)), row = 1 + floor(i / 3), side = (i % 3 - 1) * (52 + 9 * row) + 12 * sin(t * 0.8 + f.p), d = 46 + row * 58, deep = min(150, (land.low_(pet.x) - land.top_(pet.x)) / 3), mid = max(land.top_(pet.x) + deep, min(land.low_(pet.x) - deep, pet.y)), W = { x: pet.x - cos(a) * d - sin(a) * side, y: mid - sin(a) * d * 0.45 + cos(a) * side }; /* round the open water, or they would pile up at the bank */ if (f.x === undefined) { f.x = f.o.x; f.y = f.o.y; f.a = f.o.rotation; }
      if (this.quest.phase === 'dragon') { const u = i / 16, v = (i * 0.618) % 1; W.x = pet.x + (u - 0.5) * 660 + 40 * sin(t * 0.5 + f.p); W.y = land.top_(W.x) + 60 + v * (land.low_(W.x) - land.top_(W.x) - 120); } // all over the water under its light
      const x = f.x, y = f.y, k = 1 - Math.exp(-(1.5 + 0.12 * (i % 5)) * dt); f.x += (W.x - x) * k; f.y += (W.y - y) * k; land.ashore(f); f.y = min(land.low_(f.x) - 30, max(land.top_(f.x) + 30, f.y)); const vx = (f.x - x) / dt, vy = (f.y - y) / dt, go = hypot(vx, vy), to = go > 26 ? Math.atan2(vy, vx) : a; f.a += Math.atan2(sin(to - f.a), cos(to - f.a)) * min(1, dt * 5);
      f.beat = (f.beat || f.p) + (8 + min(18, go / 16)) * dt; f.o.position.set(f.x, f.y); f.o.rotation = f.a; f.o.scale.set(f.s); f.o.wear(land.frames()[floor(f.beat) % 20]);
    }
    climb(t, dt, pet) {
      const { quest: q, w, h, ink } = this, dragon = q.phase === 'dragon', has = (k) => q.done.includes(k), films = land.frames(), circle = (f, x, y, R, pace) => { const a = t * pace + f.p; f.o.position.set(x + R * cos(a), y + R * 0.6 * sin(a)); f.o.rotation = a + PI / 2; f.o.scale.set(f.s); f.o.wear(films[floor(t * 14 + f.p) % 20]); f.x = f.o.x; f.y = f.o.y; f.a = f.o.rotation; };
      for (const b of q.bursts.splice(0)) this.ripple(...b);
      this.fry.forEach((f, i) => { if (q.fry[i].found) this.follow(f, i, t, dt, pet); else { circle(f, q.fry[i].x, q.fry[i].y, 30, 1.6); if (Math.random() < dt * 0.6) this.ripple(f.x, f.y, 30); } });
      this.crumbs.forEach((o, i) => { const c = q.crumbs[i]; o.visible = !!c; if (c) { o.position.set(c.x, c.y + 2 * sin(t * 4 + i)); o.rotation = c.x / 60; } });
      this.scale.visible = !has('falls'); this.scale.alpha = 0.55 + 0.45 * sin(t * 3); this.scale.position.set(q.pearl.x + 14 * sin(t * 1.1), q.pearl.y - 34 + 4 * sin(t * 2.3));
      this.petals.forEach((o, i) => { const F = q.at.fork, x = F.x - 420 + mod(t * 95 + i * 81, 1300), y = land.lane(x, 0.1 + 0.24 * mod(i * 0.618, 1), 7 * sin(x / 50 + i)); o.visible = !has('fork'); o.position.set(x, y); o.rotation = x / 90 + i; });
      this.buds.forEach((o, i) => { const u = q.buds[i].open; o.bud.alpha = 1 - u; o.bloom.visible = u > 0; o.bloom.scale.set(o.k * (0.3 + 0.7 * u + 0.18 * sin(PI * u))); o.rotation = 0.06 * sin(t * 0.7 + i); });
      { const o = this.frog, b = q.buds[q.frog]; o.visible = !!b; if (b) { const dx = b.x + 32 - o.x, dy = b.y - o.y, d = hypot(dx, dy); if (d > 400 && !o.off) { o.position.set(b.x + 32, b.y); } else if (d > 3) { const k = min(1, 420 * dt / d); o.x += dx * k; o.y += dy * k; } o.off = d > 3; o.scale.y = o.tall * (d > 3 ? 1.25 : 1 + 0.05 * sin(t * 5)); } }
      ink.clear(); if (q.caught.tugs < 2) { const f = this.hooked, c = q.caught, L = q.at.landing; f.o.position.set(c.x + 9 * sin(t * 6), c.y + 5 * sin(t * 7.3)); f.o.rotation = 0.35 + 0.35 * sin(t * 5); f.o.scale.set(f.s); f.o.wear(films[floor(t * 24) % 20]); f.x = c.x; f.y = c.y; f.a = 0; const X = L.x - 20, Y = land.low_(L.x) - 150; ink.moveTo(L.x + 4, Y + 78).lineTo(X, Y).stroke({ width: 4, color: 0x8b6238 }); ink.moveTo(X, Y).quadraticCurveTo((X + c.x) / 2, (Y + c.y) / 2 + (c.tugs ? 34 : 12), c.x + 40, c.y + 8).stroke({ width: 1.6, color: 0xfffdf8, alpha: 0.9 }); } else this.follow(this.hooked, 15, t, dt, pet);
      const H = q.heron, bird = this.heron; bird.visible = !!H; if (H) { const down = H.state === 'strike', u = down ? min(1, H.t) : min(1, H.t / 3.6); bird.position.set(H.x, H.y - (down ? 420 * u * u : 0)); bird.tint = down ? 0xffffff : 0x04181f; bird.alpha = down ? 1 - u : 0.12 + 0.4 * u; bird.scale.set(bird.k * (down ? 1.1 + 0.4 * u : 2 - 0.9 * u) * (1 + 0.05 * sin(t * 6)), bird.scale.y); bird.scale.y = bird.k * (down ? 1.1 + 0.4 * u : 2 - 0.9 * u); }
      const home = q.phase === 'leap' ? this.stand : this.water; if (this.hero.parent !== home) { home.addChild(this.hero); this.hero.zIndex = home === this.stand ? 1e7 : 5; } this.hero.visible = !dragon;
      if (q.phase === 'leap') { const y = pet.y - 4, good = q.power >= 0.68; ink.circle(pet.x, y, 62).stroke({ width: 7, color: 0x0b2a2f, alpha: 0.45 }); if (q.power > 0.02) ink.moveTo(pet.x, y - 62).arc(pet.x, y, 62, -PI / 2, -PI / 2 + PI * 2 * q.power).stroke({ width: 7, color: good ? 0xffd24a : 0xe8f6f2 }); if (Math.random() < dt * 5) this.ripple(q.gate.fall[0], q.gate.fall[1] + 70, 70); }
      const age = q.since, burst = dragon ? age : q.phase === 'free' ? age : 9; this.flash.visible = burst < 1.6; if (burst < 1.6) { this.flash.position.set(pet.x - cam.x, pet.y - cam.y - 30); this.flash.width = this.flash.height = 500 + 2600 * burst; this.flash.alpha = (1 - burst / 1.6) ** 1.5; }
      this.dragon.visible = dragon; if (dragon) this.soar(t, dt, pet, min(1, 0.25 + age / 2.2)); else this.dragon.body = null;
      const k = this.tell(q); this.moon.visible = k > 0; { const x = cam.x + w * 0.74; this.moon.position.set(w * 0.74 + 4 * sin(t * 1.3), land.mid(x) - cam.y - 40); this.moon.alpha = 0.55 * k; }
      const lamps = [[pet.x, pet.y, dragon ? 520 : 230, dragon ? 1 : 0.5]], spots = dragon ? [[pet.x, pet.y - 34, 420, 0.8]] : []; if (k) for (const s of this.made.keys()) for (const [x, y, R] of s.light || []) { lamps.push([s.x + x, s.y + 6, 260, 0.8]); spots.push([s.x + x, s.y + y, R * 1.7, 0.4], [s.x + x, s.y + y, R * 0.6, 1]); } if (k) this.shine(lamps);
      this.glowing.forEach((o, i) => { const s = spots[i]; o.visible = k > 0 && !!s; if (!o.visible) return; o.position.set(s[0] - cam.x, s[1] - cam.y); o.width = o.height = s[2]; o.alpha = k * s[3] * (0.93 + 0.07 * sin(t * 5 + i)); });
    }
    soar(t, dt, pet, grown) {
      const o = this.dragon, { c, k, W, H } = o, y = pet.y + 56, body = o.body ||= new Dragon(pet.x, y, PI); body.move(pet.x, y, pet.yaw, dt); // so that its head, high up, is where the pointer leads
      const [a, b] = [0, 1].map((i) => { const v = body.links.map((p) => p[i]); return ((min(...v) + max(...v)) / 2 - v[0]) * grown * (i ? Koi.SE : 1); }); c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H); c.translate(W / 2 - a, H / 2 - b + 30); body.draw(c, t, grown); o.position.set(pet.x + a, y + b - 30); o.texture.source.update();
    }
    float(t, dt, pet) {
      const W = this.w + 500, at = (u, go) => cam.x - 250 + mod(u * W + go - cam.x, W), fast = (v) => 0.45 + 0.55 * sin(PI * v), { top_, low_ } = land, films = land.frames();
      const turned = this.quest.done.length * 2, lost = !this.quest.done.includes('fork') && this.quest.at.fork;
      for (const [i, f] of this.shoal.entries()) {
        if (i < turned) { this.follow(f, i, t, dt, pet); continue; }
        f.go = (f.go || 0) + 40 * f.pace * (0.6 + 0.6 * fast(f.v)) * dt; const x = at(f.u, f.go), way = (X) => land.lane(X, f.v, 9 * sin(X / 170 + f.p)), a = top_(x) + 34, b = low_(x) - 34, y0 = way(x), dx = x - pet.x, dy = y0 + f.off - pet.y, d = hypot(dx, dy * 1.5), shy = d < 105 ? (1 - d / 105) * 46 * (dy < 0 ? -1 : 1) : 0; // they make way
        f.off += (shy - f.off) * (1 - Math.exp(-3.5 * dt)); f.o.position.set(x, min(b + 8, max(a - 8, y0 + f.off))); f.o.rotation = min(0.35, max(-0.35, (shy - f.off) * 0.012)) + Math.atan((way(x + 24) - way(x - 24)) / 48) * 0.8; f.o.scale.set(f.s); f.o.wear(films[floor(t * 13 * f.pace + f.p) % 20]);
      }
      for (const p of this.adrift) { p.go = (p.go || 0) + 62 * fast(p.v) * dt; const x = at(p.u, p.go); p.o.position.set(x, land.lane(x, p.v, 6 * sin(x / 60 + p.p))); p.o.rotation = p.p + 0.6 * sin(t * 0.5 + p.p) + x / 220; p.o.visible = !lost || abs(x - lost.x) > 640 || p.o.y < land.mid(x); } // none comes down the blocked arm
    }
    watch() { // too slow, by the middle one of many frames: less sharp, then less grass
      const now = performance.now(), real = (now - (this.last || now)) / 1000; this.last = now; if (++this.t < 5) return; this.times.push(real); this.since += real; if (this.since < 2 || this.times.length < 3) return;
      const mid = this.times.sort((a, b) => a - b)[this.times.length >> 1]; this.fps = Math.round(1 / mid); document.getElementById('fps').textContent = `${this.fps} fps`; this.times = []; this.since = 0; if (mid > 1 / 42 && this.coarse < 2) { this.coarse++; this.resize(); }
    }
  };
  // every picture is made now: one more later on would mean sending its whole sheet to the graphics card again, in the middle of a run
  for (let h = 9; h <= 57; h += 3) for (let tone = 0; tone < 6; tone++) for (const n of [0, 1]) painted(h, tone, n);
  const show = (q) => { for (const s of q.things) for (const cv of s.pad ? [s.pic.cv] : s.frames || s.parts) tex(cv); for (const b of q.blooms) { flower(b.art); if (kind === 'Sheep') tex(b.art); } }, [far, deep] = land.reach;
  for (const m of world.marksIn(650 - far, land.top ?? -deep, 650 + far, deep, 0)) show(m); for (let y = land.top ?? -1; y < 2; y++) for (let x = -2; x < 4; x++) show(world.chunk(x, y)); if (land.frames) land.frames().forEach((cv) => tex(cv));
  document.addEventListener('visibilitychange', () => { if (typeof scene !== 'undefined') Object.assign(scene, { t: 0, times: [], since: 0, last: 0 }); });
  const main = document.createElement('script'); main.src = '../main.js'; document.body.append(main);
})();
