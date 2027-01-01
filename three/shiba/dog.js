/* The shiba in the round, on the skeleton and in the poses of ../../shiba.js. Its body is one smooth shape without seams: a card that faces the viewer, on which every pixel looks for the nearest of some thirty balls and rods, melted together. So its strokes, the cream of its coat and the white paper round it all come from the same shader. */
(function (g) {
  'use strict';
  const T = THREE, { sin, PI, hypot } = Math, { add, sub, mul, dot, cross, nrm, mixV, clamp } = sticker(24), C = World.rgb, RODS = 23, R = 92;
  g.Dog = class {
    constructor(scene) {
      const vecs = () => ({ value: Array.from({ length: RODS }, () => new T.Vector4()) }), v3 = () => ({ value: new T.Vector3() });
      this.u = { uA: vecs(), uB: vecs(), uHead: v3(), uHx: v3(), uHy: v3(), uHz: v3(), uTx: v3(), uTy: v3(), uTz: v3(), uBib: v3(), uChest: v3(), uMid: v3(), uBalls: { value: Array.from({ length: 7 }, () => new T.Vector4()) }, uFace: { value: new T.Vector4(1, 0, 0, 0) }, uPx: { value: 1 } }; // uFace: eye, happy, mouth, ear
      const geo = new T.PlaneGeometry(2, 2), mat = World.wax(`uniform vec3 uMid; varying vec3 vW; void main() { vec3 d = uMid - cameraPosition; float l = length(d), k = l / sqrt(l * l - ${R * R}.0); vec3 z = d / l, x = normalize(cross(z, vec3(0.0, 1.0, 0.0))), y = cross(x, z); vW = uMid + (x * position.x + y * position.y) * ${R}.0 * k; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`, `
        uniform vec4 uA[${RODS}], uB[${RODS}], uBalls[7], uFace; bool on[7]; /* on: which parts this line of sight comes near: trunk, four legs, tail, head */ uniform vec3 uHead, uHx, uHy, uHz, uTx, uTy, uTz, uBib, uChest, uMid; uniform float uPx; uniform mat4 projectionMatrix; varying vec3 vW;
        float rod(vec3 p, int i) { vec3 a = uA[i].xyz, d = uB[i].xyz - a; float h = clamp(dot(p - a, d) / max(dot(d, d), 1e-3), 0.0, 1.0); return length(p - a - d * h) - mix(uA[i].w, uB[i].w, h); }
        float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
        float egg(vec3 p, vec3 r) { float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.0) / max(b, 1e-4); }
        vec3 local(vec3 p) { p -= uHead; return vec3(dot(p, uHx), dot(p, uHy), dot(p, uHz)); }
        float ear(vec3 q) { q.x = abs(q.x); float e = uFace.w; vec3 a = vec3(11.5, 11.0, -1.0), b = vec3(15.0 + 5.0 * e, 27.5 - 8.0 * e, -2.0 - 12.0 * e), d = b - a; float h = clamp(dot(q - a, d) / dot(d, d), 0.0, 1.0); vec3 o = q - a - d * h; o.z *= 1.5; return (length(o) - mix(10.2, 2.2, h)) * 0.72; }
        float snout(vec3 q) { float s = egg(q - vec3(0.0, -7.5, 13.0), vec3(9.5, 7.2, 9.5)); return uFace.z > 0.08 ? melt(s, egg(q - vec3(0.0, -11.0 - 3.0 * uFace.z, 11.5), vec3(6.6, 4.4, 8.0)), 2.0) : s; }
        float head(vec3 p) { vec3 q = local(p); float d = length(q) - 40.0; if (!on[6]) return 1e3; if (d > 9.0) return d; d = melt(egg(q, vec3(20.0, 18.5, 18.0)), egg(q - vec3(0.0, -5.0, 2.0), vec3(23.5, 13.5, 16.0)), 6.0); d = melt(d, snout(q), 3.0); return melt(d, ear(q), 3.0); }
        float trunk(vec3 p) { return !on[0] ? 1e3 : melt(melt(rod(p, 0), rod(p, 1), 5.0), rod(p, 2), 5.0); }
        float legs(vec3 p) { float d = 1e3; for (int k = 1; k < 5; k++) if (on[k]) { int i = k * 3; d = min(d, melt(melt(rod(p, i), rod(p, i + 1), 4.0), rod(p, i + 2), 3.0)); } return d; }
        float tail(vec3 p) { float d = 1e3; if (!on[5]) return d; for (int i = 15; i < ${RODS}; i++) d = min(d, rod(p, i)); return d; }
        float shape(vec3 p) { return min(melt(melt(trunk(p), legs(p), 5.0), tail(p), 2.5), 1e3); }
        float body(vec3 p) { return melt(shape(p), head(p), 4.0); }
        bool near(vec3 d, vec3 e, float r) { return distance(d, normalize(e)) < r; }
        vec3 pick(vec3 a, vec3 b, vec3 c, vec3 d, float L) { return L < 0.24 ? a : L < 0.46 ? b : L < 0.80 ? c : d; }
        void main() {
          vec3 o = cameraPosition, d = normalize(vW - o); float t = 1e5, end = 0.0; for (int k = 0; k < 7; k++) { vec3 w = uBalls[k].xyz - o; float m = dot(w, d), r = uBalls[k].w + 4.0 * uPx * m, h = r * r - dot(w, w) + m * m; on[k] = h > 0.0; if (h > 0.0) { h = sqrt(h); t = min(t, m - h); end = max(end, m + h); } } if (end == 0.0) discard; float least = 1e3, when = t; bool hit = false;
          for (int i = 0; i < 48; i++) { float s = body(o + d * t); if (s / t < least) { least = s / t; when = t; } if (s < 0.12) { hit = true; break; } t += max(s * 0.92, 0.1); if (t > end) break; }
          float px = uPx, rim = least / px; if (!hit && rim > 3.6) discard; float at = hit ? t : when + 26.0; vec4 clip = projectionMatrix * viewMatrix * vec4(o + d * at, 1.0); gl_FragDepth = clip.z / clip.w * 0.5 + 0.5; if (!hit) { float a = smoothstep(3.6, 2.6, rim); gl_FragColor = vec4(mix(vec3(1.0, 0.992, 0.972), vec3(0.84, 0.87, 1.0), night) * a, a); return; }
          vec3 p = o + d * t; vec2 e = vec2(0.35, -0.35); vec3 n = normalize(e.xyy * body(p + e.xyy) + e.yyx * body(p + e.yyx) + e.yxy * body(p + e.yxy) + e.xxx * body(p + e.xxx));
          vec3 q = local(p), b = p - uMid, k = vec3(dot(b, uTx), dot(b, uTy), dot(b, uTz)); float dh = head(p), dl = legs(p), dt = tail(p), dk = trunk(p); bool face = dh < min(min(dl, dt), dk), inHead = face; vec3 w = face ? q + 50.0 : k + 90.0; w.xy += 0.35 * w.zz;
          float line = mix(0.5, solid(w * vec3(0.34, 0.30, 0.055)), strokes), thin = mix(0.5, solid(w * vec3(0.9, 0.8, 0.13) + 31.0), strokes), fray = (line - 0.5) * 0.34 + (thin - 0.5) * 0.16; bool cream = false; vec3 c, mark = vec3(-1.0);
          if (face) { vec3 a = normalize(q / vec3(20.0, 18.5, 18.0)), j = normalize((q - vec3(0.0, -5.0, 2.0)) / vec3(23.5, 13.5, 16.0)), m = normalize((q - vec3(0.0, -7.5, 13.0)) / vec3(9.5, 7.2, 9.5)); float s = q.x < 0.0 ? -1.0 : 1.0; bool nose = snout(q) < 0.6, lobe = ear(q) < 0.5;
            vec3 nl = vec3(dot(n, uHx), dot(n, uHy), dot(n, uHz)); if (lobe && q.y > 13.0) { vec3 i = vec3(abs(q.x), q.yz); float v = (q.y - 11.0) / (19.0 - 9.0 * uFace.w); cream = nl.z > 0.3 && abs(i.x - mix(11.5, 15.5 + 5.0 * uFace.w, v)) < 6.0 * (1.05 - v) + fray; }
            else if (nose) cream = true; else { cream = near(j, vec3(0.78 * s, -0.42, 0.5), 0.52 + fray * 0.5) || q.y < -11.5 + 5.0 * fray || near(a, vec3(0.4 * s, 0.62, 0.7), 0.115 + 0.1 * fray); if (near(j, vec3(0.8 * s, 0.02, 0.58), 0.115)) mark = ${C('#f0918a')}; }
            vec3 v = vec3(0.54 * s, 0.25, 0.8), f = a - normalize(v); if (!nose && q.z > 0.0) { if (uFace.x > 0.3 && uFace.y < 0.5) { if (length(f * vec3(1.0, 0.8 / uFace.x, 1.0)) < 0.135) mark = ${C('#2b1b14')}; if (near(a, v + vec3(-0.04, 0.07, 0.0), 0.046)) mark = ${C('#fffdf8')}; } else { float y = f.y - (uFace.y >= 0.5 ? 0.07 - 5.0 * f.x * f.x : -0.08 + 4.0 * f.x * f.x); if (abs(f.x) < 0.15 && abs(y) < 0.036) mark = ${C('#2b1b14')}; } }
            if (nose) { if (near(m, vec3(0.0, 0.42, 0.9), 0.34)) mark = ${C('#2b1b14')}; else if (uFace.z > 0.08) { float y = (q.y + 10.3) / (1.0 + 4.6 * uFace.z), x = q.x / 5.4; if (q.z > 12.0 && y < 0.0 && x * x + y * y < 1.0) mark = x * x * 1.6 + (y + 0.75) * (y + 0.75) * 2.2 < 0.6 ? ${C('#f0918a')} : ${C('#2b1b14')}; } else { float x = abs(q.x), y = q.y + 8.4 + 0.9 * sin(x * 0.75); if (q.z > 15.0 && x < 4.4 && abs(y) < 0.55) mark = ${C('#2b1b14')}; } }
          } else if (dl < min(dt, dk) - 0.2) { float low = 1e3; for (int i = 5; i < 15; i += 3) low = min(low, rod(p, i)); cream = low < 1.4 + 3.0 * fray; }
          else if (dt < dk) cream = min(rod(p, 21), rod(p, 22)) < 0.4 + 2.0 * fray; else cream = dot(n, uTy) < -0.3 + fray || dot(n, uBib) > 0.52 + fray;
          float L = dot(n, SUN) * 0.5 + 0.46 + 0.9 * fray; L *= 0.66 + 0.34 * sunny(dog.xy) * (1.0 - lies(dog.xy).r * 0.8); c = cream ? pick(${C('#d8b184')}, ${C('#f2d3a2')}, ${C('#ffecc9')}, ${C('#fffaf0')}, L + 0.08) : pick(${C('#b3571f')}, ${C('#db7628')}, ${C('#f2933c')}, ${C('#ffbf68')}, L); c *= 0.95 + 0.1 * thin;
          float pit = solid(w * 0.75) * 0.6 + solid(w * 1.7) * 0.4; c = mix(c, PAPER, strokes * 0.55 * smoothstep(0.27, 0.19, pit)); if (mark.r >= 0.0) c = mark; gl_FragColor = vec4(c * mix(tone(p), vec3(1.0), 0.35), 1.0); // the night takes less of the dog, so that it is always found
        }`, this.u, { transparent: true, premultipliedAlpha: true, side: T.DoubleSide });
      this.mesh = new T.Mesh(geo, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh);
    }
    pose(p, x, y, z, camera) { // p: a pose of ../../shiba.js, turned the way it goes
      const k = Shiba.solve(p), u = this.u, move = (q) => [q[0] + x, q[1] + y, q[2] + z]; let i = 0; const rod = (a, r, b, s) => { u.uA.value[i].set(...move(a), r); u.uB.value[i++].set(...move(b), s); }, set = (key, v) => u[key].value.set(...v);
      const neck = mixV(k.chest, k.head, 0.45); rod(k.hip, 14.6 + 2 * k.sit, k.belly, 14.8 + k.sit); rod(k.belly, 14.8 + k.sit, k.chest, 15.6); rod(k.chest, 15.6, neck, 13);
      for (const n of ['fl', 'fr', 'bl', 'br']) { const L = k.legs[n]; rod(L.top, L.front ? 7.4 : 9.6 + 3 * k.sit, L.knee, L.front ? 6.3 : 6.8); rod(L.knee, L.front ? 6.3 : 6.8, L.paw, 5.3); rod(L.paw, 5.5, L.toe, 5.8); }
      const fat = (n) => 5.4 + 2.4 * sin(PI * clamp((n + 1) / 10)); for (let n = 0; n < 8; n++) rod(k.tail[n], fat(n), k.tail[n + 1], fat(n + 1));
      const ax = nrm(sub(k.chest, k.hip)), lat = nrm(k.F[0]), up = cross(ax, lat); set('uTx', lat); set('uTy', up); set('uTz', ax); set('uHead', move(k.head)); ['uHx', 'uHy', 'uHz'].forEach((key, n) => set(key, nrm(k.H[n])));
      const C1 = nrm(mixV(sub(k.head, k.chest), k.F[2], 0.35)); set('uBib', nrm(add(k.F[2], C1, -dot(C1, k.F[2])))); set('uChest', move(k.chest)); set('uMid', move(add(mixV(k.belly, k.head, 0.3), [0, 4, 0]))); u.uFace.value.set(p.eye, p.happy, Math.max(0, p.mouth), p.ear);
      const ball = (n, a, b) => { const c = [0, 0, 0], V = [u.uA, u.uB]; for (let j = a; j < b; j++) for (const v of V) c.forEach((_, m) => { c[m] += v.value[j].getComponent(m) / (b - a) / 2; }); let r = 0; for (let j = a; j < b; j++) for (const v of V) { const q = v.value[j]; r = Math.max(r, hypot(q.x - c[0], q.y - c[1], q.z - c[2]) + q.w); } u.uBalls.value[n].set(...c, r + 2); };
      ball(0, 0, 3); for (let n = 1; n < 5; n++) ball(n, n * 3, n * 3 + 3); ball(5, 15, RODS); u.uBalls.value[6].set(...move(k.head), 38);
      u.uPx.value = 2 * Math.tan(camera.fov * PI / 360) / innerHeight; return k;
    }
  };
})(window);
