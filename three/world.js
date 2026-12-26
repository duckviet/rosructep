/* Everything that stands on the land: ground, grass, flowers, trees, landmarks, water, sky. Made round the sheep as it goes, dropped when far. */
(function (g) {
  'use strict';
  const T = THREE, { sin, cos, PI, hypot, floor, round, abs, sqrt, min, max } = Math, TAU = PI * 2, { random, seedOf, height, track, marksNear, pondAt, shore, GLSL } = Land;
  const rgb = (hex) => { const c = new T.Color(hex); return `vec3(${[c.r, c.g, c.b].map((v) => v.toFixed(5))})`; };
  const CHUNK = 1200, FAR = 4300, HAZE = '#c3d8bd';
  const shared = { time: { value: 0 }, ponds: { value: Array.from({ length: 4 }, () => new T.Vector4(1e7, 1e7, 1, 0)) }, hero: { value: new T.Vector3() }, heroEye: { value: new T.Vector3(0, 0, -1e9) }, poppy: { value: new T.Vector3(1e7, 1e7, 1) }, wet: { value: 0 } };
  const LOOK = `
    uniform vec3 poppy;
    float cloud(vec2 p) { return 1.0 - 0.42 * smoothstep(0.5, 0.78, noise(p / 1150.0 - vec2(time * 0.022, time * 0.006)) * 0.75 + noise(p / 390.0 - vec2(time * 0.03, 0.0)) * 0.25); }
    vec3 meadow(vec2 p) {
      float a = noise(p / 520.0 + 3.0), b = noise(p / 130.0);
      vec3 c = mix(${rgb('#28491d')}, ${rgb('#4a7a2f')}, a * 0.75 + b * 0.35 - 0.05); c = mix(c, ${rgb('#8a9a3e')}, 0.45 * smoothstep(0.62, 0.9, a * 0.6 + b * 0.45));
      return mix(c, ${rgb('#6f8f38')}, 0.4 * smoothstep(poppy.z * 1.1, poppy.z * 0.4, length(p - poppy.xy)));
    }`;
  // three's own lit material, with pieces of its shader replaced: light, shadows and haze stay as they are
  function lit(opts, { vars = '', normal, move, tint = '', pieces = [] } = {}) {
    const m = new T.MeshLambertMaterial(opts);
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, opts.userData?.uniforms); const top = `${GLSL}${LOOK}\n${vars}\n`; s.vertexShader = top + s.vertexShader; s.fragmentShader = top + s.fragmentShader;
      if (normal) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', normal); if (move) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', move);
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + tint); for (const [a, b] of pieces) s.fragmentShader = s.fragmentShader.replace(a, b);
    };
    m.customProgramCacheKey = () => vars + normal + move + tint; return m;
  }
  const oneSide = ['#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;']; // leaves are lit alike from both sides
  // whatever is between the camera and the sheep opens up: a fine grid of holes, denser towards the sheep
  const HOLE = `{ vec3 at = -vViewPosition; if (at.z > heroEye.z + 30.0) { float d = length(at.xy / at.z - heroEye.xy / heroEye.z) * -heroEye.z, k = smoothstep(130.0, 60.0, d) * 0.95; k = max(k, smoothstep(260.0, 130.0, -at.z) * 0.85); ivec2 q = ivec2(gl_FragCoord.xy) & 3; int b = ((q.x ^ q.y) & 1) * 8 + (q.y & 1) * 4 + (((q.x ^ q.y) >> 1) & 1) * 2 + ((q.y >> 1) & 1); if (k > (float(b) + 0.5) / 16.0) discard; } }`;
  const wool = lit({ vertexColors: true });
  const things = lit({ vertexColors: true }, { vars: 'uniform vec3 heroEye;', tint: HOLE });
  const leaves = lit({ vertexColors: true, side: T.DoubleSide }, { vars: 'uniform vec3 heroEye;', tint: HOLE, pieces: [oneSide], move: `vec3 transformed = position; { vec3 w = (modelMatrix * vec4(position, 1.0)).xyz; float k = position.y * 0.012; transformed.x += k * (1.6 * sin(time * 1.1 + modelMatrix[3].x) + 0.5 * sin(time * 3.4 + w.x * 0.06 + w.y * 0.05)); }` });

  // ---- shapes
  const { paint } = Flock, col = new T.Color();
  const piece = (geo, hex, [x, y, z] = [0, 0, 0], shade) => { geo = paint(geo, shade); col.set(hex); const c = geo.attributes.color.array; for (let i = 0; i < c.length; i += 3) { c[i] *= col.r; c[i + 1] *= col.g; c[i + 2] *= col.b; } geo.translate(x, y, z); return geo; };
  const rod = (a, b, r, s, hex) => { const d = new T.Vector3(...b).sub(new T.Vector3(...a)), geo = new T.CylinderGeometry(s, r, d.length(), 8, 1); geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize())); return piece(geo, hex, a.map((v, i) => (v + b[i]) / 2)); };
  const leafy = (list) => { // [x, y, z, normal, size, hex, brightness, along] -> small diamonds
    const pos = [], nor = [], c = [], u = new T.Vector3(), v = new T.Vector3(), n = new T.Vector3();
    for (const [x, y, z, N, size, hex, light, along] of list) {
      n.set(...N).normalize(); if (along) u.set(...along).normalize(); else u.set(sin(x * 9 + z), cos(y * 7), sin(z * 5 + y)).cross(n).normalize(); v.crossVectors(n, u).normalize(); col.set(hex).multiplyScalar(light);
      const long = along ? 1.5 : 0.8, wide = along ? 0.34 : 0.62, P = [[-long, 0], [0.1, -wide], [long, 0], [-long, 0], [long, 0], [0.1, wide]];
      for (const [a, b] of P) { pos.push(x + (u.x * a + v.x * b) * size, y + (u.y * a + v.y * b) * size, z + (u.z * a + v.z * b) * size); nor.push(n.x, n.y, n.z); c.push(col.r, col.g, col.b); }
    }
    const geo = new T.BufferGeometry(); for (const [k, l] of [['position', pos], ['normal', nor], ['color', c]]) geo.setAttribute(k, new T.BufferAttribute(new Float32Array(l), 3)); return geo;
  };
  const once = {}, keep = (k, f) => (once[k] ||= f());
  const onBall = (r) => { const y = r() * 2 - 1, a = r() * TAU, q = sqrt(1 - y * y); return [cos(a) * q, y, sin(a) * q]; };
  const crown = (r, blobs, n, size, colours) => leafy(blobs.flatMap(([x, y, z, R]) => Array.from({ length: floor(n * R * R) }, () => { const d = onBall(r), k = R * (0.82 + r() * 0.24); return [x + d[0] * k, y + d[1] * k * 0.82, z + d[2] * k, [d[0] + (r() - 0.5) * 0.7, d[1] + 0.35 + (r() - 0.5) * 0.7, d[2] + (r() - 0.5) * 0.7], size * (0.7 + r() * 0.6), colours[floor(r() * colours.length)], 0.62 + 0.38 * (d[1] * 0.5 + 0.5)]; })));
  const oak = () => keep('oak', () => { const r = random(8), B = [[0, 250, 0, 84], [-88, 208, 14, 62], [86, 212, 8, 64], [10, 206, 80, 60], [-8, 210, -78, 60], [-48, 288, 26, 52], [50, 292, -14, 54]];
    return { solid: T.mergeGeometries([rod([0, -14, 0], [4, 96, 0], 25, 16, '#6b4a33'), rod([4, 88, 0], [-70, 196, 12], 13, 6, '#6b4a33'), rod([4, 88, 0], [74, 200, 6], 12, 6, '#6b4a33'), rod([4, 90, 0], [6, 196, 62], 11, 5, '#6b4a33'), rod([4, 90, 0], [0, 210, -58], 11, 5, '#6b4a33'), ...[0, 1.3, 2.5, 3.9, 5.1].map((a) => rod([cos(a) * 10, 14, sin(a) * 10], [cos(a) * 42, -14, sin(a) * 42], 10, 5, '#5e412d')), ...B.map(([x, y, z, R]) => { const e = new T.IcosahedronGeometry(R * 0.84, 2); e.scale(1, 0.82, 1); return piece(e, '#2c4a1e', [x, y, z]); })]), leaf: crown(r, B, 0.085, 11, ['#4c7a2e', '#5f8f38', '#3e6a28', '#79a244']) }; });
  const bush = (n) => keep('bush' + n, () => { const r = random(20 + n), B = [[0, 16, 0, 27], [-24, 11, 6, 20], [23, 12, -4, 21], [4, 12, 19, 18]]; return { solid: T.mergeGeometries(B.map(([x, y, z, R]) => { const e = new T.IcosahedronGeometry(R * 0.82, 1); e.scale(1, 0.82, 1); return piece(e, '#26431b', [x, y, z]); })), leaf: crown(r, B, 0.3, 6.5, n ? ['#527f33', '#6c9640', '#446f2b'] : ['#3f6b35', '#558445', '#345a2c']) }; });
  const pine = (n) => keep('pine' + n, () => {
    const r = random(40 + n), H = 230 + n * 34, list = [], solid = [rod([0, -14, 0], [0, H * 0.9, 0], 10, 3, '#5b3f2c')], C = ['#2f5a3a', '#3d6d43', '#264c33', '#54814c'];
    for (let i = 0; i < 9; i++) { const u = 1 - i / 9, y = 46 + (H - 62) * (i / 9), R = 12 + 62 * u; const cone = new T.ConeGeometry(R * 0.8, 44 + 14 * u, 9, 1, true); solid.push(piece(cone, '#1d3b28', [0, y + 16, 0])); for (let k = 0; k < 26 + 60 * u; k++) { const a = r() * TAU, q = 0.35 + 0.65 * sqrt(r()), d = [cos(a), sin(a)]; list.push([d[0] * R * q, y + 34 * (1 - q) - 3 + r() * 5, d[1] * R * q, [d[0], 0.9, d[1]], 10 + 5 * u, C[floor(r() * 4)], 0.6 + 0.5 * q, [d[0], -0.62, d[1]]]); } }
    for (let k = 0; k < 16; k++) { const a = r() * TAU; list.push([cos(a) * 3, H - 8 + r() * 10, sin(a) * 3, [cos(a), 0.5, sin(a)], 9, C[k % 4], 1, [cos(a) * 0.5, -1, sin(a) * 0.5]]); }
    return { solid: T.mergeGeometries(solid), leaf: leafy(list) };
  });
  const rock = (n) => keep('rock' + n, () => { const r = random(70 + n), e = new T.IcosahedronGeometry(1, 2), p = e.attributes.position, f = [r() * 6, r() * 6, r() * 6]; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.16 * sin(3.1 * x + f[0]) * cos(2.7 * z + f[1]) + 0.09 * sin(5 * y + 4 * x + f[2]); p.setXYZ(i, x * k, y * k * 0.72, z * k); } e.computeVertexNormals(); return { solid: piece(e, '#a5a99c', [0, 0, 0], (x, y) => 0.68 + 0.32 * Land.smooth(-0.3, 0.5, y)) }; });
  const slab = (n) => keep('slab' + n, () => { const r = random(80 + n), H = [150, 118, 172, 100][n], e = new T.BoxGeometry(46 - n * 3, H + 20, 30, 3, 6, 3), p = e.attributes.position, f = r() * 9; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), u = y / H + 0.5, k = 1.08 - 0.32 * u + 0.07 * sin(u * 9 + f + x); p.setXYZ(i, x * k + 5 * sin(u * 3 + f), y + 5 * sin(x * 0.12 + f), z * k + 2 * sin(u * 11 + x)); } const q = e.toNonIndexed(); q.computeVertexNormals(); return { solid: piece(q, '#a3a798', [0, H / 2 - 8, 0], (x, y) => 0.66 + 0.34 * Land.smooth(-H / 2, H / 3, y)) }; });
  const bale = () => keep('bale', () => { const body = new T.CylinderGeometry(33, 33, 58, 22, 1, true), list = [piece(body, '#c9a044')]; for (let i = 0; i < 8; i++) for (const s of [1, -1]) { const d = new T.CylinderGeometry(33 - i * 4.1, 33 - i * 4.1, 0.6, 20); list.push(piece(d, i % 2 ? '#a98035' : '#e0bd66', [0, s * (29 + i * 0.35), 0])); } for (const y of [-14, 0, 14]) list.push(piece(new T.CylinderGeometry(33.7, 33.7, 1.6, 22, 1, true), '#8d6a2b', [0, y, 0])); const geo = T.mergeGeometries(list); geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(1, 0, 0))); geo.translate(0, 30, 0); return { solid: geo }; });
  const tower = () => keep('tower', () => {
    const r = random(9), list = [piece(new T.CylinderGeometry(39, 66, 260, 20, 1, true), '#a89877', [0, 118, 0])], C = ['#d9caaa', '#cbbb98', '#e4d8bb', '#bfae8b'];
    for (let j = 0; j < 17; j++) { const y = -4 + j * 15, R = 66 - 27 * (y + 12) / 260; for (let i = 0; i < 16; i++) { const a = (i + (j % 2) / 2) / 16 * TAU, b = new T.BoxGeometry(TAU * R / 16 - 1.6, 13.4, 5); b.rotateY(a); list.push(piece(b, C[floor(r() * 4)], [sin(a) * R, y, cos(a) * R])); } }
    list.push(piece(new T.CylinderGeometry(47, 47, 7, 20), '#7d5a3c', [0, 250, 0]), piece(new T.ConeGeometry(49, 62, 20), '#a8492f', [0, 284, 0]), piece(new T.SphereGeometry(5, 8, 6), '#e0bd66', [0, 317, 0]));
    const front = (y) => 68 - 27 * (y + 12) / 260; list.push(piece(new T.BoxGeometry(38, 62, 7), '#7d5a3c', [0, 29, front(29) + 2]), piece(new T.BoxGeometry(30, 56, 8), '#4d3524', [0, 27, front(27) + 3]), piece(new T.SphereGeometry(2, 6, 5), '#e0bd66', [10, 28, front(27) + 8]));
    for (const y of [112, 178]) list.push(piece(new T.BoxGeometry(22, 26, 7), '#7d5a3c', [0, y, front(y) + 1]), piece(new T.BoxGeometry(16, 20, 8), '#ffe09a', [0, y, front(y) + 1.5])); list.push(rod([0, 262, 20], [0, 262, 62], 6, 6, '#5e432c')); return { solid: T.mergeGeometries(list) };
  });
  const sails = () => keep('sails', () => { const all = []; for (let i = 0; i < 4; i++) { const b = [piece(new T.BoxGeometry(5, 168, 5), '#5e432c', [0, 84, 0]), piece(new T.BoxGeometry(34, 126, 1.2), '#f0e5c9', [19, 98, 0])]; for (let y = 36; y <= 160; y += 21) b.push(piece(new T.BoxGeometry(36, 2, 3), '#8b6d49', [18, y, 0])); for (const x of [14, 26, 36]) b.push(piece(new T.BoxGeometry(1.8, 126, 3), '#8b6d49', [x, 98, 0])); const q = T.mergeGeometries(b); q.rotateZ(i * PI / 2); all.push(q); } all.push(piece(new T.SphereGeometry(9, 12, 8), '#4a3322')); return T.mergeGeometries(all); });
  const duck = () => keep('duck', () => { const e = (hex, x, y, z, a, b, c) => { const s = new T.SphereGeometry(1, 14, 10); s.scale(a, b, c); return piece(s, hex, [x, y, z]); }; return T.mergeGeometries([e('#f7efdd', 0, 4, 0, 8, 7, 13), e('#e2d5b8', 7, 5, -1, 2.4, 4.4, 9), e('#e2d5b8', -7, 5, -1, 2.4, 4.4, 9), e('#f7efdd', 0, 9, -11, 3, 4, 5), e('#f7efdd', 0, 11, 9, 3.6, 7, 3.8), e('#f7efdd', 0, 18, 10, 5.2, 5, 5.6), e('#e59a30', 0, 17, 16.5, 2.6, 1.3, 4), e('#17120c', 4.2, 19.4, 12.4, 1, 1.1, 1), e('#17120c', -4.2, 19.4, 12.4, 1, 1.1, 1)]); });
  const pad = () => keep('pad', () => { const c = new T.CircleGeometry(1, 18, 0.3, TAU - 0.6); c.rotateX(-PI / 2); return piece(c, '#6f9c46'); });

  // ---- water: the lit material again, coloured by the angle you see it at; rings run out from the sheep while it wades
  const water = lit({ color: '#ffffff' }, { vars: 'uniform vec3 hero; uniform float wet; varying vec2 vAt;', move: 'vec3 transformed = position; vAt = (modelMatrix * vec4(position, 1.0)).xz;', tint: `
    float t = time; vec2 w = vAt; float r1 = noise(w / 26.0 + vec2(t * 0.5, t * 0.3)), r2 = noise(w / 11.0 - vec2(t * 0.7, -t * 0.4)), d = length(w - hero.xz);
    vec3 eye = normalize(vViewPosition); float f = pow(1.0 - abs(dot(eye, normalize(vNormal))), 2.0); float edge = 1.0; for (int i = 0; i < 4; i++) edge = min(edge, shore(ponds[i], w));
    diffuseColor.rgb = mix(mix(${rgb('#1f5c5a')}, ${rgb('#58a193')}, smoothstep(0.45, 1.0, edge)), ${rgb('#cfe6d2')}, clamp(f * 0.85 + (r1 - 0.5) * 0.22, 0.0, 0.85));
    float lines = smoothstep(0.1, 0.02, abs(noise(w / vec2(64.0, 24.0) + vec2(r2 * 0.5, t * 0.22)) - 0.5)) * smoothstep(0.45, 0.8, noise(w / 95.0 - vec2(t * 0.12, 0.0))), ring = wet * smoothstep(0.55, 1.0, sin(d * 0.24 - t * 6.0)) * smoothstep(110.0, 12.0, d) * smoothstep(8.0, 20.0, d);
    diffuseColor.rgb += (lines * 0.26 + ring * 0.5) * cloud(w);` });

  // ---- ground
  const ground = lit({}, { vars: 'varying vec2 vAt;', move: 'vec3 transformed = position; vAt = (modelMatrix * vec4(position, 1.0)).xz;', tint: `
    { float n = noise(vAt / 9.0), fine = noise(vAt * vec2(0.5, 0.23)), d = abs(vAt.y - track(vAt.x)) + (n - 0.5) * 16.0; vec3 c = meadow(vAt) * (0.62 + 0.3 * n + 0.25 * fine);
      vec3 dirt = mix(${rgb('#80704a')}, ${rgb('#b8a678')}, n * 0.6 + fine * 0.4); float rut = smoothstep(10.0, 4.0, abs(d - 17.0));
      c = mix(c, dirt * (1.0 - 0.22 * rut), 0.92 * smoothstep(42.0, 30.0, d) * (1.0 - 0.55 * smoothstep(8.0, 2.0, d)));
      for (int i = 0; i < 4; i++) { float s = shore(ponds[i], vAt) + (n - 0.5) * 0.05; c = mix(c, ${rgb('#a8966a')} * (0.75 + 0.3 * n), smoothstep(1.17, 1.07, s)); c = mix(c, ${rgb('#3f6f63')}, smoothstep(1.0, 0.8, s)); }
      diffuseColor.rgb = c * cloud(vAt); }` });
  const flat = keep('flat', () => { const s = 32, idx = []; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const a = j * (s + 1) + i; idx.push(a, a + s + 1, a + 1, a + 1, a + s + 1, a + s + 2); } return { s, idx }; });
  function tile(cx, cz) {
    const { s, idx } = flat, n = (s + 1) ** 2, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), e = CHUNK / s, H = [], X = cx * CHUNK, Z = cz * CHUNK, w = s + 3;
    for (let j = -1; j <= s + 1; j++) for (let i = -1; i <= s + 1; i++) H.push(height(X + i * e, Z + j * e));
    for (let j = 0, k = 0; j <= s; j++) for (let i = 0; i <= s; i++, k += 3) { const h = (j + 1) * w + i + 1, dx = (H[h + 1] - H[h - 1]) / (2 * e), dz = (H[h + w] - H[h - w]) / (2 * e), l = hypot(dx, 1, dz); pos.set([i * e, H[h], j * e], k); nor.set([-dx / l, 1 / l, -dz / l], k); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setIndex(idx); const m = new T.Mesh(geo, ground); m.position.set(X, 0, Z); m.receiveShadow = true; return m;
  }

  // ---- grass and flowers: one fixed patch of plants that wraps round with the sheep, so it never ends. The shader puts each on the ground.
  const GROW = `
    attribute vec3 seat; uniform float span, inner; uniform vec3 centre; uniform vec3 hero; varying vec3 vTint; varying vec2 vRoot;
    vec2 root() { vec2 c = seat.xy * span; return c + span * floor((centre.xy - c) / span + 0.5); }
    float clear(vec2 p) { float k = smoothstep(26.0, 44.0, abs(p.y - track(p.x)) + (seat.z - 0.5) * 12.0); for (int i = 0; i < 4; i++) k *= smoothstep(1.03, 1.12, shore(ponds[i], p)); float d = length(p - centre.xy); return k * smoothstep(span * 0.5, span * 0.38, d) * smoothstep(inner * 0.72, inner, d + 1.0); }
    vec2 lean(vec2 p) { vec2 q = p - hero.xz; float d = length(q), gust = noise(p / 260.0 - vec2(time * 0.9, time * 0.25)); return vec2(-0.12 - 0.75 * gust * gust + 0.1 * sin(time * 3.2 + p.x * 0.09 + p.y * 0.05), 0.12 * sin(time * 2.1 + p.y * 0.07)) + 1.5 * q / (d + 1.0) * smoothstep(34.0, 8.0, d); }`;
  function plants(count, span, inner, seed, geo, move) {
    const r = random(seed), seats = new Float32Array(count * 3); for (let i = 0; i < seats.length; i++) seats[i] = r();
    const G = new T.InstancedBufferGeometry(); for (const k in geo) G.setAttribute(k, new T.BufferAttribute(new Float32Array(geo[k]), 3)); G.setAttribute('seat', new T.InstancedBufferAttribute(seats, 3)); G.instanceCount = count;
    const uniforms = { span: { value: span }, inner: { value: inner }, centre: { value: new T.Vector3() } };
    const m = new T.Mesh(G, lit({ side: T.DoubleSide, userData: { uniforms } }, { vars: 'varying vec3 vTint; varying vec2 vRoot;', normal: 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);', move, tint: 'diffuseColor.rgb = vTint * cloud(vRoot);', pieces: [oneSide] }));
    const compile = m.material.onBeforeCompile; m.material.onBeforeCompile = (s) => { compile(s); s.vertexShader = s.vertexShader.replace('varying vec3 vTint; varying vec2 vRoot;', GROW); };
    m.material.customProgramCacheKey = () => move; m.frustumCulled = false; m.receiveShadow = true; m.full = count; m.centre = uniforms.centre.value; return m;
  }
  const blades = (n, wide, seed) => { const r = random(seed), pos = [], nor = []; for (let i = 0; i < n; i++) { const a = r() * TAU, x = (r() - 0.5) * 9, z = (r() - 0.5) * 9, h = 0.65 + r() * 0.5, w = wide * (0.8 + r() * 0.5), c = cos(a) * w, s = sin(a) * w, bx = (r() - 0.5) * 6, bz = (r() - 0.5) * 6; const L = [x - c, 0, z - s], R = [x + c, 0, z + s], l = [x - c * 0.7 + bx * 0.3, h * 0.55, z - s * 0.7 + bz * 0.3], q = [x + c * 0.7 + bx * 0.3, h * 0.55, z + s * 0.7 + bz * 0.3]; pos.push(...L, ...R, ...q, ...L, ...q, ...l, ...l, ...q, x + bx, h, z + bz); } for (let i = 0; i < pos.length; i++) nor.push(i % 3 === 1 ? 1 : 0); return { position: pos, normal: nor }; };
  const GRASS = `
    vec2 p = root(); vRoot = p; float lush = noise(p / 70.0) * 0.7 + noise(p / 23.0) * 0.5, tall = (7.0 + 13.0 * lush * lush + 4.0 * seat.z) * clear(p), up = position.y; vec2 bend = lean(p) * up * up * tall * 0.62;
    vec3 transformed = tall < 0.6 ? vec3(0.0, -1e4, 0.0) : vec3(p.x + position.x * GROWN + bend.x, land(p) - 0.8 + up * tall * (1.0 - 0.12 * dot(bend, bend) / (tall * tall + 1.0)), p.y + position.z * GROWN + bend.y);
    vec3 base = meadow(p); vTint = mix(base * 0.62, mix(base * 1.45, ${rgb('#a9bd57')}, 0.12 + 0.2 * seat.z), up * up * 0.9 + 0.1 * up) * (0.88 + 0.24 * seat.z);`;
  const petals = () => { // y of the "normal": 0 stem, 1 petal, 2 heart
    const pos = [], nor = [], tri = (a, b, c, k) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) nor.push(0, k, 0); };
    tri([-0.5, 0, 0], [0.5, 0, 0], [0, 1, 0], 0); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, q = (o, R, h) => [cos(a + o) * R, 1 + h, sin(a + o) * R * 0.9 + 0.2]; tri(q(0, 0.5, 0), q(-0.38, 3.4, 0.03), q(0.38, 3.4, 0.03), 1); tri(q(-0.38, 3.4, 0.03), q(0, 4.3, 0.02), q(0.38, 3.4, 0.03), 1); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, b = (i + 1) / 6 * TAU; tri([0, 1.12, 0.2], [cos(b) * 1.25, 1.07, sin(b) * 1.25 + 0.2], [cos(a) * 1.25, 1.07, sin(a) * 1.25 + 0.2], 2); } return { position: pos, normal: nor };
  };
  const FLOWER = `
    vec2 p = root(); vRoot = p; float field = smoothstep(poppy.z, poppy.z * 0.55, length(p - poppy.xy) + (seat.z - 0.5) * 130.0), here = max(field, step(0.655 + 0.2 * fract(seat.z * 7.7), noise(p / 85.0 + 40.0))) * step(0.05, clear(p));
    float tall = (11.0 + 8.0 * seat.z) * clear(p), up = position.y; vec2 bend = lean(p) * up * up * tall * 0.5;
    vec3 transformed = here * tall < 1.0 ? vec3(0.0, -1e4, 0.0) : vec3(p.x + position.x + bend.x, land(p) + up * tall, p.y + position.z + bend.y);
    float kind = noise(p / 210.0 + 9.0) + (seat.z - 0.5) * 0.12; vec3 c = field > 0.5 && fract(seat.z * 13.0) < 0.82 ? ${rgb('#f04a2c')} : kind > 0.6 ? ${rgb('#f2c22e')} : kind < 0.36 ? ${rgb('#b79be0')} : ${rgb('#fffaf0')};
    vTint = normal.y < 0.5 ? ${rgb('#4c7a34')} : normal.y < 1.5 ? c : c.g < 0.2 ? ${rgb('#23120e')} : ${rgb('#e8a51f')};`;

  // ---- what stands at a landmark, and strewn over the rest
  function furnish(m, group, r) {
    const put = (made, x, z, s = 1, turn = r() * TAU, sink = 0) => { const o = new T.Group(); for (const [k, mat] of [['solid', things], ['leaf', leaves]]) if (made[k]) { const q = new T.Mesh(made[k], mat); q.castShadow = q.receiveShadow = true; o.add(q); } o.position.set(m.x + x, height(m.x + x, m.z + z) - sink, m.z + z); o.rotation.y = turn; o.scale.setScalar(s); group.add(o); return o; };
    const solid = (x, z, R) => group.userData.walls.push([m.x + x, m.z + z, R]), live = group.userData.live;
    if (m.kind === 'windmill') { put(tower(), 0, 0, 1, 0.35, 8); solid(0, 0, 74); const s = new T.Mesh(sails(), things), hub = new T.Group(); s.castShadow = true; hub.rotation.y = 0.35; hub.position.set(m.x + sin(0.35) * 64, height(m.x, m.z) + 254, m.z + cos(0.35) * 64); hub.add(s); group.add(hub); live.push((t) => { s.rotation.z = -t * 0.55; }); for (const [x, z] of [[-190, 60], [-230, 118], [170, 90]]) { put(bale(), x, z, 1, r() * 3); solid(x, z, 36); } }
    if (m.kind === 'hay') for (const [x, z] of [[-170, -60], [-20, -110], [130, -50], [-100, 70], [70, 80], [215, 60]]) { put(bale(), x, z, 0.95 + r() * 0.15, r() * 3); solid(x, z, 36); }
    if (m.kind === 'stones') for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2, x = cos(a) * 200, z = sin(a) * 200; put(slab(i * 3 % 4), x, z, 1, -a + PI / 2 + (r() - 0.5) * 0.3); solid(x, z, 27); }
    if (m.kind === 'oak') { put(oak(), 0, 0, 1.15, 0); solid(0, 0, 32); }
    if (m.kind === 'pines') { const list = []; for (let k = 0; k < 500 && list.length < 26; k++) { const a = r() * TAU, d = sqrt(r()) * m.r, x = cos(a) * d, z = sin(a) * d; if (list.every((q) => hypot(q[0] - x, q[1] - z) > 104)) { list.push([x, z]); put(pine(floor(r() * 3)), x, z, 0.85 + r() * 0.4); solid(x, z, 15); } } }
    if (m.kind === 'pond') {
      const c = new T.CircleGeometry(m.r * 1.22, 48); c.rotateX(-PI / 2); const w = new T.Mesh(c, water); w.position.set(m.x, m.level, m.z); w.receiveShadow = true; group.add(w);
      const rim = (a, k) => { const x = cos(a) * m.r, z = sin(a) * m.r, q = shore(m, m.x + x, m.z + z); return [x * k / q, z * k / q]; };
      for (let i = 0; i < 15; i++) { const [x, z] = rim(r() * TAU, 1.02 + r() * 0.06), s = 9 + r() * 17; put(rock(i % 3), x, z, s, r() * TAU, s * 0.15); }
      for (let i = 0; i < 10; i++) { const a = (i < 5 ? 2.6 : 5.4) + r() * 0.6, [x, z] = rim(a, 0.55 + r() * 0.3), o = new T.Mesh(pad(), things); o.position.set(m.x + x, m.level + 0.8, m.z + z); o.rotation.y = r() * TAU; o.scale.setScalar(13 + r() * 11); o.receiveShadow = true; group.add(o); }
      for (const k of [0, 1]) { const o = new T.Mesh(duck(), things); o.castShadow = true; group.add(o); live.push((t) => { const a = t * 0.12 + k * 0.5, R = m.r * (0.5 + 0.12 * sin(t * 0.1 + k)); o.position.set(m.x + cos(a) * R, m.level - 1 + 0.6 * sin(t * 2.3 + k), m.z + sin(a) * R * 0.8); o.rotation.y = -a; }); }
    }
  }
  function strew(cx, cz, group) { // single trees, bushes and rocks
    const r = random(seedOf(cx, cz, 7)), X = cx * CHUNK, Z = cz * CHUNK, near = marksNear(X + CHUNK / 2, Z + CHUNK / 2, CHUNK * 1.4);
    for (let i = 0; i < 7; i++) { const x = X + r() * CHUNK, z = Z + r() * CHUNK, k = r(), m = { x, z }; if (abs(z - track(x)) < 90 || hypot(x, z) < 330 || near.some((q) => hypot(q.x - x, q.z - z) < q.r * 1.5 + 160)) continue;
      const made = k < 0.1 ? oak() : k < 0.3 ? pine(floor(r() * 3)) : k < 0.72 ? bush(floor(r() * 2)) : rock(floor(r() * 3)), s = k < 0.1 ? 0.8 + r() * 0.3 : k < 0.3 ? 0.8 + r() * 0.5 : k < 0.72 ? 0.8 + r() * 0.7 : 9 + r() * 16;
      const o = new T.Group(); for (const [key, mat] of [['solid', things], ['leaf', leaves]]) if (made[key]) { const q = new T.Mesh(made[key], mat); q.castShadow = q.receiveShadow = true; o.add(q); } o.position.set(x, height(x, z) - 2, z); o.rotation.y = r() * TAU; o.scale.setScalar(s); group.add(o); if (k < 0.3) group.userData.walls.push([x, z, k < 0.1 ? 28 : 14]); else if (k > 0.72) group.userData.walls.push([x, z, s]); }
  }

  g.World = class {
    constructor(scene) {
      this.scene = scene; this.groups = new Map(); scene.fog = new T.Fog(HAZE, 1300, FAR); this.sun = [0.66, 0.6, 0.4]; this.live = []; this.walls = [];
      scene.add(new T.HemisphereLight('#e8f2e0', '#55683a', 1.55)); const l = this.light = new T.DirectionalLight('#ffe9bd', 2.9); l.castShadow = true; Object.assign(l.shadow.camera, { left: -760, right: 760, top: 760, bottom: -760, near: 100, far: 3600 }); l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0006; l.shadow.normalBias = 1.6; scene.add(l, l.target);
      this.plants = [plants(30000, 1250, 0, 1, blades(5, 0.85, 1), GRASS.replaceAll('GROWN', '1.0')), plants(34000, 3300, 560, 2, blades(5, 2.6, 2), GRASS.replaceAll('GROWN', '2.0')), plants(20000, 1900, 0, 3, petals(), FLOWER)]; scene.add(...this.plants);
      const sky = this.sky = new T.Mesh(new T.SphereGeometry(6000, 32, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { time: shared.time }, vertexShader: 'varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `varying vec3 at; ${GLSL.replace('uniform vec4 ponds[4];', '').replace(/float shore[\s\S]*$/, '')} void main() { vec3 d = normalize(at); vec3 c = mix(${rgb(HAZE)}, ${rgb('#6fae9f')}, pow(smoothstep(0.0, 0.75, d.y), 0.7)); vec2 q = d.xz / (d.y + 0.16) * 1.6 + vec2(time * 0.006, 0.0); float n = noise(q) * 0.55 + noise(q * 2.3) * 0.28 + noise(q * 5.1) * 0.17; c = mix(c, ${rgb('#fff8e6')}, 0.85 * smoothstep(0.5, 0.72, n) * smoothstep(0.02, 0.16, d.y)); c += ${rgb('#ffe2a0')} * 0.45 * pow(max(dot(d, normalize(vec3(0.66, 0.6, 0.4))), 0.0), 18.0); gl_FragColor = vec4(c, 1.0); #include <colorspace_fragment>
        }`.replace('1.0); #include', '1.0);\n#include') })); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
    }
    quality(k) { for (const p of this.plants) p.geometry.instanceCount = floor(p.full * k); }
    add(key, make) { const q = new T.Group(); q.userData = { live: [], walls: [] }; make(q); this.scene.add(q); this.groups.set(key, q); this.live = null; }
    drop(key, q) { this.scene.remove(q); q.traverse((o) => { if (o.geometry && (o.material === ground || o.material === water)) o.geometry.dispose(); }); this.groups.delete(key); this.live = null; } // the rest is shared
    around(x, z, all) { // make what is near and missing (one piece a frame, unless `all`), nearest first
      const want = [], cx = floor(x / CHUNK), cz = floor(z / CHUNK), n = Math.ceil(FAR / CHUNK), keepers = new Set();
      for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const X = cx + i, Z = cz + j, d = hypot((X + 0.5) * CHUNK - x, (Z + 0.5) * CHUNK - z), key = `t${X},${Z}`; if (d > FAR + CHUNK * 0.7) continue; if (this.groups.has(key)) keepers.add(key); else if (d < FAR + CHUNK * 0.5) want.push([d, key, (q) => { q.add(tile(X, Z)); strew(X, Z, q); }]); }
      const marks = marksNear(x, z, FAR + 500); for (const m of marks) { const d = hypot(m.x - x, m.z - z); if (this.groups.has(m.key)) keepers.add(m.key); else if (d < FAR) want.push([d, m.key, (q) => furnish(m, q, random(seedOf(m.x | 0, m.z | 0, 9)))]); }
      for (const [key, q] of this.groups) if (!keepers.has(key)) this.drop(key, q);
      want.sort((a, b) => a[0] - b[0]).slice(0, all ? 1e9 : 1).forEach(([, key, make]) => this.add(key, make));
      if (!this.live) { this.live = []; this.walls = []; for (const q of this.groups.values()) { this.live.push(...q.userData.live); this.walls.push(...q.userData.walls); } }
      marks.sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z)); const wet = marks.filter((m) => m.kind === 'pond'), red = marks.find((m) => m.kind === 'poppies');
      shared.ponds.value.forEach((v, i) => (wet[i] ? v.set(wet[i].x, wet[i].z, wet[i].r, wet[i].level) : v.set(1e7, 1e7, 1, 0))); shared.poppy.value.set(...(red ? [red.x, red.z, red.r] : [1e7, 1e7, 1]));
    }
    push(x, z, R) { for (const [a, b, r] of this.walls) { const dx = x - a, dz = z - b, d = hypot(dx, dz), k = r + R; if (d < k && d > 0) { x = a + dx / d * k; z = b + dz / d * k; } } return [x, z]; } // round trees and walls, not through them
    update(t, hero, centre, camera, wet) {
      shared.time.value = t; shared.hero.value.set(...hero); shared.wet.value += ((wet ? 1 : 0) - shared.wet.value) * 0.1; shared.heroEye.value.set(hero[0], hero[1] + 30, hero[2]).applyMatrix4(camera.matrixWorldInverse);
      for (const p of this.plants) { p.centre.x = centre[0]; p.centre.y = centre[1]; } for (const f of this.live) f(t);
      const s = 6, x = round(centre[0] / s) * s, z = round(centre[1] / s) * s, y = height(x, z); this.light.target.position.set(x, y, z); this.light.position.set(x + this.sun[0] * 1900, y + this.sun[1] * 1900, z + this.sun[2] * 1900); this.sky.position.copy(camera.position);
    }
  };
  g.World.wool = wool;
})(window);
