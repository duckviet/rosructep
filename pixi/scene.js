/* The Play view drawn by the graphics card, with PixiJS. The lands come from worlds.js, most pictures from ../scene.js; ../main.js runs the page as ever.
   Back to front: the painted ground with moving water, then all the grass at once, then every thing and animal, with the grass that grows before its feet once more over them, then clouds and light. */
if (new URLSearchParams(location.search).get('pet') !== 'swallow') (async () => { // that one has sky.js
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
    uniform vec4 uView; uniform vec4 uHero; uniform vec4 uPonds[3]; uniform vec4 uRings[8]; uniform vec4 uFalls[2]; uniform float uTime;
    float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return abs(fract((p.x + p.y) * p.x * 7.13) * 2.0 - 1.0); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
    vec2 seat(vec2 i) { return vec2(hash(i), hash(i + 19.7)); }
    float net(vec2 p, float t) { vec2 i = floor(p), f = fract(p); float a = 8.0, b = 8.0; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), s = seat(i + g), q = g + 0.5 + 0.42 * sin(t + 6.283 * s) - f; float d = dot(q, q); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return smoothstep(0.34, 0.0, sqrt(b) - sqrt(a)); }
    float shore(vec4 m, vec2 p) { vec2 q = (p - m.xy) / vec2(270.0, 122.0); float a = atan(q.y, q.x + 1e-5); return length(q) / (1.0 + 0.11 * sin(3.0 * a + m.z) + 0.06 * sin(5.0 * a + 2.0)); }
    ${land.wet || 'float wet(vec2 p) { return (0.985 - min(shore(uPonds[0], p), min(shore(uPonds[1], p), shore(uPonds[2], p)))) * 122.0; }'}
    ${land.grow}`;
  const HEAD = '#version 300 es\nprecision highp float;\n', PLACE = 'uniform mat3 uProjectionMatrix, uWorldTransformMatrix, uTransformMatrix; vec4 place(vec2 p) { return vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(p, 1.0)).xy, 0.0, 1.0); }';
  const shared = new P.UniformGroup({ uView: { value: new Float32Array(4), type: 'vec4<f32>' }, uHero: { value: new Float32Array(4), type: 'vec4<f32>' }, uPonds: { value: new Float32Array(12), type: 'vec4<f32>', size: 3 }, uRings: { value: new Float32Array(32), type: 'vec4<f32>', size: 8 }, uFalls: { value: new Float32Array(8), type: 'vec4<f32>', size: 2 }, ...(land.coves && { uCoves: { value: new Float32Array(12).fill(1), type: 'vec4<f32>', size: 3 }, uIsles: { value: new Float32Array(32), type: 'vec4<f32>', size: 8 } }), uTime: { value: 0, type: 'f32' } }), U = shared.uniforms;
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
        const at = (what, x) => world.marksIn(x, 1100, x + 1200, 1800, 0).find((m) => m.kind === what); this.quest = new Quest(at('poppies', 0), at('oak', 1500)); document.getElementById('goal').hidden = false;
        this.lambArt = sized(240, 240); this.lamb = new P.Sprite({ texture: P.Texture.from(this.lambArt.canvas), anchor: { x: 0.5, y: Sheep.at.cursor }, width: 240, height: 240 }); this.stand.addChild(this.lamb);
      }
      app.stage.addChild(floorLayer, this.water, this.stand, shadeLayer, lightLayer, air); this.resize();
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
      const o = new P.Container(); o.layers = (s.frames ? [s.frames[0]] : s.parts).map((cv) => new P.Sprite({ texture: tex(cv), anchor: { x: (s.ox ?? s.w / 2) / s.w, y: (s.oy ?? s.h - 8) / s.h }, width: s.w, height: s.h })); o.body = o.layers[0]; o.addChild(...o.layers);
      if (s.fall) { // the water bends over the edge, frays at its sides and spreads a little as it falls
        const sheet = (alpha, k) => { const f = new P.TilingSprite({ texture: falling(), width: 150, height: 222, x: -75, y: -214, alpha }); f.tileScale.set(k); return f; }, side = (d) => Array.from({ length: 21 }, (_, i) => { const u = i / 20; return [d * (48 + 13 * u + 3.5 * sin(u * 17 + d) + 2 * sin(u * 41 + d * 2)), -202 + 204 * u]; });
        const shape = new P.Graphics().poly([...[-32, -16, 0, 16, 32].map((x) => [x, -209 + x * x / 180]), ...side(1), [30, 7], [0, 9], [-30, 7], ...side(-1).reverse()].flat()).fill(0xffffff), water = new P.Container(); o.fall = [sheet(1, 0.94), sheet(0.4, 1.5)]; water.addChild(...o.fall, new P.Sprite({ texture: VEIL, x: -75, y: -214, width: 150, height: 222 }), shape); water.mask = shape; o.addChildAt(water, 0);
        o.mist = Array.from({ length: 20 }, () => o.addChild(new P.Sprite({ texture: PUFF, anchor: 0.5 }))); }
      for (const [x, y, R] of s.light || []) o.addChild(new P.Sprite({ texture: GLOW, anchor: 0.5, x, y, width: R * 1.6, height: R * 1.6, blendMode: 'add' }));
      if (s.draw) { const hub = new P.Container(); hub.position.set(-1, -186); hub.scale.x = 0.94; o.sails = new P.Sprite({ texture: SAILS, anchor: 0.5, width: 270, height: 270 }); hub.addChild(o.sails); o.addChild(hub); } return o;
    }
    draw(t, dt, pet) {
      const { w, h, hero } = this, wet = this.marks.some((m) => m.water && m.water(pet.x, pet.y)); this.wet += ((wet ? 1 : 0) - this.wet) * min(1, dt * 8);
      U.uTime = t; U.uView.set([cam.x, cam.y, w, h]); U.uHero.set([pet.x, pet.y, pet.speed, this.wet]); const ponds = this.marks.filter((m) => m.kind === 'pond' || m.rush); for (let i = 0; i < 3; i++) U.uPonds.set(ponds[i] ? [ponds[i].x, ponds[i].y, mod(ponds[i].x, PI * 2), 1] : [1e6, 1e6, 0, 0], i * 4); for (const q of this.rings) { q[2] += dt / 1.15; q[0] += (land.flow ? 34 : 0) * dt; } this.rings = this.rings.filter((q) => q[2] < 1); U.uFalls.fill(0); this.marks.filter((m) => m.fall).slice(0, 2).forEach((m, i) => U.uFalls.set([...m.fall, 0, 1], i * 4));
      if (land.coves) { const x = cam.x + w / 2; U.uCoves.fill(0); for (let i = 0; i < 3; i++) U.uCoves[i * 4 + 1] = 1; land.coves(x).forEach((q, i) => U.uCoves.set(q, i * 4)); U.uIsles.fill(0); land.islesAt(x).sort((a, b) => abs(a.x - x) - abs(b.x - x)).slice(0, 8).forEach((e, i) => U.uIsles.set([e.x, e.off, e.rx, e.ry], i * 4)); } // shortcut: one landmark to each side of the middle, enough for windows up to about 3000 px
      U.uRings.fill(0); this.rings.forEach((q, i) => U.uRings.set(q, i * 4)); shared.update();
      if (land.swims) {
        for (const m of this.marks) for (const [x, y, R] of m.walls) { const dx = pet.x - x, dy = pet.y - y, d = hypot(dx, dy); if (d < R && d > 0) { pet.x = x + dx / d * R; pet.y = y + dy / d * R; } } // round the rocks, and never ashore
        land.ashore(pet); pet.y = min(land.low_(pet.x) - 26, max(land.top_(pet.x) + 26, pet.y)); pet.via = null; pet.via = land.via(pet, pet.aimX, pet.aimY, cam.x, cam.x + w); this.since_ += dt; if (pet.speed > 70 && this.since_ > 0.16) { this.since_ = 0; this.ripple(pet.x, pet.y, 34 + min(34, pet.speed / 40)); } this.float(t, dt, pet);
      }
      pet.area = this.area;

      const wind = (x, y) => -0.05 - 0.13 * (1 + sin(t * 1.4 + x * 0.011 + y * 0.017)) + 0.05 * sin(t * 3.6 + x * 0.05), left = cam.x - 230, right = cam.x + w + 230, top = cam.y - 60, low = cam.y + h + 330, rows = [[], []]; if (this.quest) this.lead(dt, pet, rows[1]);
      for (const [s, o] of this.made) {
        if (s.x < left || s.x > right || s.y < top || s.y > low) continue;
        if (s.blades) { const dx = s.x - pet.x, d = hypot(dx, (s.y - pet.y) * 2.2); o.skew.x = wind(s.x, s.y) + (d < 62 ? (1 - d / 62) * (dx < 0 ? -1 : 1) : 0); continue; }
        if (s.pad) { const dx = s.x - pet.x, dy = (s.y - pet.y) / 0.74, R = 46 * s.s + 45, d = hypot(dx, dy) || 1, k = d < R ? (1 - d / R) * 18 : 0, e = 1 - Math.exp(-3 * dt); s.ox += (dx / d * k + 3 * sin(t * 0.7 + s.a) - s.ox) * e; s.oy += (dy / d * k * 0.74 + 2 * sin(t * 0.9 + 2 * s.a) - s.oy) * e; o.position.set(s.x + s.ox, s.y + s.oy); o.rotation = 0.05 * sin(t * 0.6 + s.a); continue; }
        if (s.duck && s.m.fish) { const q = t * (0.2 + 0.03 * s.k) + s.k * 1.7, R = 0.45 + 0.09 * s.k; o.position.set(s.m.x + 250 * R * sin(q), s.m.y + 110 * R * cos(q * 1.3 + s.k)); o.scale.x = abs(o.scale.x) * (cos(q) > 0 ? 1 : -1); o.wear(land.frames()[floor(t * 11 + s.k * 5) % 20]); continue; }
        if (s.duck) { const q = t * 0.13 + s.k * 0.55; o.position.set(s.m.x + 120 * sin(q), s.m.y + 14 + 34 * cos(q * 1.7 + s.k) + 0.8 * sin(t * 2.2 + s.k)); o.scale.x = abs(o.scale.x) * (cos(q) > 0 ? 1 : -1); o.zIndex = floor(o.y); continue; }
        if (s.herd) { if (!s.hop && ((pet.speed > 150 && hypot(s.x - pet.x, (s.y - pet.y) * 2) < 95) || (this.quest?.cheer > 0 && Math.random() < dt * 3))) s.hop = 1; s.hop = max(0, s.hop - dt / 0.42); o.body.y = -15 * sin(PI * s.hop);
          if (s.on !== field) { s.on = field; s.tufts = before(s.x, s.y, 36).filter(([dx]) => !s.low || dx > 4); } // a head that is down lies before the grass on its side
          if (!s.hop) { const over = pet.y > s.y && pet.y - s.y < 90; for (const q of s.tufts) if (!over || abs(s.x + q[0] - pet.x) > 36) rows[1].push(q); } }
        if (s.frames) o.body.texture = tex(s.frames[floor(t * s.pace + s.at) % s.frames.length]);
        if (s.sway) o.layers.forEach((b, i) => { b.skew.x = s.sway * (0.7 + i * 0.7) * sin(t * 1.1 + s.x + i * 0.7); }); if (s.bob) { o.rotation = 0.03 * sin(t * 0.9); o.y = s.y + 2 * sin(t * 1.3); } if (o.sails) o.sails.rotation = t * 0.55;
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
    lead(dt, pet, low) { // the lost sheep, what there is to do, and the way
      const { quest: q, lamb, w, h } = this, s = q.sheep, c = this.lambArt, show = (id, text) => { const e = document.getElementById(id); if (e.textContent !== text) e.textContent = text; return e; }; q.update(dt, pet);
      lamb.visible = abs(s.x - cam.x - w / 2) < w / 2 + 120 && abs(s.y - cam.y - h / 2) < h / 2 + 170;
      if (lamb.visible) {
        c.clearRect(0, 0, 240, 240); c.save(); c.translate(120, 240 * Sheep.at.cursor); c.scale(s.scale, s.scale); Sheep.draw(c, { ...s.pose, yaw: s.pose.yaw + s.yaw }, { coat: 'cream', edge: false }); c.restore(); lamb.texture.source.update();
        lamb.position.set(s.x, s.y); if (abs(lamb.zIndex - s.y) >= 1) lamb.zIndex = s.y; if (s.pose.y < 6 && s.pose.chY + s.pose.hdY > 45) low.push(...before(s.x, s.y, 32));
      }
      show('goal', q.says).classList.toggle('seen', !q.says); const to = q.guide(cam, w, h), e = document.getElementById('guide'); e.hidden = !to;
      if (to) { show('guide-text', to.text); e.style.transform = `translate(${to.x}px, ${to.y}px) translate(-50%, -50%)`; e.lastElementChild.style.rotate = `${to.angle}rad`; }
    }
    float(t, dt, pet) {
      const W = this.w + 500, at = (u, go) => cam.x - 250 + mod(u * W + go - cam.x, W), fast = (v) => 0.45 + 0.55 * sin(PI * v), { top_, low_ } = land, films = land.frames();
      for (const f of this.shoal) {
        f.go = (f.go || 0) + 40 * f.pace * (0.6 + 0.6 * fast(f.v)) * dt; const x = at(f.u, f.go), way = (X) => land.lane(X, f.v, 9 * sin(X / 170 + f.p)), a = top_(x) + 34, b = low_(x) - 34, y0 = way(x), dx = x - pet.x, dy = y0 + f.off - pet.y, d = hypot(dx, dy * 1.5), shy = d < 105 ? (1 - d / 105) * 46 * (dy < 0 ? -1 : 1) : 0; // they make way
        f.off += (shy - f.off) * (1 - Math.exp(-3.5 * dt)); f.o.position.set(x, min(b + 8, max(a - 8, y0 + f.off))); f.o.rotation = min(0.35, max(-0.35, (shy - f.off) * 0.012)) + Math.atan((way(x + 24) - way(x - 24)) / 48) * 0.8; f.o.scale.set(f.s); f.o.wear(films[floor(t * 13 * f.pace + f.p) % 20]);
      }
      for (const p of this.adrift) { p.go = (p.go || 0) + 62 * fast(p.v) * dt; const x = at(p.u, p.go); p.o.position.set(x, land.lane(x, p.v, 6 * sin(x / 60 + p.p))); p.o.rotation = p.p + 0.6 * sin(t * 0.5 + p.p) + x / 220; }
    }
    watch() { // too slow, by the middle one of many frames: less sharp, then less grass
      const now = performance.now(), real = (now - (this.last || now)) / 1000; this.last = now; if (++this.t < 5) return; this.times.push(real); this.since += real; if (this.since < 2 || this.times.length < 3) return;
      const mid = this.times.sort((a, b) => a - b)[this.times.length >> 1]; this.fps = Math.round(1 / mid); document.getElementById('fps').textContent = `${this.fps} fps`; this.times = []; this.since = 0; if (mid > 1 / 42 && this.coarse < 2) { this.coarse++; this.resize(); }
    }
  };
  // every picture is made now: one more later on would mean sending its whole sheet to the graphics card again, in the middle of a run
  for (let h = 9; h <= 57; h += 3) for (let tone = 0; tone < 6; tone++) for (const n of [0, 1]) painted(h, tone, n);
  const show = (q) => { for (const s of q.things) for (const cv of s.pad ? [s.pic.cv] : s.frames || s.parts) tex(cv); for (const b of q.blooms) flower(b.art); }, [far, deep] = land.reach;
  for (const m of world.marksIn(650 - far, land.top ?? -deep, 650 + far, deep, 0)) show(m); for (let y = land.top ?? -1; y < 2; y++) for (let x = -2; x < 4; x++) show(world.chunk(x, y)); if (land.frames) land.frames().forEach((cv) => tex(cv));
  document.addEventListener('visibilitychange', () => { if (typeof scene !== 'undefined') Object.assign(scene, { t: 0, times: [], since: 0, last: 0 }); });
  const main = document.createElement('script'); main.src = '../main.js'; document.body.append(main);
})();
