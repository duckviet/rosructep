/* The penguin in the round, on the skeleton and in the poses of ../../penguin.js. One smooth shape: a card that faces the viewer, on which every pixel looks for the nearest of its parts, melted together; feathers, face and the white paper round it come from the same shader. */
(function (g) {
  'use strict';
  const T = THREE, { PI, max } = Math, { add, dot, cross, nrm, clamp } = sticker(24), C = World.rgb, R = 84;
  g.Bird = class {
    constructor(scene) {
      const list = (n, V = T.Vector4) => ({ value: Array.from({ length: n }, () => new V()) }), v3 = () => ({ value: new T.Vector3() });
      this.u = { uB: list(3, T.Vector3), uH: list(3, T.Vector3), uBody: v3(), uNeck: v3(), uHead: v3(), uMid: v3(), uWing: list(6), uSide: list(2, T.Vector3), uToe: list(8), uTail: list(2), uFlap: list(3), uFace: { value: new T.Vector3(1, 0, 0) }, uPx: { value: 1 } }; // uFace: eye, happy, mouth
      const mat = World.paint(`uniform vec3 uMid; varying vec3 vW; void main() { vec3 d = uMid - cameraPosition; float l = length(d), k = l / sqrt(l * l - ${R * R}.0); vec3 z = d / l, x = normalize(cross(z, vec3(0.0, 1.0, 0.0))), y = cross(x, z); vW = uMid + (x * position.x + y * position.y) * ${R}.0 * k; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`, `
        uniform vec3 uB[3], uH[3], uBody, uNeck, uHead, uMid, uSide[2], uFace; uniform vec4 uWing[6], uToe[8], uTail[2], uFlap[3]; uniform float uPx; uniform mat4 projectionMatrix; varying vec3 vW; const vec3 SIZE = vec3(22.0, 31.0, 20.0), SKULL = vec3(16.5, 15.5, 16.0);
        float cone(vec3 p, vec4 a, vec4 b) { vec3 d = b.xyz - a.xyz; float h = clamp(dot(p - a.xyz, d) / max(dot(d, d), 1e-3), 0.0, 1.0); return length(p - a.xyz - d * h) - mix(a.w, b.w, h); }
        float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
        float egg(vec3 p, vec3 r) { float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.0) / max(b, 1e-4); }
        vec3 inB(vec3 p) { return vec3(dot(p, uB[0]), dot(p, uB[1]), dot(p, uB[2])); } vec3 inH(vec3 p) { p -= uHead; return vec3(dot(p, uH[0]), dot(p, uH[1]), dot(p, uH[2])); }
        float trunk(vec3 p) { vec3 q = inB(p - uBody); q.xz *= 1.0 + 0.10 * clamp(q.y / 31.0, -0.6, 1.0); return egg(q, SIZE); }
        float skull(vec3 p) { return egg(inH(p), SKULL); }
        float beak(vec3 q) { float d = cone(q, vec4(0.0, -3.0, 13.5, 4.6), vec4(0.0, -4.0 + 2.5 * uFace.z, 22.5, 1.5)); return uFace.z > 0.06 ? min(d, cone(q, vec4(0.0, -5.0, 13.0, 3.8), vec4(0.0, -5.5 - 5.0 * uFace.z, 20.5, 1.4))) : d; }
        float wing(vec3 p, int i) { vec3 n = uSide[i], q = p + n * dot(p - uWing[i * 3].xyz, n) * 1.1; return min(cone(q, uWing[i * 3], uWing[i * 3 + 1]), cone(q, uWing[i * 3 + 1], uWing[i * 3 + 2])) * 0.52; }
        float foot(vec3 p) { float d = 1e3; for (int k = 0; k < 2; k++) { int i = k * 4; if (distance(p, uToe[i].xyz) > 30.0) { d = min(d, distance(p, uToe[i].xyz) - 22.0); continue; } float e = 1e3; for (int j = 1; j < 4; j++) e = min(e, cone(p, uToe[i], uToe[i + j])); d = min(d, e); } return d; }
        float ring(vec3 p) { return egg(inB(p - uNeck), vec3(20.5, 6.6, 18.8)); } float scarf(vec3 p) { return min(ring(p), min(cone(p, uFlap[0], uFlap[1]), cone(p, uFlap[1], uFlap[2]))); }
        float feathers(vec3 p) { return melt(melt(trunk(p), skull(p), 7.0), cone(p, uTail[0], uTail[1]), 5.0); }
        float all_(vec3 p) { float d = melt(feathers(p), min(wing(p, 0), wing(p, 1)), 2.5); return min(min(d, scarf(p)), min(foot(p), beak(inH(p)))); }
        float spot(vec3 a, vec3 d, vec2 r) { d = normalize(d); float k = dot(a, d); if (k < 0.05) return 9.0; vec3 x = normalize(cross(vec3(0.0, 1.0, 0.0), d)), y = cross(d, x); return length(vec2(dot(a, x), dot(a, y)) / k / r); } /* below 1: within an oval on a ball */
        void main() {
          vec3 o = cameraPosition, d = normalize(vW - o), w = uMid - o; float m = dot(w, d), h = ${R * R}.0 - dot(w, w) + m * m; if (h < 0.0) discard; h = sqrt(h); float t = max(1.0, m - h), end = m + h, least = 1e3, when = t; bool hit = false;
          for (int i = 0; i < 56; i++) { float s = all_(o + d * t); if (s / t < least) { least = s / t; when = t; } if (s < 0.1) { hit = true; break; } t += max(s * 0.92, 0.1); if (t > end) break; }
          float rim = least / uPx; if (!hit && rim > 3.4) discard; float at = hit ? t : when + 20.0; vec4 clip = projectionMatrix * viewMatrix * vec4(o + d * at, 1.0); gl_FragDepth = clip.z / clip.w * 0.5 + 0.5; if (!hit) { float a = smoothstep(3.4, 2.4, rim); gl_FragColor = vec4(vec3(1.0, 0.992, 0.972) * a, a); return; }
          vec3 p = o + d * t; vec2 e = vec2(0.3, -0.3); vec3 n = normalize(e.xyy * all_(p + e.xyy) + e.yyx * all_(p + e.yyx) + e.yxy * all_(p + e.yxy) + e.xxx * all_(p + e.xxx));
          vec3 q = inH(p), b = inB(p - uBody); float dw = min(wing(p, 0), wing(p, 1)), ds = scarf(p), df = foot(p), db = beak(q), dt = trunk(p), dh = skull(p), near = min(min(min(dw, ds), min(df, db)), feathers(p)) + 0.01; vec3 A = ${C('#121a30')}, B = ${C('#26324f')}, D = ${C('#3b4a72')}, E = ${C('#6b80ae')}, mark = vec3(-1.0), ink = ${C('#0c1328')}; float specks = 0.30; bool pale = false; vec2 uv = vec2(b.x + b.z * 0.6, b.y);
          if (db <= near) { A = ${C('#a8481a')}; B = ${C('#dc7424')}; D = ${C('#f59a3a')}; E = ${C('#ffc879')}; if (uFace.z > 0.1 && abs(q.y + 4.6) < 1.5 * uFace.z + 0.6 && abs(q.x) < 3.4) mark = ${C('#b4462f')}; specks = 0.0; }
          else if (df <= near) { A = ${C('#a8481a')}; B = ${C('#d96c20')}; D = ${C('#f08f33')}; E = ${C('#ffc071')}; specks = 0.0; }
          else if (ds <= near) { A = ${C('#8e1f20')}; B = ${C('#c23129')}; D = ${C('#e44b3c')}; E = ${C('#ff8a70')}; ink = ${C('#a82822')}; specks = 0.5; if (ring(p) > ds + 0.01) { float l = distance(p, uFlap[2].xyz); if (l > 7.0 && l < 10.0 || l > 12.0 && l < 13.6) mark = ${C('#fff1dc')}; } }
          else if (dw <= min(dt, dh)) { }
          else if (dh < dt) { vec3 a = normalize(q / SKULL), s = vec3(q.x < 0.0 ? -1.0 : 1.0, 1.0, 1.0);
            if (spot(a, vec3(0.95, -0.42, 0.12) * s, vec2(0.40, 0.44)) < 1.0) { A = ${C('#c97a22')}; B = ${C('#eea02c')}; D = ${C('#fbc04a')}; E = ${C('#ffe08c')}; ink = ${C('#dd7f22')}; } if (min(spot(a, vec3(0.44, 0.02, 0.88) * s, vec2(0.50, 0.52)), spot(a, vec3(0.0, -0.5, 0.86), vec2(0.66, 0.42))) < 1.0) pale = true;
            if (pale && spot(a, vec3(0.72, -0.36, 0.66) * s, vec2(0.17, 0.11)) < 1.0) mark = ${C('#f7a59a')}; vec3 c = vec3(0.54, 0.08, 0.83) * s; if (uFace.x > 0.3 && uFace.y < 0.5) { if (spot(a, c, vec2(0.19, 0.23 * uFace.x)) < 1.0) mark = ${C('#141b2c')}; if (spot(a, c + vec3(-0.05, 0.10, 0.0), vec2(0.07)) < 1.0) mark = ${C('#fffdf8')}; } else { vec3 f = normalize(c), x = normalize(cross(vec3(0.0, 1.0, 0.0), f)), y = cross(f, x); vec2 g = vec2(dot(a, x), dot(a, y)) / max(0.1, dot(a, f)); float bow = uFace.y >= 0.5 ? 0.09 - 3.6 * g.x * g.x : -0.06 + 2.6 * g.x * g.x; if (dot(a, f) > 0.3 && abs(g.x) < 0.20 && abs(g.y - bow) < 0.04) mark = ${C('#141b2c')}; } }
          else { vec3 a = normalize(b / SIZE); if (a.z > 0.0 && length(vec2(a.x / 0.84, (a.y + 0.06) / 1.0)) < 1.0) pale = true; }
          if (pale) { A = ${C('#9fb9de')}; B = ${C('#d3def0')}; D = ${C('#fffaf0')}; E = ${C('#fffdf8')}; ink = ${C('#5f95d2')}; specks = 0.55; }
          float L = dot(n, SUN) * 0.44 + 0.53 + 0.10 * n.y, px = uPx * t; vec3 c = mix(mix(mix(A, B, smoothstep(0.20, 0.27, L)), D, smoothstep(0.44, 0.52, L)), E, smoothstep(0.88, 0.95, L)); c = mix(c, ink, 0.6 * dots(uv + 90.0, px, 1.9, specks * smoothstep(0.62, 0.25, L))); if (mark.r >= 0.0) c = mark; gl_FragColor = vec4(c, 1.0);
        }`, this.u, { transparent: true, premultipliedAlpha: true, side: T.DoubleSide });
      this.mesh = new T.Mesh(new T.PlaneGeometry(2, 2), mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; scene.add(this.mesh); this.flow = 0; this.end = null;
    }
    pose(p, s, dt, clock, camera) { // p: a pose of ../../penguin.js, turned the way it goes; the whole of it is then tilted with the snow
      const k = Penguin.solve(p), u = this.u, a = [s.up[2], 0, -s.up[0]], lean = (v) => { const c = cross(a, v), m = dot(a, v) / (1 + s.up[1]); return v.map((q, i) => q * s.up[1] + c[i] + a[i] * m); }, at = (v) => add(s.p, lean(v)), B = k.B.map(lean), H = k.Bh.map(lean), V = (v) => lean(v);
      B.forEach((v, i) => u.uB.value[i].set(...v)); H.forEach((v, i) => u.uH.value[i].set(...v)); const body = at(k.body), neck = at(k.neck), head = at(k.head); u.uBody.value.set(...body); u.uNeck.value.set(...neck); u.uHead.value.set(...head); u.uMid.value.set(...add(body, B[1], 9));
      k.wings.forEach((w, i) => { [[w.root, 6.6], [w.mid, 8.4], [w.tip, 3.4]].forEach(([v, r], j) => u.uWing.value[i * 3 + j].set(...at(v), r)); const d = V(w.d), out = add(B[0].map((c) => c * w.s), B[2], 0.15); u.uSide.value[i].set(...nrm(add(out, d, -dot(out, d)))); if (dot(out, d) > 0.93) u.uSide.value[i].set(...B[2]); });
      const feet = k.feet.map((f, i) => { const heel = at(f.heel), toe = at(f.toe), side = V(f.side); u.uToe.value[i * 4].set(...heel, 4); [-1, 0, 1].forEach((m, j) => u.uToe.value[i * 4 + 1 + j].set(...add(toe, side, 5.5 * m), 2.7)); return toe; }); u.uTail.value[0].set(...at(k.tail[0]), 7); u.uTail.value[1].set(...at(k.tail[1]), 2);
      // the end of the scarf hangs down, and streams out behind when it goes fast
      this.flow += (clamp(s.speed / 420) - this.flow) * (1 - Math.exp(-4 * dt)); const knot = add(add(neck, B[0], 13), B[2], 11 - 20 * this.flow), v = max(1, s.speed), back = [-s.v[0] / v, 0.30 + 0.25 * Math.sin(clock * 17), -s.v[1] / v], side = B[0].map((c) => c * 0.4 * Math.sin(clock * 11)), down = add(B[1].map((c) => -c), B[0], 0.3), way = nrm(add(add(down.map((c) => c * (1 - this.flow)), back, this.flow), side, this.flow)), mid = add(knot, way, 12), tip = add(mid, nrm(add(way, [0, 1, 0], 0.5 * this.flow * Math.sin(clock * 13 - 1.4))), 13);
      u.uFlap.value[0].set(...knot, 4.4); u.uFlap.value[1].set(...mid, 4.8); u.uFlap.value[2].set(...tip, 5); u.uFace.value.set(p.eye, p.happy, max(0, p.mouth)); u.uPx.value = 2 * Math.tan(camera.fov * PI / 360) / innerHeight; return { head, body, feet, tip };
    }
  };
})(window);
