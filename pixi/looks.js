/* How things look, apart from where and what they are: a scene picks what it wants, and pets.js says which animal goes with which look. Something new to look at goes here once a second scene could use it. Shaders are written on top of COMMON in stage.js.
   passes: drawn over the finished picture, whatever the scene, chosen by `look` in pets.js
   grass: a field of it, chosen by `grass` in pets.js, for scene.js
   CLOUDS, outline, brush, tracks: pieces */
const Looks = (() => {
  'use strict';
  const { sin, cos, min, max, floor, hypot, abs, PI } = Math, TAU = PI * 2, vec = (a) => `vec3(${a.map((v) => v.toFixed(3))})`;

  // light(p): the shadows of clouds: a few wide ones that all drift one way, whole inside, a little frayed at the rim
  const CLOUDS = `float light(vec2 p) {
      vec2 q = p - vec2(uTime * 26.0, uTime * 6.0); q += (vec2(noise(q / 420.0), noise(q / 420.0 + 9.1)) - 0.5) * 170.0;
      float n = noise(q / vec2(640.0, 350.0) + 7.3) * 0.74 + noise(q / vec2(300.0, 170.0) + 3.1) * 0.2 + noise(q / vec2(130.0, 80.0)) * 0.06; return smoothstep(0.38, 0.6, n); }`;

  // four crayons for grass, from shade to sun; green(): how far a colour of the ground is grass, which they then cover; paper(): its pits
  const CRAYONS = `vec3 crayon(float L) { return L < 0.25 ? vec3(0.09, 0.40, 0.23) : L < 0.5 ? vec3(0.24, 0.57, 0.27) : L < 0.75 ? vec3(0.53, 0.73, 0.31) : vec3(0.88, 0.86, 0.42); } float green(vec3 c) { return smoothstep(0.1, 0.24, (c.g - max(c.r * 0.93, c.b)) / (c.g + 0.01)); }
    float paper(vec2 p) { return noise(p * 0.5) * 0.6 + noise(p * 1.25) * 0.4; }`;
  // a pass is { more, body } for Stage.area, with uPage the finished picture
  const passes = {
    // drawn over in wax: everything shifts a little along the strokes. They lie in the world, not on the screen
    crayon: { more: '', body: `
    vec2 d = vec2(0.75, -0.66), n = vec2(0.66, 0.75), q = vec2(dot(p, d), dot(p, n)); float line = noise(q / vec2(30.0, 2.4)), wide = noise(q / vec2(46.0, 7.0) + 5.0);
    vec3 c = texture(uPage, vAt + (d * (line - 0.5) * 3.6 + n * (noise(p / 7.0) - 0.5) * 2.0) / uView.zw).rgb; c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 1.14) * (0.9 + 0.13 * line + 0.1 * wide);
    color = vec4(c, 1.0);` },
  };

  // Every blade or stroke takes the light that falls on its root, so the edge of a shadow is made of blades.
  // room: px of ground for each tuft; blades to a tuft, their joints from foot to tip, how much they narrow; feet: it also grows before the feet of animals; ground: the ground under it; flecks: what lies on the grass but under all that stands on it; dim, edge, sun: strength of the shade, the dark rim, the sunlight; shaders(): see scene.js for lay(), thrown() and the uniforms
  const grass = {
    // thin, long and bent each its own way, one colour from root to tip or nearly so
    blades: { room: 52, blades: 3, joints: [0.2, 0.6, 1], narrow: 0.35, feet: true, dim: 0.75, more: '', ground: 'c = mix(c, mix(vec3(0.07, 0.2, 0.07), vec3(0.42, 0.55, 0.2), m.r), 0.6 * m.a * (1.0 - in_)); c *= mix(mix(vec3(0.58, 0.68, 0.72), vec3(1.1, 1.08, 0.95), m.r), vec3(1.0), in_ * 0.6);',
      shaders: ({ NOISE, LAY, PLACE }) => [`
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
    }`, 'in vec4 vColor; in vec2 vEdge; out vec4 color; void main() { color = vColor * clamp(vEdge.y + 0.5 - abs(vEdge.x), 0.0, 1.0); }'] },
    // thick strokes of wax that lean one way, planted in their middle; an animal lies on top. Where the ground is not grass (fallen petals, light of a lamp) they take its colour
    strokes: { room: 62, blades: 1, joints: [0, 0.5, 1], narrow: 0, feet: false, dim: 0.45, edge: 0.12, sun: 0.45, more: CRAYONS,
      flecks: 'float line = noise(vec2(dot(p, vec2(0.75, -0.66)) / 30.0, dot(p, vec2(0.66, 0.75)) / 2.4)); color = vec4(0.99, 0.97, 0.89, 1.0) * 0.6 * green(texture(uGround, vAt).rgb) * step(wet(p), 0.0) * smoothstep(0.25, 0.14, paper(p) + 0.16 * (line - 0.5));', // the white of the paper in the pits of the wax
      ground: 'c = mix(c, crayon(m.r * 0.66), green(c) * (1.0 - in_));',
      shaders: ({ NOISE, LAY, PLACE }) => [`
    in vec3 aBlade; in vec4 aSeat; out vec4 vColor; out vec4 vAt; uniform sampler2D uGround; uniform vec2 uSpan; ${NOISE} ${LAY} ${CRAYONS} ${PLACE}
    void main() {
      vec4 r = fract(aSeat.zwzw * vec4(17.3, 23.9, 41.7, 61.1)); vec2 p = aSeat.xy * uSpan; p += uSpan * floor((uView.xy + uView.zw * 0.5 - p) / uSpan + 0.5);
      vec4 m = lay(p), s = thrown(p); m.r *= 1.0 - 0.85 * s.r; float u = aBlade.y - 0.5, trod = min(1.0, s.g + s.b), size = (30.0 + 26.0 * r.z) * smoothstep(0.3, 0.7, m.a) * (1.0 - 0.3 * trod);
      vec2 q = (p - uHero.xy) * vec2(1.0, 2.2); float near = smoothstep(58.0, 14.0, length(q)) * smoothstep(20.0, 260.0, uHero.z);
      float a = 0.85 + (r.w - 0.5) * 0.75 + (noise(p / 260.0) - 0.5) * 0.7 - 0.22 * m.g * m.g + 0.05 * sin(uTime * 2.2 + r.y * 6.3) * m.g + mix((s.g - s.b) * 0.6, (q.x < 0.0 ? -1.0 : 1.0) * 0.6, near);
      vec2 d = vec2(sin(a), -cos(a)), at = p + d * u * size + vec2(-d.y, d.x) * (aBlade.x * (2.0 + 1.1 * r.x) + (r.x - 0.5) * size * 0.5 * (u * u * 4.0 - 0.5));
      vec3 g = textureLod(uGround, (p - uView.xy) / uView.zw, 0.0).rgb; float L = clamp(m.r * 0.56 + 0.07 + m.r * (noise(p / vec2(210.0, 120.0) + 40.0) - 0.42) * 0.75 + (r.y - 0.5) * 0.24, 0.0, 1.0);
      vColor = vec4(mix(g * 1.12, crayon(L), green(g)) * (0.95 + 0.1 * r.z), r.w * 40.0); vAt = vec4(aBlade.xy, at); gl_Position = size < 8.0 ? vec4(2.0, 2.0, 0.0, 1.0) : place(at);
    }`, `in vec4 vColor; in vec4 vAt; out vec4 color; ${NOISE} ${CRAYONS} void main() { float end = 1.0 - abs(vAt.y * 2.0 - 1.0), k = smoothstep(0.24, 0.42, paper(vAt.zw) * 0.7 + noise(vec2(vAt.x * 2.5 + vColor.a, vAt.y * 5.0)) * 0.4) * smoothstep(1.0, 0.6, abs(vAt.x)) * smoothstep(0.0, 0.16, end); color = vec4(vColor.rgb, 1.0) * k * 0.94; }`] },
  };

  // the shape of a picture in one colour, to be laid on the ground as its shadow
  function outline(cv, w, h, color, blur = 0) {
    const c = document.createElement('canvas').getContext('2d'); c.canvas.width = Math.ceil(w); c.canvas.height = Math.ceil(h); [w, h] = [c.canvas.width, c.canvas.height];
    if (blur) c.filter = `blur(${blur}px)`; c.drawImage(cv, 0, 0, w, h); c.filter = 'none'; c.globalCompositeOperation = 'source-in'; c.fillStyle = color; c.fillRect(0, 0, w, h); return c.canvas;
  }

  // brush strokes, laid at random over a tile that repeats: every pixel knows how far it is from the middle of its stroke, so that a whole stroke can take one colour, that of its middle. Each is [least, how much more]
  function brush(seed, { turn, sway: swing, stray, long, wide }) {
    const { random, noise } = Scene.parts, { mod, clamp } = Stage, N = 512, px = new Uint8Array(N * N * 4), r = random(seed), sway = noise(random(seed + 1)); for (let i = 0; i < 9000; i++) {
      const X = r() * N, Y = r() * N, a = turn + swing * (sway(4 + 3 * cos(X / N * TAU) + 3 * sin(Y / N * TAU), 9 + 3 * sin(X / N * TAU) + 3 * cos(Y / N * TAU)) - 0.5) + (r() - 0.5) * stray, L = long[0] + r() * long[1], B = wide[0] + r() * wide[1], tone = r() * 255, [c, s] = [cos(a), sin(a)], hair = Array.from({ length: 16 }, () => [0.55 + 0.45 * r(), 0.55 + 0.45 * r(), (r() - 0.5) * 60]);
      for (let y = floor(Y - L); y < Y + L; y++) for (let x = floor(X - L); x < X + L; x++) { const dx = x - X, dy = y - Y, u = dx * c + dy * s, v = dy * c - dx * s; if (abs(v) > B) continue; const h = hair[floor((v / B + 1) * 7.9)]; if (u > L * h[0] || u < -L * h[1]) continue; const m = (mod(y, N) * N + mod(x, N)) * 4; px[m] = 128 + dx * 4; px[m + 1] = 128 + dy * 4; px[m + 2] = clamp(tone + h[2], 0, 255); px[m + 3] = 255; } // each hair of the brush ends where it likes
    } return Stage.map(px, N, N, 'rgba8unorm', 'nearest');
  }

  // how deep soft ground is trodden, one number for each 4 px round the camera; it wraps round, and what comes into view anew is untouched. trod(p) reads it from the texture uTrod
  function tracks() { // shortcut: a screen wider than 3000 px would see its tracks twice, enlarge W and H then
    const [W, H, C] = [768, 512, 4], deep = new Uint8Array(W * H), source = Stage.map(deep, W, H, 'r8unorm'), { mod } = Stage; let view = null, fallen = 0;
    return { source, TROD: `float trod(vec2 p) { return texture(uTrod, p / vec2(${W * C}.0, ${H * C}.0)).r; }`,
      press(x, y, R, k) { // round a place
        const X = x / C, Y = y / C, rx = R / C, ry = rx * 0.8; for (let j = floor(Y - ry); j <= Y + ry; j++) for (let i = floor(X - rx); i <= X + rx; i++) { const d = hypot((i - X) / rx, (j - Y) / ry); if (d >= 1) continue; const m = mod(j, H) * W + mod(i, W), v = 255 * k * min(1, (1 - d) * 2.2); if (v > deep[m]) deep[m] = v; }
      },
      settle(cam, w, h, much) { // they fill up again by so much; what the view leaves behind is forgotten
        const X = floor((cam.x + w / 2) / C) - W / 2, Y = floor((cam.y + h / 2) / C) - H / 2, [a, b] = view || [X, Y], nx = X - a, ny = Y - b; view = [X, Y];
        if (abs(nx) >= W || abs(ny) >= H) deep.fill(0); else { for (let k = 0; k < abs(nx); k++) { const i = mod(nx > 0 ? a + W + k : X + k, W); for (let j = 0; j < H; j++) deep[j * W + i] = 0; } for (let k = 0; k < abs(ny); k++) { const j = mod(ny > 0 ? b + H + k : Y + k, H); deep.fill(0, j * W, (j + 1) * W); } }
        fallen += much; if (fallen >= 2) { const n = floor(fallen); fallen -= n; for (let m = 0; m < deep.length; m++) if (deep[m]) deep[m] = max(0, deep[m] - n); } source.update();
      } };
  }
  return { CLOUDS, passes, grass, outline, brush, tracks };
})();
