/* The Play view drawn by the graphics card, with PixiJS. The lands come from worlds.js, most pictures from ../scene.js; ../main.js runs the page as ever.
   Back to front: the painted ground with moving water, then all the grass at once, then every thing and animal, with the grass that grows before its feet once more over them, then clouds and light. */
if (!['koi', 'swallow', 'octopus', 'penguin', 'fennec'].includes(new URLSearchParams(location.search).get('pet'))) (async () => { // those have pond.js, sky.js, sea.js, snow.js and sand.js
  'use strict';
  const P = PIXI, { sin, cos, min, max, floor, hypot, abs, PI } = Math, { CHUNK, sails, duck, sprite, glow, oval, shape, clump, drawClumps, random } = Scene.parts;
  const wanted = new URLSearchParams(location.search).get('pet'), kind = { sheep: 'Sheep' }[wanted] || 'Shiba'; // as main.js reads it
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
  try { await app.init({ width: innerWidth, height: innerHeight, resolution: sharp(), autoDensity: true, antialias: false, /* the grass costs three times as much with it, and softens its own edges */ preference: 'webgl', autoStart: false, background: '#2c4b20' }); } catch { location.replace('../index.html' + location.search); return; } // no WebGL: the canvas version
  app.canvas.id = 'stage'; document.getElementById('scene').append(app.canvas);

  const land = Lands[kind](), PAL = land.pal, vec = (a) => `vec3(${a.map((v) => v.toFixed(3))})`, num = (v) => v.toFixed(3);

  // ---- shaders. Positions are in the world, in CSS pixels
  // uView: corner, size. uHero: place, speed, wading. uPonds: middle, phase; their shore is the line of the painted pond (or: middle of rapids). uRings: middle, age 0..1, size
  // wet(): how deep into the water a place is, in pixels
  const NOISE = `
    // hash: there and back, as a jump from 1 to 0 would let a rounding error show as a hard edge
    uniform vec4 uView; uniform vec4 uHero; uniform vec4 uPonds[3]; uniform vec4 uRings[8]; uniform float uTime; uniform float uNight; uniform vec4 uLamps[12];
    float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return abs(fract((p.x + p.y) * p.x * 7.13) * 2.0 - 1.0); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
    vec2 seat(vec2 i) { return vec2(hash(i), hash(i + 19.7)); }
    float net(vec2 p, float t) { vec2 i = floor(p), f = fract(p); float a = 8.0, b = 8.0; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), s = seat(i + g), q = g + 0.5 + 0.42 * sin(t + 6.283 * s) - f; float d = dot(q, q); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return smoothstep(0.34, 0.0, sqrt(b) - sqrt(a)); }
    float shore(vec4 m, vec2 p) { vec2 q = (p - m.xy) / vec2(270.0, 122.0); float a = atan(q.y, q.x + 1e-5); return length(q) / (1.0 + 0.11 * sin(3.0 * a + m.z) + 0.06 * sin(5.0 * a + 2.0)); }
    float wet(vec2 p) { return (0.985 - min(shore(uPonds[0], p), min(shore(uPonds[1], p), shore(uPonds[2], p)))) * 122.0; }
    ${land.grow}`;
  // The Shiba's garden is drawn with wax crayons (wax), the meadow of the sheep blade by blade. Clouds pass over both: every blade or stroke takes the light that falls on its root, so the edge of a shadow is made of blades.
  // Light, wind, height and where grass grows are the same for all blades of a spot, so they are worked out once a frame in a small picture, `lay`: r light, g gust, b height, a grows. It reaches PAD beyond the view
  const wax = kind === 'Shiba', PAD = 80, LAY = `uniform sampler2D uLay; vec4 lay(vec2 p) { return textureLod(uLay, (p - uView.xy + ${PAD}.0) / (uView.zw + ${2 * PAD}.0), 0.0); }
    uniform sampler2D uCast; vec4 thrown(vec2 p) { return textureLod(uCast, (p - uView.xy + ${PAD}.0) / (uView.zw + ${2 * PAD}.0), 0.0); }`; // uCast: r shadows of what stands here, g and b grass trodden down to the right and to the left
  const LIGHT = `float light(vec2 p) { // clouds: a few wide shadows that all drift one way, whole inside, a little frayed at the rim
      vec2 q = p - vec2(uTime * 26.0, uTime * 6.0); q += (vec2(noise(q / 420.0), noise(q / 420.0 + 9.1)) - 0.5) * 170.0;
      float n = noise(q / vec2(640.0, 350.0) + 7.3) * 0.74 + noise(q / vec2(300.0, 170.0) + 3.1) * 0.2 + noise(q / vec2(130.0, 80.0)) * 0.06; return smoothstep(0.38, 0.6, n); }`;
  // four crayons for the grass, from shade to sun; green(): how far a colour of the painted ground is grass, which they then cover
  const CRAYONS = `vec3 crayon(float L) { return L < 0.25 ? vec3(0.09, 0.40, 0.23) : L < 0.5 ? vec3(0.24, 0.57, 0.27) : L < 0.75 ? vec3(0.53, 0.73, 0.31) : vec3(0.88, 0.86, 0.42); } float green(vec3 c) { return smoothstep(0.1, 0.24, (c.g - max(c.r * 0.93, c.b)) / (c.g + 0.01)); }
    float paper(vec2 p) { return noise(p * 0.5) * 0.6 + noise(p * 1.25) * 0.4; }`;
  const HEAD = '#version 300 es\nprecision highp float;\n', PLACE = 'uniform mat3 uProjectionMatrix, uWorldTransformMatrix, uTransformMatrix; vec4 place(vec2 p) { return vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(p, 1.0)).xy, 0.0, 1.0); }';
  const shared = new P.UniformGroup({ uView: { value: new Float32Array(4), type: 'vec4<f32>' }, uHero: { value: new Float32Array(4), type: 'vec4<f32>' }, uPonds: { value: new Float32Array(12), type: 'vec4<f32>', size: 3 }, uRings: { value: new Float32Array(32), type: 'vec4<f32>', size: 8 }, uTime: { value: 0, type: 'f32' }, uNight: { value: 0, type: 'f32' }, uLamps: { value: new Float32Array(48), type: 'vec4<f32>', size: 12 } }), U = shared.uniforms;
  const program = (vertex, fragment) => P.GlProgram.from({ vertex: HEAD + vertex, fragment: HEAD + fragment });

  const ground = P.RenderTexture.create({ width: innerWidth, height: innerHeight, resolution: sharp() });
  const quad = new P.Geometry({ attributes: { aAt: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' } }, indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]) });
  const [lie, thrown] = [0, 1].map(() => P.RenderTexture.create({ width: innerWidth + 2 * PAD, height: innerHeight + 2 * PAD, resolution: 0.25 }));
  const screen = (body, blend) => { const m = new P.Mesh({ geometry: quad, shader: new P.Shader({ glProgram: program(`in vec2 aAt; out vec2 vAt; ${NOISE} ${PLACE} void main() { vAt = aAt; gl_Position = place(aAt * uView.zw); }`, `in vec2 vAt; out vec4 color; uniform sampler2D uGround; ${NOISE} ${LAY} ${wax ? CRAYONS : ''} void main() { vec2 p = uView.xy + vAt * uView.zw; ${body} }`), resources: { shared, uGround: ground.source, uLay: lie.source, uCast: thrown.source } }) }); if (blend) m.blendMode = blend; return m; };

  const floorLayer = screen(`
    float deep = wet(p), in_ = smoothstep(0.0, 6.7, deep); vec2 at = vAt; vec3 c;
    if (in_ > 0.0) {
      float t = uTime;
      vec2 w = p * vec2(1.0, 2.0); float a = noise(w / 46.0 + vec2(t * 0.35, t * 0.2)), b = noise(w / 19.0 - vec2(t * 0.5, -t * 0.3)); vec2 bend = vec2(a - 0.5, b - 0.5);
      c = texture(uGround, at + bend * 7.0 * in_ / uView.zw).rgb;
      float lit = net(w / 92.0 + bend * 0.7, t * 0.7) * 0.6 + net(w / 57.0 - bend * 0.6 + 4.0, t * 0.9 + 2.0) * 0.4; lit = lit * lit * smoothstep(0.25, 0.8, noise(w / 210.0 + vec2(t * 0.04, 3.0)));
      float spark = smoothstep(0.62, 0.95, noise(w / vec2(26.0, 4.5) + vec2(t * 0.5, t * 0.35)) * (0.55 + 0.6 * b)) * smoothstep(0.45, 0.8, a);
      vec2 q = (p - uHero.xy) * vec2(1.0, 2.4); float d = length(q), ring = uHero.w * smoothstep(0.5, 1.0, sin(d * 0.27 - t * 6.5)) * smoothstep(105.0, 20.0, d) * smoothstep(10.0, 24.0, d);
      c = mix(c, c * 0.86 + vec3(0.02, 0.09, 0.09), in_ * 0.6) + in_ * (vec3(0.62, 0.86, 0.72) * lit * 0.32 + vec3(1.0, 0.98, 0.85) * spark * 0.45 + vec3(0.85, 0.97, 0.9) * ring * 0.45);
      for (int i = 0; i < 8; i++) { vec4 r = uRings[i]; if (r.w > 0.0) c += in_ * vec3(0.85, 0.97, 0.9) * 0.5 * (1.0 - r.z) * smoothstep(3.2 - 1.8 * r.z, 0.0, abs(length((p - r.xy) * vec2(1.0, ${num(1 / 0.42)})) - r.w * (0.2 + r.z))); }
      c += vec3(0.8, 0.95, 0.85) * 0.3 * smoothstep(3.7, 0.0, abs(deep - 5.5 - 1.5 * sin(t * 1.3 + p.x * 0.05)));
    } else c = texture(uGround, at).rgb;
    vec4 m = lay(p); m.r *= 1.0 - 0.85 * thrown(p).r; ${wax ? 'c = mix(c, crayon(m.r * 0.66), green(c) * (1.0 - in_));' : 'c = mix(c, mix(vec3(0.07, 0.2, 0.07), vec3(0.42, 0.55, 0.2), m.r), 0.6 * m.a * (1.0 - in_)); c *= mix(mix(vec3(0.58, 0.68, 0.72), vec3(1.1, 1.08, 0.95), m.r), vec3(1.0), in_ * 0.6);'} color = vec4(c, 1.0);`);
  const shadeLayer = screen(`float dim = ${wax ? 0.45 : 0.75} * (1.0 - lay(p).r), v = length((vAt - 0.5) * vec2(1.0, 0.85)); color = vec4(mix(${land.left ? 'vec3(1.0, 0.97, 0.88)' : 'vec3(1.0, 0.99, 0.94)'}, ${vec(land.dim)}, dim) * (1.0 - ${num(wax ? 0.12 : land.edge)} * smoothstep(0.42, 0.78, v)), 1.0);`, 'multiply');
  const lightLayer = screen(`vec2 q = vAt * vec2(uView.z / uView.w, 1.0); float beams = smoothstep(0.45, 0.85, noise(vec2((q.x ${land.left ? '-' : '+'} q.y * 0.62) * 5.0 + uTime * 0.03, uTime * 0.05))); float sun = smoothstep(1.25, 0.0, distance(vAt, vec2(${land.left ? '-0.02' : '1.02'}, -0.08)));
    float k = (0.1 * beams * smoothstep(1.0, 0.1, vAt.y) + 0.2 * sun * sun) * mix(0.3, 1.0, lay(p).r); color = vec4(${land.left ? 'vec3(1.0, 0.8, 0.44)' : 'vec3(1.0, 0.9, 0.58)'} * k * ${num(wax ? 0.45 : land.sun)}, 0.0);`, 'add');

  // the garden is first painted as ever, on a page of its own, then drawn over in wax: everything shifts a little along the strokes, and the white of the paper shows in its pits. They lie in the world, not on the screen
  const page = wax && P.RenderTexture.create({ width: innerWidth, height: innerHeight, resolution: sharp() });
  const drawing = wax && new P.Mesh({ geometry: quad, shader: new P.Shader({ glProgram: program(`in vec2 aAt; out vec2 vAt; ${NOISE} ${PLACE} void main() { vAt = aAt; gl_Position = place(aAt * uView.zw); }`, `in vec2 vAt; out vec4 color; uniform sampler2D uPage; ${NOISE} ${CRAYONS} void main() {
    vec2 p = uView.xy + vAt * uView.zw, d = vec2(0.75, -0.66), n = vec2(0.66, 0.75), q = vec2(dot(p, d), dot(p, n)); float line = noise(q / vec2(30.0, 2.4)), wide = noise(q / vec2(46.0, 7.0) + 5.0), pits = paper(p);
    vec3 c = texture(uPage, vAt + (d * (line - 0.5) * 3.6 + n * (noise(p / 7.0) - 0.5) * 2.0) / uView.zw).rgb; c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 1.14) * (0.9 + 0.13 * line + 0.1 * wide);
    color = vec4(mix(c, vec3(0.99, 0.97, 0.89) * mix(vec3(1.0), vec3(0.36, 0.42, 0.6), uNight), 0.75 * smoothstep(0.25, 0.14, pits + 0.16 * (line - 0.5))), 1.0); }`), resources: { shared, uPage: page.source } }) });

  // the night at the end of a game: it takes the colour out of everything but what stands in the light. uLamps: foot, reach, strength
  const nightLayer = () => screen(`float k = 0.0; for (int i = 0; i < 12; i++) { vec4 m = uLamps[i]; if (m.w > 0.0) { float d = max(0.0, 1.0 - length((p - m.xy) * vec2(1.0, 1.35)) / m.z); k += m.w * d * d * (3.0 - 2.0 * d); } }
    color = vec4(mix(vec3(1.0), mix(${kind === 'Shiba' ? 'vec3(0.42, 0.49, 0.75)' : 'vec3(0.29, 0.37, 0.63)'}, vec3(1.0, 0.93, 0.78), 1.0 - exp(-1.7 * k)), uNight), 1.0);`, 'multiply');

  // grass: one field that wraps round with the camera
  // the meadow's: thin, long and bent each its own way, one colour from root to tip or nearly so
  const layer = new P.Mesh({ geometry: quad, shader: new P.Shader({ glProgram: program(`in vec2 aAt; out vec2 vAt; ${NOISE} ${PLACE} void main() { vAt = aAt; gl_Position = place(aAt * (uView.zw + ${2 * PAD}.0)); }`, `in vec2 vAt; out vec4 color; ${NOISE} ${LIGHT}
    void main() { vec2 p = uView.xy - ${PAD}.0 + vAt * (uView.zw + ${2 * PAD}.0); color = vec4(light(p), noise(p / vec2(230.0, 120.0) + vec2(uTime * 0.62, uTime * 0.12)), noise(p / vec2(120.0, 62.0)) * 0.6 + noise(p / vec2(31.0, 17.0)) * 0.4, grow(p, 0.5)); }`), resources: { shared } }) }); layer.blendMode = 'none';
  // the garden's: thick strokes that lean one way, planted in their middle. Where the ground is not grass (fallen petals, light of a lamp) they take its colour
  const grassProgram = wax ? program(`
    in vec3 aBlade; in vec4 aSeat; out vec4 vColor; out vec4 vAt; uniform sampler2D uGround; uniform vec2 uSpan; ${NOISE} ${LAY} ${CRAYONS} ${PLACE}
    void main() {
      vec4 r = fract(aSeat.zwzw * vec4(17.3, 23.9, 41.7, 61.1)); vec2 p = aSeat.xy * uSpan; p += uSpan * floor((uView.xy + uView.zw * 0.5 - p) / uSpan + 0.5);
      vec4 m = lay(p), s = thrown(p); m.r *= 1.0 - 0.85 * s.r; float u = aBlade.y - 0.5, trod = min(1.0, s.g + s.b), size = (30.0 + 26.0 * r.z) * smoothstep(0.3, 0.7, m.a) * (1.0 - 0.3 * trod);
      vec2 q = (p - uHero.xy) * vec2(1.0, 2.2); float near = smoothstep(58.0, 14.0, length(q)) * smoothstep(20.0, 260.0, uHero.z);
      float a = 0.85 + (r.w - 0.5) * 0.75 + (noise(p / 260.0) - 0.5) * 0.7 - 0.22 * m.g * m.g + 0.05 * sin(uTime * 2.2 + r.y * 6.3) * m.g + mix((s.g - s.b) * 0.6, (q.x < 0.0 ? -1.0 : 1.0) * 0.6, near);
      vec2 d = vec2(sin(a), -cos(a)), at = p + d * u * size + vec2(-d.y, d.x) * (aBlade.x * (2.0 + 1.1 * r.x) + (r.x - 0.5) * size * 0.5 * (u * u * 4.0 - 0.5));
      vec3 g = textureLod(uGround, (p - uView.xy) / uView.zw, 0.0).rgb; float L = clamp(m.r * 0.56 + 0.07 + m.r * (noise(p / vec2(210.0, 120.0) + 40.0) - 0.42) * 0.75 + (r.y - 0.5) * 0.24, 0.0, 1.0);
      vColor = vec4(mix(g * 1.12, crayon(L), green(g)) * (0.95 + 0.1 * r.z), r.w * 40.0); vAt = vec4(aBlade.xy, at); gl_Position = size < 8.0 ? vec4(2.0, 2.0, 0.0, 1.0) : place(at);
    }`, `in vec4 vColor; in vec4 vAt; out vec4 color; ${NOISE} ${CRAYONS} void main() { float end = 1.0 - abs(vAt.y * 2.0 - 1.0), k = smoothstep(0.24, 0.42, paper(vAt.zw) * 0.7 + noise(vec2(vAt.x * 2.5 + vColor.a, vAt.y * 5.0)) * 0.4) * smoothstep(1.0, 0.6, abs(vAt.x)) * smoothstep(0.0, 0.16, end); color = vec4(vColor.rgb, 1.0) * k * 0.94; }`) : program(`
    in vec3 aBlade; in vec4 aSeat; out vec4 vColor; out vec2 vEdge; uniform vec2 uSpan; ${NOISE} ${LAY} ${PLACE}
    void main() {
      vec4 r = fract(aSeat.zwzw * vec4(17.3, 23.9, 41.7, 61.1) + aBlade.z * vec4(0.37, 0.61, 0.23, 0.79)); // this blade's own numbers
      vec2 p = aSeat.xy * uSpan; p += uSpan * floor((uView.xy + uView.zw * 0.5 - p) / uSpan + 0.5) + (r.xy - 0.5) * vec2(17.0, 9.0);
      vec4 m = lay(p), s = thrown(p); m.r *= 1.0 - 0.85 * s.r; float up = aBlade.y, trod = min(1.0, s.g + s.b), tall = (10.0 + 10.0 * r.z + 9.0 * m.b) * m.a, gust = m.g;
      vec2 q = (p - uHero.xy) * vec2(1.0, 2.2); float near = smoothstep(58.0, 14.0, length(q)) * mix(0.25, 1.0, smoothstep(20.0, 260.0, uHero.z));
      float lean = (r.w - 0.5) * 1.15 + 0.3 - 1.05 * gust * gust + (0.05 + 0.16 * gust) * sin(uTime * mix(2.4, 4.6, r.x) + r.y * 6.3) + mix((s.g - s.b) * 1.25, (q.x < 0.0 ? -1.0 : 1.0) * 1.1, near); tall *= 1.0 - 0.42 * max(near, trod);
      float a = lean * (0.45 + 0.55 * up) + (r.x - 0.5) * 0.7 * up; vec2 at = p + vec2(aBlade.x + sin(a) * tall * up, -cos(a) * tall * up);
      float L = clamp(m.r * 0.9 + 0.1 + (m.b - 0.5) * 0.34 + (r.y - 0.5) * 0.26 + 0.1 * gust * up, 0.0, 1.0); vec3 c = L < 0.5 ? mix(${vec([0.05, 0.19, 0.075])}, ${vec([0.21, 0.43, 0.13])}, L * 2.0) : mix(${vec([0.21, 0.43, 0.13])}, ${vec([0.64, 0.73, 0.34])}, L * 2.0 - 1.0);
      vColor = vec4(c * mix(0.8, 1.1, up) * (0.92 + 0.16 * r.z), 1.0); vEdge = vec2(aBlade.x, 0.85 - 0.6 * up * up); gl_Position = tall < 2.5 ? vec4(2.0, 2.0, 0.0, 1.0) : place(at);
    }`, 'in vec4 vColor; in vec2 vEdge; out vec4 color; void main() { color = vColor * clamp(vEdge.y + 0.5 - abs(vEdge.x), 0.0, 1.0); }');
  const feet = land.feet && !wax; // grass drawn once more before the feet; in a drawing the animal lies on top
  const own = new P.UniformGroup({ uSpan: { value: new Float32Array(2), type: 'vec2<f32>' } }); let grass = null, field = null;
  function sow(room) { // further tufts first, so that the nearer ones cover them
    const X = innerWidth + 160, Y = innerHeight + 120, n = floor(X * Y / room), r = random(5), seat = new Float32Array(n * 4), blades = [], index = []; own.uniforms.uSpan.set([X, Y]); own.update();
    for (let i = 0; i < n; i++) seat.set([r(), i / n, r(), (r() - 0.5) * 0.5], i * 4);
    for (let b = 0; b < (wax ? 1 : 3); b++) { const k = blades.length / 3; /* the foot is always covered */ for (const u of wax ? [0, 0.5, 1] : [0.2, 0.6, 1]) { const w = wax ? 1 : 1 - 0.35 * u; blades.push(-w, u, b, w, u, b); } index.push(k, k + 1, k + 3, k, k + 3, k + 2, k + 2, k + 3, k + 5, k + 2, k + 5, k + 4); }
    const tufts = (seat, n) => new P.Geometry({ attributes: { aBlade: { buffer: new Float32Array(blades), format: 'float32x3' }, aSeat: { buffer: seat, format: 'float32x4', instance: true } }, indexBuffer: new Uint32Array(index), instanceCount: n });
    const order = seat.slice(); for (let i = n - 1; i > 0; i--) { const j = floor(r() * (i + 1)) * 4, k = i * 4, q = order.slice(k, k + 4); order.copyWithin(k, j, j + 4); order.set(q, j); } // in any order, like fur: in rows, the seam where the field wraps round would show
    grass = tufts(order, n); field = { X, Y, n, seat, tufts };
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
  const SAILART = sprite(270, 270, (c) => { c.translate(135, 135); c.scale(1 / 0.94, 1); c.translate(1, 186); sails(c, 0); }).cv, SAILS = tex(SAILART), DUCK = pic(56, 40, (c) => { c.translate(26, 26); duck(c, 0, 0, 1, 0); }), WADE = pic(110, 44, (c) => { glow(c, 55, 22, 46, 14, '66,128,118', 0.95); c.strokeStyle = 'rgba(228,246,226,.6)'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(55, 19, 30, 9, 0, 0.1, PI - 0.1); c.stroke(); });
  const SHADE = pic(64, 64, (c) => glow(c, 32, 32, 32, 32, '6,18,4', 0.7));
  // the shadow of a picture: its own outline, small, laid over to the side away from the sun
  const outlines = new Map(), outline = (cv) => { if (!outlines.has(cv)) { const c = document.createElement('canvas').getContext('2d'); c.canvas.width = Math.ceil(cv.width / 3); c.canvas.height = Math.ceil(cv.height / 3); c.drawImage(cv, 0, 0, c.canvas.width, c.canvas.height); c.globalCompositeOperation = 'source-in'; c.fillStyle = '#f00'; c.fillRect(0, 0, 999, 999); outlines.set(cv, P.Texture.from(c.canvas)); } return outlines.get(cv); };
  const LAID = new P.Matrix(1, 0, land.left ? -0.92 : 0.92, -0.38, 0, 0), TREAD = pic(64, 64, (c) => { glow(c, 32, 32, 32, 32, '255,255,255', 1); glow(c, 32, 32, 26, 26, '255,255,255', 1); });
  const PUFF = pic(64, 64, (c) => glow(c, 32, 32, 32, 32, '236,252,248', 0.8));

  const PETAL = pic(12, 12, (c) => shape(c, 'M1 6Q4 0 11 3L9 6 11 9Q4 12 1 6Z', '#f7b7c6'));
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
      this.tiles = new P.Container(); this.stand = new P.Container({ sortableChildren: true }); this.under = new P.Container(); this.bed = new P.Container(); this.bed.addChild(this.tiles, this.under); this.made = new Map(); this.shown = ''; this.marks = []; this.t = 0; this.wet = 0; this.cast = new P.Container(); this.trail = []; this.trod = [0, 0]; this.bits = []; this.rings = []; this.times = []; this.since = 0; this.coarse = 0;
      const air = this.air = new P.Container(), r = random(3), { kind: drift, n, motes = 0 } = land.drift; this.seeds = Array.from({ length: n + motes }, (_, i) => { const what = i < n ? drift : 'seed'; const s = new P.Sprite({ texture: what === 'seed' ? SEED : PETAL, anchor: 0.5 }); s.k = [r(), r(), 0.6 + r() * 0.8]; s.width = s.height = (what === 'seed' ? 5 : 8) * s.k[2]; s.alpha = 0.75; s.size = s.scale.y; s.leafy = what !== 'seed'; air.addChild(s); return s; });
      this.flies = Array.from({ length: land.butterflies || 0 }, (_, i) => { const o = new P.Container(); for (const s of [1, -1]) { const g = new P.Sprite({ texture: WING[i % 3], anchor: { x: 0, y: 0.5 }, width: 12, height: 15 }); g.side = s * g.scale.x; o.addChild(g); } air.addChild(o); return o; });
      this.hero = new P.Container(); this.skin = null; this.wade = new P.Sprite({ texture: WADE, anchor: 0.5, width: 110, height: 44 }); this.hero.addChild(this.wade); this.bare = 0; this.stand.addChild(this.hero);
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
      if (this.quest) {
        this.night = nightLayer(); this.glowing = Array.from({ length: 46 }, () => new P.Sprite({ texture: GLOW, anchor: 0.5, blendMode: 'add' })); document.getElementById('goal').hidden = false;
        try { this.quest.restore(JSON.parse(localStorage.getItem(SAVED)) || []); } catch {} this.saved = this.quest.count; // storage may be shut, or hold something else
      }
      app.stage.addChild(floorLayer, this.stand, shadeLayer, lightLayer, air); if (this.quest) app.stage.addChild(this.night, ...this.glowing, ...(this.door ? [this.door] : [])); this.resize();
    }
    fish(near) { // near the surface 1, near the bed 0: the deeper, the more it takes the colour of the water, and the closer its shadow
      const o = new P.Container(), one = () => new P.Sprite({ texture: tex(land.frames()[0]), anchor: { x: 0.5, y: 66 / 150 }, width: 210, height: 150 }), mix = (a, b) => Math.round(a + (b - a) * near); o.dark = one(); o.dark.tint = 0x052a30; o.dark.alpha = 0.34; o.fall = 10 + 34 * near; o.skin = one(); o.skin.tint = (mix(205, 255) << 16) | (mix(190, 235) << 8) | mix(180, 220); o.skin.alpha = mix(66, 90) / 100; o.addChild(o.dark, o.skin);
      o.wear = (cv) => { o.skin.texture = o.dark.texture = tex(cv); const a = o.rotation, x = o.fall * 0.45 / abs(o.scale.x), y = o.fall / o.scale.y; o.dark.position.set((x * cos(a) + y * sin(a)) * Math.sign(o.scale.x), y * cos(a) - x * sin(a)); }; return o;
    }
    get cam() { return cam; }
    get roams() { return true; }
    get area() { return land.area(cam, this.h, typeof pet === 'undefined' ? { x: this.w / 2 } : pet); }
    ring(x, y) { this.ripple(x + cam.x, y + cam.y, 46); }
    ripple(x, y, size) { if (this.marks.some((m) => m.water && m.water(x, y))) { this.rings.push([x, y, 0, size]); if (this.rings.length > 8) this.rings.shift(); } }
    resize() {
      this.w = innerWidth; this.h = innerHeight; const k = this.coarse ? 1 : sharp(); app.renderer.resize(this.w, this.h, k); ground.resize(this.w, this.h, this.coarse ? 1 : k); if (wax) page.resize(this.w, this.h, k);
      if (this.field) { this.field.destroy(); grass.destroy(true); } for (const o of [lie, thrown]) o.resize(this.w + 2 * PAD, this.h + 2 * PAD, 0.25); sow((this.coarse > 1 ? 3 : 1) * (wax ? 62 : 52));
      this.field = new P.Mesh({ geometry: grass, shader: new P.Shader({ glProgram: grassProgram, resources: { shared, own, uLay: lie.source, uCast: thrown.source, ...(wax && { uGround: ground.source }) } }) }); app.stage.addChildAt(this.field, 1);
      for (const m of this.fronts || []) { m.geometry.destroy(true); m.destroy(); } this.fronts = feet ? [96, 2400].map((most) => { const m = new P.Mesh({ geometry: field.tufts(new Float32Array(most * 4), 1), shader: this.field.shader }); m.most = most; this.stand.addChild(m); return m; }) : []; this.shown = '';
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
      this.plant(from.flatMap((q) => [...q.blooms])); const want = new Set(from.flatMap((q) => [...(q.kind === 'pond' ? q.clumps : []), ...q.things])); // the reeds round a pond
      for (const m of this.marks) if (m.kind === 'pond') for (const s of (m.ducks ||= (m.fish ? [0, 1, 2, 3] : [0, 1]).map((k) => ({ k, m, x: m.x, y: m.y, duck: true })))) want.add(s);
      if (this.quest?.bale) want.add(this.quest.bale);
      for (const [s, o] of this.made) if (!want.has(s)) { o.cast?.destroy({ children: true }); o.destroy({ children: true }); this.made.delete(s); }
      for (const s of want) if (!this.made.has(s)) { const o = this.make(s); o.position.set(s.x, s.y); o.zIndex = s.y; this.made.set(s, o); (s.duck && s.m.fish ? this.under : this.stand).addChild(o); }
    }
    plant(list) {
      list.sort((a, b) => a.y - b.y); const foot = new Float32Array(list.length * 4), pics = new Float32Array(list.length * 4);
      list.forEach((s, i) => { const t = (s.pick ||= s.blades ? tuft(s) : flower(s.art)), f = t.frame, h = tall(s); foot.set(s.blades ? [s.x, s.y, h * 2.4, h * 1.7] : [s.x, s.y, s.s, s.s / 2 + s.h], i * 4); pics.set([f.x / SHEET, f.y / SHEET, f.width / SHEET, f.height / SHEET], i * 4); });
      const old = this.flora; this.flora = new P.Mesh({ geometry: new P.Geometry({ attributes: { aAt: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' }, aFoot: { buffer: foot, format: 'float32x4', instance: true }, aPic: { buffer: pics, format: 'float32x4', instance: true } }, indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]), instanceCount: list.length }), shader: new P.Shader({ glProgram: floraProgram, resources: { shared, uFlora: flora[0].source } }) });
      app.stage.addChildAt(this.flora, app.stage.getChildIndex(this.stand)); if (old) { old.geometry.destroy(true); old.destroy(); }
    }
    make(s) {
      if (s.duck && s.m.fish) { const o = this.fish(0.8); o.scale.set(0.4); return o; }
      if (s.duck) return new P.Sprite({ texture: DUCK, anchor: { x: 26 / 56, y: 26 / 40 }, width: 56, height: 40 });
      if (s.blades) { const t = tuft(s), h = tall(s); return new P.Sprite({ texture: t, anchor: { x: 0.5, y: 1 }, width: h * 2.4, height: h * 1.7 }); }
      const o = new P.Container(); o.layers = (s.frames ? [s.frames[0]] : s.parts).map((cv) => new P.Sprite({ texture: tex(cv), anchor: { x: (s.ox ?? s.w / 2) / s.w, y: (s.oy ?? s.h - 8) / s.h }, width: s.w, height: s.h })); o.body = o.layers[0]; o.addChild(...o.layers); // the shadows of the others are painted on the ground
      o.lamps = (s.light || []).map(([x, y, R]) => o.addChild(new P.Sprite({ texture: GLOW, anchor: 0.5, x, y, width: R * 1.6, height: R * 1.6, blendMode: 'add' })));
      if (s.draw) { const hub = new P.Container(); hub.position.set(-1, -186); hub.scale.x = 0.94; o.sails = new P.Sprite({ texture: SAILS, anchor: 0.5, width: 270, height: 270 }); hub.addChild(o.sails); o.addChild(hub); }
      if (s.parts) { // it lies in the light the blades take, not on the picture
        o.cast = new P.Container(); o.cast.setFromMatrix(LAID); const black = (cv, at) => o.cast.addChild(new P.Sprite({ texture: outline(cv), blendMode: 'max', ...at })); s.parts.forEach((cv, i) => { const { x, y } = o.layers[i].anchor; black(cv, { anchor: { x, y }, width: s.w, height: s.h }); }); if (o.sails) o.turn = black(SAILART, { anchor: 0.5, x: -1, y: -186, width: 270 * 0.94, height: 270 }); this.cast.addChild(o.cast);
      } return o;
    }
    draw(t, dt, pet) {
      const { w, h, hero } = this, wet = this.marks.some((m) => m.water && m.water(pet.x, pet.y)); this.wet += ((wet ? 1 : 0) - this.wet) * min(1, dt * 8);
      U.uTime = t; U.uView.set([cam.x, cam.y, w, h]); U.uHero.set([pet.x, pet.y, pet.speed, this.wet]); const ponds = this.marks.filter((m) => m.kind === 'pond'); for (let i = 0; i < 3; i++) U.uPonds.set(ponds[i] ? [ponds[i].x, ponds[i].y, mod(ponds[i].x, PI * 2), 1] : [1e6, 1e6, 0, 0], i * 4); for (const q of this.rings) q[2] += dt / 1.15; this.rings = this.rings.filter((q) => q[2] < 1);
      U.uRings.fill(0); this.rings.forEach((q, i) => U.uRings.set(q, i * 4)); shared.update();
      pet.area = this.area;

      const wind = (x, y) => -0.05 - 0.13 * (1 + sin(t * 1.4 + x * 0.011 + y * 0.017)) + 0.05 * sin(t * 3.6 + x * 0.05), left = cam.x - 230, right = cam.x + w + 230, top = cam.y - 60, low = cam.y + h + 330, rows = [[], []];
      const tallest = [...this.made.keys()].filter((m) => !m.blades && !m.duck), clear = (s, list) => { const by = tallest.filter((m) => m.y > s.y && m.y - m.h * 0.92 < s.y + 12 && abs(m.x - s.x) < 60 + m.w / 2); return by.length ? list.filter((q) => !by.some((m) => abs(m.x - s.x - q[0]) < m.w * (m.herd ? 0.3 : 0.42))) : list; }; // the grass at the feet is drawn last: none of it over what stands nearer
      if (kind === 'Sheep') this.lead(t, dt, pet, rows[1], clear); if (kind === 'Shiba') this.fetch(t, dt, pet);
      for (const [s, o] of this.made) {
        if (s.x < left || s.x > right || s.y < top || s.y > low) continue;
        if (s.blades) { const dx = s.x - pet.x, d = hypot(dx, (s.y - pet.y) * 2.2); o.skew.x = wind(s.x, s.y) + (d < 62 ? (1 - d / 62) * (dx < 0 ? -1 : 1) : 0); continue; }
        if (s.duck && s.m.fish) { const q = t * (0.2 + 0.03 * s.k) + s.k * 1.7, R = 0.45 + 0.09 * s.k; o.position.set(s.m.x + 250 * R * sin(q), s.m.y + 110 * R * cos(q * 1.3 + s.k)); o.scale.x = abs(o.scale.x) * (cos(q) > 0 ? 1 : -1); o.wear(land.frames()[floor(t * 11 + s.k * 5) % 20]); continue; }
        if (s.duck) { const q = t * 0.13 + s.k * 0.55; o.position.set(s.m.x + 120 * sin(q) + (s.m === this.quest?.pond ? 70 - 140 * this.quest.ducks : 0), s.m.y + 14 + 34 * cos(q * 1.7 + s.k) + 0.8 * sin(t * 2.2 + s.k)); o.scale.x = abs(o.scale.x) * (cos(q) > 0 ? 1 : -1); o.zIndex = floor(o.y); continue; }
        if (s.herd) { if (!s.hop && ((pet.speed > 150 && !(this.quest?.count > 3) && hypot(s.x - pet.x, (s.y - pet.y) * 2) < 95) || (this.quest?.cheer > 0 && Math.random() < dt * 3))) s.hop = 1; s.hop = max(0, s.hop - dt / 0.42); o.body.y = -15 * sin(PI * s.hop);
          if (s.on !== field) { s.on = field; s.tufts = before(s.x, s.y, 36).filter(([dx]) => !s.low || dx > 4); } // a head that is down lies before the grass on its side
          if (!s.hop) { const over = pet.y > s.y && pet.y - s.y < 90; for (const q of clear(s, s.tufts)) if (!over || abs(s.x + q[0] - pet.x) > 36) rows[1].push(q); } }
        else if (feet && s.parts && !s.prop) { if (s.on !== field) { s.on = field; s.tufts = before(s.x, s.y - 4, s.sway ? s.w * 0.14 : min(62, s.w * 0.45)); } const over = pet.y > s.y && pet.y - s.y < 90; for (const q of clear(s, s.tufts)) if (!over || abs(s.x + q[0] - pet.x) > 36) rows[1].push(q); }
        if (o.cast) { o.cast.position.set(o.x, o.y - 3); if (o.turn) o.turn.rotation = t * 0.55; }
        if (s.frames) o.body.texture = tex(s.frames[floor(t * s.pace + s.at) % s.frames.length]);
        if (s.sway) o.layers.forEach((b, i) => { b.skew.x = s.sway * (0.7 + i * 0.7) * sin(t * 1.1 + s.x + i * 0.7) + (s.shake ? 0.07 * s.shake * sin(s.shake * 34) : 0); }); if (s.bob) { o.rotation = 0.03 * sin(t * 0.9); o.y = s.y + 2 * sin(t * 1.3); } if (o.sails) o.sails.rotation = t * 0.55;
        const hides = s.y > pet.y && abs(s.x - pet.x) < (s.hideW || s.w * 0.5) && s.y - pet.y < (s.hideH || s.h * 0.8); o.alpha += ((hides ? 0.45 : 1) - o.alpha) * min(1, dt * 6);
      }

      const cv = document.getElementById('pet'); if (!this.skin) { this.skin = new P.Sprite({ texture: P.Texture.from(cv), anchor: { x: 0.5, y: Pet.at.cursor } }); hero.addChildAt(this.skin, 0); }
      const src = this.skin.texture.source; if (src.pixelWidth !== cv.width) src.resize(cv.width, cv.height, 1); src.update(); this.skin.width = this.skin.height = 240; hero.position.set(pet.x, pet.y); if (abs(hero.zIndex - pet.y) >= 1) hero.zIndex = pet.y; this.wade.alpha = this.wet;
      if (feet) { // none over its head when that is down, nor under a leap
        this.bare += ((pet.pose.y > 6 || pet.pose.chY + pet.pose.hdY < 45 ? 1 : 0) - this.bare) * min(1, dt * 10); rows[0] = before(pet.x, pet.y, 32).filter((q) => q[3] > this.bare * 1.1 - 0.05);
        this.fronts.forEach((m, k) => { const b = m.geometry.getBuffer('aSeat'), n = min(m.most, rows[k].length); for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) b.data[i * 4 + c] = rows[k][i][c + 1]; b.update(); m.geometry.instanceCount = n; m.visible = n > 0; m.zIndex = k ? 1e9 : pet.y + 0.5; });
      }

      { // where it ran the grass stays down a moment, then rises
        const [x, y] = this.trod, dx = pet.x - x, dy = pet.y - y, d = hypot(dx, dy); if (d > 15) { this.trod = [pet.x, pet.y]; if (d < 200 && !wet && pet.pose.y < 6) for (let i = Math.ceil(d / 18); i > 0; i--) { const k = i / Math.ceil(d / 18), way = 0.5 + 0.5 * dx / d, o = new P.Sprite({ texture: TREAD, anchor: 0.5, width: 76, height: 36, blendMode: 'max', tint: (Math.round(255 * way) << 8) | Math.round(255 * (1 - way)) }); o.position.set(x + dx * k, y + dy * k); o.u = 0; this.cast.addChild(o); this.trail.push(o); } }
        this.trail = this.trail.filter((o) => { o.u += dt / 2.4; if (o.u >= 1) { o.destroy(); return false; } const k = clamp((o.u - 0.2) / 0.8); o.alpha = 1 - k * k * (3 - 2 * k); return true; }); this.cast.position.set(PAD - cam.x, PAD - cam.y);
      }
      if (!wet && pet.speed > 260 && this.bits.length < 40 && Math.random() < dt * 34) { const o = new P.Sprite({ texture: BIT, anchor: 0.5, width: 6, height: 3 }); this.stand.addChild(o); this.bits.push({ o, x: pet.x + (Math.random() - 0.5) * 30, y: pet.y, up: 4, vx: (Math.random() - 0.5) * 130, vy: 90 + Math.random() * 90, u: 0 }); } // torn grass
      this.bits = this.bits.filter((b) => { b.u += dt / 0.8; if (b.u >= 1) { b.o.destroy(); return false; } b.vy -= 320 * dt; b.up = max(0, b.up + b.vy * dt); b.x += b.vx * dt; b.o.position.set(b.x, b.y - b.up); b.o.zIndex = floor(b.y) + 2; b.o.rotation += dt * 9; b.o.alpha = 1 - b.u * b.u; return true; });
      for (const s of this.seeds) { const { leafy, k: [u, y, k] } = s, W = w + 60; s.position.set(mod(u * W + t * (leafy ? 26 : -19) * k - cam.x, W) - 30, mod(y * (h + 40) + (leafy ? t * 30 * k : 0) + 24 * sin(t * 0.6 + y * 30) - cam.y, h + 40) - 20); if (leafy) { s.rotation = t * 0.9 + u * 12; s.scale.y = s.size * (0.35 + 0.65 * abs(sin(t * 2.1 + u * 9))); } }
      this.flies.forEach((o, i) => { const q = t * 0.2 + i * 9; o.position.set(mod(i * 317 + 260 * sin(q * 1.3 + i) - cam.x, w + 80) - 40, mod(i * 211 + 170 * sin(q * 1.9) + 9 * sin(t * 3.1 + i) - cam.y, h + 80) - 40); o.visible = o.y + cam.y > 120; for (const g of o.children) g.scale.x = g.side * (0.25 + 0.75 * abs(sin(t * 9 + i))); });

      for (const s of [...sheets, ...flora]) if (s.fresh) { s.source.update(); s.fresh = false; }
      this.tiles.position.set(-cam.x, -cam.y); this.field.position.set(-cam.x, -cam.y); this.flora.position.set(-cam.x, -cam.y); this.under.position.set(-cam.x, -cam.y); this.stand.position.set(-cam.x, -cam.y); app.renderer.render({ container: layer, target: lie, clear: true, clearColor: [0, 0, 0, 0] }); app.renderer.render({ container: this.cast, target: thrown, clear: true, clearColor: [0, 0, 0, 0] }); app.renderer.render({ container: this.bed, target: ground, clear: true, clearColor: land.base }); if (wax) { app.renderer.render({ container: app.stage, target: page, clear: true }); app.renderer.render({ container: drawing }); } else app.render(); this.watch();
    }
    lead(t, dt, pet, low, clear) { // the lost sheep, what there is to do, and the way
      const { quest: q, w, h } = this; q.update(dt, pet);
      const solid = [pet, ...q.lost.map((o) => o.sheep), ...[...this.made.keys()].filter((m) => m.parts || m.herd)]; // what may stand before a sheep: the grass at its feet, drawn last, must not show through
      for (const o of this.lambs) {
        const s = o.q.sheep, { c } = o; o.visible = abs(s.x - cam.x - w / 2) < w / 2 + 120 && abs(s.y - cam.y - h / 2) < h / 2 + 170; if (!o.visible) continue;
        if (s.state !== 'sleep' || abs(t - o.drawn) > 0.12) { o.drawn = t; c.clearRect(0, 0, 240, 240); c.save(); c.translate(120, 240 * Sheep.at.cursor); c.scale(s.scale, s.scale); Sheep.draw(c, { ...s.pose, yaw: s.pose.yaw + s.yaw }, { coat: 'cream', edge: false }); c.restore(); o.skin.texture.source.update(); } // a sleeper hardly moves
        o.position.set(s.x + (o.q.kind === 'windmill' && o.q.state === 'lost' ? sin(t * 38) : 0), s.y); if (abs(o.zIndex - s.y) >= 1) o.zIndex = s.y; o.wade.alpha += ((this.marks.some((m) => m.water && m.water(s.x, s.y)) ? 1 : 0) - o.wade.alpha) * min(1, dt * 8);
        if (s.pose.y < 6 && s.pose.chY + s.pose.hdY > 45 && !solid.some((m) => m.y > s.y && m.y - s.y < 110 && abs(m.x - s.x) < 80)) low.push(...clear(s, before(s.x, s.y, 32)));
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
    watch() { // too slow, by the middle one of many frames: less sharp, then less grass
      const now = performance.now(), real = (now - (this.last || now)) / 1000; this.last = now; if (++this.t < 5) return; this.times.push(real); this.since += real; if (this.since < 2 || this.times.length < 3) return;
      const mid = this.times.sort((a, b) => a - b)[this.times.length >> 1]; this.fps = Math.round(1 / mid); document.getElementById('fps').textContent = `${this.fps} fps`; this.times = []; this.since = 0; if (mid > 1 / 42 && this.coarse < 2) { this.coarse++; this.resize(); }
    }
  };
  // every picture is made now: one more later on would mean sending its whole sheet to the graphics card again, in the middle of a run
  for (let h = 9; h <= 57; h += 3) for (let tone = 0; tone < 6; tone++) for (const n of [0, 1]) painted(h, tone, n);
  const show = (q) => { for (const s of q.things) for (const cv of s.frames || s.parts) tex(cv); for (const b of q.blooms) { flower(b.art); if (kind === 'Sheep') tex(b.art); } }, [far, deep] = land.reach;
  for (const m of world.marksIn(650 - far, land.top ?? -deep, 650 + far, deep, 0)) show(m); for (let y = land.top ?? -1; y < 2; y++) for (let x = -2; x < 4; x++) show(world.chunk(x, y)); if (land.frames) land.frames().forEach((cv) => tex(cv));
  document.addEventListener('visibilitychange', () => { if (typeof scene !== 'undefined') Object.assign(scene, { t: 0, times: [], since: 0, last: 0 }); });
  const main = document.createElement('script'); main.src = '../main.js'; document.body.append(main);
})();
