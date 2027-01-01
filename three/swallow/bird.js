/* The swallow in the round, on the skeleton and in the poses of ../../bird.js. Its colours are spots on it, chosen in the shader with the same centres and sizes as in the drawing; a strip of white paper goes round it. */
(function (g) {
  'use strict';
  const T = THREE, { sin, cos, PI, pow } = Math, { add, mul, mixV, cross, nrm, turn } = sticker(48), C = World.rgb, SPAN = 22, SIZE = 0.7; // next to the houses; Land.touch takes a ball that fits it
  const BACK = '#2b468f', WING = '#22376f', COVER = '#3d5fb4', SHEEN = '#5f86d8', LINE = '#16234d', UNDER = '#a9b6dc', BELLY = '#fff1dd', FACE = '#d9602f', BEAK = '#2b2420', INK = '#17222b', PAPER = '#fffdf8';
  const VERTEX = `attribute vec4 aSkin; varying vec3 vL, vN, vP; varying float vPart; void main() { vL = aSkin.xyz; vPart = aSkin.w; vN = normal; vP = position; vec4 v = viewMatrix * vec4(position, 1.0), p = projectionMatrix * v;`;
  const SHAPE = `varying vec3 vL, vN, vP; varying float vPart; bool gone() { return vPart > 1.5 && vPart < 2.5 && vL.y > 1.0 - 0.17 * abs(sin(vL.x * 22.0)); }`; // the hind edge ends in round feathers
  g.Bird = class {
    constructor(scene) {
      const skin = [], index = []; this.make = []; const strip = (rows, cols, from) => { for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = from + i * (cols + 1) + j, b = a + cols + 1; index.push(a, b, a + 1, a + 1, b, b + 1); } };
      const ball = (part) => { const n = skin.length / 4; for (let i = 0; i <= 14; i++) for (let j = 0; j <= 22; j++) { const a = i / 14 * PI, b = j / 22 * PI * 2; skin.push(sin(a) * cos(b), cos(a), sin(a) * sin(b), part); } strip(14, 22, n); };
      ball(0); ball(0); ball(1); for (let w = 0; w < 2; w++) { const n = skin.length / 4; for (let i = 0; i <= SPAN; i++) for (let j = 0; j < 4; j++) skin.push(i / SPAN, j / 3, 0, 2); strip(SPAN, 3, n); }
      for (let w = 0; w < 2; w++) { const n = skin.length / 4; for (let i = 0; i <= 10; i++) for (let j = 0; j < 2; j++) skin.push(j * 2 - 1, i / 10, 0, 3); strip(10, 1, n); } { const n = skin.length / 4; for (let i = 0; i < 5; i++) skin.push(0, i < 4 ? 0 : 1, 0, 4); for (let i = 0; i < 4; i++) index.push(n + i, n + (i + 1) % 4, n + 4); }
      const count = skin.length / 4, geo = new T.BufferGeometry(), edge = new T.InstancedBufferGeometry(); this.skin = skin; this.at = new T.BufferAttribute(new Float32Array(count * 3), 3); this.normal = new T.BufferAttribute(new Float32Array(count * 3), 3); this.at.setUsage(T.DynamicDrawUsage); this.normal.setUsage(T.DynamicDrawUsage);
      for (const q of [geo, edge]) { q.setAttribute('position', this.at); q.setAttribute('normal', this.normal); q.setAttribute('aSkin', this.coat ??= new T.BufferAttribute(new Float32Array(skin), 4)); q.setIndex(geo.index || index); }
      edge.setAttribute('aOff', new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: 12 }, (_, i) => [cos(i / 6 * PI), sin(i / 6 * PI)]).flat()), 2)); edge.instanceCount = 12;
      const look = World.print(VERTEX + ' gl_Position = p; }', SHAPE + `
        bool near(vec3 e, float r) { return distance(vL, normalize(e)) < r; }
        void main() { if (gone()) discard; vec3 c, n = normalize(vN); float side = vL.x < 0.0 ? -1.0 : 1.0; bool top = true;
          if (vPart < 0.5) c = vL.y > -0.12 ? ${C(BACK)} : ${C(BELLY)};
          else if (vPart < 1.5) { c = ${C(BACK)}; if (near(vec3(0.3, 0.95, -0.15), 0.28)) c = ${C(SHEEN)}; if (near(vec3(0.0, -0.85, 0.6), 0.9)) c = ${C(BELLY)}; if (near(vec3(0.0, -0.35, 1.0), 0.55) || near(vec3(0.0, 0.42, 0.92), 0.36)) c = ${C(FACE)}; vec3 e = vec3(0.76 * side, 0.24, 0.6); if (near(e, 0.33)) c = ${C(PAPER)}; if (near(e, 0.26)) c = ${C(INK)}; if (near(e + vec3(-0.04 * side, 0.12, 0.03), 0.09)) c = ${C(PAPER)}; }
          else if (vPart < 2.5) { top = dot(n, cameraPosition - vP) > 0.0; float quill = abs(fract(vL.x * 7.0 + 0.5) - 0.5); c = top ? ${C(WING)} : ${C(UNDER)}; if (vL.y > 0.5 && quill < 0.07) c = top ? ${C(COVER)} : ${C('#7f8fc0')}; if (top && vL.y < 0.56 - 0.2 * vL.x && vL.x < 0.8) c = ${C(COVER)}; if (top && vL.y < 0.24 && vL.x < 0.62) c = ${C(SHEEN)}; if (!top) n = -n; }
          else if (vPart < 3.5) { c = ${C(WING)}; if (vL.y > 0.42 && vL.y < 0.56 && abs(vL.x) < 0.6) c = ${C(UNDER)}; if (dot(n, cameraPosition - vP) < 0.0) n = -n; } else c = vL.y < 0.35 ? ${C(FACE)} : ${C(BEAK)};
          if (dot(n, SUN) + 0.22 * (noise(vL.xy * 9.0 + vL.z * 5.0) - 0.5) < 0.02) c *= vec3(0.70, 0.76, 0.92); gl_FragColor = vec4(mix(c, dim(c), 0.45), 1.0); }`, {}, { side: T.DoubleSide });
      const rim = World.print('attribute vec2 aOff; ' + VERTEX + ' vec4 q = projectionMatrix * (v - vec4(0.0, 0.0, 40.0, 0.0)); gl_Position = vec4((p.xy / p.w + aOff * 2.4 * screen.z * 2.0 / screen.xy) * q.w, q.zw); }', SHAPE + ` void main() { if (gone()) discard; gl_FragColor = vec4(${C(PAPER)} * mix(vec3(1.0), vec3(0.84, 0.90, 1.0), night), 1.0); }`, {}, { side: T.DoubleSide }); // the same shape 12 times, each moved a little, behind it
      for (const m of [new T.Mesh(edge, rim), new T.Mesh(geo, look)]) { m.frustumCulled = false; scene.add(m); }
    }
    pose(p, X, Y, Z) { // p: a pose of ../../bird.js, turned the way it flies
      const k = Swallow.solve(p), at = this.at.array, no = this.normal.array, skin = this.skin, [lat, up, fwd] = k.B; let i = 0; const put = (q, n) => { at[i] = q[0] * SIZE + X; at[i + 1] = q[1] * SIZE + Y; at[i + 2] = q[2] * SIZE + Z; no[i] = n[0]; no[i + 1] = n[1]; no[i + 2] = n[2]; i += 3; };
      for (const [o, B, R] of [[k.body, k.B, [11.5, 11, 21]], [add(k.o, add(mul(fwd, 11), up, 2.5)), k.B, [10, 9.8, 13]], [k.head, k.Bh, [10.8, 10.6, 11.6]]]) for (let n = 0; n < 15 * 23; n++) { const s = i / 3 * 4, l = [skin[s], skin[s + 1], skin[s + 2]]; put(add(o, turn(B, [l[0] * R[0], l[1] * R[1], l[2] * R[2]])), nrm(turn(B, [l[0] / R[0], l[1] / R[1], l[2] / R[2]]))); }
      for (const w of k.wings) for (let a = 0; a <= SPAN; a++) { // from the root over the wrist to the tip; the chord narrows to a point
        const u = a / SPAN * 1.5, inner = u < 0.5, t = inner ? u * 2 : u - 0.5, rod = inner ? mixV(w.root, w.wrist, t) : mixV(w.wrist, w.tip, t), c = nrm(mixV(w.I.c, w.O.c, inner ? t * 0.5 : 0.5 + 0.5 * t)), d = nrm(mixV(w.I.d, w.O.d, inner ? t * 0.5 : 0.5 + 0.5 * t)), front = inner ? -6 + t : -5 * (1 - t), back = inner ? 16 + t * 1.5 : 17.5 * (1 - pow(t, 1.9)); let n = nrm(cross(d, c)); if (n[0] * up[0] + n[1] * up[1] + n[2] * up[2] < 0) n = mul(n, -1);
        for (let j = 0; j < 4; j++) put(add(add(rod, c, front + (back - front) * j / 3), n, [0, 2.2, 1.6, -0.6][j] * (1 - t * 0.6 * !inner)), n);
      }
      for (const [s, q] of [[1, k.tail[0]], [-1, k.tail[1]]]) for (let a = 0; a <= 10; a++) { const t = a / 10, mid = mixV(mixV(q[0], q[1], t), mixV(q[1], q[2], t), t), w = 6 * (1 - t) + 2.4 * sin(PI * t) + 0.3; put(add(mid, lat, -w), up); put(add(mid, lat, w), up); }
      const h = k.Bh, a = add(k.head, h[2], 9.5); for (const [x, y] of [[3.4, 0], [0, 3], [-3.4, 0], [0, -3]]) put(add(add(a, h[0], x), h[1], y - 1), nrm(add(mul(h[0], x), h[1], y))); put(add(add(a, h[2], 9), h[1], -2), h[2]);
      this.at.needsUpdate = this.normal.needsUpdate = true;
    }
  };
})(window);
