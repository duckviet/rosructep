/* The gibbon's Play view: a forest of cut paper, lit from behind. The plants are grey on their sheet and get the colours of the hour, from plum before the song to green at sunrise; far is pale, near is dark. Every voice found brings some of the colour back, and one more part to the music.
   How it swings is in swing.js, the rules in song.js.
   Back to front: light and mist, three rows of forest that lag behind the camera, shafts of light, trunks and vines, paper, the gibbon, leaves close to the eye. Every row throws a soft shadow on the one behind it. */
(async () => {
  'use strict';
  const { min, max, abs, hypot, floor, sin, cos, atan2, PI, random: chance } = Math, TAU = PI * 2, P = PIXI, { cam, clamp, mod, ease, area, vec4, f32 } = Stage, { EDGE, TOP } = Jungle;
  const { app, art, box } = await Stage.open({ background: '#6b3f6e', art: ['jungle-art.js', () => JungleArt] }), plants = JungleArt.plants;
  const rgb = (h) => [16, 8, 0].map((s) => ((h >> s) & 255) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), num = (c) => c.reduce((n, v) => n * 256 + Math.round(clamp(v) * 255), 0);
  const HOURS = [[0xd79ab4, 0x6b3f6e, 0x2a1633, 0xffb38f], [0xf2a588, 0x2f8077, 0x16343b, 0xffc07a], [0xffe08a, 0x5db56a, 0x14513f, 0xfff0b0]].map((h) => h.map(rgb)); // far, middle, near, light
  const SPARE = 256, GROUND = 170; // how far below the ground line the view may go

  // ---- the sheet in several strengths: the farther, the flatter; and its shadow
  const cut = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); paint(x); return c; }, W = art.naturalWidth, plain = cut(W, plants, (x) => x.drawImage(art, 0, 0)).getContext('2d').getImageData(0, 0, W, plants).data;
  const strength = (k) => P.Texture.from(cut(W, plants, (x) => { const d = new ImageData(new Uint8ClampedArray(plain), W, plants), a = d.data; for (let i = 0; i < a.length; i += 4) if (a[i + 3]) a[i] = a[i + 1] = a[i + 2] = 255 * (1 - k) + k * min(255, a[i] * 1.45); x.putImageData(d, 0, 0); }));
  const shade = P.Texture.from(cut(W / 2, plants / 2, (x) => { x.filter = 'blur(4px) brightness(0)'; x.drawImage(art, 0, 0, W, plants, 0, 0, W / 2, plants / 2); })), colour = P.Texture.from(art); colour.source.autoGenerateMipmaps = true; // small things from large pictures
  const part = (t, [x, y, w, h], k = 1) => new P.Texture({ source: t.source, frame: new P.Rectangle(x * k, y * k, w * k, h * k) }), SHADE = {}; for (const k in box) if (box[k][1] < plants) SHADE[k] = part(shade, box[k], 0.5);
  const [tx, ty, tw] = box.trunk; box.foot = [tx, ty + 186, tw, box.trunk[3] - 186]; box.shaft = [tx + 119, ty + 146, 98, 40]; SHADE.foot = part(shade, box.foot, 0.5); SHADE.shaft = part(shade, box.shaft, 0.5);

  // ---- a row of forest. lag: how much of the camera's way it goes; base: how high its ground lies
  let seed = 11; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, pick = (...a) => a[floor(r() * a.length)];
  class Row {
    constructor(lag, base, strong, colour, fine) { const t = strength(strong), T = {}; for (const k in SHADE) T[k] = part(t, box[k]); Object.assign(this, { lag, base, T, colour, fine, all: new P.Container(), under: new P.Container({ alpha: 0.34 }), over: new P.Container(), list: [] }); this.all.addChild(this.under, this.over); }
    put(k, x, y, s, { flip = 1, ax = 0.5, ay = 1, turn = 0, up = 1, cast = true } = {}) {
      const [, , w, h] = box[k], one = (t, to, dx, dy) => { const o = new P.Sprite({ texture: t, anchor: { x: ax, y: ay }, x: x + dx, y: y + dy, rotation: turn }); o.setSize(w * s, h * s); o.scale.x *= flip; o.scale.y *= up; return to.addChild(o); };
      const o = one(this.T[k], this.over, 0, 0), c = cast ? one(SHADE[k], this.under, 9, 11) : null, R = hypot(w, h) * s; this.list.push({ o, c, x, y, R, turn, swing: 0, v: 0, soft: k === 'branch' || k === 'leaf' }); return this.list.at(-1);
    }
    tree(x, s, top) { // the painted foot, and above it one piece of the stem again and again, every second one upside down so that the seams meet
      const h = 40 * s, y0 = -281 * s + 18; for (let i = 0; y0 - i * h > top; i++) this.put('shaft', x + (119 + 49 - tw / 2) * s, y0 - (i + (i % 2 ? 0 : 1)) * h, s, { ay: 0, up: i % 2 ? -1 : 1 }); this.put('foot', x, 18, s);
    }
    // a row that does not move by itself is drawn once, on a sheet larger than the view by SPARE all round, which then only slides: hundreds of see-through pieces are too much for every frame
    slide(w, h, may) { // may: there is time to draw it again for a new colour
      const [x, y] = [w / 2 - (cam.x + w / 2) * this.lag, h - GROUND - (cam.y + h - GROUND) * this.lag + this.base], [W, H] = [w + 2 * SPARE, h + 2 * SPARE], b = this.pic ||= new P.Sprite(P.RenderTexture.create({ width: W, height: H, antialias: false, resolution: this.fine ? Stage.sharp() : 1 })), t = b.texture;
      const size = t.width !== W || t.height !== H, far = !this.from || abs(x - this.from[0]) > SPARE || abs(y - this.from[1]) > SPARE, again = size || far || (this.stale && may); if (size) t.resize(W, H);
      if (again) { this.from = [x, y]; this.stale = false; this.all.position.set(x + SPARE, y + SPARE); this.cull(W, H); app.renderer.render({ container: this.all, target: t, clear: true, clearColor: [0, 0, 0, 0] }); }
      b.position.set(x - this.from[0] - SPARE, y - this.from[1] - SPARE);
    }
    crown(x, y, s) { for (const [dx, dy, k] of [[-120, 30, 1], [120, 26, 0.95], [0, -40, 1.15]]) { this.put('bush', x + dx * s, y + (dy + 100) * s, s * k, { flip: pick(-1, 1) }); this.put('bush', x + dx * s * 0.8, y + (dy + 92) * s, s * k * 0.72, { flip: pick(-1, 1), up: -1, cast: false }); } } // and one upside down, or the crown would end in a straight line
    see(w, h) { this.all.position.set(w / 2 - (cam.x + w / 2) * this.lag, h - GROUND - (cam.y + h - GROUND) * this.lag + this.base); this.cull(w, h); }
    cull(w, h) { const x = -this.all.x, y = -this.all.y; for (const q of this.list) { const on = q.x + q.R > x && q.x - q.R < x + w && q.y + q.R > y && q.y - q.R < y + h; q.o.visible = on; if (q.c) q.c.visible = on; } }
  }
  const { trunks, vines, places: AT, rope } = Jungle.grove();
  const far = new Row(0.22, -150, 0.12, (f, m) => mix(f, m, 0.3)), mid = new Row(0.42, -95, 0.25, (f, m) => mix(f, m, 0.68)), near = new Row(0.68, -45, 0.4, (f, m, n) => mix(m, n, 0.12)), wall = new Row(1, 0, 0.62, (f, m, n) => mix(m, n, 0.2), true), here = new Row(1, 0, 0.62, (f, m, n) => mix(m, n, 0.42)), front = new Row(1.25, 60, 0.5, (f, m, n) => n);
  const PLAIN = [AT.elephant.x, AT.bamboo.x, AT.bell.x, AT.falls.x]; // where something stands on the ground, and wants to be seen
  for (const [row, gap, s, dense] of [[far, 300, 0.6, 0.6], [mid, 380, 0.85, 0.7], [near, 520, 1.05, 0.75]]) {
    const wide = EDGE * row.lag + 1100, high = TOP * row.lag;
    for (let x = -wide; x < wide; x += gap * (0.7 + 0.6 * r())) {
      const end = high + 330 * r(); row.tree(x, s * (0.75 + 0.3 * r()), end); row.crown(x, end, s); for (let y = -330 * s; y > end + 80; y -= (250 + 260 * r()) * s) if (r() < dense) { const flip = pick(-1, 1); row.put('branch', x + flip * 20 * s, y, s * (0.8 + 0.5 * r()), { flip, ax: 0.04, ay: 0.12 }); }
    }
    for (let x = -wide; x < wide; x += gap * 0.42) row.put(pick('bush', 'fern', 'banana', 'palm', 'bush'), x + 60 * r(), 30, s * (0.85 + 0.5 * r()), { flip: pick(-1, 1) });
  }
  for (const [i, t] of trunks.entries()) {
    const from = wall.list.length, end = t.high ? TOP - 330 : TOP + 40 - 90 * r(); wall.tree(t.x, t.k, end); for (const q of wall.list.slice(from)) q.o.tint = 0xa6a6a6; wall.crown(t.x, end, t.k * (t.high ? 0.5 : 1.15));
    for (let y = -300; y > end + 120; y -= 95 + 95 * r()) { // ferns, small bushes and big leaves have settled on the stem
      if (hypot(t.x - AT.cicada.x, y - AT.cicada.y) < 170) continue; const side = pick(-1, 1), kind = pick('fern', 'fern', 'leaf', 'bush', 'banana'), x = t.x + side * (34 + 22 * r()) * t.k;
      if (kind === 'leaf') for (const a of [0.2, 0.75, 1.3]) wall.put('leaf', x, y, 0.26 + 0.1 * r(), { flip: side, ax: 0.08, ay: 0.98, turn: side * (a - 0.35) }); else wall.put(kind, x, y + 30, (kind === 'bush' ? 0.3 : 0.3) + 0.14 * r(), { flip: side, ay: 0.8, turn: side * (0.25 + 0.35 * r()) });
    }
    if (t.high) for (const flip of [-1, 1]) here.put('branch', t.x + flip * 30, end + 60 + 40 * r(), 0.55, { flip, ax: 0.04, ay: 0.12 }); for (let y = -430; y > TOP + 300; y -= 250 + 190 * r()) { const flip = i === 0 ? 1 : i === 12 ? -1 : pick(-1, 1); here.put('branch', t.x + flip * 34 * t.k, y, 0.62 + 0.25 * r(), { flip, ax: 0.04, ay: 0.12 }); }
    for (const d of [-190, 170]) if (!PLAIN.some((x) => abs(t.x + d - x) < 190)) wall.put(pick('fern', 'banana', 'bush', 'palm'), t.x + d + 40 * r(), 34, 0.7 + 0.35 * r(), { flip: pick(-1, 1) });
  }
  wall.over.addChild(new P.Graphics().rect(-EDGE - 1500, 60, 2 * EDGE + 3000, 400).fill(0x6a6a6a)); // earth, under the bushes
  for (let x = -EDGE - 700; x < EDGE + 700; x += 210) wall.put('bush', x + 60 * r(), 120 + 40 * r(), 0.9 + 0.3 * r(), { flip: pick(-1, 1) });
  for (let x = -EDGE * 1.25 - 900; x < EDGE * 1.25 + 900; x += 430) if (!PLAIN.some((X) => abs(x / 1.25 + 50 - X) < 420)) front.put(pick('banana', 'fern', 'leaf'), x + 120 * r(), 190, 1.25 + 0.4 * r(), { flip: pick(-1, 1), cast: false });

  // ---- things that have a colour of their own
  const own = new P.Container(), pic = (k, size, x, y, { ax = 0.5, ay = 0.5, flip = 1, to = own, ...more } = {}) => { const o = new P.Sprite({ texture: part(colour, box[k]), anchor: { x: ax, y: ay }, x, y }); o.setSize(box[k][2] * size, box[k][3] * size); o.scale.x *= flip; o.size = [o.scale.x, o.scale.y]; Object.assign(o, more); return to.addChild(o); }, grow = (o, x, y = x) => o.scale.set(o.size[0] * x, o.size[1] * y);
  const flowers = trunks.flatMap((t, i) => [0, 1, 2, 3, 4, 5].map((k) => { const y = -430 - 330 * k - 110 * (i % 3), o = pic('orchid', 0.2 + 0.06 * r(), t.x + (k % 2 ? 24 : -24), y, { ax: 0.45, ay: 0.9, flip: k % 2 ? -1 : 1 }); o.at = (i * 5 + k * 3) % 9; o.up = 0; return o; })).filter((o) => hypot(o.x - AT.cicada.x, o.y - AT.cicada.y) > 200); // each opens with one of the voices
  const F = AT.falls, WATER = [F.x - 165, TOP - 60, 330, -TOP + 230]; // the fall: a dark cave, the flute in it, the water before them
  const cliff = own.addChildAt(new P.Graphics(), 0), jag = (x, y, w, h, n = 9) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU + 0.3 * r(), k = 0.86 + 0.2 * r(); return [x + w * k * Math.sign(cos(a)) * abs(cos(a)) ** 0.6, y + h * k * Math.sign(sin(a)) * abs(sin(a)) ** 0.6]; }).flat(), grey = (v) => v * 0x10101;
  for (let y = 150, n = 0; y > TOP - 40; y -= 74, n++) for (const x of n % 2 ? [-170, -58, 60, 172] : [-205, -112, 4, 118, 208]) { const p = jag(F.x + x + 16 * r(), y, 66 + 12 * r(), 46 + 6 * r()), v = 120 + floor(70 * r()); cliff.poly(p.map((q, i) => q + (i % 2 ? 9 : 5))).fill(grey(56)); cliff.poly(p).fill(grey(v)).stroke({ color: grey(min(255, v + 45)), width: 1.6, alpha: 0.7 }); } // stones of cut paper, each with its shadow
  const cave = own.addChild(new P.Graphics()); cave.poly(jag(F.x, F.y, 158, 112, 15)).fill(0x3b2644).poly(jag(F.x, F.y + 4, 134, 92, 15)).fill(0x24142e).poly(jag(F.x, F.y + 8, 108, 72, 13)).fill(0x150b1d); const flute = pic('flute', 0.3, F.x, F.y);

  // ---- light
  const shared = new P.UniformGroup({ uView: vec4(), uTime: f32(), uFar: vec4(), uMid: vec4(), uSun: vec4(), uDay: f32(), uWet: f32() }), U = shared.uniforms, light = (body, blend, spot) => area({ body, blend, shared, spot, more: 'uniform vec4 uFar, uMid, uSun; uniform float uDay, uWet;' });
  const sky = light(`vec2 q = p * vec2(0.12, 0.12); float high = clamp(-p.y / ${-TOP + 200}.0, 0.0, 1.0); vec3 c = mix(mix(uFar.rgb, uMid.rgb, 0.42), uFar.rgb, smoothstep(0.0, 0.7, high * 0.6 + 0.55 - vAt.y * 0.5));
    float mist = noise(q / vec2(46.0, 19.0) + uTime * 0.02) * 0.6 + noise(q / vec2(17.0, 9.0)) * 0.4; c = mix(c, uFar.rgb * 1.08, smoothstep(0.45, 0.75, mist) * 0.35); c = mix(c, uSun.rgb, exp(-3.2 * length((vAt - vec2(0.36, 0.12)) * vec2(1.4, 1.0))) * 0.75);
    vec2 s = vec2((vAt.x - 0.5) * uView.z / uView.w, vAt.y - 0.86 + 0.6 * uDay); float d = length(s); c = mix(c, uSun.rgb, uDay * 0.65 * exp(-3.0 * d)); c = mix(c, vec3(1.0, 0.66, 0.36), uDay * smoothstep(0.125, 0.118, d)); color = vec4(c, 1.0);`); // the sun comes up from behind the trees
  const shafts = light('float a = p.x * 0.8 + p.y * 0.52, b = noise(vec2(a / 210.0, 3.0)) * 0.7 + noise(vec2(a / 74.0 + uTime * 0.03, 9.0)) * 0.3, s = smoothstep(0.56, 0.74, b) * mix(1.0, 0.25, vAt.y); color = vec4(uSun.rgb * s * 0.26, 0.0);', 'add');
  const paper = light('vec2 q = floor(p * 1.25); float g = noise(p / 2.6) * 0.5 + hash(q) * 0.5; float rim = length((vAt - 0.5) * vec2(1.0, 0.9)); color = vec4(vec3(1.0 - 0.13 * g - 0.42 * smoothstep(0.42, 0.75, rim)), 1.0);', 'multiply');

  const water = light(`float x = vAt.x - 0.5, run = noise(vec2(p.x / 11.0, p.y / 150.0 - uTime * 4.2)) * 0.6 + noise(vec2(p.x / 27.0 + 7.0, p.y / 260.0 - uTime * 2.7)) * 0.4, rim = smoothstep(0.5, 0.4, abs(x) + 0.05 * noise(vec2(p.y / 40.0 - uTime * 3.0, 2.0)));
    float open = smoothstep(0.17, 0.33, abs(x + 0.05 * sin(p.y / 90.0))); float a = rim * mix(max(open * (0.55 + 0.4 * smoothstep(0.3, 0.7, run)), smoothstep(0.66, 0.8, run) * 0.5), 0.62 + 0.38 * smoothstep(0.3, 0.7, run), uWet); vec3 c = mix(mix(uMid.rgb, vec3(0.62, 0.84, 0.92), 0.55), vec3(0.96, 0.99, 1.0), smoothstep(0.42, 0.72, run)); color = vec4(c * a, a);`, null, WATER); own.addChild(water);
  // what lives and stands here. skirt: bushes before their feet
  const gate = pic('gate', 1.05, AT.bell.x - 20, 86, { ay: 1 }), bell = pic('bell', 0.55, AT.bell.x, AT.bell.y - 130, { ay: 0.04 }), stems = [-150, 10, 165].map((d, i) => pic('bamboo', 1.15 - 0.12 * (i % 2), AT.bamboo.x + d, 100, { ay: 1, flip: i % 2 ? -1 : 1 })), calf = [0, 1].map((i) => pic(`elephant${i}`, 0.82, AT.elephant.x, 62, { ay: 1 }));
  const S = new Song(AT, rope), leaves = new P.Container(), pads = S.frogs.map((o, i) => pic('leaf', 0.62, o.x, o.y + 44, { to: leaves, rotation: 0.98 + 0.1 * (i - 1) })), frogs = S.frogs.map((o, i) => pic('frog', 0.36, o.x, o.y + 34, { ay: 1, flip: i === 2 ? -1 : 1 })), hum = pic('cicada', 0.3, AT.cicada.x, AT.cicada.y), figs = pic('figs', 0.42, S.figs.x, S.figs.y - 20), fig = pic('figs', 0.2, 0, 0, { visible: false }), bird = [0, 1].map((i) => pic(`hornbill${i}`, i ? 0.42 : 0.4, AT.hornbill.x + 90, AT.hornbill.y - 40));
  own.addChildAt(leaves, 0); fig.texture = new P.Texture({ source: colour.source, frame: new P.Rectangle(box.figs[0] + 185, box.figs[1] + 135, 112, 135) }); fig.setSize(36, 44);
  // small lights: shelves of mushrooms on the stems, and what flies about
  const shrooms = own.addChild(new P.Graphics()); for (const t of trunks) for (let y = -170 - 200 * r(); y > TOP + 200; y -= 330 + 340 * r()) { if (hypot(t.x - AT.cicada.x, y - AT.cicada.y) < 170) continue; const side = pick(-1, 1); for (let k = 0; k < 3; k++) { const x = t.x + side * (26 + 9 * k) * t.k, Y = y + 24 * k - 8 * (k % 2), w = 23 - 4 * k; shrooms.ellipse(x, Y + 2, w * 2, w * 1.3).fill({ color: 0xffb27a, alpha: 0.1 }); shrooms.moveTo(x - w, Y).quadraticCurveTo(x, Y - w * 1.15, x + w, Y).quadraticCurveTo(x, Y + w * 0.35, x - w, Y).fill(0xffa27c).stroke({ color: 0xffe2c4, width: 2 }); shrooms.moveTo(x - w * 0.7, Y + 1).quadraticCurveTo(x, Y + w * 0.3, x + w * 0.7, Y + 1).stroke({ color: 0xb8505a, width: 2.5 }); } }
  const wings = Array.from({ length: 34 }, (_, i) => { const o = flowers[i * 7 % flowers.length]; return { x: o.x, y: o.y, hx: o.x, hy: o.y - 40, p: 9 * r(), s: 7 + 4 * r(), c: [0xff8f6b, 0xffd27a, 0xf6a6c8, 0x9fd8d2][i % 4], shy: 0 }; }), flies = Array.from({ length: 46 }, () => ({ x: r(), y: r(), p: 9 * r(), k: 0.7 + 0.6 * r() }));
  const skirt = new Row(1, 0, 0.62, here.colour); for (const x of PLAIN) for (const d of [-230, -80, 90, 240]) skirt.put('bush', x + d + 20 * r(), 205 + 16 * r(), 0.8 + 0.2 * r(), { flip: pick(-1, 1), cast: false });

  // ---- music: every voice has its own part in one round of 16 steps; together they are the song
  const NOTE = (n) => 220 * 2 ** (n / 12), PART = { frog: [[0, 0], [3, 3], [8, 0], [11, 5]], cicada: [[2], [6], [10], [14]], bamboo: [[4, 12], [6, 15], [12, 12], [15, 10]], hornbill: [[7, 7], [15, 3]], elephant: [[0, -12]], falls: [[0, 19], [2, 22], [4, 24], [8, 22], [10, 19], [13, 15]], bell: [[0, 0]] };
  const voice = (a, out, k, n = 0, t = a.currentTime, loud = 1) => { // one note of a voice
    const [type, f, to, len, vol] = { frog: ['square', NOTE(n - 12), NOTE(n - 5), 0.12, 0.035], cicada: ['sawtooth', 4300, 4100, 0.22, 0.007], bamboo: ['triangle', NOTE(n + 12), NOTE(n + 11), 0.13, 0.11], hornbill: ['sawtooth', NOTE(n - 5), NOTE(n), 0.34, 0.028], elephant: ['sawtooth', NOTE(n), NOTE(n + 5), 0.9, 0.032], falls: ['sine', NOTE(n), NOTE(n), 0.5, 0.055], bell: ['sine', NOTE(n - 12), NOTE(n - 12), 3.2, 0.12], gibbon: ['sine', 520, 1150, 1.3, 0.09], mate: ['sine', 480, 980, 1.5, 0.05] }[k];
    for (const [m, q] of k === 'bell' ? [[1, 1], [2.76, 0.4], [5.4, 0.18]] : [[1, 1]]) { const o = a.createOscillator(), g = a.createGain(), l = a.createBiquadFilter(); o.type = type; o.frequency.setValueAtTime(f * m, t); o.frequency.exponentialRampToValueAtTime(to * m, t + len * 0.8); l.type = 'lowpass'; l.frequency.value = k === 'cicada' ? 9000 : 1500; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * q * loud, t + min(0.06, len * 0.2)); g.gain.exponentialRampToValueAtTime(0.0002, t + len); o.connect(l).connect(g).connect(out); o.start(t); o.stop(t + len + 0.05); }
  };

  // ---- the vines: a rope of two strands, and leaves that grow on it in tufts. Grey, like all plants; the lit upper edge says what can be held
  const smooth = (t, address) => { t.source.autoGenerateMipmaps = true; if (address) t.source.addressMode = address; return t; };
  const ROPE = smooth(P.Texture.from(cut(256, 32, (c) => {
    const d = c.createImageData(256, 32); for (let x = 0; x < 256; x++) for (let y = 0; y < 32; y++) {
      const a = x / 256 * TAU, u = (y - 15.5) / (12.6 + 1.1 * sin(2 * a) + 0.8 * sin(5 * a + 1)), turn = mod(x / 64 + u * 0.42, 1), groove = clamp(min(turn, 1 - turn) / 0.13), fibre = 0.05 * sin(u * 21 + 9 * turn) + 0.05 * (r() - 0.5);
      const v = 0.33 - 0.15 * u + fibre + 0.8 * Math.exp(-(((u + 0.56) / 0.24) ** 2)), i = (y * 256 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255 * clamp(v * (0.62 + 0.38 * groove)); d.data[i + 3] = 255 * clamp((1 - abs(u)) * 9); } c.putImageData(d, 0, 0);
  })), 'repeat');
  const LEAVES = [[0.40, 0.34, 1], [0.30, 0.5, 0.96], [0.46, 0.27, 0.86]].map(([wide, belly, long]) => smooth(P.Texture.from(cut(96, 128, (c) => { // a stalk, and a blade in two halves with a rib, veins and a pale cut edge
    const X = 48, top = 20, tip = top + 104 * long, W = 96 * wide, b = top + (tip - top) * belly, half = (s) => { c.beginPath(); c.moveTo(X, top + 7); c.bezierCurveTo(X + s * W * 0.5, top - 9, X + s * W * 1.12, b - 14, X + s * W * 0.92, b + 6); c.bezierCurveTo(X + s * W * 0.74, b + 34, X + s * 9, tip - 20, X + 3, tip); c.quadraticCurveTo(X - 3, b + 20, X, top + 7); };
    c.lineCap = c.lineJoin = 'round'; c.strokeStyle = '#8c8c8c'; c.lineWidth = 5; c.beginPath(); c.moveTo(X, 3); c.quadraticCurveTo(X + 4, 12, X, top + 10); c.stroke();
    for (const s of [-1, 1]) { half(s); const g = c.createLinearGradient(X, top, X + s * W, b + 20); g.addColorStop(0, s < 0 ? '#8f8f8f' : '#6c6c6c'); g.addColorStop(1, s < 0 ? '#c4c4c4' : '#979797'); c.fillStyle = g; c.fill(); c.strokeStyle = s < 0 ? '#ececec' : '#bdbdbd'; c.lineWidth = 2; c.stroke(); c.save(); half(s); c.clip(); c.strokeStyle = s < 0 ? '#dedede' : '#b4b4b4'; c.lineWidth = 1.7; for (let k = 0; k < 6; k++) { const y = top + 14 + k * 14 * long; c.beginPath(); c.moveTo(X, y); c.quadraticCurveTo(X + s * W * 0.55, y + 2, X + s * W, y + 17); c.stroke(); } c.globalAlpha = 0.16; for (let k = 0; k < 160; k++) { c.fillStyle = r() < 0.5 ? '#fff' : '#000'; c.fillRect(X + s * W * r(), top + (tip - top) * r(), 1.6, 1.6); } c.restore(); }
    c.strokeStyle = '#e6e6e6'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(X, top + 4); c.quadraticCurveTo(X - 2, b + 18, X + 3, tip - 3); c.stroke();
  }))));
  const TENDRIL = smooth(P.Texture.from(cut(64, 96, (c) => { c.strokeStyle = '#a8a8a8'; c.lineCap = 'round'; c.lineWidth = 4; c.beginPath(); c.moveTo(32, 3); c.bezierCurveTo(14, 26, 46, 42, 36, 62); for (let k = 0; k <= 40; k++) { const a = k / 40 * TAU * 1.4, R = 15 * (1 - k / 46); c.lineTo(24 + R * cos(a) - 2, 66 + R * sin(a)); } c.stroke(); })));
  const backs = new P.Container(), ropes = new P.Container(), fronts = new P.Container(), bright = new P.Container(); // leaves behind, the ropes, leaves before; and the rope of the bell, which is red
  function dress(v) { // made when it first comes into view
    const n = v.loose ? 9 : 22, pts = Array.from({ length: n + (v.loose ? 1 : 5) }, () => new P.Point()), red = v === rope, mesh = (red ? bright : ropes).addChild(new P.MeshRope({ texture: ROPE, points: pts, textureScale: red ? 0.4 : v.loose ? 0.24 : 0.36 + 0.08 * r() })), leaves = []; if (red) mesh.tint = 0xe2765a;
    const leaf = (s, k, turn, far, dx = 0, dy = 0) => { const curl = r() < 0.08, o = new P.Sprite({ texture: curl ? TENDRIL : pick(...LEAVES), anchor: { x: 0.5, y: 0.03 } }); o.scale.set((r() < 0.5 ? -1 : 1) * k, k); (far ? backs : fronts).addChild(o); leaves.push({ o, s, turn: curl ? turn * 0.3 : turn, p: 9 * r(), dx, dy }); };
    if (!red) { for (let s = 0.03 + 0.05 * r(); s < 1; s += v.loose ? 0.1 + 0.08 * r() : 0.05 + 0.07 * r()) for (let i = 0, m = pick(1, 1, 2, 2, 3); i < m; i++) leaf(clamp(s + 0.012 * i, 0, 0.99), (v.loose ? 0.17 : 0.2) + 0.15 * r(), (i % 2 ? 1 : -1) * (0.15 + 0.95 * r()), i === 1);
      if (v.loose) for (const a of [-0.6, 0.05, 0.65]) leaf(1, 0.26 + 0.08 * r(), a, false); else for (const [s, w] of [[0, -1], [1, 1]]) for (const a of [-1.3, -0.5, 0.3, 1.1]) leaf(s, 0.3 + 0.14 * r(), a, a === 0.3, w * 44, -26); } // a tuft where it is tied to the stem
    return { pts, mesh, leaves };
  }

  const SIZE = 260, body = () => { const page = document.createElement('canvas'), skin = P.Texture.from(page); return { page, skin, o: new P.Sprite({ texture: skin, anchor: 0.5 }) }; };
  window.Scene = class extends Stage.Play {
    constructor() {
      super(); Object.assign(this, { quest: S, now: null, bits: [], rings: [], lines: new P.Graphics(), dust: new P.Graphics(), ink: new P.Graphics(), hero: body(), mate: body(), swing: new Jungle.Swing(vines, 40, -900), blink: 2, step: 0, beat: 0, tuft: 0 }); this.guest = null; this.line = this.swing.hangFrom(rope, 0.8); this.swing.block = (x, y) => S.wet(x, y);
      app.stage.addChild(sky, ...[far, mid, near].map((row) => (row.slide(innerWidth, innerHeight), row.pic)), shafts, (wall.slide(innerWidth, innerHeight), wall.pic), here.all, own, skirt.all, this.lines, backs, ropes, bright, fronts, paper, this.ink, this.mate.o, this.hero.o, this.dust, front.all); this.mate.o.visible = false;
      cam.x = this.swing.x - innerWidth / 2; cam.y = this.swing.y - innerHeight / 2; pet.swing = this.swing; pet.cam = cam; this.aim = { x: 0, y: 0, down: false }; this.recall(S); this.resize(); this.tone(this.hue(S.hour)); this.soundButton();
      addEventListener('pointerdown', (e) => { if (e.button === 0 && !e.target.closest('button, a')) this.aim.down = true; }); for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => { this.aim.down = false; });
      if (S.done.length) for (const o of flowers) o.up = o.at < S.done.length ? 1 : 0;
    }
    resize() { super.resize(); this.k = Stage.sharp(); for (const b of [this.hero, this.mate]) { b.page.width = b.page.height = SIZE * this.k; b.skin.source.resize(SIZE * this.k, SIZE * this.k); b.skin.update(); b.o.setSize(SIZE, SIZE); } }
    ring(x, y) { this.rings.push([x + cam.x, y + cam.y, 0, 26]); }
    hue(h) { const i = min(1, floor(h)); return HOURS[i].map((c, k) => mix(c, HOURS[i + 1][k], clamp(h - i))); }
    tone(c) { this.now = c; const [f, m, n, s] = c; for (const row of [far, mid, near, wall, here, front, skirt]) { row.over.tint = num(row.colour(f, m, n)); row.under.tint = num(n); row.stale = true; } own.tint = num(mix(f, [1, 1, 1], 0.45)); ropes.tint = num(mix(f, [1, 1, 1], 0.32)); fronts.tint = num(mix(m, f, 0.3)); backs.tint = num(mix(m, n, 0.4)); cliff.tint = num(mix(m, f, 0.28)); leaves.tint = num(mix(m, f, 0.55)); for (const o of stems) o.tint = num(mix(mix(m, f, 0.75), [1, 1, 1], 0.35 + 0.5 * clamp(S.hour / 1.2))); U.uFar.set(f); U.uMid.set(m); U.uSun.set(s); }
    pan(dt, x, y, on) { const [a, b] = [cam.x, cam.y], busy = S.phase !== 'seek' && S.phase !== 'free'; this.steer(dt, x, y, on && !busy && !S.onRope && !S.dragging, 720, 580); if (S.top || busy) { const k = ease(1.2, dt); cam.x += (AT.summit.x - this.w / 2 - cam.x) * k; cam.y += (AT.summit.y - this.h * 0.55 - cam.y) * k; } cam.x = clamp(cam.x + Stage.v[0] * dt, -EDGE - 60, EDGE + 60 - this.w); cam.y = clamp(cam.y + Stage.v[1] * dt, TOP - 560, GROUND - this.h); return hypot(cam.x - a, cam.y - b) > 12 * dt; }
    rustle(x, y, n) { for (let i = 0; i < n; i++) this.bits.push({ x: x + (chance() - 0.5) * 50, y, vx: (chance() - 0.5) * 90, vy: chance() * 30 - 30, a: chance() * 6, u: 0, s: 4 + chance() * 4 }); for (const q of here.list) if (q.soft && hypot(q.x - x, q.y - y) < 330) q.v += (chance() < 0.5 ? -1 : 1) * 0.9; }
    play(dt) { // what is heard: the calls at once, the song underneath as far as it is found
      const a = this.audio, ok = a && !this.hush && a.state === 'running'; for (const k of S.calls.splice(0)) if (ok) { const f = /^frog(\d)/.exec(k); voice(a, a.destination, f ? 'frog' : k, f ? [0, 5, 9][f[1]] : 3, a.currentTime, 1.8); }
      if (!ok) { this.beat = 0; return; } if (this.beat < a.currentTime) this.beat = a.currentTime + 0.05; const loud = S.phase === 'hush' ? 0 : S.phase === 'seek' ? 0.5 : 0.9;
      while (this.beat < a.currentTime + 0.12) { for (const k of S.done) if (S.phase !== 'chorus' || Song.NAMES.indexOf(k) < S.joined) for (const [at, n] of PART[k]) if (at === this.step && loud) voice(a, a.destination, k, n, this.beat, loud); this.step = (this.step + 1) % 16; this.beat += 0.24; }
    }
    draw(t, dt, pet) {
      const { swing: q, w, h, lines: L, dust: D, ink: I, aim } = this; aim.x = pet.px + cam.x; aim.y = pet.py + cam.y; q.lock = S.onRope ? this.line : null; q.power = S.onRope ? 0.3 + 0.13 * S.pumps : 0.3; S.update(dt, pet, aim); if (S.phase !== 'seek' && S.phase !== 'free') pet.still = min(pet.still, 1); /* nobody sleeps through this */ this.report(S); this.play(dt);
      const goal = this.hue(S.hour); if (goal.some((c, i) => c.some((v, j) => abs(v - this.now[i][j]) > 0.002))) this.tone(this.now.map((c, i) => mix(c, goal[i], ease(1.4, dt)))); if (q.caught) this.rustle(...q.pin, 4); for (const b of S.bursts.splice(0)) { this.rustle(b.x, b.y, b.kind === 'voice' ? 14 : 8); if (b.kind === 'voice') this.rings.push([b.x, b.y, 0, 420], [b.x, b.y, -0.18, 420], [b.x, b.y, -0.36, 420]); }
      for (const s of here.list) if (s.soft && (s.v || s.swing)) { s.v += (-60 * s.swing - 3 * s.v) * dt; s.swing += s.v * dt; if (abs(s.v) + abs(s.swing) < 0.0008) s.v = s.swing = 0; s.o.rotation = s.turn + s.swing * 0.8; if (s.c) s.c.rotation = s.o.rotation; }
      [far, mid, near, wall].forEach((row, i) => row.slide(w, h, this.t % 12 === i * 3)); /* while the colours change they are drawn again in turn */ for (const row of [here, front, skirt]) row.see(w, h); for (const o of [own, L, D, I, backs, ropes, bright, fronts]) o.position.copyFrom(here.all.position);
      for (const s of front.list) s.o.alpha += ((hypot(s.o.x + front.all.x - (q.x - cam.x), s.o.y - s.R * 0.4 + front.all.y - (q.y - cam.y)) < s.R * 0.75 ? 0.25 : 1) - s.o.alpha) * ease(8, dt);
      // the vines: the rope follows the rule in swing.js, its ends go on round the stems, the leaves tremble with it
      L.clear(); const [f, m, n] = this.now, dark = num(mix(m, n, 0.85)), lit = num(mix(f, [1, 1, 1], 0.25)); for (const v of vines) {
        const lo = min(v.x0, v.x1 ?? v.x0) - 90, hi = max(v.x0, v.x1 ?? v.x0) + 90, on = hi > cam.x && lo < cam.x + w && v.y0 < cam.y + h + 90 && max(v.y0, v.y1) + v.sag + 90 > cam.y; if (!on) { if (v.look?.mesh.visible) { v.look.mesh.visible = false; for (const l of v.look.leaves) l.o.visible = false; } continue; }
        const k = v.look ||= dress(v), e = v.loose ? 0 : 2, N = k.pts.length - 1 - 2 * e; if (!k.mesh.visible) { k.mesh.visible = true; for (const l of k.leaves) l.o.visible = true; } for (let i = 0; i <= N; i++) k.pts[i + e].set(...v.at(i / N));
        if (e) { const [a, b] = [v.at(0), v.at(1)]; k.pts[0].set(a[0] - 46, a[1] - 30); k.pts[1].set(a[0] - 20, a[1] - 17); k.pts[N + 3].set(b[0] + 20, b[1] - 17); k.pts[N + 4].set(b[0] + 46, b[1] - 30); }
        L.moveTo(k.pts[e].x + 7, k.pts[e].y + 10); for (let i = e + 1; i <= N + e; i++) L.lineTo(k.pts[i].x + 7, k.pts[i].y + 10); L.stroke({ color: num(n), width: v.loose ? 5 : 9, alpha: 0.24, cap: 'round', join: 'round' });
        const push = clamp(v.v[0] * 0.0025, -0.5, 0.5), jolt = clamp(v.v[1] * 0.002, -0.4, 0.4); for (const l of k.leaves) { const [x, y] = v.at(l.s); l.o.position.set(x + l.dx, y + l.dy); l.o.rotation = l.turn * (1 + jolt) + 0.07 * sin(t * 1.4 + l.p) + push; }
      }
      I.clear(); this.places(t, dt, pet, L, I, lit, dark);
      for (const o of this.rings) { o[2] += dt * (o[3] > 100 ? 0.7 : 2.4); const u = o[2]; if (u > 0 && u < 1) I.circle(o[0], o[1], 12 + o[3] * u).stroke({ color: 0xfff3c9, width: 5 * (1 - u) + 1, alpha: (1 - u) * 0.9 }); } this.rings = this.rings.filter((o) => o[2] < 1);
      D.clear(); for (const o of flies) { const x = cam.x + mod(o.x * 2400 + 30 * sin(t * 0.7 + o.p) - cam.x * o.k, w + 80) - 40, y = cam.y + mod(o.y * 1700 + 24 * sin(t * 0.9 + o.p * 2) - cam.y * o.k, h + 80) - 40, a = (0.35 + 0.65 * max(0, sin(t * 1.7 + o.p * 3))) * (1 - 0.6 * S.day); D.circle(x, y, 9).fill({ color: 0xffe08a, alpha: 0.13 * a }).circle(x, y, 2.6).fill({ color: 0xfff3b8, alpha: a }); } // fireflies
      for (const o of wings) { // butterflies round the orchids; they make way for the gibbon
        if (hypot(o.hx - q.x, o.hy - q.y) < 130) o.shy = 1; o.shy = max(0, o.shy - dt * 0.4); const R = 34 + 120 * o.shy, gx = o.hx + R * cos(t * 0.8 + o.p) + 14 * sin(t * 2.3 + o.p), gy = o.hy - 70 * o.shy + 0.6 * R * sin(t * 1.1 + o.p * 2), k = ease(2.5, dt); o.x += (gx - o.x) * k; o.y += (gy - o.y) * k; if (abs(o.x - cam.x - w / 2) > w / 2 + 40 || abs(o.y - cam.y - h / 2) > h / 2 + 40) continue;
        const f = 0.25 + 0.75 * abs(sin(t * 9 + o.p)), z = o.s; for (const e of [-1, 1]) D.poly([o.x, o.y, o.x + e * z * 1.5 * f, o.y - z * 1.3, o.x + e * z * 1.7 * f, o.y - z * 0.2, o.x + e * z * 0.5 * f, o.y + z * 0.2, o.x + e * z * 1.1 * f, o.y + z, o.x, o.y + z * 0.5]).fill(o.c).stroke({ color: 0xfffaf3, width: 1.4 }); }
      if (abs(F.x - cam.x - w / 2) < w / 2 + 260 && cam.y + h > -60) for (let i = 0; i < 16; i++) { const u = mod(t * 0.5 + i * 0.618, 1); D.circle(F.x + (mod(i * 0.381, 1) - 0.5) * 400, 66 - 60 * u, 16 + 34 * u).fill({ color: 0xf2fbff, alpha: 0.32 * (1 - u) }); } // spray at the foot of the fall
      for (const b of this.bits) { b.u += dt; b.vy += (70 - b.vy) * dt * 2; b.vx += (sin(b.u * 5 + b.a) * 60 - b.vx) * dt * 3; b.x += b.vx * dt; b.y += b.vy * dt; const c = cos(b.a + b.u * 3) * b.s, s = sin(b.a + b.u * 3) * b.s; D.poly([b.x - c, b.y - s, b.x - s * 0.45, b.y + c * 0.45, b.x + c, b.y + s, b.x + s * 0.45, b.y - c * 0.45]).fill({ color: num(mix(f, m, 0.45)), alpha: min(1, (2.2 - b.u) * 2) }); } this.bits = this.bits.filter((b) => b.u < 2.2);
      // the gibbon looks at the pointer; the other one comes when it is called
      this.blink -= dt; if (this.blink < -0.12) this.blink = 2 + 3 * chance(); const p = Gibbon.lean(pet, pet.pose); this.paint(this.hero, { ...p, yaw: p.yaw + pet.yaw, nod: p.nod + (pet.action ? 0 : clamp((q.y - aim.y) / 400, -0.4, 0.4)), eye: min(p.eye, this.blink < 0 ? 0 : 1) }, q);
      if ((S.phase === 'answer' && S.since > 1.6) || S.phase === 'dawn' || S.phase === 'free') {
        if (!this.guest) { const [x, y] = S.phase === 'free' ? [q.x + 200, q.y] : [AT.summit.x + 1150, AT.summit.y + 330]; this.guest = new Jungle.Swing(vines, x, y, true); this.guest.other = q; q.other = this.guest; this.guest.block = q.block; this.like = { swing: this.guest, scale: Gibbon.scale, yaw: 0.6 }; this.mate.o.visible = true; }
        const g = this.guest, song = S.phase === 'answer' && S.since < 4 ? 1 : 0; g.update(dt, q.x + (g.x > q.x ? 130 : -130), q.y + 30); this.like.yaw += (0.62 * (abs(g.x - q.x) < 260 && !g.fly ? Math.sign(q.x - g.x) || 1 : g.face) - this.like.yaw) * ease(10, dt); const r = Gibbon.lean(this.like, Gibbon.REST); this.paint(this.mate, { ...r, yaw: this.like.yaw, mouth: song, nod: 0.3 * song, eye: this.blink > 1 && this.blink < 1.1 ? 0 : 1 }, g, { coat: 'black' });
      }
      U.uDay = S.day; U.uWet += ((S.thin ? 0 : 1) - U.uWet) * ease(4, dt); U.uView.set([cam.x, cam.y, w, h]); U.uTime = t; shared.update(); this.show();
    }
    paint(b, pose, at, look) { const c = b.page.getContext('2d'), k = this.k * Gibbon.scale, x = at.x - cam.x, y = at.y - cam.y; b.o.visible = x > -SIZE && x < this.w + SIZE && y > -SIZE && y < this.h + SIZE; if (!b.o.visible) return; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, b.page.width, b.page.height); c.setTransform(k, 0, 0, k, b.page.width / 2, b.page.height / 2); Gibbon.draw(c, pose, look); b.skin.source.update(); b.o.position.set(x, y); }

    places(t, dt, pet, L, I, lit, dark) { // the seven, as they are now
      const has = (k) => S.has(k), on = (k) => S.here === k && !has(k), G = 0xffe39a, halo = (x, y, R) => I.circle(x, y, R + 4 * sin(t * 5)).stroke({ color: G, width: 4, alpha: 0.9 });
      for (const o of flowers) { o.up += ((o.at < S.count + 1 ? 1 : 0) - o.up) * ease(1.5, dt); o.visible = o.up > 0.02; grow(o, o.up); }
      S.frogs.forEach((o, i) => { const u = o.u, hop = has('frog') ? 0.12 * max(0, sin(t * 3 + i * 2)) : 0; grow(frogs[i], 1 + 0.22 * u, 1 + 0.16 * u + hop); if (u > 0.05) for (const k of [0, 0.3]) I.circle(o.x, o.y, 40 + 60 * mod(1 - u + k, 1)).stroke({ color: 0xffffff, width: 4 * u + 1, alpha: u }); if (on('frog') && S.tune >= 4) halo(o.x, o.y + 4, 52); });
      { const { x, y } = AT.cicada, awake = has('cicada'); hum.tint = awake ? 0xffffff : num(mix(this.now[0], this.now[1], 0.45)); hum.x = x + (S.near > 0.4 && !S.calm ? sin(t * 60) * 1.2 : 0); if (!awake && S.near > 0.05) for (let i = 0; i < 3; i++) { const u = mod(t * (0.6 + S.near) + i / 3, 1); I.circle(x, y, 40 + 190 * u * (0.4 + S.near * 0.6)).stroke({ color: lit, width: 1.5 + 3 * S.near, alpha: (1 - u) * S.near * 0.8 }); } if (S.calm > 0) I.moveTo(x, y - 74).arc(x, y, 74, -PI / 2, -PI / 2 + TAU * min(1, S.calm / 3)).stroke({ color: G, width: 7, cap: 'round' }); }
      const shaken = on('bamboo') && (pet.action === 'sway' || pet.action === 'dizzy') ? 1 : 0; this.tuft += (shaken - this.tuft) * ease(shaken ? 14 : 2.5, dt); stems.forEach((o, i) => { o.rotation = 0.015 * sin(t * 1.1 + i) + 0.09 * this.tuft * sin(t * 13 + i * 2.2); });
      const bee = S.bird, wild = !has('hornbill') && (on('hornbill') || S.thrown), [rest, wing] = bird; wing.visible = wild || S.phase === 'dawn'; rest.visible = !wing.visible; if (wing.visible) { const [x, y] = S.phase === 'dawn' ? [AT.summit.x - 900 + 260 * S.since, AT.summit.y - 190 - 20 * S.since] : [bee.x, bee.y]; wing.position.set(x, y + 8 * sin(t * 9)); wing.scale.set(wing.size[0] * (S.phase === 'dawn' ? 1 : bee.way), wing.size[1] * (0.86 + 0.2 * sin(t * 9))); }
      figs.visible = !has('hornbill'); fig.visible = !!(S.fig || S.thrown); if (S.thrown?.at) { fig.position.set(...S.thrown.at); fig.rotation = t * 9; } else if (S.fig) { fig.position.set(...this.swing.hands[this.swing.hand ^ 1]); fig.rotation = 0; } if (on('hornbill')) { if (!S.fig && !S.thrown) halo(figs.x + 6, figs.y + 24, 66); else if (S.fig) { const a = bee.x + bee.way * 60; halo(a, bee.y, 60); } }
      const free = has('elephant'); calf[0].visible = !free; calf[1].visible = free; grow(calf[1], 1, 1 + 0.015 * sin(t * 2)); calf[0].rotation = on('elephant') ? 0.012 * sin(t * 7) : 0; if (!free) for (const [i, o] of S.knots.entries()) if (!o.done) { // vines from the bushes over its back, each with a knot
        const [dx, dy] = o.pull || [0, 0], x = o.x + dx, y = o.y + dy, draw = (g, c, W, a = 1) => { g.moveTo(o.x - 190 + 70 * i, 120).quadraticCurveTo(o.x - 110 + 30 * i, o.y + 10, x, y).quadraticCurveTo(o.x + 90, o.y + 10, o.x + 170 - 40 * i, 120).stroke({ color: c, width: W, alpha: a, cap: 'round' }); }; draw(I, dark, 10); draw(I, lit, 2, 0.8); I.circle(x, y, 15).fill(dark).stroke({ color: lit, width: 2.5 }); if (on('elephant')) halo(x, y, 28); }
      flute.visible = !has('falls'); flute.rotation = 0.08 * sin(t * 1.4); if (on('falls') && S.thin) halo(F.x, F.y, 84);
      const ring = has('bell') ? max(0, 1 - S.clock % 9 / 4) * 0.05 : 0.03 * S.pumps * (S.onRope ? 1 : 0); bell.rotation = ring * sin(t * 3.4) * 2.2; L.moveTo(AT.bell.x, AT.bell.y - 260).lineTo(AT.bell.x, AT.bell.y - 118).stroke({ color: dark, width: 9 }); if (on('bell')) { for (let i = 0; i < Song.PUMPS; i++) { const a = PI + (i + 0.5) / Song.PUMPS * PI; I.circle(rope.x0 + 215 * cos(a), rope.y1 + 60 + 215 * sin(a), 8).fill({ color: i < S.pumps ? G : 0xffffff, alpha: i < S.pumps ? 1 : 0.35 }); } if (!S.onRope) halo(...rope.at(0.9), 34); }
      if (S.top && S.phase === 'seek') halo(this.swing.x, this.swing.y, 110);
    }
  };
  Stage.start();
})();
