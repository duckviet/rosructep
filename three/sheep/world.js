/* Everything that stands on the land: ground, grass, flowers, trees, landmarks, water, sky. Made round the sheep as it goes, dropped when far. */
(function (g) {
  'use strict';
  const T = THREE, { sin, cos, PI, hypot, floor, round, abs, sqrt, min, max } = Math, TAU = PI * 2, { random, seedOf, height, track, marksNear, pondAt, shore, GLSL } = Land;
  const rgb = (hex) => { const c = new T.Color(hex); return `vec3(${[c.r, c.g, c.b].map((v) => v.toFixed(5))})`; };
  const CHUNK = 1200, FAR = 4300, HAZE = '#cbdcb6';
  const LAMPS = 4, shared = { night: { value: 0 }, lamps: { value: Array.from({ length: LAMPS }, () => new T.Vector4(0, 0, 0, 1)) }, time: { value: 0 }, ponds: { value: Array.from({ length: 4 }, () => new T.Vector4(1e7, 1e7, 1, 0)) }, hero: { value: new T.Vector3() }, heroEye: { value: new T.Vector3(0, 0, -1e9) }, poppy: { value: new T.Vector3(1e7, 1e7, 1) }, wet: { value: 0 }, fluffy: { value: 1 }, mirror: { value: 1 }, dapple: { value: 1 }, clouds: { value: 1 } };
  // night: 0 by day, 1 by night; lamps: where one hangs, and how far it reaches
  // the sky for the sky itself and for the water that mirrors it
  const HEAVEN = `
    const vec3 SUN = vec3(0.67523, 0.61385, 0.40923);
    vec3 heaven(vec3 d) { vec3 c = mix(${rgb(HAZE)}, ${rgb('#6fae9f')}, pow(smoothstep(0.0, 0.75, d.y), 0.7)); vec2 q = d.xz / (d.y + 0.16) * 1.6 + vec2(time * 0.006, 0.0); float n = noise(q) * 0.55 + noise(q * 2.3) * 0.28 + noise(q * 5.1) * 0.17; c = mix(c, ${rgb('#fff8e6')}, 0.85 * smoothstep(0.5, 0.72, n) * smoothstep(0.02, 0.16, d.y)); return c + ${rgb('#ffe2a0')} * 0.45 * pow(max(dot(d, SUN), 0.0), 18.0); }`;
  const LOOK = `
    uniform vec3 poppy; uniform float dapple, clouds, night; uniform vec4 lamps[${LAMPS}];
    // what the night leaves of the light: blue, as in the flat version, and warm round the lamps
    vec3 tone(vec3 w) { if (night < 0.01) return vec3(1.0); float k = 0.0; for (int i = 0; i < ${LAMPS}; i++) { float d = max(0.0, 1.0 - length((w - lamps[i].xyz) * vec3(1.0, 0.8, 1.0)) / lamps[i].w); k += d * d * (3.0 - 2.0 * d); } return mix(vec3(1.0), mix(vec3(0.115, 0.175, 0.44), vec3(1.0, 0.80, 0.50), 1.0 - exp(-1.7 * k)) + vec3(0.55, 0.28, 0.02) * k * k, night); }
    // shade of branches nobody sees, here and there on the meadow, rocking in the wind
    float branches(vec2 p) { float k = dapple * smoothstep(0.56, 0.72, noise(p / 330.0 + 17.0)); if (k < 0.01) return 1.0; vec2 q = p + 5.0 * vec2(sin(time * 0.9 + p.y * 0.008), cos(time * 0.7 + p.x * 0.01)); float l = noise(q / 21.0) * 0.55 + noise(vec2(q.x + q.y, q.y - q.x) / 15.0) * 0.45; return 1.0 - 0.42 * k * smoothstep(0.56, 0.44, l); }
    // the shadows of clouds, as in the flat version: a few wide ones drifting one way, whole inside, frayed at the rim. 0 in the shade, 1 in the sun
    float sunny(vec2 p) {
      vec2 q = p - time * vec2(34.0, 9.0); q += (vec2(noise(q / 520.0), noise(q / 520.0 + 9.1)) - 0.5) * 230.0;
      return mix(0.7, smoothstep(0.4, 0.58, noise(q / 820.0 + 7.3) * 0.76 + noise(q / 360.0 + 3.1) * 0.24), clouds);
    }
    vec3 veil(float L) { return mix(vec3(0.34, 0.47, 0.53), vec3(1.16, 1.1, 0.92), L); } // what lies in the shade is cool, in the sun warm
    vec3 cloud(vec2 p) { return branches(p) * veil(sunny(p)); }
    vec3 meadow(vec2 p, float L) { // the three greens of the flat version, from shade to sun
      float a = noise(p / 520.0 + 3.0), b = noise(p / 130.0); L = clamp(L * 0.84 + 0.05 + (a - 0.5) * 0.24 + (b - 0.5) * 0.3, 0.0, 1.0);
      vec3 c = L < 0.5 ? mix(${rgb('#0d3013')}, ${rgb('#366e21')}, L * 2.0) : mix(${rgb('#366e21')}, ${rgb('#a3ba57')}, L * 2.0 - 1.0);
      return mix(c, c * vec3(1.35, 1.1, 0.8), 0.5 * smoothstep(poppy.z * 1.1, poppy.z * 0.4, length(p - poppy.xy)));
    }`;
  // three's own lit material, with pieces of its shader replaced: light, shadows and haze stay as they are
  function lit(opts, { vars = '', normal, move, tint = '', pieces = [] } = {}) {
    const m = new T.MeshLambertMaterial(opts);
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, opts.userData?.uniforms); const top = `${GLSL}${LOOK}\n${vars}\n`; s.vertexShader = top + s.vertexShader; s.fragmentShader = top + s.fragmentShader;
      if (normal) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', normal); if (move) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', move);
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + tint); for (const [a, b] of pieces) s.fragmentShader = s.fragmentShader.replace(a, b);
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight ${opts.userData?.glows ? '= mix(outgoingLight, diffuseColor.rgb * (diffuseColor.r > 0.3 ? 1.5 : 0.3), night)' : '*= tone(cameraPosition - vViewPosition * mat3(viewMatrix))'};\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => vars + normal + move + tint + pieces + !!opts.userData?.glows; m.made = [opts, { vars, normal, move, tint, pieces }]; return m;
  }
  const oneSide = ['#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;']; // leaves are lit alike from both sides
  // what is large and stands between the camera and the sheep, a tree or a mill, opens up: a fine grid of holes, whole round the sheep. What is small, a friend or a bush, only does when it is right before the eye
  const [EYE, HOLE] = [0, 1].map((big) => `{ vec3 at = -vViewPosition; if (at.z > heroEye.z ${big ? '- 10.0' : '+ 30.0'}) { float d = length(at.xy / at.z - heroEye.xy / heroEye.z) * -heroEye.z, k = ${big ? 'smoothstep(165.0, 85.0, d)' : '0.0'}; k = max(k, smoothstep(${big ? '260.0, 130.0' : '150.0, 70.0'}, -at.z) * 0.85); ivec2 q = ivec2(gl_FragCoord.xy) & 3; int b = ((q.x ^ q.y) & 1) * 8 + (q.y & 1) * 4 + (((q.x ^ q.y) >> 1) & 1) * 2 + ((q.y >> 1) & 1); if (k > (float(b) + 0.5) / 16.0) discard; } }`), small = (m) => m.small ??= lit(m.made[0], { ...m.made[1], tint: m.made[1].tint.replace(HOLE, EYE) });
  const dress = (made, s) => { const all = [['bark', bark], ['solid', things], ['leaf', leaves]].filter(([k]) => made[k]), top = s * max(...all.map(([k]) => { made[k].computeBoundingBox(); return made[k].boundingBox.max.y; })); return all.map(([k, mat]) => [k, top > 110 ? mat : small(mat)]); }; // the sheep is some 90 high
  // wool and skin of the sheep: fine curls, a bright edge against the sun, and for the herd the holes too
  const coat = (herd, curly) => lit({ vertexColors: true }, { vars: 'uniform vec3 heroEye; uniform float fluffy; varying vec3 vFur; varying vec3 vShade;', move: 'vec3 transformed = position; vFur = position; vShade = cloud((instanceMatrix * vec4(position, 1.0)).xz);',
    tint: (herd ? EYE : '') + `diffuseColor.rgb *= vShade; ${curly ? 'float curl = fluffy * smoothstep(1100.0, 350.0, vViewPosition.z); vec3 fur = vec3(noise(vFur.xy * 0.9 + vFur.z * 0.7), noise(vFur.yz * 0.9 + vFur.x * 0.7 + 19.0), noise(vFur.zx * 0.9 + vFur.y * 0.7 + 43.0)) - 0.5; diffuseColor.rgb *= 1.0 + curl * (0.34 * fur.x + 0.24 * (noise(vFur.xy * 2.6 + vFur.z * 2.1) - 0.5));' : ''}`,
    pieces: [...(curly ? [['#include <normal_fragment_maps>', 'normal = normalize(normal + fur * 0.75 * curl);']] : []), ['#include <opaque_fragment>', `{ vec3 V = normalize(vViewPosition); float rim = pow(1.0 - max(dot(normalize(vNormal), V), 0.0), 3.0) * (0.1 + 0.5 * smoothstep(0.3, -0.7, dot(V, directionalLights[0].direction))); outgoingLight += fluffy * rim * vShade * directionalLights[0].color * (diffuseColor.rgb * 0.8 + 0.06); }
      #include <opaque_fragment>`]] });
  const things = lit({ vertexColors: true }, { vars: 'uniform vec3 heroEye; varying vec3 vVeil;', move: 'vec3 transformed = position; { vec4 at = modelMatrix * vec4(position, 1.0); vVeil = veil(sunny(at.xz)); }', tint: HOLE + ' diffuseColor.rgb *= vVeil;' });
  // one picture for all foliage, drawn here: a sprig of broad leaves on the left, a spray of fir on the right. Grey levels; the colour comes from the vertices
  const sprigs = (() => {
    const cv = document.createElement('canvas'), c = cv.getContext('2d'), r = random(5), N = 256, grey = (v) => { c.fillStyle = c.strokeStyle = `rgb(${[v, v, v].map((q) => round(q * 255))})`; }; cv.width = N * 4; cv.height = N * 2; c.scale(2, 2); c.lineCap = 'round';
    const leaf = (x, y, a, l) => { c.save(); c.translate(x, y); c.rotate(a); for (const s of [1, -1]) { grey((s > 0 ? 0.98 : 0.76) - r() * 0.12); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(s * l * 0.42, -l * 0.2, s * l * 0.36, -l * 0.72, 0, -l); c.fill(); } grey(0.6); c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -l * 0.85); c.stroke(); c.restore(); };
    grey(0.45); c.lineWidth = 5; c.beginPath(); c.moveTo(128, 254); c.lineTo(128, 90); c.stroke();
    for (const [y, a, l] of [[225, 1.25, 84], [205, -1.2, 88], [170, 1.0, 96], [150, -0.95, 94], [118, 0.65, 90], [104, -0.6, 86], [96, 0, 88]]) leaf(128, y, a + (r() - 0.5) * 0.25, l);
    const shoot = (x, y, a, l, w) => { // a thin, slightly bent shoot, bristling with needles that point forward
      const bend = (r() - 0.5) * 0.5, at = []; for (let d = 0; d <= l; d += 1.7) { const b = a + bend * d / l; at.push([x, y, b, d / l]); x += sin(b) * 1.7; y -= cos(b) * 1.7; }
      grey(0.42); c.lineWidth = 3.2; c.beginPath(); for (const [X, Y] of at) c.lineTo(X, Y); c.stroke();
      for (const [X, Y, b, u] of at) for (const s of [1, -1]) { const q = b + s * (0.5 + r() * 0.45), n = w * (0.6 + r() * 0.6) * (1 - 0.3 * u); grey(0.5 + 0.22 * u + r() * 0.28); c.lineWidth = 1.3; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + sin(q) * n, Y - cos(q) * n); c.stroke(); }
    };
    for (const [y, a, l] of [[240, 0.95, 112], [226, -0.8, 128], [204, 0.6, 132], [188, -1.0, 84], [170, -0.5, 138], [150, 0.85, 88], [128, 0.4, 112], [112, -0.72, 74], [84, -0.3, 76], [70, 0.55, 58]]) { shoot(N + 128, y, a, l, 8.5); for (const k of [0.35, 0.62]) { const q = l * k, b = (k < 0.5) === (a > 0) ? 0.62 : -0.62; shoot(N + 128 + sin(a) * q, y - cos(a) * q, a + b, l * 0.36, 7.5); } } shoot(N + 128, 254, 0, 244, 9);
    const t = new T.CanvasTexture(cv); t.anisotropy = 4; return t;
  })();
  // bark: long cracks between plates, moss low down. uv: round the trunk, repeating every 90, and along it
  const bark = lit({ vertexColors: true }, { vars: `uniform vec3 heroEye; varying vec2 vBark; varying vec3 vVeil;
    float ring(vec2 p, float n) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = mod(i.x, n), b = mod(i.x + 1.0, n); return mix(mix(hash(vec2(a, i.y)), hash(vec2(b, i.y)), f.x), mix(hash(vec2(a, i.y + 1.0)), hash(vec2(b, i.y + 1.0)), f.x), f.y); } // noise that closes on itself after n steps, so that the trunk has no seam`, move: 'vec3 transformed = position; vBark = uv; { vec4 at = modelMatrix * vec4(position, 1.0); vVeil = veil(sunny(at.xz)); }', tint: HOLE + `
    vec2 b = vBark; float warp = ring(b / vec2(15.0, 24.0), 6.0) * 9.0, plate = smoothstep(0.02, 0.17, abs(ring(vec2((b.x + warp) / 5.0, b.y / 27.0), 18.0) - 0.5)), scale = smoothstep(0.03, 0.14, abs(ring(vec2(b.x / 9.0, (b.y + warp * 1.6) / 8.0 + 31.0), 10.0) - 0.5)), grain = ring(vec2((b.x + warp) / 1.5, b.y / 8.0), 60.0);
    float rough = plate * (0.72 + 0.28 * scale) * (0.78 + 0.22 * grain); diffuseColor.rgb *= (0.34 + 0.95 * rough) * vVeil;
    diffuseColor.rgb = mix(diffuseColor.rgb, vVeil * ${rgb('#5f7a35')} * (0.45 + 0.6 * rough), 0.6 * smoothstep(0.45, 0.85, ring(b / vec2(15.0, 22.0), 6.0) * 0.7 + ring(b / vec2(4.5, 6.0), 20.0) * 0.3 + 0.3 * smoothstep(70.0, 0.0, b.y) - 0.1));`,
    pieces: [['#include <normal_fragment_maps>', `{ vec3 P = -vViewPosition, X = dFdx(P), Y = dFdy(P), A = cross(Y, normal), B = cross(normal, X); float k = dot(X, A); normal = normalize(abs(k) * normal - 2.6 * smoothstep(1100.0, 400.0, vViewPosition.z) * sign(k) * (dFdx(rough) * A + dFdy(rough) * B)); }`]] });
  const leaves = lit({ vertexColors: true, side: T.DoubleSide, map: sprigs, alphaTest: 0.4 }, { vars: 'uniform vec3 heroEye; varying vec3 vVeil;', tint: 'diffuseColor.rgb /= clamp(diffuseColor.a, 0.3, 1.0); { vec2 X = dFdx(vMapUv) * vec2(1024.0, 512.0), Y = dFdy(vMapUv) * vec2(1024.0, 512.0); diffuseColor.a *= 1.0 + 0.16 * max(0.0, log2(max(dot(X, X), dot(Y, Y)))); } /* the smaller copies of the picture have black mixed in, and would lose their thin parts */\n' + HOLE + ' diffuseColor.rgb *= vVeil;', move: `vec3 transformed = position; { vec4 at = modelMatrix * vec4(position, 1.0); vVeil = veil(sunny(at.xz)); } { vec3 w = (modelMatrix * vec4(position, 1.0)).xyz; float k = position.y * 0.012; transformed.x += k * (1.6 * sin(time * 1.1 + modelMatrix[3].x) + 0.5 * sin(time * 3.4 + w.x * 0.06 + w.y * 0.05)); transformed.y += 0.35 * sin(time * 2.7 + w.x * 0.21 + w.z * 0.17); }`,
    pieces: [oneSide, ['#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * directionalLights[0].color * 0.16 * smoothstep(0.1, -0.9, dot(normalize(vViewPosition), directionalLights[0].direction)); // sun through the leaves
      #include <opaque_fragment>`]] });

  // ---- shapes
  const { paint } = Flock, col = new T.Color();
  const piece = (geo, hex, [x, y, z] = [0, 0, 0], shade) => { geo = paint(geo, shade); col.set(hex); const c = geo.attributes.color.array; for (let i = 0; i < c.length; i += 3) { c[i] *= col.r; c[i + 1] *= col.g; c[i + 2] *= col.b; } geo.translate(x, y, z); return geo; };
  const rod = (a, b, r, s, hex) => { const d = new T.Vector3(...b).sub(new T.Vector3(...a)), geo = new T.CylinderGeometry(s, r, d.length(), 8, 1); geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize())); return piece(geo, hex, a.map((v, i) => (v + b[i]) / 2)); };
  // a trunk or a bough: a tube through the points [x, y, z, radius], not quite round; `roots` of them spread at its foot
  const limb = (pts, hex, seed, roots = 0, sides = 14) => {
    const r = random(seed), f = [r() * 6, r() * 6, r() * 6], P = pts.length - 1, steps = P * 5, pos = [], uv = [], index = [], c = [], at = (u) => { const i = min(P - 1, floor(u)), t = u - i, q = (k) => pts[max(0, min(P, i + k))]; return [0, 1, 2, 3].map((d) => { const [a, b, e, g] = [q(-1)[d], q(0)[d], q(1)[d], q(2)[d]]; return 0.5 * (2 * b + (e - a) * t + (2 * a - 5 * b + 4 * e - g) * t * t + (3 * b - a - 3 * e + g) * t * t * t); }); };
    const whole = new T.Vector3(...pts[P].slice(0, 3)).sub(new T.Vector3(...pts[0].slice(0, 3))).normalize(), side = new T.Vector3(1, 0, 0); if (abs(whole.x) > 0.6) side.set(0, 0, 1); const d = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(); let along = 0, was = at(0); col.set(hex);
    for (let j = 0; j <= steps; j++) {
      const u = j / steps * P, o = at(u), n = at(min(P, u + 0.05)), m = at(max(0, u - 0.05)); d.set(n[0] - m[0], n[1] - m[1], n[2] - m[2]).normalize(); a.crossVectors(d, side).normalize(); b.crossVectors(a, d); along += hypot(o[0] - was[0], o[1] - was[1], o[2] - was[2]); was = o;
      for (let i = 0; i <= sides; i++) {
        const q = i / sides * TAU, foot = roots ? Math.exp(-max(0, o[1] + 6) / 13) * (0.5 + 0.5 * sin(roots * q + f[0] + 0.7 * sin(q + f[1]))) ** 2 : 0, R = o[3] * (1 + 0.07 * sin(2 * q + f[1] + along * 0.02) + 0.05 * sin(5 * q + f[2] + along * 0.035) + 1.15 * foot);
        pos.push(o[0] + (a.x * cos(q) + b.x * sin(q)) * R, o[1] + (a.y * cos(q) + b.y * sin(q)) * R, o[2] + (a.z * cos(q) + b.z * sin(q)) * R); uv.push(i / sides * 90 * max(1, round(TAU * pts[0][3] / 90)), along); c.push(col.r, col.g, col.b);
        if (j && i) { const k = pos.length / 3 - 1, w = sides + 1; index.push(k - w - 1, k - w, k, k - w - 1, k, k - 1); }
      }
    }
    const geo = new T.BufferGeometry(); for (const [k, l, m] of [['position', pos, 3], ['color', c, 3], ['uv', uv, 2]]) geo.setAttribute(k, new T.BufferAttribute(new Float32Array(l), m)); geo.setIndex(index); geo.computeVertexNormals();
    const N = geo.attributes.normal; for (let j = 0; j <= steps; j++) { const k = j * (sides + 1), e = k + sides, v = nrm([N.getX(k) + N.getX(e), N.getY(k) + N.getY(e), N.getZ(k) + N.getZ(e)]); N.setXYZ(k, ...v); N.setXYZ(e, ...v); } return geo;
  };
  const nrm = (v) => { const l = hypot(...v) || 1; return v.map((q) => q / l); };
  const leafy = (list, fir = 0) => { // [x, y, z, normal, length, hex, brightness, along, roll, width] -> cards with a sprig on each, growing from x, y, z. The normal is that of the whole crown, not of the card: many edges, one round shape
    const pos = [], nor = [], c = [], uv = [], index = [], u = new T.Vector3(), v = new T.Vector3(), n = new T.Vector3();
    for (const [x, y, z, N, size, hex, light, along, roll, wide = 1] of list) {
      u.set(...along).normalize(); n.set(...N).normalize(); v.crossVectors(u, n); if (v.lengthSq() < 1e-4) v.set(1, 0, 0); v.normalize().applyQuaternion(new T.Quaternion().setFromAxisAngle(u, roll)); col.set(hex).multiplyScalar(light); const k = pos.length / 3, w = size * wide / 2;
      for (const [a, b] of [[0, -1], [0, 1], [1, 1], [1, -1]]) { pos.push(x + u.x * a * size + v.x * b * w, y + u.y * a * size + v.y * b * w, z + u.z * a * size + v.z * b * w); nor.push(n.x, n.y, n.z); const q = 0.62 + 0.38 * a; c.push(col.r * q, col.g * q, col.b * q); uv.push((fir + (b + 1) / 2) / 2, a); }
      index.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    const geo = new T.BufferGeometry(); for (const [k, l, m] of [['position', pos, 3], ['normal', nor, 3], ['color', c, 3], ['uv', uv, 2]]) geo.setAttribute(k, new T.BufferAttribute(new Float32Array(l), m)); geo.setIndex(index); return geo;
  };
  const once = {}, keep = (k, f) => (once[k] ||= f());
  const onBall = (r) => { const y = r() * 2 - 1, a = r() * TAU, q = sqrt(1 - y * y); return [cos(a) * q, y, sin(a) * q]; };
  const crown = (r, blobs, n, size, colours) => leafy(blobs.flatMap(([x, y, z, R]) => Array.from({ length: floor(n * R * R) }, () => {
    const d = onBall(r), k = R * (0.6 + 0.34 * sqrt(r())), j = () => (r() - 0.5) * 1.5, up = d[1] * 0.5 + 0.5; // some deep inside and dark, most at the rim
    return [x + d[0] * k, y + d[1] * k * 0.82, z + d[2] * k, [d[0], d[1] + 0.3, d[2]], size * (0.7 + r() * 0.6), colours[floor(r() * colours.length)], (0.5 + 0.55 * up) * (0.45 + 0.6 * k / R), [d[0] + j(), d[1] * 0.8 + 0.35 + j(), d[2] + j()], (r() - 0.5) * 2.2];
  })));
  const oak = (gold) => keep('oak' + !!gold, () => { const r = random(8), B = [[0, 250, 0, 84], [-88, 208, 14, 62], [86, 212, 8, 64], [10, 206, 80, 60], [-8, 210, -78, 60], [-48, 288, 26, 52], [50, 292, -14, 54]];
    const W = '#8a705a', wood = T.mergeGeometries([limb([[2, -16, 0, 25], [-1, 18, 1, 21], [5, 58, -3, 18], [1, 96, 2, 16], [10, 140, -2, 11], [4, 200, 4, 6]], W, 3, 5, 20),
      limb([[3, 74, 0, 12], [-24, 112, 4, 10.5], [-46, 142, 6, 8.5], [-82, 200, 16, 4]], W, 4), limb([[3, 84, 0, 12], [28, 116, -2, 10], [44, 152, 8, 8], [80, 204, 6, 4]], W, 5), limb([[2, 92, 2, 10], [-4, 124, 26, 8.5], [10, 158, 42, 6.5], [8, 200, 70, 3]], W, 6), limb([[4, 88, -2, 10], [12, 122, -24, 8.5], [-6, 156, -40, 6.5], [-4, 204, -66, 3]], W, 7), limb([[-33, 124, 5, 5.5], [-58, 138, -8, 4], [-84, 168, -22, 2]], W, 8, 0, 8), limb([[37, 136, 3, 5], [62, 146, 22, 3.6], [84, 176, 30, 2]], W, 9, 0, 8)]);
    return { bark: wood, solid: T.mergeGeometries([...B.map(([x, y, z, R]) => { const e = new T.IcosahedronGeometry(R * 0.72, 1); e.scale(1, 0.82, 1); return piece(e, gold ? '#6b4716' : '#1d3315', [x, y, z]); })]), leaf: gold ? crown(r, B, 0.16, 19, ['#a8741f', '#cf9630', '#8a5d1b', '#e6b84c']) : crown(r, B, 0.075, 27, ['#4c7a2e', '#5f8f38', '#3e6a28', '#79a244']) }; });
  // a paper lantern on its string, and where eleven of them hang under the boughs of the great oak: x, height, z, in units of the tree
  const lantern = () => keep('lantern', () => { const e = new T.SphereGeometry(15, 16, 12); e.scale(1, 1.18, 1); return T.mergeGeometries([piece(e, '#f2893a', [0, 0, 0], (x, y) => (0.62 + 0.38 * Land.smooth(17, 2, abs(y))) * (abs(y) % 6 < 1.1 ? 0.72 : 1)), ...[17, -17].map((y) => piece(new T.CylinderGeometry(7, 7, 4, 12), '#4a3322', [0, y, 0])), piece(new T.CylinderGeometry(0.8, 0.8, 76, 5), '#4a3322', [0, 56, 0])]); });
  const paper = lit({ vertexColors: true, userData: { glows: true } }, { vars: 'uniform vec3 heroEye;', move: 'vec3 transformed = position; transformed.x += 0.06 * (position.y - 90.0) * sin(time * 1.2 + modelMatrix[3].x); transformed.z += 0.04 * (position.y - 90.0) * sin(time * 0.9 + modelMatrix[3].z);', tint: EYE });
  const HUNG = [[-96, 128, 22], [-62, 112, 58], [-16, 126, 92], [44, 108, 72], [92, 130, 36], [104, 116, -18], [60, 126, -62], [4, 110, -88], [-54, 130, -60], [-104, 114, -26], [-40, 98, 20]];
  const bush = (n) => keep('bush' + n, () => { // a heap of uneven lumps, a few shoots above it
    const r = random(20 + n), C = [['#4a7a3b', '#5f9148', '#3a6430'], ['#5f8c38', '#7ba647', '#4c7630'], ['#6d8f45', '#55803a', '#88a552']][n], B = [[0, 15, 0, 24]]; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + r(), d = 15 + r() * 13, R = 11 + r() * 9; B.push([cos(a) * d, R * 0.55 + r() * 9, sin(a) * d * 0.85, R]); }
    const shoots = Array.from({ length: 12 }, () => { const a = r() * TAU, d = r() * 20, out = [cos(a), sin(a)]; return [out[0] * d, 22 + r() * 9 - d * 0.35, out[1] * d, [out[0], 1, out[1]], 13 + r() * 9, C[1], 1.05, [out[0] * 0.5, 1, out[1] * 0.5], r() * 6, 0.75]; });
    const leaf = T.mergeGeometries([crown(r, B, 0.3, 14, C), leafy(shoots)]); return { solid: T.mergeGeometries(B.map(([x, y, z, R]) => { const e = new T.IcosahedronGeometry(R * 0.68, 1); e.scale(1, 0.82, 1); return piece(e, '#1a2f13', [x, y, z]); })), leaf };
  });
  const pine = (n) => keep('pine' + n, () => { // rings of boughs: each goes out from the trunk, hangs, and lifts its tip
    const r = random(40 + n), H = 230 + n * 34, list = [], C = ['#3d7549', '#4f8a54', '#35663f', '#649a5c'], solid = [], rings = 13 + n * 2; let turn = r() * TAU;
    for (let i = 0; i < rings; i++) {
      const u = 1 - i / rings, y = 44 + (H - 62) * (1 - u) ** 0.95, R = 9 + 78 * u ** 0.9, boughs = 5 + round(6 * u); if (u > 0.12) solid.push(piece(new T.ConeGeometry(R * 0.42, 30 + 10 * u, 8, 1, true), '#1f4029', [0, y + 8, 0]));
      for (let k = 0; k < boughs; k++) {
        const a = turn + (k + (r() - 0.5) * 0.7) / boughs * TAU, L = R * (0.78 + r() * 0.34), d = [cos(a), sin(a)], h = y + (r() - 0.5) * 9, hang = 0.3 + 0.22 * u + r() * 0.12, m = L * 0.42, N = [d[0], 1.1, d[1]], hex = C[floor(r() * 4)], roll = (r() - 0.5) * 0.7;
        list.push([d[0] * 3, h, d[1] * 3, N, L * 0.72, hex, 0.66, [d[0], -hang, d[1]], roll, 1.05], [d[0] * m, h - m * hang, d[1] * m, N, L * 0.66, hex, 1.02, [d[0], -hang * 0.55, d[1]], roll, 1.05]);
        { const s = k % 2 ? 1 : -1, b = a + s * (0.36 + r() * 0.2), q = L * 0.3; // one side branch each, left and right by turns
          list.push([d[0] * q, h - q * hang - 2, d[1] * q, N, L * 0.62, C[floor(r() * 4)], 0.84, [cos(b), -hang - 0.16, sin(b)], roll + s * 0.5, 1]); }
      }
      turn += 2.4;
    }
    for (let k = 0; k < 9; k++) { const a = k / 3 * TAU + k; list.push([0, H - 26 + k * 2.2, 0, [cos(a), 0.9, sin(a)], 19 - k, C[1], 1, [cos(a), 0.25, sin(a)], 0, 0.9]); } solid.push(piece(new T.ConeGeometry(2.6, 34, 6, 1, true), C[0], [0, H - 9, 0])); // the top shoot, and small rings round it
    return { bark: limb([[0, -14, 0, 11], [1, 30, 0, 8.5], [-1, H * 0.5, 1, 5.5], [0, H * 0.9, 0, 2]], '#7d6450', 50 + n, 4, 10), solid: T.mergeGeometries(solid), leaf: leafy(list, 1), dense: true }; // dense: the solid part casts the shadow for the leaves too, which costs far less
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
  const water = lit({ color: '#ffffff' }, { vars: 'uniform vec3 hero; uniform float wet, mirror; varying vec2 vAt; varying float vLevel;' + HEAVEN, move: 'vec3 transformed = position; { vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xz; vLevel = at.y; }', tint: `
    float t = time; vec2 w = vAt; float r1 = noise(w / 26.0 + vec2(t * 0.5, t * 0.3)), r2 = noise(w / 11.0 - vec2(t * 0.7, -t * 0.4)), d = length(w - hero.xz);
    vec3 eye = normalize(vViewPosition); float f = pow(1.0 - abs(dot(eye, normalize(vNormal))), 2.0); float edge = 9.0; for (int i = 0; i < 4; i++) edge = min(edge, shore(ponds[i], w)); if (edge > 1.1) discard; // past the bank the land may lie lower than the water
    vec3 flatly = mix(mix(${rgb('#1f5c5a')}, ${rgb('#58a193')}, smoothstep(0.45, 1.0, edge)), ${rgb('#cfe6d2')}, clamp(f * 0.85 + (r1 - 0.5) * 0.22, 0.0, 0.85));
    float deep = clamp((vLevel - land(w)) / 30.0, 0.0, 1.0), stones = noise((w + (r2 - 0.5) * 5.0) / 8.0); // the bed shows through where it is shallow
    vec3 clearly = mix(${rgb('#b3a274')} * (0.65 + 0.6 * stones), ${rgb('#4fa08f')}, smoothstep(0.0, 0.4, deep) * 0.85); clearly = mix(clearly, ${rgb('#0f4a50')}, smoothstep(0.2, 0.95, deep));
    diffuseColor.rgb = mix(flatly, clearly, mirror) * mix(vec3(1.0), veil(sunny(w)), 0.7);
    float lines = smoothstep(0.1, 0.02, abs(noise(w / vec2(64.0, 24.0) + vec2(r2 * 0.5, t * 0.22)) - 0.5)) * smoothstep(0.45, 0.8, noise(w / 95.0 - vec2(t * 0.12, 0.0))), ring = wet * smoothstep(0.55, 1.0, sin(d * 0.24 - t * 6.0)) * smoothstep(110.0, 12.0, d) * smoothstep(8.0, 20.0, d);
    diffuseColor.rgb += (lines * 0.26 * (1.0 - 0.75 * deep * mirror) + ring * 0.5) * cloud(w);`, pieces: [['#include <opaque_fragment>', `if (mirror > 0.0) { // the sky, the dark of the far bank, and the sun on the ripples
      vec3 V = normalize(cameraPosition - vec3(vAt.x, vLevel, vAt.y)); vec2 g = vec2(noise(vAt / 30.0 + time * 0.3), noise(vAt / 30.0 + 31.0 - time * 0.25)) - 0.5; g += (vec2(noise(vAt / 6.0 - time * 0.9), noise(vAt / 6.0 + 57.0 + time * 0.8)) - 0.5) * 0.25;
      vec3 N = normalize(vec3(g.x * 0.13, 1.0, g.y * 0.13)), R = reflect(-V, N); R.y = abs(R.y); float F = 0.1 + 0.8 * pow(1.0 - max(dot(V, N), 0.0), 2.5);
      outgoingLight = mix(outgoingLight, mix(${rgb('#47663c')}, heaven(R), smoothstep(0.02, 0.3, R.y)), F * mirror);
      vec2 q = vAt / 7.0; float h = hash(floor(q)), glance = smoothstep(0.55, 0.97, dot(reflect(-V, vec3(0.0, 1.0, 0.0)), SUN)), spark = smoothstep(0.34, 0.05, length(fract(q) - 0.3 - 0.4 * vec2(h, fract(h * 9.0)))) * pow(max(0.0, sin(time * (1.0 + 2.0 * h) + h * 60.0)), 10.0);
      outgoingLight += mirror * cloud(vAt) * ${rgb('#fff0c4')} * (0.9 * pow(max(dot(R, SUN), 0.0), 90.0) + spark * (0.12 + 1.6 * glance)); }
      #include <opaque_fragment>`]] });

  // ---- ground
  const ground = lit({}, { vars: 'varying vec2 vAt;', move: 'vec3 transformed = position; vAt = (modelMatrix * vec4(position, 1.0)).xz;', tint: `
    { float n = noise(vAt / 9.0), fine = noise(vAt * vec2(0.5, 0.23)), d = abs(vAt.y - track(vAt.x)) + (n - 0.5) * 16.0; float L = sunny(vAt); vec3 over = veil(L), c = meadow(vAt, L) * (0.6 + 0.3 * n + 0.25 * fine);
      vec3 dirt = over * mix(${rgb('#80704a')}, ${rgb('#b8a678')}, n * 0.6 + fine * 0.4); float rut = smoothstep(10.0, 4.0, abs(d - 17.0));
      c = mix(c, dirt * (1.0 - 0.22 * rut), 0.92 * smoothstep(42.0, 30.0, d) * (1.0 - 0.55 * smoothstep(8.0, 2.0, d)));
      for (int i = 0; i < 4; i++) { float s = shore(ponds[i], vAt) + (n - 0.5) * 0.05; c = mix(c, over * ${rgb('#a8966a')} * (0.75 + 0.3 * n), smoothstep(1.17, 1.07, s)); c = mix(c, over * ${rgb('#3f6f63')}, smoothstep(1.0, 0.8, s)); }
      diffuseColor.rgb = c * branches(vAt); }` });
  const flat = keep('flat', () => { const s = 32, idx = []; for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const a = j * (s + 1) + i; idx.push(a, a + s + 1, a + 1, a + 1, a + s + 1, a + s + 2); } return { s, idx }; });
  function tile(cx, cz) {
    const { s, idx } = flat, n = (s + 1) ** 2, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), e = CHUNK / s, H = [], X = cx * CHUNK, Z = cz * CHUNK, w = s + 3;
    for (let j = -1; j <= s + 1; j++) for (let i = -1; i <= s + 1; i++) H.push(height(X + i * e, Z + j * e));
    for (let j = 0, k = 0; j <= s; j++) for (let i = 0; i <= s; i++, k += 3) { const h = (j + 1) * w + i + 1, dx = (H[h + 1] - H[h - 1]) / (2 * e), dz = (H[h + w] - H[h - w]) / (2 * e), l = hypot(dx, 1, dz); pos.set([i * e, H[h], j * e], k); nor.set([-dx / l, 1 / l, -dz / l], k); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(nor, 3)); geo.setIndex(idx); const m = new T.Mesh(geo, ground); m.position.set(X, 0, Z); m.receiveShadow = true; return m;
  }

  // ---- grass and flowers: one fixed patch of plants that wraps round with the sheep, so it never ends. The shader puts each on the ground.
  const GROW = `
    attribute vec3 seat; uniform float span, inner; uniform vec3 centre; uniform vec3 hero; varying vec3 vTint;
    vec2 root() { vec2 c = seat.xy * span; return c + span * floor((centre.xy - c) / span + 0.5); }
    float clear(vec2 p) { float k = smoothstep(26.0, 44.0, abs(p.y - track(p.x)) + (seat.z - 0.5) * 12.0); for (int i = 0; i < 4; i++) k *= smoothstep(1.03, 1.12, shore(ponds[i], p)); float d = length(p - centre.xy); return k * smoothstep(span * 0.5, span * 0.38, d) * smoothstep(inner * 0.72, inner, d + 1.0); }
    vec2 lean(vec2 p) { vec2 q = p - hero.xz; float d = length(q), gust = noise(p / 260.0 - vec2(time * 0.9, time * 0.25)); return vec2(-0.12 - 0.75 * gust * gust + 0.1 * sin(time * 3.2 + p.x * 0.09 + p.y * 0.05), 0.12 * sin(time * 2.1 + p.y * 0.07)) + 1.5 * q / (d + 1.0) * smoothstep(34.0, 8.0, d); }`;
  const CELLS = 16;
  const sides = (camera) => { // the left, right, lower and upper planes of what the camera sees: [x, y, z, w], positive inside
    const m = camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse).elements, row = (i) => [m[i], m[i + 4], m[i + 8], m[i + 12]], W = row(3);
    return [0, 1].flatMap((i) => [1, -1].map((s) => { const p = row(i).map((v, k) => W[k] + s * v), l = hypot(p[0], p[1], p[2]); return p.map((v) => v / l); }));
  };
  function plants(count, span, inner, seed, geo, move) {
    const r = random(seed), seats = new Float32Array(count * 3); for (let i = 0; i < seats.length; i++) seats[i] = r();
    const G = new T.InstancedBufferGeometry(); for (const k in geo) if (k === 'index') G.setIndex(geo.index); else G.setAttribute(k, new T.BufferAttribute(new Float32Array(geo[k]), 3)); const seat = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage), cells = Array.from({ length: CELLS * CELLS }, () => []); G.setAttribute('seat', seat);
    for (let i = 0; i < seats.length; i += 3) cells[floor(seats[i] * CELLS) + floor(seats[i + 1] * CELLS) * CELLS].push(seats[i], seats[i + 1], seats[i + 2]);
    const uniforms = { span: { value: span }, inner: { value: inner }, centre: { value: new T.Vector3() } };
    const m = new T.Mesh(G, lit({ side: T.DoubleSide, userData: { uniforms } }, { vars: 'varying vec3 vTint;', normal: 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);', move, tint: 'diffuseColor.rgb = vTint;', pieces: [oneSide] }));
    const compile = m.material.onBeforeCompile; m.material.onBeforeCompile = (s) => { compile(s); s.vertexShader = s.vertexShader.replace('varying vec3 vTint;', GROW); };
    m.material.customProgramCacheKey = () => move; m.frustumCulled = false; m.receiveShadow = true; m.centre = uniforms.centre.value; m.cells = cells.map((c) => new Float32Array(c));
    m.cull = (view, share) => { // only the squares of plants that the camera can see
      const e = span / CELLS, C = m.centre; let n = 0;
      m.cells.forEach((list, i) => {
        const wrap = (c, mid) => c + span * floor((mid - c) / span + 0.5), x = wrap((i % CELLS + 0.5) * e, C.x), z = wrap((floor(i / CELLS) + 0.5) * e, C.y), d = hypot(x - C.x, z - C.y), edge = max(abs(x - C.x), abs(z - C.y)) > (span - e) / 2; // a square on the edge has plants on both sides
        if (!edge) { if (d > span / 2 + e || d < inner * 0.72 - e) return; const y = height(x, z), r = e * 0.9 + 40; if (view.some((p) => p[0] * x + p[1] * y + p[2] * z + p[3] < -r)) return; }
        const part = list.subarray(0, round(list.length / 3 * share) * 3); seat.array.set(part, n); n += part.length;
      });
      seat.clearUpdateRanges(); seat.addUpdateRange(0, n); seat.needsUpdate = n > 0; G.instanceCount = n / 3;
    };
    return m;
  }
  const blades = (n, wide, seed) => { const r = random(seed), pos = [], index = []; for (let i = 0; i < n; i++) { const a = r() * TAU, x = (r() - 0.5) * 9, z = (r() - 0.5) * 9, h = 0.65 + r() * 0.5, w = wide * (0.8 + r() * 0.5), c = cos(a) * w, s = sin(a) * w, bx = (r() - 0.5) * 6, bz = (r() - 0.5) * 6; const L = [x - c, 0, z - s], R = [x + c, 0, z + s], l = [x - c * 0.7 + bx * 0.3, h * 0.55, z - s * 0.7 + bz * 0.3], q = [x + c * 0.7 + bx * 0.3, h * 0.55, z + s * 0.7 + bz * 0.3]; const k = i * 5; pos.push(...L, ...R, ...q, ...l, x + bx, h, z + bz); index.push(k, k + 1, k + 2, k, k + 2, k + 3, k + 3, k + 2, k + 4); } return { position: pos, normal: pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), index }; };
  const GRASS = `
    vec2 p = root(); float lush = noise(p / 70.0) * 0.7 + noise(p / 23.0) * 0.5, tall = (7.0 + 13.0 * lush * lush + 4.0 * seat.z) * clear(p), up = position.y; vec2 bend = lean(p) * up * up * tall * 0.62;
    vec3 transformed = tall < 0.6 ? vec3(0.0, -1e4, 0.0) : vec3(p.x + position.x * GROWN + bend.x, land(p) - 0.8 + up * tall * (1.0 - 0.12 * dot(bend, bend) / (tall * tall + 1.0)), p.y + position.z * GROWN + bend.y);
    float L = sunny(p); vec3 base = meadow(p, clamp(L + (seat.z - 0.5) * 0.24, 0.0, 1.0)); vTint = mix(base * 0.6, mix(base * 1.4, ${rgb('#c9d06a')}, (0.1 + 0.22 * seat.z) * L), up * up * 0.9 + 0.1 * up) * (0.88 + 0.24 * seat.z) * branches(p);`;
  const petals = () => { // y of the "normal": 0 stem, 1 petal, 2 heart
    const pos = [], nor = [], tri = (a, b, c, k) => { pos.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) nor.push(0, k, 0); };
    tri([-0.5, 0, 0], [0.5, 0, 0], [0, 1, 0], 0); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, q = (o, R, h) => [cos(a + o) * R, 1 + h, sin(a + o) * R * 0.9 + 0.2]; tri(q(0, 0.5, 0), q(-0.38, 3.4, 0.03), q(0.38, 3.4, 0.03), 1); tri(q(-0.38, 3.4, 0.03), q(0, 4.3, 0.02), q(0.38, 3.4, 0.03), 1); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, b = (i + 1) / 6 * TAU; tri([0, 1.12, 0.2], [cos(b) * 1.25, 1.07, sin(b) * 1.25 + 0.2], [cos(a) * 1.25, 1.07, sin(a) * 1.25 + 0.2], 2); } return { position: pos, normal: nor };
  };
  const FLOWER = `
    vec2 p = root(); float field = smoothstep(poppy.z, poppy.z * 0.55, length(p - poppy.xy) + (seat.z - 0.5) * 130.0), here = max(field, step(0.655 + 0.2 * fract(seat.z * 7.7), noise(p / 85.0 + 40.0))) * step(0.05, clear(p));
    float tall = (11.0 + 8.0 * seat.z) * clear(p), up = position.y; vec2 bend = lean(p) * up * up * tall * 0.5;
    vec3 transformed = here * tall < 1.0 ? vec3(0.0, -1e4, 0.0) : vec3(p.x + position.x + bend.x, land(p) + up * tall, p.y + position.z + bend.y);
    float kind = noise(p / 210.0 + 9.0) + (seat.z - 0.5) * 0.12; vec3 c = field > 0.5 && fract(seat.z * 13.0) < 0.82 ? ${rgb('#f04a2c')} : kind > 0.6 ? ${rgb('#f2c22e')} : kind < 0.36 ? ${rgb('#b79be0')} : ${rgb('#fffaf0')};
    vTint = normal.y < 0.5 ? ${rgb('#4c7a34')} : normal.y < 1.5 ? c : c.g < 0.2 ? ${rgb('#23120e')} : ${rgb('#e8a51f')}; vTint *= cloud(p);`;

  // ---- what stands at a landmark, and strewn over the rest
  function furnish(m, group, r) {
    const put = (made, x, z, s = 1, turn = r() * TAU, sink = 0) => { const o = new T.Group(); for (const [k, mat] of dress(made, s)) { const q = new T.Mesh(made[k], mat); q.castShadow = k !== 'leaf' || !made.dense; q.receiveShadow = true; o.add(q); } o.position.set(m.x + x, height(m.x + x, m.z + z) - sink, m.z + z); o.rotation.y = turn; o.scale.setScalar(s); group.add(o); return o; };
    const solid = (x, z, R) => group.userData.walls.push([m.x + x, m.z + z, R]), live = group.userData.live;
    if (m.kind === 'windmill') { const y = height(m.x, m.z); group.userData.lamps.push([m.x + 40, y + 60, m.z + 110, 330]); for (const [h, k] of [[112, 52], [178, 46]]) group.userData.halos.push([m.x + sin(0.35) * k, y + h - 8, m.z + cos(0.35) * k, 60]); put(tower(), 0, 0, 1, 0.35, 8); solid(0, 0, 74); const s = new T.Mesh(sails(), things), hub = new T.Group(); s.castShadow = true; hub.rotation.y = 0.35; hub.position.set(m.x + sin(0.35) * 64, height(m.x, m.z) + 254, m.z + cos(0.35) * 64); hub.add(s); group.add(hub); live.push((t) => { s.rotation.z = -t * 0.55; }); for (const [x, z] of [[-190, 60], [-230, 118], [170, 90]]) { put(bale(), x, z, 1, r() * 3); solid(x, z, 36); } }
    if (m.kind === 'hay') for (const [x, z] of [[-170, -60], [-20, -110], [130, -50], [-100, 70], [70, 80], [215, 60]]) { put(bale(), x, z, 0.95 + r() * 0.15, r() * 3); solid(x, z, 36); }
    if (m.kind === 'stones') for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2, x = cos(a) * 200, z = sin(a) * 200; put(slab(i * 3 % 4), x, z, 1, -a + PI / 2 + (r() - 0.5) * 0.3); solid(x, z, 27); }
    if (m.kind === 'oak') { const s = 1.75, y = height(m.x, m.z); put(oak(true), 0, 0, s, 0); solid(0, 0, 46); group.userData.lamps.push([m.x, y + 120, m.z, 620]);
      for (const [a, b, c] of HUNG) { const o = new T.Mesh(lantern(), paper); o.position.set(m.x + a * s, y + b * s, m.z + c * s); o.castShadow = true; group.add(o); group.userData.halos.push([m.x + a * s, y + b * s, m.z + c * s, 74]); } }
    if (m.kind === 'pines') { const list = []; for (let k = 0; k < 500 && list.length < 26; k++) { const a = r() * TAU, d = sqrt(r()) * m.r, x = cos(a) * d, z = sin(a) * d; if (list.every((q) => hypot(q[0] - x, q[1] - z) > 104)) { list.push([x, z]); put(pine(floor(r() * 3)), x, z, 0.85 + r() * 0.4); solid(x, z, 15); } } }
    if (m.kind === 'pond') {
      const c = new T.CircleGeometry(m.r * 1.22, 48); c.rotateX(-PI / 2); const w = new T.Mesh(c, water); w.position.set(m.x, m.level, m.z); w.receiveShadow = true; group.add(w);
      const rim = (a, k) => { const x = cos(a) * m.r, z = sin(a) * m.r, q = shore(m, m.x + x, m.z + z); return [x * k / q, z * k / q]; };
      for (let i = 0; i < 15; i++) { const [x, z] = rim(r() * TAU, 1.02 + r() * 0.06), s = 9 + r() * 17; put(rock(i % 3), x, z, s, r() * TAU, s * 0.15); }
      for (let i = 0; i < 10; i++) { const a = (i < 5 ? 2.6 : 5.4) + r() * 0.6, [x, z] = rim(a, 0.55 + r() * 0.3), o = new T.Mesh(pad(), small(things)); o.position.set(m.x + x, m.level + 0.8, m.z + z); o.rotation.y = r() * TAU; o.scale.setScalar(13 + r() * 11); o.receiveShadow = true; group.add(o); }
      for (const k of [0, 1]) { const o = new T.Mesh(duck(), small(things)); o.castShadow = true; group.add(o); live.push((t) => { const a = t * 0.12 + k * 0.5, R = m.r * (0.5 + 0.12 * sin(t * 0.1 + k)); o.position.set(m.x + cos(a) * R, m.level - 1 + 0.6 * sin(t * 2.3 + k), m.z + sin(a) * R * 0.8); o.rotation.y = -a; }); }
    }
  }
  function strew(cx, cz, group) { // single trees, bushes and rocks
    const r = random(seedOf(cx, cz, 7)), X = cx * CHUNK, Z = cz * CHUNK, near = marksNear(X + CHUNK / 2, Z + CHUNK / 2, CHUNK * 1.4);
    for (let i = 0; i < 7; i++) { const x = X + r() * CHUNK, z = Z + r() * CHUNK, k = r(), m = { x, z }; if (abs(z - track(x)) < 90 || hypot(x, z) < 330 || near.some((q) => hypot(q.x - x, q.z - z) < q.r * 1.5 + 160)) continue;
      const made = k < 0.1 ? oak() : k < 0.3 ? pine(floor(r() * 3)) : k < 0.72 ? bush(floor(r() * 3)) : rock(floor(r() * 3)), s = k < 0.1 ? 0.8 + r() * 0.3 : k < 0.3 ? 0.8 + r() * 0.5 : k < 0.72 ? 0.8 + r() * 0.7 : 9 + r() * 16;
      const o = new T.Group(); for (const [key, mat] of dress(made, s)) { const q = new T.Mesh(made[key], mat); q.castShadow = key !== 'leaf' || !made.dense; q.receiveShadow = true; o.add(q); } o.position.set(x, height(x, z) - 2, z); o.rotation.y = r() * TAU; o.scale.setScalar(s); group.add(o); if (k < 0.3) group.userData.walls.push([x, z, k < 0.1 ? 28 : 14]); else if (k > 0.72) group.userData.walls.push([x, z, s]); }
  }

  g.World = class {
    constructor(scene) {
      this.scene = scene; this.groups = new Map(); scene.fog = new T.Fog(HAZE, 1300, FAR); this.sun = [0.66, 0.6, 0.4]; this.live = []; this.walls = []; this.lamps = [];
      scene.add(new T.HemisphereLight('#e8f2e0', '#55683a', 1.55)); const l = this.light = new T.DirectionalLight('#ffe9bd', 2.9); l.castShadow = true; Object.assign(l.shadow.camera, { left: -760, right: 760, top: 760, bottom: -760, near: 100, far: 3600 }); l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0006; l.shadow.normalBias = 1.6; scene.add(l, l.target);
      this.plants = [plants(30000, 1250, 0, 1, blades(5, 0.85, 1), GRASS.replaceAll('GROWN', '1.0')), plants(34000, 3300, 560, 2, blades(5, 2.6, 2), GRASS.replaceAll('GROWN', '2.0')), plants(20000, 1900, 0, 3, petals(), FLOWER)]; scene.add(...this.plants);
      const sky = this.sky = new T.Mesh(new T.SphereGeometry(6000, 32, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { time: shared.time, night: shared.night }, vertexShader: 'varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform float night; varying vec3 at; ${GLSL.replace('uniform vec4 ponds[4];', '').replace(/float shore[\s\S]*$/, '')} ${HEAVEN} void main() { gl_FragColor = vec4(heaven(normalize(at)), 1.0);
          if (night > 0.0) { vec3 d = normalize(at); vec3 n = mix(vec3(0.33, 0.40, 0.50), vec3(0.20, 0.29, 0.50), smoothstep(0.0, 0.16, d.y)); n = mix(n, vec3(0.07, 0.12, 0.30), smoothstep(0.1, 0.7, d.y)); vec2 c = d.xz / (d.y + 0.16) * 1.6 + vec2(time * 0.006, 0.0); float h = noise(c) * 0.55 + noise(c * 2.3) * 0.28 + noise(c * 5.1) * 0.17; h = smoothstep(0.5, 0.72, h) * smoothstep(0.02, 0.16, d.y); n = mix(n, vec3(0.34, 0.42, 0.62), 0.55 * h);
            vec2 g = vec2(atan(d.x, d.z), d.y) * 62.0, q = fract(g) - 0.5; float k = hash(floor(g) + 5.0); q -= (vec2(fract(k * 91.0), fract(k * 57.0)) - 0.5) * 0.6; n += vec3(1.0, 0.95, 0.82) * step(0.82, k) * smoothstep(0.10, 0.02, length(q)) * smoothstep(0.03, 0.12, d.y) * (1.0 - h) * (0.7 + 0.3 * sin(time * 2.0 + k * 90.0));
            float m = distance(d, normalize(vec3(-0.30, 0.17, -0.9))); n += vec3(0.26, 0.26, 0.24) * smoothstep(0.30, 0.03, m) * 0.8; n = mix(n, vec3(1.0, 0.95, 0.80) * (0.86 + 0.14 * noise(d.xy * 70.0)), smoothstep(0.040, 0.037, m)); gl_FragColor.rgb = mix(gl_FragColor.rgb, pow(n, vec3(2.2)), night); }
          #include <colorspace_fragment>
        }` })); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
      // by night: a glow round every lamp, and fireflies over the grass
      const r = random(77), glow = (n, vertex) => { const q = new T.PlaneGeometry(2, 2), G = new T.InstancedBufferGeometry(); G.index = q.index; G.setAttribute('position', q.attributes.position); const at = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); at.setUsage(T.DynamicDrawUsage); G.setAttribute('seat', at); G.instanceCount = 0; const m = new T.Mesh(G, new T.ShaderMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false, uniforms: shared, vertexShader: `${GLSL} attribute vec4 seat; uniform vec3 hero; varying vec2 q; varying float a; void main() { q = position.xy; ${vertex} gl_Position = projectionMatrix * v; }`,
        fragmentShader: `uniform float night; varying vec2 q; varying float a; void main() { float d = 1.0 - length(q); if (d <= 0.0) discard; gl_FragColor = vec4(mix(vec3(1.0, 0.36, 0.06), vec3(1.0, 0.72, 0.28), d) * (0.22 * d * d + 0.5 * smoothstep(0.72, 1.0, d)) * a * night, 1.0);
          #include <colorspace_fragment>
          gl_FragColor.a = 0.0; }` })); m.frustumCulled = false; m.renderOrder = 6; scene.add(m); return m; };
      this.halos = glow(120, 'a = 0.9 + 0.1 * sin(time * 5.0 + seat.x); vec4 v = viewMatrix * vec4(seat.xyz, 1.0); v.xyz *= 1.0 - 30.0 / length(v.xyz); v.xy += position.xy * seat.w;');
      this.flies = glow(70, 'vec2 p = seat.xy * 1400.0 + 48.0 * sin(time * vec2(0.5, 0.4) * (0.6 + seat.w) + seat.wx * 40.0); p = mod(p - hero.xz, 1400.0) - 700.0 + hero.xz; a = 1.6 * smoothstep(-0.2, 0.7, sin(time * (1.1 + seat.w) + seat.x * 50.0)); vec4 v = viewMatrix * vec4(p.x, land(p) + 24.0 + 80.0 * seat.z + 14.0 * sin(time * 0.9 + seat.y * 40.0), p.y, 1.0); v.xy += position.xy * 11.0;'); const at = this.flies.geometry.attributes.seat.array; for (let i = 0; i < at.length; i++) at[i] = r(); this.flies.geometry.instanceCount = 70;
    }
    quality(k) { this.share = k; }
    add(key, make) { const q = new T.Group(); q.userData = { live: [], walls: [], lamps: [], halos: [] }; make(q); this.scene.add(q); this.groups.set(key, q); this.live = null; }
    drop(key, q) { this.scene.remove(q); q.traverse((o) => { if (o.geometry && (o.material === ground || o.material === water)) o.geometry.dispose(); }); this.groups.delete(key); this.live = null; } // the rest is shared
    around(x, z, all) { // make what is near and missing (one piece a frame, unless `all`), nearest first
      const want = [], cx = floor(x / CHUNK), cz = floor(z / CHUNK), n = Math.ceil(FAR / CHUNK), keepers = new Set();
      for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const X = cx + i, Z = cz + j, d = hypot((X + 0.5) * CHUNK - x, (Z + 0.5) * CHUNK - z), key = `t${X},${Z}`; if (d > FAR + CHUNK * 0.7) continue; if (this.groups.has(key)) keepers.add(key); else if (d < FAR + CHUNK * 0.5) want.push([d, key, (q) => { q.add(tile(X, Z)); strew(X, Z, q); }]); }
      const marks = marksNear(x, z, FAR + 500); for (const m of marks) { const d = hypot(m.x - x, m.z - z); if (this.groups.has(m.key)) keepers.add(m.key); else if (d < FAR) want.push([d, m.key, (q) => furnish(m, q, random(seedOf(m.x | 0, m.z | 0, 9)))]); }
      for (const [key, q] of this.groups) if (!keepers.has(key)) this.drop(key, q);
      want.sort((a, b) => a[0] - b[0]).slice(0, all ? 1e9 : 1).forEach(([, key, make]) => this.add(key, make));
      if (!this.live) { this.live = []; this.walls = []; this.lamps = []; const halos = []; for (const { userData: u } of this.groups.values()) { this.live.push(...u.live); this.walls.push(...u.walls); this.lamps.push(...u.lamps); halos.push(...u.halos); } const G = this.halos.geometry, a = G.attributes.seat; G.instanceCount = min(halos.length, a.count); halos.slice(0, a.count).forEach((h, i) => a.setXYZW(i, ...h)); a.needsUpdate = true; }
      marks.sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z)); const wet = marks.filter((m) => m.kind === 'pond'), red = marks.find((m) => m.kind === 'poppies');
      shared.ponds.value.forEach((v, i) => (wet[i] ? v.set(wet[i].x, wet[i].z, wet[i].r, wet[i].level) : v.set(1e7, 1e7, 1, 0))); shared.poppy.value.set(...(red ? [red.x, red.z, red.r] : [1e7, 1e7, 1]));
    }
    push(x, z, R) { for (const [a, b, r] of this.walls) { const dx = x - a, dz = z - b, d = hypot(dx, dz), k = r + R; if (d < k && d > 0) { x = a + dx / d * k; z = b + dz / d * k; } } return [x, z]; } // round trees and walls, not through them
    update(t, hero, centre, camera, wet) {
      const dark = shared.night.value, far = (l) => hypot(l[0] - centre[0], l[2] - centre[1]), near = [...this.lamps].sort((a, b) => far(a) - far(b)), end = near[LAMPS] ? far(near[LAMPS]) : 1e9; shared.lamps.value.forEach((v, i) => { const l = near[i]; if (l) v.set(l[0], l[1], l[2], max(1, l[3] * min(1, (end - far(l)) / 400))); else v.set(0, -1e6, 0, 1); }); // the last one fades, so that none comes on at once
      this.halos.visible = this.flies.visible = dark > 0.02; this.scene.fog.color.set(HAZE).lerp(this.mist ??= new T.Color('#54667f'), dark);
      shared.time.value = t; shared.hero.value.set(...hero); shared.wet.value += ((wet ? 1 : 0) - shared.wet.value) * 0.1; shared.heroEye.value.set(hero[0], hero[1] + 30, hero[2]).applyMatrix4(camera.matrixWorldInverse);
      const view = sides(camera); for (const p of this.plants) { p.centre.x = centre[0]; p.centre.y = centre[1]; p.cull(view, this.share); } for (const f of this.live) f(t);
      const s = 6, x = round(centre[0] / s) * s, z = round(centre[1] / s) * s, y = height(x, z); this.light.target.position.set(x, y, z); this.light.position.set(x + this.sun[0] * 1900, y + this.sun[1] * 1900, z + this.sun[2] * 1900); this.sky.position.copy(camera.position);
    }
  };
  g.World.coats = { hero: { wool: coat(false, true), skin: coat(false, false) }, herd: { wool: coat(true, true), skin: coat(true, false) } };
  g.World.looks = shared;
})(window);
