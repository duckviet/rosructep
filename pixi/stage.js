/* What every Play view here is built on: the start of PixiJS, the pieces all shaders share, the camera, and Stage.Play, the class each scene extends. How things look belongs in looks.js; what is where, and what happens, in the scene's own file.
   A scene: const { app } = await Stage.open({...}); window.Scene = class extends Stage.Play {...}; Stage.start(). */
const Stage = (() => {
  'use strict';
  const P = PIXI, { min, max, hypot, abs, exp } = Math, $ = (id) => document.getElementById(id), me = PETS[petName], SAVED = `cursor-${me.name}`;
  const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mod = (a, n) => ((a % n) + n) % n, ease = (rate, dt) => 1 - exp(-rate * dt), sharp = () => min(devicePixelRatio || 1, 2);
  const cam = { x: 0, y: 0 }, v = [0, 0]; // the corner of the view in the world, and how fast it goes. There is one scene to a page
  let app, page = null, pass = null; const own = {};

  // ---- shaders. uView: corner and size of the view. hash: there and back, as a jump from 1 to 0 would let a rounding error show as a hard edge
  const HEAD = '#version 300 es\nprecision highp float;\n', COMMON = `uniform vec4 uView; uniform float uTime;
    float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return abs(fract((p.x + p.y) * p.x * 7.13) * 2.0 - 1.0); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }`;
  const PLACE = 'uniform mat3 uProjectionMatrix, uWorldTransformMatrix, uTransformMatrix; vec4 place(vec2 p) { return vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(p, 1.0)).xy, 0.0, 1.0); }';
  const f1 = (n) => (Number.isInteger(n) ? n + '.0' : String(n)), at2 = (o) => `vec2(${f1(o.x)}, ${f1(o.y)})`; // numbers as GLSL wants them
  const vec4 = (n = 1) => ({ value: new Float32Array(4 * n), type: 'vec4<f32>', ...(n > 1 && { size: n }) }), f32 = () => ({ value: 0, type: 'f32' });
  const program = (vertex, fragment) => P.GlProgram.from({ vertex: HEAD + vertex, fragment: HEAD + fragment });
  const quad = new P.Geometry({ attributes: { aAt: { buffer: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), format: 'float32x2' } }, indexBuffer: new Uint32Array([0, 1, 2, 0, 2, 3]) });
  // numbers for a shader to look up
  const map = (resource, width, height, format, scaleMode = 'linear', addressMode = 'repeat') => new P.BufferImageSource({ resource, width, height, format, addressMode, scaleMode, alphaMode: 'no-premultiply-alpha' });
  // an area painted by `body`, which sets color; p is the place in the world, vAt the place in the area, 0 to 1. It fills the view, or the rectangle `spot`: [x, y, w, h]. more: its own uniforms and functions
  function area({ body, blend, more = '', shared, textures = {}, spot }) {
    const size = spot ? `vec2(${f1(spot[2])}, ${f1(spot[3])})` : 'uView.zw', from = spot ? `vec2(${f1(spot[0])}, ${f1(spot[1])})` : 'uView.xy';
    const m = new P.Mesh({ geometry: quad, shader: new P.Shader({ glProgram: program(`in vec2 aAt; out vec2 vAt; uniform vec4 uView; ${PLACE} void main() { vAt = aAt; gl_Position = place(aAt * ${size}); }`,
      `in vec2 vAt; out vec4 color; ${Object.keys(textures).map((k) => `uniform sampler2D ${k};`).join(' ')} ${COMMON} ${more}\n void main() { vec2 p = ${from} + vAt * ${size}; ${body} }`), resources: { shared, ...textures } }) });
    if (blend) m.blendMode = blend; if (spot) m.position.set(spot[0], spot[1]); return m;
  }

  async function open({ background, antialias = true, art }) { // art: a sheet of pictures, as [its file, () => what that file defines]
    app = new P.Application();
    try { await app.init({ width: innerWidth, height: innerHeight, resolution: sharp(), autoDensity: true, antialias, preference: 'webgl', autoStart: false, background }); if (app.renderer.type !== P.RendererType.WEBGL) throw 0; } catch { location.replace('../plain.html' + location.search); return new Promise(() => {}); } // no WebGL: the canvas version, and this scene never goes on
    app.canvas.id = 'stage'; $('scene').append(app.canvas);
    if (me.look) { // painted as ever on a page of its own, then drawn over
      page = P.RenderTexture.create({ width: innerWidth, height: innerHeight, resolution: sharp(), antialias }); own.shared = new P.UniformGroup({ uView: vec4(), uTime: f32() });
      pass = area({ ...Looks.passes[me.look], shared: own.shared, textures: { uPage: page.source } });
    }
    if (!art) return { app }; const sheet = new Image();
    await new Promise((done, fail) => { const s = document.createElement('script'); s.src = art[0]; s.onload = done; s.onerror = fail; document.head.append(s); }); const { src, box } = art[1](); sheet.src = src; await sheet.decode(); return { app, art: sheet, box };
  }

  // pictures drawn on canvases, as textures: tex(canvas); q = { t, w, h, foot } is one with a size, foot being how far down it touches the ground
  function pictures() {
    const known = new Map(), tex = (cv) => { if (!known.has(cv)) known.set(cv, P.Texture.from(cv)); return known.get(cv); };
    const put = (q, k = 1, more = {}) => { const o = new P.Sprite({ texture: q.t, anchor: { x: 0.5, y: q.foot / q.h }, width: q.w * k, height: q.h * k, ...more }); o.sx = o.scale.x; o.sy = o.scale.y; return o; };
    return { tex, put, mid: (q, k = 1, more = {}) => put({ ...q, foot: q.h / 2 }, k, more), send: () => { for (const t of known.values()) app.renderer.texture.initSource(t.source); } }; // send: to the graphics card now, not in the middle of a run
  }

  const say = (id, text) => { const e = $(id); if (e.textContent !== text) e.textContent = text; return e; };
  class Play {
    constructor() { Object.assign(this, { t: 0, times: [], since: 0, last: 0, coarse: 0, shown: '', open: false, dark: 0 }); } // coarse: 0 to 2, how much is given up for speed. dark: the night, for a look that needs to know
    get cam() { return cam; }
    get roams() { return true; }
    get area() { return { top: 90, bottom: this.h - 130 }; } // where the animal may go
    resize() { const k = this.coarse ? 1 : sharp(); this.w = innerWidth; this.h = innerHeight; app.renderer.resize(this.w, this.h, k); if (page) page.resize(this.w, this.h, k); this.shown = ''; }
    steer(dt, x, y, on, sx = 640, sy = 520) { // the camera is drawn to the edge the pointer is near
      const pull = (p, lo, hi) => { const u = clamp((p - lo) / (hi - lo)) * 2 - 1, k = clamp((abs(u) - 0.42) / 0.5); return Math.sign(u) * k * k * (3 - 2 * k); }, k = ease(on ? 5 : 9, dt), go = on ? [pull(x, 0, this.w) * sx, pull(y, 60, this.h - 130) * sy] : [0, 0];
      v[0] += (go[0] - v[0]) * k; v[1] += (go[1] - v[1]) * k; if (hypot(...v) < 2) v[0] = v[1] = 0;
    }
    // ---- the quest: what was done before, what there is to do now, the way there
    recall(q) { try { q.restore(JSON.parse(localStorage.getItem(SAVED)) || []); } catch {} this.saved = q.count; $('goal').hidden = false; } // storage may be shut, or hold something else
    report(q) {
      say('goal', q.says).classList.toggle('seen', !q.says); const to = q.guide(cam, this.w, this.h), e = $('guide'); e.hidden = !to;
      if (to) { say('guide-text', to.text); e.style.transform = `translate(${to.x}px, ${to.y}px) translate(-50%, -50%)`; e.lastElementChild.hidden = to.angle === null; e.lastElementChild.style.rotate = `${to.angle}rad`; }
      if (q.count !== this.saved) { this.saved = q.count; try { if (q.count < q.total) localStorage.setItem(SAVED, JSON.stringify(q.save ? q.save() : q.names)); else localStorage.removeItem(SAVED); } catch {} }
    }
    // ---- sound, for a scene that has some
    sound() { if (this.audio || this.hush) return; try { this.audio = new AudioContext(); } catch { this.hush = true; } }
    soundButton() {
      const b = document.createElement('button'); b.id = 'sound'; b.type = 'button'; const say = () => { b.textContent = this.hush ? '♪ off' : '♪'; b.setAttribute('aria-label', this.hush ? 'Turn sound on' : 'Turn sound off'); }; try { this.hush = localStorage.getItem('cursor-quiet') === '1'; } catch {} b.onclick = () => { this.hush = !this.hush; try { localStorage.setItem('cursor-quiet', this.hush ? '1' : '0'); } catch {} this.sound(); say(); }; say(); document.querySelector('header nav').before(b); addEventListener('pointerdown', () => this.sound()); // browsers allow sound only after a first press
    }
    // ---- the end of every frame
    show() {
      if (!pass) app.render(); else { const u = own.shared.uniforms; u.uView.set([cam.x, cam.y, this.w, this.h]); own.shared.update(); app.renderer.render({ container: app.stage, target: page, clear: true }); app.renderer.render({ container: pass }); }
      this.watch();
    }
    get ready() { return this.t >= 4; } // may be seen
    watch() { // too slow, by the middle one of many frames: less sharp
      const now = performance.now(), real = (now - (this.last || now)) / 1000; this.last = now; this.t++; if (!this.open && this.ready) { this.open = true; $('cover').classList.add('gone'); } if (this.t < 5) return; this.times.push(real); this.since += real; if (this.since < 2 || this.times.length < 3) return;
      const mid = this.times.sort((a, b) => a - b)[this.times.length >> 1]; $('fps').textContent = `${Math.round(1 / mid)} fps`; this.times = []; this.since = 0; if (mid > 1 / 42 && this.coarse < 2) { this.coarse++; this.resize(); }
    }
  }
  function start() { // the scene is there: ../main.js runs the page
    document.addEventListener('visibilitychange', () => { if (typeof scene !== 'undefined') Object.assign(scene, { t: 0, times: [], since: 0, last: 0 }); });
    const main = document.createElement('script'); main.src = '../main.js'; document.body.append(main);
  }
  return { open, start, Play, area, pictures, map, program, quad, cam, v, vec4, f32, f1, at2, HEAD, COMMON, PLACE, clamp, mod, ease, sharp };
})();
