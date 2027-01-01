/* The gibbon in the round, in the poses of ../../gibbon.js. As the fox of ../fennec/fox.js: a card that faces the viewer, on which every pixel looks for the nearest of some balls and rods, melted together, with the white paper round them. Its joints come from Forest.joints, so that a hand is where the vine is. */
(function (g) {
  'use strict';
  const T = THREE, { sin, cos, PI, hypot, max, tan } = Math, S = sticker(8), S3 = sticker(24), C = World.rgb, K = Forest.K, RODS = 28, R = 122;
  g.Ape = class {
    constructor(scene) {
      const list = (n) => ({ value: Array.from({ length: n }, () => new T.Vector4()) }), v3 = () => ({ value: new T.Vector3() });
      this.u = { uA: list(RODS), uB: list(RODS), uBalls: list(10), uHead: v3(), uHx: v3(), uHy: v3(), uHz: v3(), uBody: v3(), uTx: v3(), uTy: v3(), uTz: v3(), uMid: v3(), uFace: v3(), uPx: { value: 1 } }; // rods: two for each arm, two for each leg, five for each hand and foot; uFace: eye, happy, mouth
      const mat = World.cut(`uniform vec3 uMid; varying vec3 vW; void main() { vec3 d = uMid - cameraPosition; float l = length(d), k = l / sqrt(l * l - ${R * R}.0); vec3 z = d / l, x = normalize(cross(z, vec3(0.0, 1.0, 0.0))), y = cross(x, z); vW = uMid + (x * position.x + y * position.y) * ${R}.0 * k; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`, `
        uniform vec4 uA[${RODS}], uB[${RODS}], uBalls[10]; uniform vec3 uHead, uHx, uHy, uHz, uBody, uTx, uTy, uTz, uMid, uFace; uniform float uPx; uniform mat4 projectionMatrix; varying vec3 vW; bool on[10]; /* on: which parts this line of sight comes near: arms, legs, hands, feet, body, head */
        float rod(vec3 p, int i) { vec3 a = uA[i].xyz, d = uB[i].xyz - a; float h = clamp(dot(p - a, d) / max(dot(d, d), 1e-3), 0.0, 1.0); return length(p - a - d * h) - mix(uA[i].w, uB[i].w, h); }
        float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
        float egg(vec3 p, vec3 r) { float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.0) / max(b, 1e-4); }
        vec3 local(vec3 p) { p -= uHead; return vec3(dot(p, uHx), dot(p, uHy), dot(p, uHz)); }
        vec3 inner(vec3 p) { p -= uBody; return vec3(dot(p, uTx), dot(p, uTy), dot(p, uTz)); }
        float limbs(vec3 p) { float d = 1e3; for (int k = 0; k < 4; k++) if (on[k]) d = min(d, melt(rod(p, k * 2), rod(p, k * 2 + 1), 5.0)); return d; }
        float hands(vec3 p) { float d = 1e3; for (int k = 0; k < 4; k++) if (on[k + 4]) for (int i = 0; i < 5; i++) d = min(d, rod(p, 8 + k * 5 + i)); return d; }
        float trunk(vec3 p) { return on[8] ? egg(inner(p), vec3(15.6, 23.6, 14.6)) : 1e3; }
        float ear(vec3 q) { return egg(vec3(abs(q.x) - 19.0, q.y - 2.5, q.z + 2.0), vec3(5.0, 6.6, 3.2)); }
        float head(vec3 p) { if (!on[9]) return 1e3; vec3 q = local(p); float l = length(q) - 30.0; if (l > 6.0) return l; float wave = 0.9 * sin(atan(q.y, q.x) * 17.0) * smoothstep(4.0, -8.0, q.y); float d = melt(egg(q, vec3(18.0, 16.8, 15.6)), egg(q - vec3(0.0, -4.5, -1.0), vec3(20.0, 14.0, 13.0)) - wave, 3.0); d = melt(d, egg(q - vec3(0.0, -5.0, 11.5), vec3(8.2, 6.0, 7.0)), 3.0); return min(d, ear(q)); }
        float body(vec3 p) { return min(melt(melt(trunk(p), limbs(p), 3.5), head(p), 1.5), hands(p)); }
        void main() {
          vec3 o = cameraPosition, d = normalize(vW - o); float t = 1e5, end = 0.0; for (int k = 0; k < 10; k++) { vec3 w = uBalls[k].xyz - o; float m = dot(w, d), r = uBalls[k].w + 4.5 * uPx * m, h = r * r - dot(w, w) + m * m; on[k] = h > 0.0; if (h > 0.0) { h = sqrt(h); t = min(t, m - h); end = max(end, m + h); } } if (end == 0.0) discard; float least = 1e3, when = t; bool hit = false;
          for (int i = 0; i < 52; i++) { float s = body(o + d * t); if (s / t < least) { least = s / t; when = t; } if (s < 0.12) { hit = true; break; } t += max(s * 0.9, 0.1); if (t > end) break; }
          float px = uPx, rim = least / px; if (!hit && rim > 3.9) discard; float at = hit ? t : when + 8.0; vec4 clip = projectionMatrix * viewMatrix * vec4(o + d * at, 1.0); gl_FragDepth = clip.z / clip.w * 0.5 + 0.5; if (!hit) { float a = smoothstep(3.9, 2.9, rim); gl_FragColor = vec4(vec3(1.0, 0.992, 0.972) * a, a); return; }
          vec3 p = o + d * t; vec2 e = vec2(0.35, -0.35); vec3 n = normalize(e.xyy * body(p + e.xyy) + e.yyx * body(p + e.yyx) + e.yxy * body(p + e.yxy) + e.xxx * body(p + e.xxx));
          float dh = head(p), dl = limbs(p), dk = trunk(p), da = hands(p), all = min(min(dh, dl), min(dk, da)), facing = -dot(n, d); vec3 X = side(), Y = normalize(cross(X, d)); vec2 uv = vec2(dot(p - uMid, X), p.y - uMid.y); float fur = 0.24 * (noise(vec2(uv.x / 2.6, uv.y / 8.0) + 40.0) - 0.5);
          float L = dot(n, normalize(vec3(0.0, 0.72, 0.0) - 0.45 * X - 0.55 * d)) + fur; vec3 c = mix(${C('#dfa65f')}, ${C('#f6d58b')}, smoothstep(-0.16, -0.06, L)), mark = vec3(-1.0); c = mix(c, ${C('#fde6ad')}, smoothstep(0.80, 0.88, L));
          if (da <= all + 0.01) { c = mix(${C('#33232a')}, ${C('#5a444d')}, smoothstep(0.35, 0.5, L)); }
          else if (dh <= all + 0.01) { vec3 q = local(p), a = normalize(q / vec3(18.0, 16.8, 15.6)); vec2 f = a.xy; float s = f.x < 0.0 ? -1.0 : 1.0; bool front = a.z > 0.0;
            if (ear(q) < 0.3) { if (n.z * 0.0 + dot(n, uHz) > 0.55) c = ${C('#7d5450')}; }
            else { float crown = a.y + 0.10 * abs(a.x) - 0.10 * a.z + 0.25 * fur; if (crown > 0.52) c = mix(${C('#4b2d2a')}, ${C('#6d4a40')}, smoothstep(0.45, 0.6, L)); 
              if (front && crown <= 0.56) { float ring = length((f - vec2(0.0, -0.06)) / vec2(0.80, 0.66)) + 0.3 * fur; if (ring < 1.0) c = mix(${C('#f0d5a0')}, ${C('#fff1cf')}, smoothstep(-0.1, 0.1, L)); float heart = min(length((f - vec2(0.27 * s, 0.11)) / vec2(0.36, 0.34)), length((f - vec2(0.0, -0.20)) / vec2(0.44, 0.36))); if (heart < 1.0) c = mix(${C('#38262f')}, ${C('#4d3640')}, smoothstep(0.5, 0.7, L));
                vec2 k = f - vec2(0.31 * s, 0.10); if (uFace.x > 0.3 && uFace.y < 0.5) { float open = length(k / vec2(0.205, 0.225 * uFace.x)); if (open < 1.0) mark = ${C('#fffdf8')}; if (length(k / vec2(0.150, 0.175 * uFace.x)) < 1.0) mark = ${C('#17121a')}; if (length(k - vec2(-0.05, 0.07)) < 0.056) mark = ${C('#fffdf8')}; } else { float y = k.y - (uFace.y >= 0.5 ? 0.08 - 3.6 * k.x * k.x : -0.07 + 2.8 * k.x * k.x); if (abs(k.x) < 0.16 && abs(y) < 0.030) mark = ${C('#fffdf8')}; }
                if (length((f - vec2(0.0, -0.13)) / vec2(0.095, 0.055)) < 1.0) mark = ${C('#8d6a68')}; if (uFace.z > 0.08) { if (length((f - vec2(0.0, -0.36 - 0.05 * uFace.z)) / vec2(0.09 + 0.07 * uFace.z, 0.04 + 0.14 * uFace.z)) < 1.0) mark = ${C('#8c3b3f')}; } else if (abs(f.x) < 0.15 && abs(f.y + 0.36 - 1.6 * f.x * f.x) < 0.020) mark = ${C('#c98f86')}; } } }
          else if (dk <= dl) { vec3 q = inner(p); float belly = length(vec2(q.x / 10.5, (q.y + 2.0) / 17.0)) + 0.5 * fur; if (q.z > 0.0 && belly < 1.0) c = mix(${C('#f0d5a0')}, ${C('#fff1cf')}, smoothstep(-0.2, 0.0, L)); }
          c = mix(c, c * mix(vec3(1.0), uF, 0.3), 0.8); c = mix(c, min(c + uS * 0.16, 1.0), smoothstep(0.55, 0.9, n.y) * smoothstep(0.55, 0.2, facing)); if (mark.r < 0.0) c = mix(c, da <= all + 0.01 ? ${C('#1d1417')} : ${C('#a86a3a')}, smoothstep(0.34, 0.24, facing)); else c = mark; /* light from behind along its upper edge, and a drawn line where one part ends before another */
          c *= 1.0 - 0.07 * grain * noise(uv * 1.4); gl_FragColor = vec4(c, 1.0);
        }`, this.u, { transparent: true, premultipliedAlpha: true });
      this.mesh = new T.Mesh(new T.PlaneGeometry(2, 2), mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; scene.add(this.mesh);
    }
    pose(p, at, face, hold, grip, camera) { // at: the middle of its body; face: the way it looks; hold: the hand on the vine, or -1; grip: the way that vine runs
      const k = Forest.joints(p, at, face, hold, S), u = this.u; let n = 0; const rod = (a, r, b, s) => { u.uA.value[n].set(...a, r); u.uB.value[n++].set(...b, s); }, set = (key, v) => u[key].value.set(...v), { add, sub, cross, nrm } = S3, off = (a, ...L) => L.reduce((q, [v, n]) => add(q, v, n), a), UP = [0, 1, 0], over = nrm(cross(grip, UP)), flat = k.turned([0, 0, 1]);
      for (const [a, b, c] of k.arms) { rod(a, 7.0, b, 5.4); rod(b, 5.4, c, 4.0); } for (const [a, b, c] of k.legs) { rod(a, 8.4, b, 6.2); rod(b, 6.2, c, 4.4); }
      [...k.arms, ...k.legs].forEach(([, b, c], i) => { const t = nrm(sub(c, b)), m = nrm(cross(flat, t)), side = i < 2 ? 1 : -1, long = i < 2 ? K : K * 0.85; rod(off(c, [t, -2]), 4.6, off(c, [t, 4]), 4.3);
        if (i === hold) { for (const d of [-4.4, 0, 4.4]) rod(off(c, [grip, d], [UP, 3], [over, 5]), 2.3, off(c, [grip, d * 1.1], [UP, 13], [over, -3]), 2.0); rod(off(c, [over, -2]), 2.3, off(c, [grip, 6], [UP, 6], [over, -7]), 1.9); } // round the vine
        else for (const [a, l] of [[-0.42, 8.2], [-0.05, 9.6], [0.32, 8.6], [side * 1.15, 6]]) rod(off(c, [t, 2]), 2.3, off(c, [t, (l + 2.5) * long * cos(a)], [m, (l + 2.5) * long * sin(a)]), 1.7); });
      set('uBody', k.O); ['uTx', 'uTy', 'uTz'].forEach((key, i) => set(key, k.B[i])); set('uHead', k.head); ['uHx', 'uHy', 'uHz'].forEach((key, i) => set(key, k.Bh[i])); set('uFace', [p.eye, p.happy, max(0, p.mouth)]);
      const ball = (i, a, b) => { const V = []; for (let j = a; j < b; j++) V.push(u.uA.value[j], u.uB.value[j]); const c = [0, 1, 2].map((m) => V.reduce((s, q) => s + q.getComponent(m), 0) / V.length); u.uBalls.value[i].set(...c, max(...V.map((q) => hypot(q.x - c[0], q.y - c[1], q.z - c[2]) + q.w)) + 2); }; for (let i = 0; i < 4; i++) { ball(i, i * 2, i * 2 + 2); ball(4 + i, 8 + i * 5, 13 + i * 5); } u.uBalls.value[8].set(...k.O, 25.5); u.uBalls.value[9].set(...k.head, 27);
      const ends = [k.O, k.head, ...k.arms.map((a) => a[2]), ...k.legs.map((a) => a[2])], lo = [0, 1, 2].map((m) => Math.min(...ends.map((e) => e[m]))), hi = [0, 1, 2].map((m) => max(...ends.map((e) => e[m]))); set('uMid', lo.map((v, m) => (v + hi[m]) / 2)); u.uPx.value = 2 * tan(camera.fov * PI / 360) / innerHeight; return k;
    }
  };
})(window);
