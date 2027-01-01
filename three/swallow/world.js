/* The fields of the swallow, printed: no lamps and no soft shading. Every shader picks from a few flat colours (the ones of ../../pixi/sky.js) and frays the border between them like a dry brush.
   The strokes lie on the land, not on the screen, and grow coarser with the distance, so that they neither swim nor flicker. Colours go out as they are: nothing here is linear light. */
(function (g) {
  'use strict';
  const T = THREE, { sin, cos, PI, max, floor, abs, hypot, ceil, sqrt } = Math, TAU = PI * 2, { RISE, height, plan, random, ROW, POLE, CELL, TOP, DROP, SAG } = Land;
  const rgb = (h) => `vec3(${[1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(4))})`;
  const shared = { big: { value: 1 }, time: { value: 0 }, screen: { value: new T.Vector3(1, 1, 1) }, hero: { value: new T.Vector3(0, 0, 1e9) }, steps: { value: 1 }, grain: { value: 1 }, strokes: { value: 1 }, thaw: { value: null }, plot: { value: new T.Vector3() } }; // screen: width, height in real pixels, and how many of them make one px; hero: where on the screen the swallow is, and how far off
  const SPRING = new Land.Thaw(), map = new T.DataTexture(SPRING.data, SPRING.N, SPRING.N); map.wrapS = map.wrapT = T.RepeatWrapping; map.magFilter = map.minFilter = T.LinearFilter; shared.thaw.value = map; shared.plot.value.z = SPRING.N * SPRING.SIDE;
  const COMMON = `
    uniform float time, steps, grain, strokes; uniform vec3 screen, hero, plot; uniform sampler2D thaw; const vec3 SUN = vec3(0.56, 0.72, 0.41);
    float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y); }
    float height(vec2 p) { float x = p.x, z = p.y; return ${RISE}; }
    float fine(vec2 p, float w, float px) { float l = max(0.0, log2(px * 3.2 / w)), k = floor(l), s = w * exp2(k); return mix(0.5, mix(noise(p / s + k * 13.0), noise(p / s * 0.5 + k * 13.0 + 13.0), smoothstep(0.25, 0.75, l - k)), strokes); } // strokes of w units, or as wide as it takes to be seen; px: what one pixel covers
    vec3 air(vec3 c, float a, float d, float rag) { return mix(c, ${rgb('#8fbdd6')} * a, steps * 0.115 * clamp(floor(d / 1500.0 + rag), 0.0, 5.0)); } // further off it turns blue, one printed step at a time
    vec2 spring(vec2 p) { vec2 d = abs(p - plot.xy) / plot.z; p += 170.0 * (vec2(noise(p / 120.0), noise(p / 120.0 + 31.0)) - 0.5) + 60.0 * (vec2(noise(p / 37.0), noise(p / 37.0 + 31.0)) - 0.5); return texture2D(thaw, p / plot.z).rg * smoothstep(0.49, 0.44, max(d.x, d.y)); } // melted, green
    vec2 cover(vec2 p, float px, float melted) { float f = fine(p, 15.0, px); return vec2(0.52 * noise(p / 620.0) + 0.29 * noise(p / 170.0 + 7.0) + 0.19 * f - 0.485 - 0.62 * melted, 0.66 * noise(p / 300.0 + 40.0) + 0.34 * fine(p + 90.0, 24.0, px) - 0.47); } // above 0: snow; above 0: straw, else bare earth. What is left of the snow frays like its edge
  `;
  const flat = (vertex, fragment, uniforms = {}, more = {}) => new T.ShaderMaterial({ uniforms: { ...shared, ...uniforms }, vertexShader: COMMON + vertex, fragmentShader: COMMON + fragment, ...more });
  const PRINT = { transparent: true, premultipliedAlpha: true };

  // ---- the two notes, on one sheet
  const WIDE = 128, GAP = 24;
  function sheet() { // -> where each picture lies, and the texture
    const at = {};
    const note = (s, k) => [k, 40, 46, (c) => { c.font = '800 34px "Baloo 2", system-ui, sans-serif'; c.textAlign = 'center'; c.lineWidth = 6; c.lineJoin = 'round'; c.strokeStyle = '#fffaf0'; c.strokeText(s, 20, 35); c.fillStyle = '#b8402a'; c.fillText(s, 20, 35); }];
    const jobs = [note('♪', 'note0'), note('♫', 'note1')];
    let x = GAP, y = GAP, row = 0; for (const [k, w, h] of jobs) { if (x + w + GAP > WIDE) { x = GAP; y += row + GAP; row = 0; } at[k] = [x, y, w, h]; x += w + GAP; row = max(row, h); }
    const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = WIDE; cv.height = y + row + GAP; for (const [k, , , paint] of jobs) { c.save(); c.translate(at[k][0], at[k][1]); paint(c); c.restore(); }
    const map = new T.CanvasTexture(cv); map.premultiplyAlpha = true; map.anisotropy = 4; return { at, map, size: [cv.width, cv.height] };
  }

  // ---- shapes, many of each
  const many = (base, n, size = 4) => { const geo = new T.InstancedBufferGeometry(); geo.index = base.index; for (const k in base.attributes) geo.setAttribute(k, base.attributes[k]); const at = new T.InstancedBufferAttribute(new Float32Array(n * size), size); at.setUsage(T.DynamicDrawUsage); geo.setAttribute('aAt', at); geo.instanceCount = 0; return geo; };
  const solid = (faces) => { const at = [], uv = [], kind = [], index = []; for (const [pts, w, h, k] of faces) { const n = at.length / 3; for (const [p, u] of pts) { at.push(...p); uv.push(u[0] * w, u[1] * h); kind.push(k); } for (let i = 2; i < pts.length; i++) index.push(n, n + i - 1, n + i); } const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array(at), 3)); geo.setAttribute('aUv', new T.BufferAttribute(new Float32Array(uv), 2)); geo.setAttribute('aKind', new T.BufferAttribute(new Float32Array(kind), 1)); geo.setIndex(index); return geo; };
  const SQUARE = [[0, 0], [1, 0], [1, 1], [0, 1]], quad = (a, b, c, d, w, h, k) => [[a, b, c, d].map((p, i) => [p, SQUARE[i]]), w, h, k];
  const box = (x, y, z, w, h, d, k) => { const [X, Y, Z, a, b, c] = [x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2]; return [quad([X, Y, c], [a, Y, c], [a, b, c], [X, b, c], w, h, k), quad([a, Y, Z], [X, Y, Z], [X, b, Z], [a, b, Z], w, h, k), quad([a, Y, c], [a, Y, Z], [a, b, Z], [a, b, c], d, h, k), quad([X, Y, Z], [X, Y, c], [X, b, c], [X, b, Z], d, h, k), quad([X, b, c], [a, b, c], [a, b, Z], [X, b, Z], w, d, k)]; };
  const [WALL, FRONT, ROOF, WOOD, WHITE, STEEL, GLOOM] = [0, 1, 2, 3, 4, 5, 6];
  const HOUSE = (() => { // the long house with its porch; the front looks to +z
    const [L, D, H, R] = [230, 125, 160, 300], gable = (x) => [[[[x, 0, D], [0, 0]], [[x, 0, -D], [1, 0]], [[x, H, -D], [1, 1]], [[x, R, 0], [0.5, R / H]], [[x, H, D], [0, 1]]], D * 2, H, WALL], slope = (s) => quad([-L - 110, H - 22, s * (D + 24)], [L + 22, H - 22, s * (D + 24)], [L + 22, R + 8, 0], [-L - 110, R + 8, 0], L * 2 + 132, 210, ROOF);
    return solid([quad([-L, 0, D], [L, 0, D], [L, H, D], [-L, H, D], L * 2, H, FRONT), quad([L, 0, -D], [-L, 0, -D], [-L, H, -D], [L, H, -D], L * 2, H, WALL), gable(L), gable(-L), slope(1), slope(-1), ...box(-L - 92, 0, D, 14, H - 8, 14, WOOD), ...box(-L - 92, 0, -D, 14, H - 8, 14, WOOD), quad([-L - 1, 0, D - 20], [-L - 1, 0, -D + 20], [-L - 1, H - 14, -D + 20], [-L - 1, H - 14, D - 20], 200, 140, GLOOM), ...box(140, 220, -36, 44, 112, 44, WHITE)]);
  })();
  const MAST = solid([...box(0, -20, 0, 15, TOP + 40, 15, WOOD), ...box(13, TOP - 170, 0, 18, 40, 20, STEEL), ...[0, 1, 2, 3, 4].flatMap((i) => [...box(0, TOP - DROP * i - 8, 0, 66, 6, 7, WOOD), ...[-28, 28].flatMap((x) => box(x, TOP - DROP * i - 2, 0, 7, 10, 7, WHITE))])]);

  const SEE = `if (big > 0.5 && vAway < hero.z + 30.0) { vec2 q = (gl_FragCoord.xy / screen.xy * 2.0 - 1.0 - hero.xy) * vec2(screen.x / screen.y, 1.0); if (max(0.12, smoothstep(0.3, 0.6, length(q))) * smoothstep(70.0, 260.0, vAway) < hash(floor(gl_FragCoord.xy / screen.z / 2.0))) discard; } // what is large and stands before the swallow is seen through, like paper worn to dots`;
  const solidLook = flat(`attribute vec2 aUv; attribute float aKind; attribute vec4 aAt; varying vec2 vUv2; varying vec3 vWorld; varying float vKind, vAway; // aAt: x, z, size, turned
    void main() { float s = sin(aAt.w), c = cos(aAt.w); vec3 p = position * aAt.z; p = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); vWorld = p + vec3(aAt.x, height(aAt.xy) - 5.0, aAt.y); vUv2 = aUv; vKind = aKind; vAway = distance(vWorld, cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`, `
    varying vec2 vUv2; varying vec3 vWorld; varying float vKind, vAway;
    uniform float big; void main() {
      ${SEE}
      vec2 u = vUv2; float px = length(fwidth(u)) * 0.7, k = floor(vKind + 0.5); vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld))), c;
      float up = fine(vec2(u.x, u.y * 0.22), 3.0, px), wide = fine(u * vec2(0.6, 0.9) + 60.0, 15.0, px), sun = step(0.12, dot(n, SUN) + 0.16 * (wide - 0.5));
      if (k < 1.5) { // plaster, flaking towards the foot
        c = mix(${rgb('#93a6c4')}, ${rgb('#ece7dd')}, sun); c = mix(c, mix(${rgb('#7d92b5')}, ${rgb('#d3d6da')}, sun), step(0.58, wide)); float worn = 0.65 * wide + 0.35 * up; c = mix(c, mix(${rgb('#7c5a5c')}, ${rgb('#c08a62')}, sun), step(0.80 - 0.34 * smoothstep(70.0, 0.0, u.y), worn));
        c = mix(c, ${rgb('#c98b3c')}, step(u.y, 7.0 + 8.0 * up));
        if (k > 0.5) { vec2 d = abs(u - vec2(150.0, 56.0)) - vec2(27.0, 56.0), w = abs(u - vec2(300.0, 88.0)) - vec2(38.0, 32.0); if (max(d.x, d.y) < 0.0) c = mix(${rgb('#3c4560')}, ${rgb('#55607e')}, step(0.55, up)); else if (max(d.x, d.y) < 6.0) c = ${rgb('#8a5a48')};
          if (max(w.x, w.y) < 0.0) c = min(abs(u.x - 300.0), abs(u.y - 88.0)) < 2.6 ? ${rgb('#f4f1ea')} : mix(${rgb('#3a4a6c')}, ${rgb('#6f8fb4')}, step(0.60, wide)); else if (max(w.x, w.y) < 7.0) c = ${rgb('#f4f1ea')}; }
      } else if (k < 2.5) { // the red roof, seam by seam
        float streak = fine(vec2(u.x, u.y * 0.12), 5.0, px), rib = abs(fract(u.x / 36.0) - 0.5) * 36.0; c = mix(${rgb('#a92f22')}, ${rgb('#e2452f')}, step(0.02, dot(n, SUN))); c = mix(c, c * vec3(1.12, 1.35, 1.35), step(0.60, streak)); c = mix(c, c * 0.84, step(streak, 0.30)); c = mix(c, c * 0.72, step(17.0 - px, rib)); c = mix(c, ${rgb('#e8e4ea')}, step(0.70 - 0.16 * smoothstep(150.0, 210.0, u.y), 0.7 * wide + 0.3 * streak)); // some snow is left near the ridge
      } else if (k < 3.5) { c = mix(${rgb('#4f3029')}, ${rgb('#8a5a40')}, sun); c = mix(c, c * 1.28, step(0.62, up)); }
      else if (k < 4.5) c = mix(${rgb('#8fb0c4')}, ${rgb('#e6ecee')}, sun); else if (k < 5.5) c = mix(${rgb('#3d5273')}, ${rgb('#6d86a6')}, sun); else c = ${rgb('#39405c')};
      gl_FragColor = vec4(air(c, 1.0, vAway, 0.0), 1.0);
    }`, {}, { side: T.DoubleSide });

  // ---- what stands in the fields: things.js gives the shapes, this one shader prints them all
  const model = (s) => { const geo = new T.BufferGeometry(); for (const [k, v, n] of [['position', s.root, 3], ['aOff', s.off, 3], ['aOut', s.out, 3], ['aLook', s.look, 4]]) geo.setAttribute(k, new T.BufferAttribute(new Float32Array(v), n)); geo.setIndex(s.index); return geo; };
  const thingLook = (range, cloud, big = 1) => flat(`attribute vec3 aOff, aOut; attribute vec4 aAt, aLook; attribute float aBloom; varying vec3 vWorld, vOut; varying vec4 vLook; varying float vAway, vSpring; // aAt: x, z, size, turned; aLook: across, along, kind, seed; aBloom: when spring came, or how high a cloud hangs
    void main() { vec3 seat = vec3(aAt.x, ${cloud ? 'aBloom' : 'height(aAt.xy) - 5.0 * aAt.z'}, aAt.y) + modelMatrix[3].xyz; float k = aLook.z, s = sin(aAt.w), c = cos(aAt.w), far = distance(seat, cameraPosition), size = aAt.z * smoothstep(${range}.0, ${range}.0 * 0.86, far), u = clamp((time - aBloom) * 1.5 - 0.6 * aLook.w, 0.0, 1.0); vSpring = u; // it rises like a page of a pop-up book
      vec3 off = aOff; if (k > 4.5 && k < 6.5) off *= u + 0.5 * sin(u * 3.1416); else if (k < 1.5 || k == 7.0) off *= max(1.0, far / (projectionMatrix[1][1] * screen.y * max(0.2, length(aOff) * aAt.z))); // a leaf grows from its twig; a far twig stays wide enough to be seen
      vec3 p = position + off; p.xz += (k < 1.5 || (k > 4.5 && k < 7.5) ? 1.0 : 0.0) * vec2(5.0, 3.0) * p.y * p.y / (k > 6.5 ? 9000.0 : 60000.0) * sin(time * 1.3 + aAt.x * 0.011 + p.y * 0.008); p *= size; p = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s);
      vWorld = p + seat; vOut = vec3(aOut.x * c + aOut.z * s, aOut.y, aOut.z * c - aOut.x * s); vLook = aLook; vAway = distance(vWorld, cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`, `
    varying vec3 vWorld, vOut; varying vec4 vLook; varying float vAway, vSpring;
    uniform float big; void main() {
      ${SEE}
      float k = floor(vLook.z + 0.5), seed = vLook.w, px = length(fwidth(vLook.xy)) * 0.7; vec3 n = k > 2.5 && k < 3.5 ? normalize(cross(dFdx(vWorld), dFdy(vWorld))) : normalize(vOut), c;  float sun = dot(n, SUN);
      if (k < 1.5) { float up = fine(vec2(vLook.x, vLook.y * 0.2) + seed * 90.0, 3.0, px), t = sun + 0.9 * (up - 0.5); c = k < 0.5 ? (t < -0.05 ? ${rgb('#7d4340')} : t < 0.5 ? ${rgb('#ad6354')} : ${rgb('#d79a84')}) : (t < -0.05 ? ${rgb('#8d6a60')} : t < 0.45 ? ${rgb('#bb947f')} : ${rgb('#e3cdb0')}); }
      else if (k < 2.5) { float up = fine(vec2(vLook.x, vLook.y * 9.0) + seed * 70.0, 5.0, px), t = sun + 0.9 * (up - 0.5) - 0.55 * smoothstep(0.35, 0.95, vLook.y); c = t < -0.12 ? ${rgb('#a5622a')} : t < 0.3 ? ${rgb('#cf8a34')} : t < 0.72 ? ${rgb('#e6ac4b')} : ${rgb('#f3cd78')}; } // dark where the next coat lies over it
      else if (k < 3.5) { float up = fine(vec2(vLook.x, vLook.y * 0.15) + seed * 90.0, 4.0, px), t = sun + 0.8 * (up - 0.5); c = t < 0.0 ? ${rgb('#7c5046')} : t < 0.55 ? ${rgb('#b98468')} : ${rgb('#dcb596')}; }
      else if (k < 4.5) { float a = fine(vLook.xy, 14.0, px), t = sun + 0.5 * (a - 0.5); c = t < 0.0 ? ${rgb('#6f5266')} : t < 0.45 ? ${rgb('#a87c74')} : t < 0.8 ? ${rgb('#d0aa98')} : ${rgb('#ecdfd8')}; c = mix(c, ${rgb('#c98b3c')}, step(vLook.y, 2.0 + 14.0 * a)); }
      else if (k < 5.5) { float t = sun + 1.1 * (seed - 0.5); c = t < -0.35 ? ${rgb('#c26a86')} : t < 0.15 ? ${rgb('#e394a6')} : t < 0.65 ? ${rgb('#f2b5bf')} : ${rgb('#fbdcdc')}; }
      else if (k < 6.5) { float t = sun + 1.1 * (seed - 0.5); c = t < -0.35 ? ${rgb('#5f7030')} : t < 0.1 ? ${rgb('#87902f')} : t < 0.6 ? ${rgb('#aea737')} : ${rgb('#d2c44c')}; }
      else if (k > 7.5) { float a = fine(vLook.xy * vec2(0.3, 1.0), 26.0, px), b = fine(vLook.xy * vec2(0.5, 1.0) + 70.0, 90.0, px), t = sun * 0.9 + 0.5 * (a - 0.5) + 0.7 * (b - 0.5) + 0.5 * (seed - 0.5); c = t < -0.34 ? ${rgb('#a3b7d0')} : t < -0.02 ? ${rgb('#c0d2e1')} : t < 0.34 ? ${rgb('#d9e8ee')} : t < 0.72 ? ${rgb('#eaf4f5')} : ${rgb('#fbf8ef')}; }
      else { float t = seed * 0.8 + 0.45 * vLook.y; c = t < 0.35 ? ${rgb('#b5692a')} : t < 0.8 ? ${rgb('#dd9433')} : ${rgb('#f0c069')}; c = mix(c, t < 0.35 ? ${rgb('#5b7a3a')} : t < 0.8 ? ${rgb('#8ba044')} : ${rgb('#b5c15c')}, step(0.5, vSpring)); }
      gl_FragColor = vec4(${cloud ? 'c' : 'air(c, 1.0, vAway, 0.0)'}, 1.0);
    }`, { big: { value: big } }, { side: T.DoubleSide });

  const CARD = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const cards = (sheet) => flat(`attribute vec4 aAt, aBox; varying vec2 vMap; uniform vec2 uSheet; // aAt: place and size. They always face the viewer
    void main() { vec3 at = aAt.xyz, up = normalize(mix(vec3(0.0, 1.0, 0.0), vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), 0.3)), side = normalize(cross(at - cameraPosition, up)), p = at + (side * position.x * aBox.z + up * position.y * aBox.w) * aAt.w; vec2 q = vec2(0.5 + position.x, 1.0 - position.y); vMap = vec2(aBox.x + q.x * aBox.z, uSheet.y - aBox.y - q.y * aBox.w) / uSheet; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`, `
    varying vec2 vMap; uniform sampler2D uMap; void main() { vec4 c = texture2D(uMap, vMap); if (c.a < 0.04) discard; gl_FragColor = c; }`, { uMap: { value: sheet.map }, uSheet: { value: sheet.size } }, { ...PRINT, side: T.DoubleSide });

  const WIDTH = { bare: 305, twigs: 106, hay: 295, fence: 206, rock: 130 }, BLOOMS = { bare: 1, twigs: 1, grass0: 1, grass1: 1 }; // how wide a shade each throws; what spring changes
  const SPAN = 9000, FIELD = 128, NEAR = 1500, TUFTS = 15000;
  g.World = class {
    constructor(scene) {
      const pages = this.sheet = sheet(), add = (geo, mat, order = 0) => { const m = new T.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m; }; this.cells = new Map(); this.list = []; this.key = ''; this.share = 1;
      // the sky: wide strokes of a roller round the whole view
      this.sky = add(new T.SphereGeometry(5000, 32, 16), flat('varying vec3 vDir; void main() { vDir = position; gl_Position = (projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0)).xyww; }', `varying vec3 vDir; void main() {
        vec3 d = normalize(vDir); vec2 r = normalize(d.xz); float up = d.y * 900.0 + 80.0 * (noise(r * 2.2 + d.y * 15.0) - 0.5) + 30.0 * (noise(r * 6.0 + vec2(d.y * 90.0, 0.0)) - 0.5);
        vec3 c = mix(vec3(0.60, 0.82, 0.87), vec3(0.30, 0.64, 0.79), smoothstep(-10.0, 190.0, up)); c = mix(c, vec3(0.165, 0.54, 0.735), smoothstep(150.0, 460.0, up)); c = mix(c, vec3(0.11, 0.40, 0.63), smoothstep(450.0, 900.0, up)); gl_FragColor = vec4(c, 1.0); }`, {}, { side: T.BackSide, depthWrite: false }), -9);
      // mountains, cut from two sheets of paper
      this.hills = add(new T.CylinderGeometry(8600, 8600, 4600, 96, 1, true).translate(0, 1300, 0), flat('varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', `varying vec3 vP; void main() {
        vec2 r = normalize(vP.xz); float y = vP.y, a = 260.0 + 1900.0 * pow(noise(r * 3.1 + 4.0), 1.7) + 330.0 * noise(r * 13.0) + 50.0 * noise(r * 120.0), b = 190.0 + 760.0 * noise(r * 5.3 + 40.0) + 34.0 * noise(r * 150.0 + 8.0); if (y > max(a, b)) discard;
        vec3 m = y < b ? vec3(0.225, 0.335, 0.515) : vec3(0.31, 0.44, 0.62); m += 0.022 * (noise(r * 70.0 + y / 60.0) - 0.5); m = mix(m, vec3(0.72, 0.83, 0.90), 0.85 * step(b, y) * step(1250.0 + 330.0 * noise(r * 45.0) + 90.0 * noise(vec2(r.x * 160.0, y / 70.0)), y)); gl_FragColor = vec4(m, 1.0); }`, {}, { side: T.BackSide }), -8);
      // the land
      this.ground = add(new T.PlaneGeometry(SPAN * 2, SPAN * 2, FIELD, FIELD).rotateX(-PI / 2), flat('varying vec3 vP; void main() { vec4 p = modelMatrix * vec4(position, 1.0); p.y = height(p.xz); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', `varying vec3 vP;
        float cut(float k) { float w = fwidth(k) * 0.75 + 1e-4; return smoothstep(-w, w, k); }
        void main() { vec2 p = vP.xz, X = dFdx(p), Y = dFdy(p); float px = sqrt(abs(X.x * Y.y - X.y * Y.x)) + 0.01, away = distance(vP, cameraPosition); vec2 s = spring(p), k = cover(p, px, s.x); float dry = fine(p * vec2(1.0, 0.45) + 300.0, 8.0, px), broad = noise(p / 130.0 + 70.0) * 0.6 + 0.4 * fine(p + 500.0, 20.0, px);
          vec3 earth = mix(${rgb('#9f4d2a')}, ${rgb('#7f3924')}, cut(broad - 0.52)); earth = mix(earth, ${rgb('#b66034')}, cut(0.5 * broad + 0.5 * dry - 0.62)); vec3 straw = mix(${rgb('#d4872b')}, ${rgb('#e6a645')}, cut(dry - 0.54)); straw = mix(straw, ${rgb('#b5692a')}, cut(0.33 - dry)); vec3 c = mix(earth, straw, cut(k.y));
          float lush = s.y * 1.1 - 0.5 * (0.5 * broad + 0.5 * dry) - 0.08; vec3 green = mix(${rgb('#7c9140')}, ${rgb('#abb850')}, cut(dry - 0.52)); green = mix(green, ${rgb('#5b7a3a')}, cut(0.44 - broad)); c = mix(c, green, cut(lush));
          vec2 f = p / 17.0; float bud = hash(floor(f)); if (bud > 0.93 && px < 4.0 && lush > 0.14) c = mix(c, bud > 0.965 ? ${rgb('#f4b8bd')} : ${rgb('#faf0e4')}, step(length(fract(f) - 0.5), 0.27)); // the first flowers
          vec3 white = mix(${rgb('#e2f1f6')}, ${rgb('#d0d5e9')}, cut(0.6 * noise(p / 210.0 + 11.0) + 0.4 * broad - 0.52)); white = mix(white, ${rgb('#b3c3df')}, 0.8 * cut(0.016 - k.x)); c = mix(c, white, cut(k.x));
          gl_FragColor = vec4(air(c, 1.0, away, 0.7 * (noise(p / 420.0) - 0.5)), 1.0); }`), -7);
      // stubble, which frays the edges of the straw: one field that wraps round the swallow
      const r = random(4, 4), blades = [], index = [], seats = new Float32Array(TUFTS * 4); for (let b = 0; b < 6; b++) { blades.push(-1, 0, b, 1, 0, b, 0, 1, b); index.push(b * 3, b * 3 + 1, b * 3 + 2); } for (let i = 0; i < seats.length; i++) seats[i] = r();
      const tuft = new T.InstancedBufferGeometry(); tuft.setAttribute('position', new T.BufferAttribute(new Float32Array(blades), 3)); tuft.setIndex(index); tuft.setAttribute('aSeat', new T.InstancedBufferAttribute(seats, 4)); tuft.instanceCount = TUFTS; this.middle = { value: new T.Vector3() };
      this.straw = add(tuft, flat(`attribute vec4 aSeat; uniform vec3 uMiddle; varying vec3 vC; void main() { const float S = ${NEAR * 2}.0; vec2 p = aSeat.xy * S; p += S * floor((uMiddle.xz - p) / S + 0.5); float d = distance(p, uMiddle.xz); vec2 s = spring(p), k = cover(p, 0.0, s.x); float lush = smoothstep(0.3, 0.6, s.y + 0.3 * (aSeat.w - 0.5)), tall = (26.0 + 30.0 * aSeat.z) * max(smoothstep(0.005, 0.04, k.y), 0.6 * lush) * smoothstep(0.03, 0.0, k.x) * smoothstep(${NEAR}.0, ${NEAR}.0 * 0.6, d);
        if (tall < 3.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } vec4 n = fract(aSeat.wzwz * vec4(17.3, 23.9, 41.7, 61.1) + position.z * vec4(0.37, 0.61, 0.23, 0.79)); vec3 side = vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]); vec2 q = p + (n.xy - 0.5) * 46.0; float up = position.y * tall * (0.6 + 0.6 * n.z);
        vec3 at = vec3(q.x, height(q) + up - 1.0, q.y) + side * (position.x * (1.7 + d / 620.0) + position.y * ((n.w - 0.5) * 20.0 + 3.0 * sin(time * 2.0 + p.x * 0.02))); vC = n.x < 0.34 ? ${rgb('#b5692a')} : n.x < 0.7 ? ${rgb('#dd9433')} : ${rgb('#edb658')}; vC = mix(vC, n.x < 0.34 ? ${rgb('#5b7a3a')} : n.x < 0.7 ? ${rgb('#8ba044')} : ${rgb('#b5c15c')}, step(n.y, lush)); vC = air(vC, 1.0, distance(at, cameraPosition), 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0); }`, 'varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.0); }', { uMiddle: this.middle }, { side: T.DoubleSide }));
      // what stands about, its shade in dry strokes, and the clouds
      this.houses = add(many(HOUSE, 40), solidLook); this.masts = add(many(MAST, 24), solidLook);
      this.shades = add(many(new T.PlaneGeometry(1, 1, 5, 3).rotateX(-PI / 2), 1600), flat('attribute vec4 aAt; varying vec2 vQ; varying vec2 vP; void main() { vec2 p = aAt.xy + position.xz * aAt.zw; vQ = position.xz * 2.0; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p.x, height(p) + 1.5, p.y, 1.0); }', `varying vec2 vQ, vP; void main() { float d = length(vQ) + 0.5 * (noise(vP / vec2(34.0, 6.0)) - 0.5); if (d > 0.82) discard; gl_FragColor = vec4(${rgb('#3b2440')} * 0.34, 0.34); }`, {}, { ...PRINT, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), -3);
      const board = (n) => { const geo = many(CARD, n); geo.setAttribute('aBox', new T.InstancedBufferAttribute(new Float32Array(n * 4), 4)); return geo; };
      const look = thingLook(5200), shortLook = thingLook(2650, false, 0), low = thingLook(5200, false, 0); this.things = [[Things.MODELS, 0], [Things.FAR, 1]].flatMap(([all, far]) => Object.entries(all).flatMap(([art, shapes]) => shapes.map((s, i) => { const n = 400, geo = many(model(s), n); geo.setAttribute('aBloom', new T.InstancedBufferAttribute(new Float32Array(n), 1)); return { art, i, far, of: shapes.length, mesh: add(geo, art[0] === 'g' ? shortLook : art === 'fence' || art === 'rock' ? low : look) }; })));
      const heap = (range, n) => { const mat = thingLook(range, true); return Things.CLOUDS.map((q) => { const geo = many(model(q), n); geo.setAttribute('aBloom', new T.InstancedBufferAttribute(new Float32Array(n), 1)); return add(geo, mat); }); };
      this.clouds = heap(7200, 30); this.heaps = heap(20000, 13); const q = random(8, 8); // the great clouds behind the mountains go with you
      this.hang(this.heaps, Array.from({ length: 13 }, (_, i) => { const a = (i + 0.7 * q()) / 13 * TAU; return { art: floor(q() * 3), x: sin(a) * 10300, y: 150 + q() * 500, z: cos(a) * 10300, size: 3 + q() * 3, yaw: a }; }));
      // the wires: five, each on its own arm, never thinner than can be seen
      const line = [], join = []; for (let w = 0; w < 5; w++) for (let i = 0; i <= 14; i++) { const k = line.length / 3; line.push(i / 14, w, -1, i / 14, w, 1); if (i < 14) join.push(k, k + 1, k + 3, k, k + 3, k + 2); } const span = new T.BufferGeometry(); span.setAttribute('position', new T.BufferAttribute(new Float32Array(line), 3)); span.setIndex(join);
      this.wires = add(many(span, 24), flat(`attribute vec4 aAt; uniform vec4 uPluck[5]; varying float vAway; float shake(float t, float w) { vec4 q = uPluck[int(w + 0.5)]; float age = time - q.z; return abs(q.x - aAt.y) > 1.0 || age > 2.5 ? 0.0 : q.w * exp(-2.4 * age) * sin(age * 34.0) * (t < q.y ? t / q.y : (1.0 - t) / (1.0 - q.y)); } vec3 on(float t, float w) { vec2 a = vec2(${ROW}.0, aAt.y), b = a + vec2(0.0, ${POLE}.0); return vec3(a.x + (mod(w, 2.0) < 0.5 ? 28.0 : -28.0), mix(height(a), height(b), t) + ${TOP + 3}.0 - w * ${DROP}.0 - ${SAG}.0 * t * (1.0 - t) + shake(t, w), mix(a.y, b.y, t)); }
        void main() { vec4 a = projectionMatrix * viewMatrix * vec4(on(position.x, position.y), 1.0), b = projectionMatrix * viewMatrix * vec4(on(position.x + 0.01, position.y), 1.0); vAway = a.w; vec2 d = (b.xy / b.w - a.xy / a.w) * screen.xy; d = normalize(d + 1e-5); float w = max(0.8 * screen.z, 1.5 * projectionMatrix[1][1] * screen.y * 0.5 / max(a.w, 260.0)); a.xy += vec2(-d.y, d.x) * position.z * w * 2.0 / screen.xy * a.w; gl_Position = a; }`, `varying float vAway; void main() { gl_FragColor = vec4(air(${rgb('#33263a')}, 1.0, vAway, 0.0), 1.0); }`, { uPluck: this.plucks = { value: Array.from({ length: 5 }, () => new T.Vector4(1e9, 0.5, -99, 0)) } }/* for each wire: its span, where, when, how hard */, { side: T.DoubleSide }));
      this.notes = add(board(12), cards(pages), 3); this.sung = [];
      // a few last flakes
      const flakes = many(new T.PlaneGeometry(1, 1), 130), f = flakes.attributes.aAt; for (let i = 0; i < f.array.length; i++) f.array[i] = r(); flakes.instanceCount = 130;
      this.flakes = add(flakes, flat(`attribute vec4 aAt; varying vec2 vQ; void main() { vQ = position.xy * 2.0; vec3 p = aAt.xyz * 1400.0 + vec3(30.0 * sin(time + aAt.w * 9.0), -46.0 * time * (0.7 + aAt.w), 20.0 * time); p = mod(p - cameraPosition, 1400.0) - 700.0; vec4 v = viewMatrix * vec4(p + cameraPosition, 1.0); v.xy += position.xy * (4.0 + 4.0 * aAt.w) * step(90.0, -v.z); gl_Position = projectionMatrix * v; }`, `varying vec2 vQ; void main() { if (dot(vQ, vQ) > 0.9) discard; gl_FragColor = vec4(${rgb('#eef7fa')}, 1.0); }`));
      // the paper over it all: grain and weave, darker towards the corners
      this.paper = add(new T.PlaneGeometry(2, 2), flat('varying vec2 vAt; void main() { vAt = position.xy * 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }', `varying vec2 vAt; void main() { vec2 q = floor(gl_FragCoord.xy / screen.z); float k = hash(q + 3.0) * 0.55 + hash(floor(q / 2.0) + 71.0) * 0.45, weave = 0.5 + 0.25 * (noise(vec2(q.x / 2.0, q.y / 46.0)) + noise(vec2(q.x / 46.0, q.y / 2.0))); gl_FragColor = vec4(vec3((1.0 - 0.13 * k) * (0.955 + 0.06 * weave) * (1.035 - 0.16 * dot(vAt, vAt))), 1.0); }`, {}, { transparent: true, blending: T.MultiplyBlending, premultipliedAlpha: true, depthTest: false, depthWrite: false }), 99);
    }
    pluck({ w, span, u }, hard) { this.plucks.value[w].set(span * POLE, max(0.02, Math.min(0.98, u)), shared.time.value, 15 * hard); const [x, y, z] = Land.wire(w, span, u); this.sung.push({ art: `note${w % 2}`, x, y: y + 14, z, t: shared.time.value, way: sin(w * 2 + z), yaw: 0 }); if (this.sung.length > 12) this.sung.shift(); }
    fill(mesh, list) { // one card for each { art, x, y, z, size, yaw }
      const { aAt, aBox } = mesh.geometry.attributes, n = Math.min(list.length, aAt.count); for (let i = 0; i < n; i++) { const o = list[i]; aAt.setXYZW(i, o.x, o.y, o.z, o.size); aBox.setXYZW(i, ...this.sheet.at[o.art]); } mesh.geometry.instanceCount = n; for (const a of [aAt, aBox]) a.needsUpdate = true;
    }
    hang(meshes, list) { meshes.forEach((m, i) => { const l = list.filter((o) => o.art === i), y = m.geometry.attributes.aBloom; this.put(m, l.map((o) => [o.x, o.z, o.size, o.yaw])); l.slice(0, y.count).forEach((o, k) => y.setX(k, o.y)); y.needsUpdate = true; }); } // clouds: each of its shape, at its height
    stand() { // every thing in the list, each with its own shape; trees further off than 2000 have a lighter one
      const { x, z } = this.middle.value;
      for (const { art, i, of, far, mesh } of this.things) { const l = this.list.filter((o) => o.art === art && floor(o.yaw * 50) % of === i && (!Things.FAR[art] || +(hypot(o.x - x, o.z - z) > 2000) === far)), b = mesh.geometry.attributes.aBloom; this.put(mesh, l.map((o) => [o.x, o.z, o.size, -o.yaw])); l.slice(0, b.count).forEach((o, k) => b.setX(k, o.bloom ?? 1e9)); b.needsUpdate = true; }
    }
    around(x, z) { // what can be seen from here; only when another cell is entered
      const I = floor(x / CELL), J = floor(z / CELL), key = `${I},${J}`; if (key === this.key) return; this.key = key; const R = 6, W = 9, things = [], houses = [], clouds = [], shades = [];
      for (let j = J - R; j <= J + R; j++) for (let i = I - R; i <= I + R; i++) { const k = `${i},${j}`; let c = this.cells.get(k); if (!c) { this.cells.set(k, c = plan(i, j)); } if (c.house) houses.push(c.house); if (hypot(i - I, j - J) < R + 0.5) things.push(...(hypot(i - I, j - J) < 3.5 ? c.things : c.things.filter((o) => !o.art.startsWith('grass')))); }
      if (this.cells.size > 900) this.cells.clear(); // shortcut: forgets all at once, the next cells are planned again in a few ms
      for (let j = floor((J - W) / 3); j <= (J + W) / 3; j++) for (let i = floor((I - W) / 3); i <= (I + W) / 3; i++) { const r = random(i, j + 5000); if (r() < 0.6) clouds.push({ art: floor(r() * 3), x: (i + r()) * CELL * 3, y: 640 + r() * 620, z: (j + r()) * CELL * 3, size: 0.9 + r() * 1.1, yaw: r() * 3 }); }
      for (const o of things) { const w = WIDTH[o.art] * o.size; if (w) shades.push([o.x - w * 0.16, o.z - w * 0.1, w * (o.art === 'twigs' ? 1.5 : 1.15), w * 0.5]); } for (const h of houses) shades.push([h.x - 60, h.z - 40, 860 * h.size, 560 * h.size]);
      this.list = things; this.hang(this.clouds, clouds); this.put(this.houses, houses.map((h) => [h.x, h.z, h.size, h.yaw])); this.shadeCount = shades.length + 1; this.put(this.shades, [[0, 0, 0, 0], ...shades]);
      const k0 = floor(z / POLE), row = Array.from({ length: 19 }, (_, i) => [ROW, (k0 - 9 + i) * POLE, 1, 0]); this.put(this.masts, row); this.put(this.wires, row); this.stand();
    }
    put(mesh, rows) { const a = mesh.geometry.attributes.aAt, n = Math.min(rows.length, a.count); for (let i = 0; i < n; i++) a.setXYZW(i, ...rows[i]); a.needsUpdate = true; mesh.geometry.instanceCount = n; }
    quality(share) { this.straw.geometry.instanceCount = floor(TUFTS * share); }
    update(time, eye, bird, frame, camera) {
      const q = this.seen ??= new T.Vector3(); q.set(bird.x, bird.y, bird.z); const off = q.distanceTo(eye); q.project(camera); shared.hero.value.set(q.x, q.y, off);
      shared.time.value = time; this.middle.value.set(eye.x, 0, eye.z); this.around(eye.x, eye.z); const dt = Math.min(0.1, max(0, time - (this.then ?? time))); this.then = time; SPRING.centre(bird.x, bird.z); const low = bird.y - height(bird.x, bird.z); if (low < 170) SPRING.melt(bird.x + sin(bird.yaw) * 90, bird.z + cos(bird.yaw) * 90, (205 - low * 0.4) * (1 + 0.28 * sin(time * 2.3) + 0.14 * sin(time * 5.1)), Math.min(1, (170 - low) / 60)); /* a little ahead of it, where it can be seen */ if (dt) SPRING.grow(dt); if (SPRING.changed) { SPRING.changed = false; map.needsUpdate = true; shared.plot.value.x = (SPRING.cx + 0.5) * SPRING.SIDE; shared.plot.value.y = (SPRING.cz + 0.5) * SPRING.SIDE; }
      if (frame % 4 === 0) { let woke = false; for (const o of this.list) if (!o.bloom && BLOOMS[o.art] && (o.art[0] === 'g' ? [0] : [0, -130, 130]).some((d) => SPRING.green(o.x + d, o.z) > 0.4 || SPRING.green(o.x, o.z + d) > 0.4)) { o.bloom = time + 1e-6; woke = true; } if (woke || frame % 60 === 0) this.stand(); }
      this.sung = this.sung.filter((n) => time - n.t < 1.6 && time >= n.t); this.fill(this.notes, this.sung.map((n) => { const a = time - n.t; return { ...n, x: n.x + 14 * sin(a * 4 + n.way * 3), y: n.y + 75 * a, size: 0.95 * Math.min(1, a * 9, (1.6 - a) * 3) }; })); for (const m of this.heaps) m.position.set(eye.x, 0, eye.z); this.hills.position.set(eye.x, 0, eye.z); const s = SPAN * 2 / FIELD; this.ground.position.set(floor(eye.x / s) * s, 0, floor(eye.z / s) * s);
      const up = bird.y - height(bird.x, bird.z), w = max(0, 105 - up * 0.07); this.shades.geometry.attributes.aAt.setXYZW(0, bird.x, bird.z, w, w * 0.6); this.shades.geometry.attributes.aAt.needsUpdate = true;
    }
  }; World.looks = shared; World.spring = SPRING; World.print = flat; World.rgb = rgb;
})(window);
