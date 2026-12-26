/* The swallow's Play view: an evening sky without end, over a sea of clouds. It has its own file, as nothing here stands on grass or in water like in scene.js.
   Back to front: land far below and two seas of clouds (one shader, at half size), floating islands, clouds and balloons at the bird's height, white birds, the swallow, wisps before the eye, light. */
if (new URLSearchParams(location.search).get('pet') === 'swallow') (async () => {
  'use strict';
  const P = PIXI, { sin, cos, min, max, floor, hypot, abs, sqrt, exp, PI } = Math, TAU = PI * 2, A = Lands.art, { sprite, glow, oval, shape, clump, drawClumps, random, noise, nap, pick, foliage, sails, tower, film, seedOf, TREE } = Scene.parts;
  const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mod = (a, n) => ((a % n) + n) % n, sharp = () => min(devicePixelRatio || 1, 2), ease = (rate, dt) => 1 - exp(-rate * dt);
  const app = new P.Application();
  try { await app.init({ width: innerWidth, height: innerHeight, resolution: sharp(), autoDensity: true, antialias: true, preference: 'webgl', autoStart: false, background: '#6f8fc4' }); } catch { location.replace('../index.html'); return; } // no WebGL: the canvas version, which has no swallow
  app.canvas.id = 'stage'; document.getElementById('scene').append(app.canvas);
  const all = [], known = new Map(), tex = (cv) => { if (!known.has(cv)) { const t = P.Texture.from(cv); known.set(cv, t); all.push(t); } return known.get(cv); }, pic = (w, h, paint) => tex(sprite(w, h, paint).cv);
  const put = (texture, width, height, more = {}) => new P.Sprite({ texture, anchor: 0.5, width, height, ...more });

  // ---- the shaders
  const HEAD = '#version 300 es\nprecision highp float;\n', shared = new P.UniformGroup({ uView: { value: new Float32Array(4), type: 'vec4<f32>' }, uTime: { value: 0, type: 'f32' } }), U = shared.uniforms;
  const quad = new P.Geometry({ attributes: { aAt: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' } }, indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]) });
  const screen = (body, blend, more = '') => { const m = new P.Mesh({ geometry: quad, shader: new P.Shader({ glProgram: P.GlProgram.from({
    vertex: `${HEAD}in vec2 aAt; out vec2 vAt; uniform vec4 uView; uniform mat3 uProjectionMatrix, uWorldTransformMatrix, uTransformMatrix; void main() { vAt = aAt; gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aAt * uView.zw, 1.0)).xy, 0.0, 1.0); }`,
    fragment: `${HEAD}in vec2 vAt; out vec4 color; uniform vec4 uView; uniform float uTime;
      // hash: there and back, as a jump from 1 to 0 would let a rounding error show as a hard edge
      float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return abs(fract((p.x + p.y) * p.x * 7.13) * 2.0 - 1.0); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
      ${more}
      void main() { ${body} }` }), resources: { shared } }) }); if (blend) m.blendMode = blend; return m; };
  const seaLayer = screen(`
    vec2 mid = uView.xy + uView.zw * 0.5, at = (vAt - 0.5) * uView.zw, sq = vec2(1.0, 1.5), sun = vec2(-0.75, -0.66);
    vec2 a = (mid * 0.1 + at * 0.8) * sq; float hill = noise(a / 340.0 + 8.0) * 0.65 + noise(a / 120.0) * 0.25 + noise(a / 45.0) * 0.1, land = smoothstep(0.5, 0.515, hill), shoal = smoothstep(0.42, 0.5, hill); // coasts, far below
    vec3 c = mix(mix(vec3(0.10, 0.31, 0.58), vec3(0.17, 0.53, 0.72), shoal), mix(vec3(0.20, 0.50, 0.44), vec3(0.50, 0.66, 0.42), smoothstep(0.2, 0.8, noise(mat2(0.8, 0.6, -0.6, 0.8) * a / 46.0) * 0.65 + noise(mat2(0.6, -0.8, 0.8, 0.6) * a / 19.0) * 0.35)), land); c = mix(c, vec3(0.36, 0.53, 0.80), 0.3);
    c += vec3(1.0, 0.75, 0.45) * 0.22 * (1.0 - land) * smoothstep(0.6, 0.95, noise(a / vec2(14.0, 4.0) + uTime * 0.25)) * smoothstep(0.8, 0.0, vAt.x + vAt.y * 0.4);
    vec2 b = (mid * 0.28 + at) * sq * 1.45 + vec2(uTime * 5.0 + 900.0, 0.0), n = (mid * 0.55 + at) * sq + vec2(uTime * 9.0, 0.0);
    vec2 q[4]; q[0] = b; q[1] = b + sun * 38.0; q[2] = n; q[3] = n + sun * 26.0; float h[4]; for (int i = 0; i < 4; i++) h[i] = heap(q[i], i < 2 ? 0.35 : 1.0); // in a loop, as four calls take the graphics card seconds to prepare
    float hb = h[0], lb = clamp(0.5 + (hb - h[1]) * 1.9, 0.0, 1.0), hn = h[2], ln = clamp(0.5 + (hn - h[3]) * 2.3, 0.0, 1.0);
    vec3 cb = mix(vec3(0.38, 0.51, 0.75), vec3(0.62, 0.66, 0.84), smoothstep(0.1, 0.5, lb)); cb = mix(cb, vec3(0.98, 0.81, 0.72), smoothstep(0.5, 0.95, lb)); cb *= 0.8 + 0.25 * smoothstep(0.95, 1.5, hb);
    float over = smoothstep(0.86, 1.08, bank(n + sun * 80.0)); // the shadow of the upper sea on the lower
    c = mix(c, c * 0.72, over); c = mix(c, cb * (1.0 - 0.25 * over), smoothstep(0.98, 1.2, hb) * 0.9);
    vec3 cn = mix(vec3(0.52, 0.60, 0.83), vec3(0.88, 0.78, 0.83), smoothstep(0.08, 0.5, ln)); cn = mix(cn, vec3(1.0, 0.93, 0.80), smoothstep(0.48, 0.92, ln)); cn *= 0.84 + 0.2 * smoothstep(1.0, 1.55, hn);
    c = mix(c, cn, smoothstep(1.16, 1.32, hn)); color = vec4(c, 1.0);`, '', `
      float puff(vec2 p) { vec2 i = floor(p), f = fract(p); float m = 1.0; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), q = g + 0.5 + 0.42 * sin(6.283 * vec2(hash(i + g), hash(i + g + 19.7)) + uTime * 0.12) - f; m = min(m, dot(q, q)); } return sqrt(max(0.0, 1.0 - m * 1.15)); } // round heads, side by side
      float bank(vec2 p) { return noise(p / 620.0) * 1.15 + noise(p / 270.0 + 5.0) * 0.5; }
      float heap(vec2 p, float fine) { p += 26.0 * vec2(noise(p / 95.0), noise(p / 95.0 + 31.0)); float s = 0.0; vec2 a = p / 210.0; for (int i = 0; i < 2; i++) { s += puff(a) * (i == 0 ? 0.32 : 0.14); a = p / 88.0 + 3.0; } return bank(p) + s + (noise(p / 34.0) * 0.1 + noise(p / 15.0) * 0.04) * fine; }`);
  const shadeLayer = screen('float v = length((vAt - vec2(0.45, 0.42)) * vec2(1.0, 0.9)); color = vec4(mix(vec3(1.0, 0.98, 0.93), vec3(0.60, 0.58, 0.80), smoothstep(0.32, 0.86, v)), 1.0);', 'multiply');
  const lightLayer = screen('vec2 q = vAt * vec2(uView.z / uView.w, 1.0); float beams = smoothstep(0.45, 0.85, noise(vec2((q.x - q.y * 0.62) * 5.0 + uTime * 0.03, uTime * 0.05))), sun = smoothstep(1.2, 0.0, distance(vAt, vec2(-0.02, -0.08))); color = vec4(vec3(1.0, 0.72, 0.38) * (0.09 * beams * smoothstep(1.0, 0.1, vAt.y) + 0.25 * sun * sun), 0.0);', 'add');

  // ---- pictures
  const EVE = ['#2c4f26', '#3b652c', '#4f7f36', '#6a9a42', '#8db854', '#bcd673'], CRAG = ['#453f59', '#5b5068', '#786574', '#9b7f80', '#c5a08e', '#e6c4a2'];
  // an island: its middle is the middle of the lawn. shades: where things stand
  const island = (seed, rx, ry, deep, shades = [], more) => {
    const w = 2 * rx + 90, h = 2 * ry + deep + 90, X = w / 2, Y = ry + 50, r = random(seed), edge = (a) => 1 + 0.05 * sin(3 * a + seed) + 0.03 * sin(7 * a + 2 * seed), at = (a, k = 1) => [X + cos(a) * rx * edge(a) * k, Y + sin(a) * ry * edge(a) * k];
    const s = sprite(w, h, (c) => {
      const front = (u) => Y + ry * 0.95 * sqrt(max(0, 1 - u * u)), n = Math.round(rx / 13);
      for (const row of [0, 1, 2]) { // rock hanging down in columns, the middle ones last as they are nearest
        const cols = Array.from({ length: n }, (_, i) => ({ u: ((i + 0.5 + (r() - 0.5) * 0.7) / n * 2 - 1) * (0.97 - row * 0.09), k: r(), j: r(), t: r() })).sort((p, q) => abs(q.u) - abs(p.u));
        for (const { u, k, j, t } of cols) {
          const x = X + u * rx, y = front(u) - 16, L = 24 + deep * [1, 0.78, 0.46][row] * (1 - abs(u) ** 1.7) * (0.62 + 0.42 * k), W = rx / n * (1.35 + 0.7 * j), tone = 0.24 + row * 0.14 - u * 0.22 + (t - 0.5) * 0.24, lx = x + (j - 0.5) * W, split = x + W * (0.05 + 0.4 * (t - 0.5));
          shape(c, `M${x - W} ${y}H${x + W}L${x + W * 0.82} ${y + L * 0.55}L${lx} ${y + L}L${x - W * 0.86} ${y + L * 0.5}Z`, pick(CRAG, tone)); shape(c, `M${x - W} ${y}H${split}L${split - W * 0.12} ${y + L * 0.58}L${lx} ${y + L}L${x - W * 0.86} ${y + L * 0.5}Z`, pick(CRAG, tone + 0.2));
          c.strokeStyle = 'rgba(255,226,190,.32)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x - W * 0.96, y + 8); c.lineTo(x - W * 0.86, y + L * 0.5); c.stroke();
          if (t < 0.45) { const m = y + 18 + k * L * 0.4; for (let q = 0; q < 8; q++) oval(c, x + (r() - 0.6) * W * 1.3, m + r() * 9, 2 + r() * 4, 1.5 + r() * 2.4, pick(EVE, 0.2 + r() * 0.6)); }
        }
      }
      const haze = c.createLinearGradient(0, Y + ry * 0.6, 0, h - 40); haze.addColorStop(0, 'rgba(40,30,70,.42)'); haze.addColorStop(0.16, 'rgba(70,60,110,.06)'); haze.addColorStop(1, 'rgba(206,178,212,.8)'); c.globalCompositeOperation = 'source-atop'; c.fillStyle = haze; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over';
      const lawn = new Path2D(); for (let i = 0; i < 90; i++) lawn[i ? 'lineTo' : 'moveTo'](...at(i / 90 * TAU)); lawn.closePath();
      c.fillStyle = '#527f38'; c.fill(lawn); c.save(); c.clip(lawn); glow(c, X - rx * 0.4, Y - ry * 0.4, rx * 0.95, ry * 0.95, '255,226,130', 0.42); glow(c, X + rx * 0.6, Y + ry * 0.5, rx * 0.7, ry * 0.8, '24,54,60', 0.45); nap(c, r, noise(random(seed)), X - rx * 1.1, Y - ry * 1.1, rx * 2.2, ry * 2.2, () => 1, EVE);
      if (more) more(c, X, Y, r); for (const [x, y, foot] of shades) { glow(c, X + x + foot * 0.75, Y + y + foot * 0.2, foot * 1.5, foot * 0.5, '20,34,52', 0.62); }
      for (let i = 0; i < rx / 5; i++) { const a = r() * TAU, d = 0.35 + 0.6 * r(), [x, y] = at(a, d), col = pick(['#fff6e0', '#f8c3d0', '#ffd772', '#c9b6f2'], r()); if (shades.every(([u, v, f]) => hypot(x - X - u, (y - Y - v) * 2) > f)) { oval(c, x + 1, y + 2, 3, 1.5, 'rgba(20,40,30,.3)'); for (let k = 0; k < 5; k++) oval(c, x + 2 * cos(k * 1.26), y + 1.7 * sin(k * 1.26), 1.5, 1.3, col); oval(c, x, y, 1.1, 1, '#e9a53a'); } }
      c.restore();
      const rim = Array.from({ length: Math.round(rx / 5.5) }, (_, i) => at(i * 5.5 / rx * TAU + r() * 0.05, 0.985)).sort((p, q) => p[1] - q[1]); drawClumps(c, rim.map(([x, y]) => clump(r, x, y + 3, (y < Y ? 8 : 11) + r() * 8, 0.75 - (x - X) / rx * 0.35, 6)), () => 0, EVE);
      for (let x = X - rx * 0.96; x < X + rx * 0.96; x += 2.7) { const u = (x - X) / rx, y = at(Math.acos(clamp(u, -1, 1)))[1], l = 6 + r() * 15; c.strokeStyle = pick(EVE, 0.55 - u * 0.3 + (r() - 0.5) * 0.5); c.lineWidth = 1.6 + r() * 1.7; c.beginPath(); c.moveTo(x, y - 6); c.quadraticCurveTo(x + (r() - 0.5) * 5, y + 1, x + (r() - 0.5) * 9, y + l); c.stroke(); } // grass hanging over the edge
    }); return { t: tex(s.cv), w, h, ax: 0.5, ay: Y / h };
  };
  // things on islands: [picture, x, y of the foot, size, how much it sways]
  const tree = (kind) => ({ ...TREE, parts: A.tree(kind) }), ROCKS = [0, 1, 2].map((i) => island(90 + i, 44 + i * 14, 15 + i * 5, 58 + i * 16));
  const pool = (c, X, Y) => { const water = new Path2D(`M${X - 150} ${Y + 4}C${X - 130} ${Y - 44} ${X + 60} ${Y - 46} ${X + 92} ${Y - 6}C${X + 100} ${Y + 26} ${X + 52} ${Y + 40} ${X + 44} ${Y + 70}L${X + 46} ${Y + 170}H${X - 46}L${X - 42} ${Y + 74}C${X - 60} ${Y + 40} ${X - 146} ${Y + 46} ${X - 150} ${Y + 4}Z`); c.strokeStyle = '#c9ad78'; c.lineWidth = 9; c.stroke(water); const g = c.createLinearGradient(0, Y - 40, 0, Y + 110); g.addColorStop(0, '#2c7f98'); g.addColorStop(1, '#79c9cf'); c.fillStyle = g; c.fill(water); c.strokeStyle = 'rgba(255,240,205,.6)'; c.lineWidth = 2; for (const [x, y, l] of [[-110, -4, 40], [-60, -20, 60], [10, -12, 36], [-20, 14, 50], [-22, 60, 22], [6, 84, 20]]) { c.beginPath(); c.moveTo(X + x, Y + y); c.quadraticCurveTo(X + x + l / 2, Y + y - 4, X + x + l, Y + y); c.stroke(); } };
  const path = (pts) => (c, X, Y, r) => { for (const [x, y] of pts) { glow(c, X + x + 3, Y + y + 4, 30, 13, '20,40,30', 0.5); oval(c, X + x, Y + y, 22 + r() * 5, 9 + r() * 2, '#a99a92'); oval(c, X + x - 2, Y + y - 2, 19, 7, '#d3c1ad'); } };
  const ISLES = {
    blossom: [island(11, 230, 88, 250, [[-30, 0, 70], [120, 26, 34], [-150, 20, 30]]), [tree('cherry'), -30, 0, 1, 1], [A.shrub(0), 122, 32, 0.6, 1], [A.lantern(), -150, 32, 0.7]],
    maple: [island(12, 170, 66, 190, [[20, 0, 60], [-100, 18, 28]]), [tree('maple'), 20, 4, 0.8, 1], [A.shrub(1), -98, 26, 0.55, 1]],
    windmill: [island(13, 260, 98, 270, [[10, -4, 70], [-150, 20, 40], [160, 24, 30]], path([[40, 24], [74, 44], [110, 62]])), [tower(), 10, 0, 1, 0, 'sails'], [A.shrub(1), -150, 30, 0.7, 1], [A.shrub(2), 168, 32, 0.55, 1], [A.shrub(0), -90, 60, 0.45, 1]],
    torii: [island(14, 250, 96, 240, [[0, 24, 90], [-176, -8, 40], [150, -20, 60]], path([[0, 44], [-4, 66], [4, 84]])), [tree('maple'), 158, -14, 0.72, 1], [A.torii(), 0, 28, 0.85], [A.lantern(), -120, 40, 0.75], [A.shrub(0), -178, 2, 0.6, 1]],
    house: [island(15, 300, 112, 290, [[-30, 10, 130], [196, 4, 60]], path([[-20, 40], [0, 62], [26, 82]])), [tree('cherry'), 200, 6, 0.8, 1], [A.house(), -36, 20, 0.78], [A.lantern(), 96, 58, 0.75], [A.shrub(2), -222, 34, 0.6, 1]],
    falls: [island(16, 270, 104, 280, [[-170, -22, 60], [166, -6, 60]], pool), [tree('cherry'), -172, -14, 0.8, 1], [tree('maple'), 172, 2, 0.72, 1], [A.shrub(1), 118, 62, 0.5, 1], [A.shrub(0), -128, 66, 0.5, 1]],
    small: [island(17, 120, 46, 130, [[0, 0, 40]]), [tree('cherry'), 0, 4, 0.5, 1]],
  };
  const SAILS = pic(270, 270, (c) => { c.translate(135, 135); c.scale(1 / 0.94, 1); c.translate(1, 186); sails(c, 0); });
  const PUFFS = [0, 1, 2].map((n) => pic(150, 130, (c) => { const r = random(60 + n), R = 50; for (let i = 0; i < 16; i++) { const a = r() * TAU, d = sqrt(r()) * 24; glow(c, 75 + cos(a) * d, 68 + sin(a) * d * 0.7, 34, 32, '178,170,214', 0.34); } glow(c, 70, 58, R, R * 0.86, '255,226,214', 0.9); glow(c, 62, 48, R * 0.72, R * 0.6, '255,247,228', 0.95); }));
  const WISP = pic(620, 260, (c) => { const r = random(7); for (let i = 0; i < 46; i++) { const u = r() * 2 - 1, k = 1 - u * u; glow(c, 310 + u * 220, 130 + (r() - 0.5) * 90 * k, 60 + 50 * k, 26 + 30 * k, pick(['255,240,222', '250,220,220', '214,206,238'], r()), 0.2); } });
  const STREAK = pic(8, 8, (c) => { const g = c.createLinearGradient(0, 0, 0, 8); g.addColorStop(0, 'rgba(255,250,240,0)'); g.addColorStop(0.5, 'rgba(255,250,240,1)'); g.addColorStop(1, 'rgba(255,250,240,0)'); c.fillStyle = g; c.fillRect(0, 0, 8, 8); });
  const DARK = pic(64, 64, (c) => glow(c, 32, 32, 32, 32, '34,34,84', 0.9)), MOTE = pic(10, 10, (c) => glow(c, 5, 5, 5, 5, '255,238,196', 1)), PETAL = pic(12, 12, (c) => shape(c, 'M1 6Q4 0 11 3L9 6 11 9Q4 12 1 6Z', '#ffc6d2'));
  const BALLOONS = [['#d9472f', '#fff0d8', '#f2a13c'], ['#2f7f8c', '#fbe3b0', '#e8694a'], ['#7a5bb0', '#ffd9c2', '#f3b944']].map(([a, b, d]) => pic(170, 250, (c) => {
    c.strokeStyle = '#6b4a3a'; c.lineWidth = 1.6; for (const x of [-20, -8, 8, 20]) { c.beginPath(); c.moveTo(85 + x * 1.3, 166); c.lineTo(85 + x * 0.8, 212); c.stroke(); }
    const skin = new Path2D('M85 8C134 8 162 44 160 86 158 126 124 150 113 178H57C46 150 12 126 10 86 8 44 36 8 85 8Z'); c.save(); c.clip(skin); c.fillStyle = a; c.fillRect(0, 0, 170, 190); for (const [k, col] of [[0.78, b], [0.5, d], [0.22, b]]) { shape(c, `M85 6C${85 + 100 * k} 6 ${85 + 104 * k} 120 ${85 + 34 * k} 182H${85 - 34 * k}C${85 - 104 * k} 120 ${85 - 100 * k} 6 85 6Z`, col); if (k > 0.3) shape(c, `M85 6C${85 + 100 * (k - 0.14)} 6 ${85 + 104 * (k - 0.14)} 120 ${85 + 34 * (k - 0.14)} 182H${85 - 34 * (k - 0.14)}C${85 - 104 * (k - 0.14)} 120 ${85 - 100 * (k - 0.14)} 6 85 6Z`, a); }
    glow(c, 50, 50, 74, 74, '255,246,214', 0.55); glow(c, 150, 120, 74, 100, '50,26,80', 0.55); c.fillStyle = 'rgba(60,30,60,.35)'; c.fillRect(40, 168, 90, 12); c.restore();
    shape(c, 'M66 210H104L100 238Q85 244 70 238Z', '#9a6a3f'); shape(c, 'M66 210H80L78 241 70 238Z', '#c8935a'); shape(c, 'M63 207H107V213H63Z', '#6b4530');
  }));
  const LANTERN = pic(190, 190, (c) => { glow(c, 95, 95, 95, 95, '255,190,104', 0.55); c.translate(67, 59); const g = c.createLinearGradient(0, 4, 0, 66); g.addColorStop(0, '#f0843c'); g.addColorStop(0.6, '#ffc665'); g.addColorStop(1, '#fff3c4'); shape(c, 'M12 14Q28 0 44 14L49 60Q28 70 7 60Z', '#c96a34'); c.fillStyle = g; c.fill(new Path2D('M14 15Q28 3 42 15L46 59Q28 67 10 59Z')); c.strokeStyle = 'rgba(190,90,40,.45)'; c.lineWidth = 1.4; c.stroke(new Path2D('M22 9L20 63M34 9L36 63')); });
  const BOW = pic(1100, 600, (c) => { c.lineWidth = 13; ['255,120,110', '255,176,96', '255,232,130', '150,226,150', '120,200,240', '150,150,240', '200,140,230'].forEach((col, i) => { const g = c.createLinearGradient(0, 30, 0, 590); g.addColorStop(0, `rgba(${col},.62)`); g.addColorStop(0.6, `rgba(${col},.5)`); g.addColorStop(1, `rgba(${col},0)`); c.strokeStyle = g; c.beginPath(); c.ellipse(550, 590, 530 - i * 11, 550 - i * 11, 0, PI, TAU); c.stroke(); }); });
  const FALL = (() => { const cv = document.createElement('canvas'), r = random(12); cv.width = 96; cv.height = 256; const c = cv.getContext('2d'); c.fillStyle = '#7cc3cf'; c.fillRect(0, 0, 96, 256); c.lineCap = 'round'; for (let i = 0; i < 110; i++) { const x = r() * 96, y = r() * 256, l = 40 + r() * 110; c.strokeStyle = r() < 0.76 ? `rgba(255,250,238,${0.15 + r() * 0.5})` : 'rgba(50,120,150,.25)'; c.lineWidth = 1 + r() * 4; for (const d of [0, -256]) { c.beginPath(); c.moveTo(x, y + d); c.lineTo(x, y + l + d); c.stroke(); } } const t = P.Texture.from(cv); t.source.addressMode = 'repeat'; all.push(t); return t; })();
  const VEIL = pic(110, 330, (c) => { for (let x = 4; x < 106; x += 1.5) { const u = (x - 55) / 51, L = 326 * (0.8 + 0.12 * sin(x * 0.5) + 0.08 * sin(x * 1.3)), g = c.createLinearGradient(0, 0, 0, L), k = min(1, (1 - abs(u)) * 7); g.addColorStop(0, `rgba(255,255,255,${k})`); g.addColorStop(0.4, `rgba(255,255,255,${0.92 * k})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x, 4 + 5 * u * u, 1.6, L); } });
  const FALLING = new P.Shader({ glProgram: P.GlProgram.from({ vertex: `${HEAD}in vec2 aAt; out vec2 vAt; uniform mat3 uProjectionMatrix, uWorldTransformMatrix, uTransformMatrix; void main() { vAt = aAt; gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aAt * vec2(110.0, 330.0), 1.0)).xy, 0.0, 1.0); }`,
    fragment: `${HEAD}in vec2 vAt; out vec4 color; uniform float uTime; uniform sampler2D uFall, uVeil; void main() { color = vec4(texture(uFall, vec2(vAt.x * 1.15, vAt.y * 1.29 - uTime * 0.82)).rgb, 1.0) * texture(uVeil, vAt).a; }` }), resources: { shared, uFall: FALL.source, uVeil: VEIL.source } });
  const WHITE = film('fly', Swallow, 'walk', 16, PI / 2, 'white', [190, 220, 95, 120]).map(tex);

  // ---- what is where: follows from the position alone, so a place looks the same when you come back
  const CELL = [1180, 860], NEAR = { '0,0': 'home', '1,0': 'windmill', '-1,0': 'falls', '0,-1': 'house', '0,1': 'torii', '1,-1': 'rainbow', '-1,-1': 'lanterns', '1,1': 'balloons', '-1,1': 'blossom' }, KINDS = ['windmill', 'falls', 'house', 'torii', 'rainbow', 'lanterns', 'balloons', 'blossom', 'maple'];
  const CROWD = [390, 300], middle = [innerWidth / 2, innerHeight / 2];
  const placed = new Map(), place = (i, j) => { const k = `${i},${j}`; if (!placed.has(k)) { if (placed.size > 300) placed.clear(); placed.set(k, plan(i, j)); } return placed.get(k); };
  function plan(i, j) {
    const r = random(seedOf(i, j, 61)), kind = NEAR[`${i},${j}`] || pick(KINDS, r()), x = middle[0] + i * CELL[0] + (i || j ? (r() - 0.5) * 260 : 0), y = middle[1] - 60 + j * CELL[1] + (i || j ? (r() - 0.5) * 200 : 0), list = [], isle = (k, dx, dy, s = 1) => list.push({ isle: k, x: x + dx, y: y + dy, s, p: r() * 9 });
    if (kind === 'home') { const k = min(1, innerWidth / 1150); isle('blossom', -430 * k, -110 - 90 * (1 - k), 0.45 + 0.45 * k); isle('maple', 440 * k, 130 + 60 * (1 - k), 0.45 + 0.45 * k); isle('small', 330 * k, -250, 0.8 * k); }
    else if (kind === 'balloons') { for (const [dx, dy, s, n] of [[-250, -60, 1, 0], [30, -190, 0.72, 1], [190, 70, 1.15, 2], [-60, 170, 0.6, 1], [390, -160, 0.55, 0]]) list.push({ balloon: n, x: x + dx, y: y + dy, s, p: r() * 9 }); }
    else if (kind === 'lanterns') { isle('small', 0, 60, 1.1); for (let n = 0; n < 20; n++) list.push({ lantern: true, x: x + (r() - 0.5) * 860, y: y + (r() - 0.5) * 60, u: r(), s: 0.45 + r() * 0.6, p: r() * 9 }); }
    else if (kind === 'rainbow') { list.push({ bow: true, x, y: y - 40, s: 1 }); isle('maple', -430, 150, 0.8); isle('small', 440, 170, 1.1); }
    else { isle(kind, 0, 0); if (r() < 0.6) isle('small', (r() < 0.5 ? -1 : 1) * (430 + r() * 60), (r() - 0.5) * 300, 0.6 + r() * 0.3); }
    return list;
  }
  function crowd(i, j) { // loose clouds and rocks in between
    const r = random(seedOf(i, j, 62)), x = (i + 0.2 + r() * 0.6) * CROWD[0], y = (j + 0.2 + r() * 0.6) * CROWD[1], u = r(); for (let a = floor((x - middle[0]) / CELL[0]); a < floor((x - middle[0]) / CELL[0]) + 2; a++) for (let b = floor((y - middle[1]) / CELL[1]); b < floor((y - middle[1]) / CELL[1]) + 2; b++) if (place(a, b).some((q) => q.isle && hypot(x - q.x, (y - q.y) * 1.5) < 400 * q.s)) return []; // none before an island
    if (u > 0.62) return u > 0.86 ? [{ rock: floor(r() * 3), x, y, s: 0.6 + r() * 0.5, p: r() * 9 }] : [];
    const n = 5 + floor(r() * 6); return [{ cloud: Array.from({ length: n }, (_, k) => { const v = (k + 0.5) / n * 2 - 1; return [v * n * 15 + (r() - 0.5) * 14, (r() - 0.6) * 34 * (1 - v * v), (0.55 + 0.75 * (1 - v * v)) * (0.8 + r() * 0.4), floor(r() * 3)]; }).sort((a, b) => a[1] - b[1]), x, y, s: 1, p: r() * 9 }];
  }
  function make(s) {
    const o = new P.Container(); o.position.set(s.x, s.y); o.scale.set(s.s);
    if (s.isle || s.rock !== undefined) {
      const [g, ...things] = s.isle ? ISLES[s.isle] : [ROCKS[s.rock]]; o.addChild(new P.Sprite({ texture: g.t, anchor: { x: g.ax, y: g.ay }, width: g.w, height: g.h })); o.sway = [];
      if (s.isle === 'falls') { const f = new P.Mesh({ geometry: quad, shader: FALLING }); f.position.set(-55, 92); o.addChild(f); o.fall = f; o.mist = Array.from({ length: 9 }, () => o.addChild(put(PUFFS[0], 90, 70))); }
      for (const [q, x, y, k, sway, extra] of things) { const parts = (q.parts || [q.cv]).map((cv) => new P.Sprite({ texture: tex(cv), x, y, anchor: { x: 0.5, y: (q.h - 8) / q.h }, width: q.w * k * (extra ? -1 : 1), height: q.h * k })); o.addChild(...parts); if (sway) o.sway.push(...parts); if (extra) { o.sails = put(SAILS, 270 * k, 270 * k, { x: x + 1, y: y - 186 * k }); o.addChild(o.sails); } }
    } else if (s.cloud) { o.puffs = s.cloud.map(([x, y, k, n]) => { const q = put(PUFFS[n], 150 * k, 130 * k); q.at = [x, y, 0, 0]; return q; }); o.addChild(...o.puffs); }
    else if (s.balloon !== undefined) o.addChild(put(BALLOONS[s.balloon], 170, 250)); else if (s.lantern) o.addChild(put(LANTERN, 190, 190)); else o.addChild(put(BOW, 1100, 600, { blendMode: 'screen', alpha: 0.75 }));
    return o;
  }

  const cam = { x: 0, y: 0 }, v = [0, 0], sea = P.RenderTexture.create({ width: innerWidth, height: innerHeight, resolution: 0.5 });
  window.Scene = class {
    constructor() {
      const layer = () => new P.Container(), r = random(4); this.back = layer(); this.isles = new P.Container({ sortableChildren: true }); this.near = new P.Container({ sortableChildren: true }); this.birds = layer(); this.front = layer(); this.air = layer(); this.made = new Map(); this.shown = ''; this.t = 0; this.times = []; this.since = 0; this.coarse = 0; this.rings = [];
      this.sky = new P.Sprite(sea); this.shadow = put(DARK, 150, 74, { alpha: 0 }); this.trail = new P.Container(); this.streaks = Array.from({ length: 38 }, () => this.trail.addChild(put(STREAK, 1, 1))); this.waves = new P.Graphics(); this.tips = [[], []];
      this.flock = Array.from({ length: 13 }, (_, i) => { const g = i < 7 ? 0 : 1, k = g ? i - 7 : i, o = new P.Sprite({ texture: WHITE[0], anchor: { x: 0.5, y: 120 / 220 } }), s = g ? 0.34 : 0.44; o.width = 190 * s; o.height = 220 * s; o.s = s; o.size = o.scale.x; this.birds.addChild(o); return { o, g, dx: -Math.ceil(k / 2) * 74 * s * 2, dy: (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 52 * s * 2, off: [0, 0], p: r() }; }); // two skeins
      this.wisps = Array.from({ length: 5 }, (_, i) => { const o = put(WISP, 620, 260); o.scale.set(o.scale.x * (1.1 + r() * 0.8), o.scale.y * (0.9 + r() * 0.5)); o.k = [i / 5 + r() * 0.1, r(), 0.3 + r() * 0.3]; o.alpha = 0; this.front.addChild(o); return o; });
      this.motes = Array.from({ length: 46 }, (_, i) => { const leafy = i < 14, o = put(leafy ? PETAL : MOTE, 6 + r() * 4, 6 + r() * 4, { alpha: 0.8 }); o.k = [r(), r(), 0.6 + r() * 0.8]; o.leafy = leafy; o.size = o.scale.y; this.air.addChild(o); return o; });
      this.hero = null; app.stage.addChild(this.sky, this.isles, this.shadow, this.near, this.birds, this.waves, this.trail, this.front, shadeLayer, lightLayer, this.air); this.resize(); for (const t of all) app.renderer.texture.initSource(t.source); // sent to the graphics card now, not in the middle of a flight
    }
    get cam() { return cam; }
    get roams() { return true; }
    get area() { return { top: 90, bottom: this.h - 130 }; }
    ring(x, y) { this.rings.push([x + cam.x, y + cam.y, 0]); }
    resize() { this.w = innerWidth; this.h = innerHeight; app.renderer.resize(this.w, this.h, this.coarse ? 1 : sharp()); sea.resize(this.w, this.h, [0.5, 0.36, 0.25][this.coarse]); this.sky.setSize(this.w, this.h); this.shown = ''; }
    pan(dt, x, y, on) { // as in scene.js
      const pull = (p, lo, hi) => { const u = clamp((p - lo) / (hi - lo)) * 2 - 1, k = clamp((abs(u) - 0.42) / 0.5); return Math.sign(u) * k * k * (3 - 2 * k); }, k = ease(on ? 5 : 9, dt), go = on ? [pull(x, 0, this.w) * 720, pull(y, 60, this.h - 130) * 580] : [0, 0];
      v[0] += (go[0] - v[0]) * k; v[1] += (go[1] - v[1]) * k; if (hypot(...v) < 2) v[0] = v[1] = 0; cam.x += v[0] * dt; cam.y += v[1] * dt; return hypot(...v) > 12;
    }
    load() {
      const span = ([w, h], ox, oy, pad) => [floor((cam.x - pad - ox) / w), floor((cam.y - pad - oy) / h), floor((cam.x + this.w + pad - ox) / w) + 1, floor((cam.y + this.h + pad - oy) / h) + 1], A = span(CELL, middle[0], middle[1], 760), B = span(CROWD, 0, 0, 200), now = [...A, ...B].join(); if (now === this.shown) return; this.shown = now;
      const want = new Map(), add = (key, f, [a, b, c, d]) => { for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) want.set(`${key}${i},${j}`, () => f(i, j)); }; add('p', place, A); add('c', crowd, B);
      for (const [key, list] of this.made) if (!want.has(key)) { for (const [, o] of list) o.destroy({ children: true }); this.made.delete(key); }
      for (const [key, f] of want) if (!this.made.has(key)) this.made.set(key, f().map((s) => { const o = make(s), low = s.isle || s.bow || s.rock !== undefined; o.zIndex = s.bow ? -1e9 : s.y; (low ? this.isles : this.near).addChild(o); return [s, o]; }));
    }
    draw(t, dt, pet) {
      const { w, h } = this; this.load(); U.uTime = t; U.uView.set([cam.x, cam.y, w, h]); shared.update(); const push = (x, y, R) => { const dx = x - pet.x, dy = (y - pet.y) * 1.3, d = hypot(dx, dy) || 1, k = d < R ? 1 - d / R : 0; return [dx / d * k, dy / d * k]; };
      for (const list of this.made.values()) for (const [s, o] of list) {
        const X = s.x - cam.x, Y = s.y - cam.y; const [a, up, down] = s.bow ? [560, 310, 310] : s.lantern ? [130, 480, 480] : s.cloud ? [250, 110, 110] : s.isle ? [360, 360, 460] : [130, 170, 170]; o.visible = X > -a && X < w + a && Y > -down && Y < h + up; if (!o.visible) continue;
        if (o.sway) { o.y = s.y + 7 * sin(t * 0.5 + s.p) * s.s; o.sway.forEach((q, i) => { q.skew.x = 0.022 * sin(t * 1.2 + s.p + i * 0.8); }); if (o.sails) o.sails.rotation = -t * 0.6; if (o.fall) { o.mist.forEach((m, i) => { const u = mod(t * 0.16 + i * 0.618, 1); m.position.set(60 * sin(i * 2.4) * (0.5 + u), 300 + 110 * u); m.width = 90 + 110 * u; m.height = 66 + 70 * u; m.alpha = 0.55 * sin(PI * u); }); } }
        else if (o.puffs) { o.x = s.x + 14 * sin(t * 0.16 + s.p); for (const q of o.puffs) { const a = q.at, [px, py] = push(o.x + a[0] + a[2], s.y + a[1] + a[3], 95), e = ease(px || py ? 9 : 1.1, dt); a[2] += ((px ? a[2] + px * 60 : 0) - a[2]) * e; a[3] += ((py ? a[3] + py * 44 : 0) - a[3]) * e; q.position.set(a[0] + a[2], a[1] + a[3] + 2 * sin(t * 0.7 + a[0])); q.alpha = 0.95 - min(0.6, hypot(a[2], a[3]) / 150); } } // clouds part where it flies, and close again
        else if (s.balloon !== undefined) { const [px, py] = push(s.x, s.y - 30, 150 * s.s), e = ease(px || py ? 5 : 0.9, dt), a = (s.off ||= [0, 0]); a[0] += (px * 110 - a[0]) * e; a[1] += (py * 60 - a[1]) * e; o.position.set(s.x + a[0] + 16 * sin(t * 0.22 + s.p), s.y + a[1] + 11 * sin(t * 0.6 + s.p)); o.rotation = 0.03 * sin(t * 0.8 + s.p) + a[0] * 0.003; }
        else if (s.lantern) { const u = mod(s.u + t * 0.018, 1); o.position.set(s.x + 26 * sin(t * 0.4 + s.p), s.y + 380 - 760 * u); o.rotation = 0.07 * sin(t * 0.9 + s.p); o.alpha = min(1, 6 * u, 6 * (1 - u)); }
      }
      const W = w + 1500; for (const b of this.flock) { // the skeins keep their course, but make way
        const dir = b.g ? -1 : 1, x = mod((b.g ? 900 : 200) + dir * t * (b.g ? 74 : 105) - cam.x, W) - 750, base = b.g ? 0.62 : 0.24, y = mod(base * (h + 700) - cam.y, h + 700) - 350 + 40 * sin(t * 0.3 + b.g * 2), X = x + cam.x + dir * b.dx, Y = y + cam.y + b.dy, [px, py] = push(X + b.off[0], Y + b.off[1], 130), e = ease(px || py ? 6 : 1.4, dt); b.off[0] += ((px ? b.off[0] + px * 90 : 0) - b.off[0]) * e; b.off[1] += ((py ? b.off[1] + py * 90 : 0) - b.off[1]) * e;
        b.o.position.set(X + b.off[0], Y + b.off[1] + 5 * sin(t * 1.3 + b.p * 9)); b.o.scale.x = b.o.size * dir; b.o.texture = WHITE[floor(t * (22 + 6 * (px ? 1 : 0)) + b.p * 16) % 16];
      }

      const cv = document.getElementById('pet'); if (!this.hero) { this.hero = new P.Sprite({ texture: P.Texture.from(cv), anchor: { x: 0.5, y: Pet.at.cursor } }); app.stage.addChildAt(this.hero, app.stage.getChildIndex(this.front)); }
      const src = this.hero.texture.source; if (src.pixelWidth !== cv.width) src.resize(cv.width, cv.height, 1); src.update(); this.hero.width = this.hero.height = 240; this.hero.position.set(pet.x - cam.x, pet.y - cam.y); const up = pet.pose.y; this.shadow.position.set(pet.x - cam.x + 46 + up * 0.5, pet.y - cam.y + 120 + up); this.shadow.alpha = 0.42;
      // white streaks from the tips of the wings when it is fast
      const at = Pet.solve(pet.shape || pet.pose).wings.map((q) => [pet.x + q.tip[0] * SCALE, pet.y + (q.tip[2] * Pet.SE - q.tip[1] * sqrt(1 - Pet.SE ** 2)) * SCALE, clamp((pet.speed - 330) / 500)]);
      this.tips.forEach((list, i) => { list.unshift(at[i]); list.length = min(list.length, 20); for (let k = 1; k < list.length; k++) { const [a, b, s] = list[k - 1], [x, y] = list[k], o = this.streaks[i * 19 + k - 1]; o.visible = s > 0.02; o.position.set((a + x) / 2 - cam.x, (b + y) / 2 - cam.y); o.rotation = Math.atan2(y - b, x - a); o.width = hypot(x - a, y - b) + 1; o.height = 4.5 * (1 - k / 20) + 1; o.alpha = 0.75 * s * (1 - k / 20); } });
      if (this.rings.length) this.waves.clear(); this.rings = this.rings.filter((q) => { q[2] += dt / 0.6; if (q[2] >= 1) return false; this.waves.ellipse(q[0] - cam.x, q[1] - cam.y, 10 + 40 * q[2], 7 + 30 * q[2]).stroke({ color: 0xfffaf0, width: 3 * (1 - q[2]), alpha: 0.8 * (1 - q[2]) }); return true; });
      this.wisps.forEach((o) => { const [a, b, k] = o.k, S = w + 1300, T = h + 700; o.position.set(mod(a * S - cam.x * 1.45 - t * 24, S) - 650, mod(b * T - cam.y * 1.45, T) - 350); const d = hypot(o.x - pet.x + cam.x, (o.y - pet.y + cam.y) * 1.7); o.alpha = k * clamp((d - 200) / 260); }); // never before the bird itself
      for (const o of this.motes) { const [u, y, k] = o.k, S = w + 60; o.position.set(mod(u * S - t * 34 * k - cam.x * 1.1, S) - 30, mod(y * (h + 40) + (o.leafy ? t * 16 * k : 0) + 24 * sin(t * 0.6 + y * 30) - cam.y * 1.1, h + 40) - 20); if (o.leafy) { o.rotation = t * 0.9 + u * 12; o.scale.y = o.size * (0.35 + 0.65 * abs(sin(t * 2.1 + u * 9))); } }
      for (const q of [this.isles, this.near, this.birds]) q.position.set(-cam.x, -cam.y); pet.area = this.area;
      app.renderer.render({ container: seaLayer, target: sea, clear: true }); app.render(); this.watch();
    }
    watch() { // too slow, by the middle one of many frames: less sharp
      const now = performance.now(), real = (now - (this.last || now)) / 1000; this.last = now; if (++this.t === 4) { this.open = true; document.getElementById('cover').classList.add('gone'); } if (this.t < 5) return; this.times.push(real); this.since += real; if (this.since < 2 || this.times.length < 3) return;
      const mid = this.times.sort((a, b) => a - b)[this.times.length >> 1]; document.getElementById('fps').textContent = `${Math.round(1 / mid)} fps`; this.times = []; this.since = 0; if (mid > 1 / 42 && this.coarse < 2) { this.coarse++; this.resize(); }
    }
  };
  document.addEventListener('visibilitychange', () => { if (typeof scene !== 'undefined') Object.assign(scene, { t: 5, times: [], since: 0, last: 0 }); });
  const main = document.createElement('script'); main.src = '../main.js'; document.body.append(main);
})();
