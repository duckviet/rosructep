/* Input, camera, the herd, and the frame loop. The sheep's behaviour is ../../follow.js, unchanged: here one unit of the skeleton is one unit of the world. */
(function () {
  'use strict';
  const T = THREE, { sin, cos, PI, hypot, atan2, min, max, abs, floor, tan } = Math, { height, track, random, seedOf, marksNear, pondAt, shore } = Land, { mixPose, smooth, wrap, clamp } = sticker(24);
  const $ = (id) => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const Pet = { ...Sheep, SE: 1 }, clips = Sheep.clips;

  let renderer; try { renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); } catch { $('sorry').hidden = false; return; }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, 8, 9000), world = new World(scene);

  // ---- the pointer, on the ground
  const ray = new T.Vector3(), point = { on: false, x: 0, y: 0 };
  function ground(sx, sy) { // where the line from the eye through a point of the screen meets the land
    ray.set(sx / innerWidth * 2 - 1, 1 - sy / innerHeight * 2, 0.5).unproject(camera).sub(camera.position).normalize(); const o = camera.position; let a = 0, b = 0;
    for (; b < 3200; b += 12 + b * 0.02) { if (o.y + ray.y * b < height(o.x + ray.x * b, o.z + ray.z * b)) break; a = b; }
    for (let i = 0; i < 10 && b < 3200; i++) { const m = (a + b) / 2; if (o.y + ray.y * m < height(o.x + ray.x * m, o.z + ray.z * m)) b = m; else a = m; } return [o.x + ray.x * b, o.z + ray.z * b];
  }
  const AHEAD = 118; // the pointer pulls no harder than from here, which caps the running speed
  class Walker extends Follow { get aimX() { return this.aim[0]; } get aimY() { return this.aim[1]; } }
  const hero = new Walker(Pet, 0, 0, 1); hero.aim = [40, 40];
  const cam = { x: 0, z: 0, y: height(0, 0), turn: 0.0, tilt: 0.5, far: 620, behind: false };

  // ---- the herd: grazes where its place is, and runs when the black one comes rushing past
  const HERD = 72, NEAR = 1900, FAR = 950, flock = new Flock(scene, World.coats.herd, HERD, 'cream'), distant = new Flock(scene, World.coats.herd, HERD, 'cream', 0), me = new Flock(scene, World.coats.hero, 1, 'black', 2), herd = new Map(), homes = new Map();
  function home(i, j) {
    const key = `${i},${j}`; if (homes.has(key)) return homes.get(key);
    const r = random(seedOf(i, j, 11)), out = [], X = i * 800, Z = j * 800, thick = hypot(X + 400, Z + 400) < 1000 || r() < 0.45, near = marksNear(X + 400, Z + 400, 1500);
    if (thick) for (let k = 0; k < 9; k++) { const x = X + (k % 3 + 0.2 + r() * 0.6) * 266, z = Z + (floor(k / 3) + 0.2 + r() * 0.6) * 266; if (r() < 0.75 && abs(z - track(x)) > 70 && hypot(x, z) > 150 && near.every((m) => hypot(m.x - x, m.z - z) > m.r * 1.15)) out.push({ key: `${key},${k}`, x, z, yaw: -1.2 + (r() - 0.5) * 1.1, state: r() < 0.5 ? 'sit' : 'idle', t: r() * 9, k: 0.92 + r() * 0.16 }); }
    for (const m of near) if (m.kind === 'oak' && floor(m.x / 800) === i && floor(m.z / 800) === j) for (const [x, z] of [[-130, 70], [-50, 130], [100, 105], [-185, -40]]) out.push({ key: `${m.key}:${x}`, x: m.x + x, z: m.z + z, yaw: -1.2 + r(), state: 'sleep', t: r() * 9, k: 1 });
    homes.set(key, out); return out;
  }
  function gather() {
    for (const [k, s] of herd) if (hypot(s.x - cam.x, s.z - cam.z) > NEAR * 1.15) herd.delete(k);
    for (let j = floor((cam.z - NEAR) / 800); j <= (cam.z + NEAR) / 800; j++) for (let i = floor((cam.x - NEAR) / 800); i <= (cam.x + NEAR) / 800; i++) for (const s of home(i, j)) if (herd.size < HERD && !herd.has(s.key) && hypot(s.x - cam.x, s.z - cam.z) < NEAR) herd.set(s.key, { ...s, tone: sin(s.x * 7 + s.z * 3), calm: s.state, scare: 0, fade: 1, pose: null });
  }
  const enter = (s, state) => { if (s.state !== state) { s.from = s.pose; s.fade = 0; s.state = state; } };
  function graze(dt, frame) {
    let i = 0, j = 0; for (const s of herd.values()) {
      const dx = s.x - hero.x, dz = s.z - hero.y, d = hypot(dx, dz) || 1; s.t += dt;
      if (hero.speed > 150 && d < 150 && s.scare <= 0) { s.scare = 1.5; s.way = atan2(dx, dz) + sin(s.t * 9) * 0.5; }
      if (s.scare > 0) { s.scare -= dt; const v = s.scare > 0.5 ? 260 : 70; enter(s, s.scare > 0.5 ? 'run' : 'walk'); s.yaw += wrap(s.way - s.yaw) * (1 - Math.exp(-7 * dt)); [s.x, s.z] = world.push(s.x + sin(s.yaw) * v * dt, s.z + cos(s.yaw) * v * dt, 18); const p = pondAt(s.x, s.z); if (p && shore(p, s.x, s.z) < 1.15) s.way = atan2(s.x - p.x, s.z - p.z); if (s.scare <= 0) enter(s, s.calm); }
      else if (d < 44) { s.x += dx / d * (44 - d) * 0.2; s.z += dz / d * (44 - d) * 0.2; } // makes room
      const away = hypot(s.x - camera.position.x, s.z - camera.position.z), far = fx.far && away > (s.far ? FAR - 60 : FAR), lazy = away > 1100, slot = far ? j++ : i++; if (lazy && s.slot === slot && s.far === far && (frame + slot) % 4) continue; s.slot = slot; s.far = far; // the far ones move their heads less often
      let p = clips[s.state].pose((s.t / clips[s.state].dur) % 1); if (s.fade < 1 && s.from) { s.fade = min(1, s.fade + dt / 0.2); p = mixPose(s.from, p, smooth(s.fade)); } s.pose = p;
      (far ? distant : flock).pose(slot, { ...p, yaw: p.yaw + s.yaw, pitch: p.pitch + slope(s.x, s.z, s.yaw) }, s.x, height(s.x, s.z), s.z, s.k, fx.fluff ? s.tone : 0);
    }
    flock.done(i); distant.done(j);
  }
  const slope = (x, z, yaw) => { const a = sin(yaw) * 18, b = cos(yaw) * 18; return atan2(height(x + a, z + b) - height(x - a, z - b), 36) * 0.9; };

  // ---- words and stars round the head
  const signs = {}, sign = (word, colour, size) => { const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = 256; cv.height = 128; c.font = '800 84px "Baloo 2", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 18; c.strokeStyle = '#fffdf8'; c.strokeText(word, 128, 68); c.fillStyle = colour; c.fillText(word, 128, 68); const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace; return Array.from({ length: word === 'BAA!' ? 1 : 4 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthTest: false, fog: false })); s.scale.set(size * 2, size, 1); s.renderOrder = 9; s.visible = false; scene.add(s); return s; }); };
  function words(p, k, x, y, z) {
    const right = [cos(cam.turn), 0, -sin(cam.turn)], show = (s, a, dx, dy) => { s.visible = a > 0.02; s.material.opacity = a; s.position.set(k.head[0] + x + right[0] * dx, k.head[1] + y + dy, k.head[2] + z + right[2] * dx); };
    signs.z.forEach((s, i) => { const u = (p.fx + i / 4) % 1; show(s, p.zzz * sin(PI * u), 16 + 20 * u, 22 + 38 * u); }); signs.star.forEach((s, i) => { const a = (p.fx + i / 4) * PI * 2; show(s, p.stars, 28 * cos(a), 26 + 8 * sin(a)); }); show(signs.baa[0], clamp(p.woof), 0, 40 + 5 * p.woof);
  }

  // ---- input
  let dragged = 0, holdTimer = 0, loadTimer = 0, lastDown = 0, strollUntil = 0, fingers = 0;
  const onHud = (e) => e.target.closest?.('header, #moves, #views, #lab');
  const at = (e) => { point.on = !onHud(e); point.x = e.clientX; point.y = e.clientY; $('daisy').toggleAttribute('hidden', !point.on); $('daisy').style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; hero.move(e.clientX, e.clientY, e.timeStamp / 1000); };
  addEventListener('pointermove', (e) => { if (e.buttons & 2) { cam.behind = false; show(); cam.turn -= e.movementX * 0.006; cam.tilt = clamp(cam.tilt + e.movementY * 0.004, 0.1, 1.35); dragged += hypot(e.movementX, e.movementY); return; } strollUntil = 0; at(e); });
  addEventListener('pointerdown', (e) => {
    if (onHud(e)) return; if (e.pointerType === 'touch') fingers++; strollUntil = 0; if (e.button === 2) { dragged = 0; return; } at(e); if (e.button) return;
    const twice = e.timeStamp - lastDown < 320; lastDown = twice ? 0 : e.timeStamp; hero.play(twice ? Pet.on.double : Pet.on.click); clearTimeout(holdTimer); holdTimer = setTimeout(() => hero.play(Pet.on.hold), 480);
  });
  for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, (e) => { clearTimeout(holdTimer); if (e.pointerType === 'touch') { point.on = false; $('daisy').toggleAttribute('hidden', true); } if (n === 'pointerup' && e.button === 2 && dragged < 6 && !onHud(e)) hero.play(Pet.on.right); });
  document.addEventListener('pointerleave', () => { point.on = false; $('daisy').toggleAttribute('hidden', true); }); addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('wheel', (e) => { cam.far = clamp(cam.far * Math.exp(e.deltaY * 0.0011), 240, 1300); }, { passive: true });
  const turn = {}; addEventListener('keydown', (e) => { turn[e.key] = 1; }); addEventListener('keyup', (e) => { turn[e.key] = 0; }); addEventListener('blur', () => { for (const k in turn) turn[k] = 0; });
  const show = () => { $('orbit').setAttribute('aria-pressed', !cam.behind); $('behind').setAttribute('aria-pressed', cam.behind); };
  $('orbit').onclick = () => { cam.behind = false; Object.assign(cam, { turn: 0, tilt: 0.5, far: 620 }); show(); }; $('behind').onclick = () => { cam.behind = true; Object.assign(cam, { tilt: 0.24, far: 330 }); show(); }; show();
  let dark = 0; const hour = (n, now) => { dark = n; if (now || still) World.looks.night.value = n; $('day').setAttribute('aria-pressed', !n); $('night').setAttribute('aria-pressed', !!n); }; $('day').onclick = () => hour(0); $('night').onclick = () => hour(1); hour(0);
  for (const [name, label] of [['walk', 'Move'], [Pet.on.click, 'Headbutt'], [Pet.on.right, 'Stamp'], [Pet.on.hold, 'Rear up'], [Pet.on.double, 'Baa'], [Pet.on.scroll, 'Roll'], [Pet.on.soft, 'Hop'], [Pet.on.hard, 'Dizzy'], ['loading', 'Load'], ['sleep', 'Rest']]) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; $('moves').append(b);
    b.onclick = () => { if (name === 'walk') strollUntil = performance.now() + 2600; else if (name === 'sleep') { hero.action = null; hero.still = 99; } else if (name === 'loading') { hero.action = null; hero.loading = true; clearTimeout(loadTimer); loadTimer = setTimeout(() => { hero.loading = false; }, 3000); } else hero.play(name); };
  }

  // ---- frames. The detail comes down until the computer keeps up
  const LEVELS = [[2, 1, 2048, true], [2, 1, 2048], [1.25, 0.7, 2048], [1, 0.4, 1024], [0.6, 0.12, 0]];
  const fx = { blob: true, fluff: true, far: true, pond: true, leaves: true, clouds: true, lens: true }; let composer = null, locked = false; // every effect can be switched off, to compare: see #lab
  function effects() { // what LEVELS allows and fx asks for
    const L = World.looks, [, , shadow, lens] = LEVELS[level]; L.fluffy.value = +fx.fluff; L.mirror.value = +fx.pond; L.dapple.value = +fx.leaves; L.clouds.value = +fx.clouds; for (const f of [flock, distant, me]) f.blobs.visible = fx.blob && !shadow;
    if (!(lens && fx.lens)) { composer?.dispose(); composer = null; renderer.autoClear = true; return; } // the composer had switched clearing off
    if (!composer) { composer = new T.EffectComposer(renderer, { frameBufferType: T.HalfFloatType, multisampling: 4 }); composer.addPass(new T.RenderPass(scene, camera)); composer.addPass(new T.EffectPass(camera, new T.TiltShiftEffect({ focusArea: 0.8, feather: 0.4, kernelSize: 0 }), new T.HueSaturationEffect({ saturation: 0.08 }), new T.BrightnessContrastEffect({ brightness: 0.015, contrast: 0.03 }), new T.VignetteEffect({ offset: 0.25, darkness: 0.35 }))); }
    composer.setSize(innerWidth, innerHeight, false);
  } let last = 0, frame = 0, clock = 0, shown = 0, slow = false, level = 0, pace = 1 / 60, since = 0; const times = [];
  function fit() { const [px, plants, shadow] = LEVELS[level]; renderer.setPixelRatio(min(devicePixelRatio, px)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); world.quality(plants); const s = world.light.shadow; world.light.castShadow = shadow > 0; if (shadow && s.mapSize.x !== shadow) { s.mapSize.set(shadow, shadow); s.map?.dispose(); s.map = null; } effects(); }
  addEventListener('resize', fit); fit(); document.addEventListener('visibilitychange', () => { frame = 0; since = 0; times.length = 0; last = performance.now(); }); // time spent in another tab is not slowness
  if (matchMedia('(pointer: coarse)').matches) $('hint').textContent = 'Hold a finger where the sheep should go';
  function step(now) {
    const real = (now - last) / 1000, dt = min(0.05, real); last = now; frame++; if (!still) clock += dt;
    if (frame > 4) { // past the first frames, which compile the shaders
      times.push(real); since += real; // judged by the middle one of many, so that a single hitch costs no detail
      if (since > 2.5 && times.length > 2) { pace = times.sort((a, b) => a - b)[times.length >> 1]; if (locked) slow = false; else if (pace > 1 / (level ? 42 : 55) && level < LEVELS.length - 1) { level = pace > 1 / 14 ? LEVELS.length - 1 : level + 1; fit(); } else if (pace > 1 / 12) { $('hint').textContent = 'No graphics acceleration here: the 2D version will run far better'; $('hint').classList.remove('seen'); slow = true; } since = 0; times.length = 0; }
    }
    if (now - shown > 500) { shown = now; $('fps').textContent = `${Math.round(1 / pace)} fps`; }

    // where it is wanted
    const front = [hero.x + sin(hero.yaw) * Pet.reach, hero.y + cos(hero.yaw) * Pet.reach]; let to = front;
    if (strollUntil > now) { const a = now / 420; to = [cam.x + cos(a) * 130, cam.z + sin(a) * 130]; hero.still = 0; } else if (point.on) to = ground(point.x, point.y);
    let dx = to[0] - hero.x, dz = to[1] - hero.y; const d = hypot(dx, dz) || 1; if (d > AHEAD) { dx *= AHEAD / d; dz *= AHEAD / d; if (!hero.action) hero.still = 0; } hero.aim = [hero.x + dx, hero.y + dz];
    const { pose, x, y: z } = hero.update(dt); [hero.x, hero.y] = world.push(x, z, 20);
    const pond = pondAt(hero.x, hero.y), wet = !!pond && shore(pond, hero.x, hero.y) < 1.0, y = max(height(hero.x, hero.y), wet ? pond.level - 17 : -1e9), p = { ...pose, pitch: pose.pitch + (hero.action ? 0 : slope(hero.x, hero.y, pose.yaw)) };
    words(p, me.pose(0, p, hero.x, y, hero.y), hero.x, y, hero.y); me.done(1);

    // the camera stands still while the sheep is near its middle, and is pulled along when it goes further
    const loose = cam.behind ? 20 : 150, ox = hero.x - cam.x, oz = hero.y - cam.z, o = hypot(ox, oz); if (o > loose) { const k = (o - loose) / o * (1 - Math.exp(-9 * dt)); cam.x += ox * k; cam.z += oz * k; if (!slow) $('hint').classList.add('seen'); }
    cam.y += (height(cam.x, cam.z) - cam.y) * (1 - Math.exp(-5 * dt)); if (cam.behind && hero.speed > 40) cam.turn += wrap(hero.yaw + PI - cam.turn) * (1 - Math.exp(-1.7 * dt));
    cam.turn += ((turn.ArrowLeft || 0) - (turn.ArrowRight || 0)) * 1.6 * dt; cam.tilt = clamp(cam.tilt + ((turn.ArrowUp || 0) - (turn.ArrowDown || 0)) * dt, 0.1, 1.35);
    const X = cam.x + sin(cam.turn) * cos(cam.tilt) * cam.far, Z = cam.z + cos(cam.turn) * cos(cam.tilt) * cam.far; camera.position.set(X, max(cam.y + 34 + sin(cam.tilt) * cam.far, height(X, Z) + 26), Z); camera.lookAt(cam.x, cam.y + 34, cam.z); camera.updateMatrixWorld();

    if (frame % 20 === 0) gather(); graze(dt, frame); world.around(cam.x, cam.z, false); const N = World.looks.night; N.value += clamp(dark - N.value, -dt / 1.6, dt / 1.6); world.update(clock, [hero.x, y, hero.y], [cam.x, cam.z], camera, wet); if (composer) composer.render(dt); else renderer.render(scene, camera);
  }
  // ---- index.html#lab: the same three places each time, every effect on a switch, the detail held still
  const PLACES = { above: [0, 0, 0, 0.5, 620], behind: [0, 0, 2.6, 0.24, 330], pond: [0, 0, 1.2, 0.3, 520] };
  function look(name) { let [x, z, turn, tilt, far] = PLACES[name]; if (name === 'pond') { const m = marksNear(0, 0, 3500).find((q) => q.kind === 'pond'); x = m.x + m.r * 1.2; z = m.z + 40; } Object.assign(hero, { x, y: z, aim: [x, z], action: null, still: 0 }); Object.assign(cam, { x, z, y: height(x, z), turn, tilt, far, behind: false }); herd.clear(); world.around(x, z, true); gather(); show(); }
  function set(name, on) { fx[name] = on; effects(); } function hold(n) { locked = true; level = n; since = 0; times.length = 0; fit(); }
  if (location.hash === '#lab') {
    const lab = $('lab'), add = (label, click, on) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (on !== undefined) b.setAttribute('aria-pressed', on); b.onclick = () => click(b); lab.append(b); return b; }; lab.hidden = false;
    for (const [name, label] of [['above', 'Above'], ['behind', 'Low'], ['pond', 'Pond']]) add(label, () => look(name));
    for (const [name, label] of [['blob', 'Round shades (detail 4)'], ['fluff', 'Wool'], ['far', 'Simple far sheep'], ['pond', 'Water'], ['leaves', 'Leaf shade'], ['clouds', 'Cloud shade'], ['lens', 'Lens (detail 0)']]) add(label, (b) => { set(name, !fx[name]); b.setAttribute('aria-pressed', fx[name]); }, true);
    const all = LEVELS.map((_, n) => add(`Detail ${n}`, () => { hold(n); all.forEach((b, i) => b.setAttribute('aria-pressed', i === n)); }, n === 0)); locked = true;
  }
  function start() { signs.z = sign('z', '#1d2a14', 17); signs.star = sign('★', '#e0a21b', 20); signs.baa = sign('BAA!', '#2f5424', 32); world.around(0, 0, true); gather(); last = performance.now(); renderer.setAnimationLoop(step); }
  Promise.race([document.fonts.load('800 84px "Baloo 2"'), new Promise((r) => setTimeout(r, 900))]).then(start, start);
  window.view3d = { hero, cam, renderer, world, herd, scene, camera, look, set, hold, hour, draw: () => (composer ? composer.render(0) : renderer.render(scene, camera)), state: () => ({ level, fps: Math.round(1 / pace) }) };
})();
