/* Sheep with volume, standing in the poses of ../../sheep.js: the same skeleton and clips, but every bone carries a mesh.
   All sheep of a flock are drawn together, one instanced mesh for each part of the body. */
(function (g) {
  'use strict';
  const { sin, cos, sqrt, hypot, max } = Math, T = THREE, { random } = Land;
  const { add, sub, mul, dot, cross, nrm, mixV, turn } = g.sticker(24);
  const COATS = {
    black: { wool: '#4b4742', skin: '#393431', hoof: '#141312', ear: '#6d4a43', gold: '#e8bb55', dark: '#0d0b09', shine: '#fffdf8', mouth: '#a0524a' },
    cream: { wool: '#fbf1da', skin: '#e6cfac', hoof: '#4b3b2b', ear: '#d9a58c', gold: '#e6cfac', dark: '#17110c', shine: '#fffdf8', mouth: '#8e4a42' },
  };
  const paint = (geo, shade = () => 1) => { // grey levels in the vertices; the coat's colour comes with each sheep
    if (geo.index) geo = geo.toNonIndexed(); geo.deleteAttribute('uv');
    const p = geo.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.fill(shade(p.getX(i), p.getY(i), p.getZ(i)), i * 3, i * 3 + 3);
    geo.setAttribute('color', new T.BufferAttribute(c, 3)); return geo;
  };
  // puffs of wool over an ellipsoid; what lies inside is left out, the hollows between the puffs are darker
  function wool([a, b, c], n, r, fine) {
    const rnd = random(n * 7 + 3), balls = Array.from({ length: n }, (_, i) => { const y = 1 - (i + 0.5) / n * 2, q = sqrt(1 - y * y), t = i * 2.39996, k = r * (0.85 + rnd() * 0.35); return [cos(t) * q * (a - r * 0.55), y * (b - r * 0.55), sin(t) * q * (c - r * 0.55), k]; });
    const pos = [], nor = [], col = [], one = new T.IcosahedronGeometry(1, fine).attributes.position, out = (x, y, z) => hypot(x / a, y / b, z / c);
    balls.forEach(([x, y, z, k], i) => {
      for (let f = 0; f < one.count; f += 3) {
        const v = [0, 1, 2].map((j) => [x + one.getX(f + j) * k, y + one.getY(f + j) * k, z + one.getZ(f + j) * k]);
        if (v.every((q) => out(...q) < 0.86 || balls.some((o, m) => m !== i && hypot(q[0] - o[0], q[1] - o[1], q[2] - o[2]) < o[3] * 0.97))) continue;
        v.forEach((q, j) => { const m = nrm([q[0] / a / a, q[1] / b / b, q[2] / c / c]), w = nrm(add(mul(m, 0.75), [one.getX(f + j), one.getY(f + j), one.getZ(f + j)])); pos.push(...q); nor.push(...w); const s = 0.6 + 0.4 * Land.smooth(0.88, 1.12, out(...q)); col.push(s, s, s); });
      }
    });
    const geo = new T.BufferGeometry(); for (const [name, list] of [['position', pos], ['normal', nor], ['color', col]]) geo.setAttribute(name, new T.BufferAttribute(new Float32Array(list), 3)); return geo;
  }
  const bone = (top, bottom) => paint(new T.CylinderGeometry(top, bottom, 1, 9, 1, true)), egg = (n = 2) => paint(new T.IcosahedronGeometry(1, n));

  // every part: its shape, its colour in the coat, and where it is -> [centre, x axis, y axis, z axis], for skeleton k and pose p
  const box = (c, B, s = [1, 1, 1]) => [c, mul(B[0], s[0]), mul(B[1], s[1]), mul(B[2], s[2])];
  const between = (a, b, side) => { const y = sub(a, b), n = nrm(y), x = nrm(add(side, n, -dot(side, n))); return [mixV(a, b, 0.5), x, y, cross(x, n)]; };
  const parts = (detail) => { // 2: the black one, 1: the herd, 0: the herd far away
    const fine = detail > 1, far = detail < 1, list = [], put = (geo, tint, at) => list.push({ geo, tint, at }), head = (k, x, y, z) => add(k.head, turn(k.H, [x, y, z])), q = detail;
    put(wool([18, 17, 27], fine ? 64 : 44, 6.8, q), 'wool', (k) => box(k.belly, k.trunk, [1, 1, (k.half + 15) / 27]));
    put(wool([5.5, 7, 5.5], 9, 3.8, q), 'wool', (k) => box(add(add(k.hip, k.trunk[2], -15), k.trunk[1], 1), k.trunk));
    put(wool([15, 15, 13], fine ? 34 : 22, 6, q), 'wool', (k) => box(mixV(k.chest, k.head, 0.16), k.trunk));
    put(wool([11, 11.5, 10.5], fine ? 26 : 16, 4.9, q), 'wool', (k) => box(mixV(k.chest, k.head, 0.55), k.trunk));
    put(wool([9.4, 6, 9.4], fine ? 26 : 16, 4.2, q), 'wool', (k) => box(head(k, 0, 9.5, -4.5), k.H));
    put(egg(far ? 1 : 3), 'skin', (k) => box(k.head, k.H, [12.2, 12.4, 12.8])); put(egg(far ? 1 : 3), 'skin', (k) => box(head(k, 0, -5.6, 10), k.H, [8.2, 7.4, 9.8]));
    for (const s of [1, -1]) {
      const ear = (from, to, w, lift) => (k, p) => { const e = p.ear, pts = [head(k, 9 * s, 5, -2), head(k, 26 * s, 3 - 11 * e, -3 - 3 * e)], a = mixV(...pts, from), b = mixV(...pts, to), [c, x, y, z] = between(a, b, k.H[2]); return [add(c, k.H[2], lift), mul(x, 1.7), mul(y, 0.5), mul(z, w)]; };
      put(egg(far ? 1 : 2), 'skin', ear(0, 1, 5, 0)); if (far) continue; put(egg(1), 'ear', ear(0.2, 0.9, 3, 1.1));
      const eye = (r, out, x = 0, y = 0) => (k, p) => { const open = p.happy > 0.5 ? 0.22 : max(0.1, p.eye), n = nrm([0.72 * s + x, 0.1 + y, 0.7]), N = turn(k.H, n), X = nrm(cross(k.H[1], N)), Y = cross(N, X); return [add(k.head, turn(k.H, [n[0] * 12.2, n[1] * 12.4, n[2] * 12.8]), 1), mul(X, r), mul(Y, r * 1.12 * open), mul(N, out)]; };
      put(egg(), 'gold', eye(3.1, 0.7)); put(egg(), 'dark', eye(2.3, 1.15)); put(egg(1), 'shine', eye(0.75, 1.75, 0.05, 0.075));
      put(egg(1), 'dark', (k) => { const c = head(k, 2.6 * s, -3.6, 18.6); return box(c, k.H, [1.1, 0.7, 0.8]); });
    }
    if (!far) put(egg(1), 'mouth', (k, p) => box(head(k, 0, -8.6 - p.mouth * 0.8, 17.4), k.H, [2.4 + p.mouth * 1.6, 0.35 + 3 * max(0, p.mouth), 1.5]));
    for (const n of ['fl', 'fr', 'bl', 'br']) {
      put(bone(6.3, 4.5), 'skin', (k) => between(k.legs[n].top, k.legs[n].knee, k.trunk[0])); put(egg(1), 'skin', (k) => box(k.legs[n].knee, k.trunk, [4.5, 4.5, 4.5]));
      put(bone(4.5, 3.7), 'skin', (k) => between(k.legs[n].knee, k.legs[n].paw, k.trunk[0]));
      put(egg(1), 'hoof', (k) => { const L = k.legs[n], z = nrm(sub(L.toe, L.paw)), x = nrm(cross(k.trunk[1], z)); return [add(mixV(L.paw, L.toe, 0.5), [0, -0.6, 0]), mul(x, 4.4), mul(cross(z, x), 4.4), mul(z, 5.6)]; });
    }
    return list;
  };

  // the white rim of the flat version: the far side of every part, grown a little, laid down just before the sheep itself
  const rim = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, vertexShader: `void main() { mat3 M = mat3(instanceMatrix); vec4 at = instanceMatrix * vec4(position, 1.0); at.xyz += normalize(M * (normal / vec3(dot(M[0], M[0]), dot(M[1], M[1]), dot(M[2], M[2])))) * 2.3; gl_Position = projectionMatrix * viewMatrix * at; }`, fragmentShader: 'void main() { gl_FragColor = vec4(1.0, 0.99, 0.95, 1.0); }' });

  // a soft shade under each sheep, for when the computer is too slow for real shadows. Multiplies, so it can go among the solid things, before the rim
  const disc = new T.CircleGeometry(1, 24).rotateX(-Math.PI / 2), hue = new T.Color(), shift = new T.Color();
  const blob = new T.ShaderMaterial({ blending: T.MultiplyBlending, premultipliedAlpha: true, depthWrite: false, vertexShader: 'varying vec2 q; varying float far; void main() { q = position.xz; vec4 at = viewMatrix * instanceMatrix * vec4(position, 1.0); far = -at.z; gl_Position = projectionMatrix * at; }', fragmentShader: 'varying vec2 q; varying float far; void main() { float k = smoothstep(1.0, 0.3, length(q)) * smoothstep(1900.0, 900.0, far); gl_FragColor = vec4(vec3(1.0 - 0.8 * k), 1.0); }' });

  g.Flock = class {
    constructor(scene, mats, size, coat, detail = 1) {
      const fine = detail > 1; this.blobs = new T.InstancedMesh(disc, blob, size); this.blobs.instanceMatrix.setUsage(T.DynamicDrawUsage); this.blobs.frustumCulled = this.blobs.visible = false; this.blobs.renderOrder = 0.5; scene.add(this.blobs);
      this.tones = []; this.meshes = parts(detail).map(({ geo, tint, at }) => {
        const m = new T.InstancedMesh(geo, tint === 'wool' ? mats.wool : mats.skin, size), c = new T.Color(COATS[coat][tint]); m.at = at; if (tint === 'wool') m.plain = c; m.instanceMatrix.setUsage(T.DynamicDrawUsage);
        for (let i = 0; i < size; i++) m.setColorAt(i, c); m.count = 0; m.castShadow = detail > 0; m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
        if (fine) { m.renderOrder = 2; const e = m.edge = new T.InstancedMesh(geo, rim, size); e.instanceMatrix = m.instanceMatrix; e.renderOrder = 1; e.frustumCulled = false; scene.add(e); }
        return m;
      });
    }
    pose(i, p, x, y, z, s = 1, tone = 0) { // tone: -1 to 1, a greyer or a warmer fleece
      if (this.tones[i] !== tone) { this.tones[i] = tone; for (const m of this.meshes) if (m.plain) { m.setColorAt(i, hue.copy(m.plain).multiply(shift.setRGB(1, 0.98 - 0.03 * tone, 0.97 - 0.11 * tone).multiplyScalar(0.97 + 0.05 * tone))); m.instanceColor.needsUpdate = true; } }
      const k = g.Sheep.solve(p), ax = nrm(sub(k.chest, k.hip)), lat = nrm(k.F[0]); k.trunk = [lat, cross(ax, lat), ax]; k.half = hypot(...sub(k.chest, k.hip)) / 2;
      for (const m of this.meshes) {
        const [c, X, Y, Z] = m.at(k, p); m.instanceMatrix.array.set([X[0] * s, X[1] * s, X[2] * s, 0, Y[0] * s, Y[1] * s, Y[2] * s, 0, Z[0] * s, Z[1] * s, Z[2] * s, 0, c[0] * s + x, c[1] * s + y, c[2] * s + z, 1], i * 16);
      }
      if (this.blobs.visible) { // a soft round shade on the slope below; none on water
        const g = Land.height(x, z), r = y > g + 1 ? 0 : s, u = (Land.height(x + 9, z) - g) / 9, v = (Land.height(x, z + 9) - g) / 9, a = sin(p.yaw), b = cos(p.yaw), W = 32 * r, L = 46 * r;
        this.blobs.instanceMatrix.array.set([b * W, (b * u - a * v) * W, -a * W, 0, 0, 1, 0, 0, a * L, (a * u + b * v) * L, b * L, 0, x, g + 5, z, 1], i * 16);
      }
      return k;
    }
    done(count) { this.blobs.count = count; this.blobs.instanceMatrix.needsUpdate = true; for (const m of this.meshes) { m.count = count; m.instanceMatrix.needsUpdate = true; } }
  };
  g.Flock.paint = paint;
})(window);
