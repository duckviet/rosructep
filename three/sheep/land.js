/* The lie of the land: heights, the track and the landmarks, all from the position alone. No three.js in here.
   HILLS and TRACK are written so that both JavaScript and the shaders can run them: the grass has to stand on the same ground. */
(function (g) {
  'use strict';
  const { sin, cos, atan2, hypot, round, abs, imul, min, max } = Math;
  const HILLS = '150.0*sin(x/2600.0+0.4)*sin(z/2300.0+1.0)+70.0*sin(x/870.0+1.3)*cos(z/790.0)+24.0*sin(x/390.0+z/510.0)+7.0*sin(x/170.0-z/230.0+2.0)';
  const TRACK = '330.0+240.0*sin(x/1000.0)+90.0*sin(x/380.0+1.0)';
  const js = (args, f) => new Function(...args, `const { sin, cos } = Math; return ${f};`), hills = js(['x', 'z'], HILLS), track = js(['x'], TRACK);
  const STEP = [2400, 2000]; // distance between landmarks
  const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = imul(seed ^ (seed >>> 15), 1 | seed); t = (t + imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const seedOf = (x, y, k) => { let v = imul(x, 374761393) ^ imul(y, 668265263) ^ imul(k + 1, 1440662683); v = imul(v ^ (v >>> 13), 1274126177); return v ^ (v >>> 16); };
  const smooth = (a, b, v) => { v = min(1, max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };

  const SIZE = { windmill: 230, pond: 330, pines: 420, poppies: 420, oak: 260, stones: 260, hay: 280 }, KINDS = Object.keys(SIZE);
  const NEAR = { '1,0': 'windmill', '-1,0': 'pond', '0,-1': 'pines', '0,1': 'poppies', '1,1': 'oak', '-1,-1': 'stones', '1,-1': 'hay', '-1,1': 'oak' }; // the same places as in the flat version
  const known = new Map();
  function mark(i, j) {
    const key = `${i},${j}`; if (known.has(key)) return known.get(key);
    let m = i || j ? null : { key, x: -270, z: -430, kind: 'oak', r: 200 }; // the great oak, in sight of the start
    if (i || j) {
      const r = random(seedOf(i, j, 5)); m = { key, x: i * STEP[0] + (r() - 0.5) * 500, z: j * STEP[1] + (r() - 0.5) * 400, kind: NEAR[key] || KINDS[Math.floor(r() * KINDS.length)] };
      m.r = SIZE[m.kind]; const way = m.z - track(m.x), clear = m.r * 1.25 + 60; if (abs(way) < clear) m.z = track(m.x) + (way < 0 ? -clear : clear); // off the track
    }
    m.level = hills(m.x, m.z) - 6;
    known.set(key, m); return m;
  }
  function marksNear(x, z, reach) { const out = []; for (let j = round((z - reach) / STEP[1]) - 1; j <= round((z + reach) / STEP[1]) + 1; j++) for (let i = round((x - reach) / STEP[0]) - 1; i <= round((x + reach) / STEP[0]) + 1; i++) { const m = mark(i, j); if (m && hypot(m.x - x, m.z - z) < reach) out.push(m); } return out; }
  // how far out from the middle of a pond, 1 = its shore
  const shore = (m, x, z) => { const a = atan2(z - m.z, x - m.x); return hypot(x - m.x, z - m.z) / (m.r * (1 + 0.1 * sin(3 * a) + 0.05 * sin(5 * a + 2))); };
  function pondAt(x, z) { const J = round(z / STEP[1]); for (let j = J - 1; j <= J + 1; j++) { const m = mark(round(x / STEP[0]), j); if (m && m.kind === 'pond' && hypot(m.x - x, m.z - z) < m.r * 2) return m; } return null; }
  function height(x, z) {
    const h = hills(x, z), m = pondAt(x, z); if (!m) return h;
    const d = shore(m, x, z); return h + (m.level + 5 - h) * smooth(1.7, 1.05, d) - 34 * smooth(1.08, 0.55, d);
  }
  const GLSL = `
    uniform vec4 ponds[4]; uniform float time;
    float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
    float track(float x) { return ${TRACK}; }
    float shore(vec4 m, vec2 p) { vec2 q = p - m.xy; float a = atan(q.y, q.x + 1e-5); return length(q) / (m.z * (1.0 + 0.1 * sin(3.0 * a) + 0.05 * sin(5.0 * a + 2.0))); }
    float land(vec2 p) { float x = p.x, z = p.y, h = ${HILLS}; for (int i = 0; i < 4; i++) { float d = shore(ponds[i], p); h += (ponds[i].w + 5.0 - h) * smoothstep(0.0, 1.0, (1.7 - d) / 0.65) - 34.0 * smoothstep(0.0, 1.0, (1.08 - d) / 0.53); } return h; }`;
  const api = { hills, track, height, mark, marksNear, pondAt, shore, random, seedOf, smooth, GLSL, STEP };
  if (typeof module !== 'undefined') module.exports = api; else g.Land = api;
})(typeof window !== 'undefined' ? window : globalThis);
