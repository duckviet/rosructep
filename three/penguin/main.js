/* Input, camera and the frame loop. How the penguin waddles, slides and flies is land.js, how it behaves ../../follow.js, unchanged. */
(function () {
  'use strict';
  const T = THREE, { sin, cos, PI, hypot, min, max, exp, round, atan2, abs } = Math, { height, ice, runX, LONG } = Snow, { clamp, wrap } = sticker(24);
  const $ = (id) => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)').matches, Pet = { ...Penguin, steer: Snow.steer, lean: Snow.lean };
  let renderer; try { renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, stencil: true, powerPreference: 'high-performance' }); } catch { $('sorry').hidden = false; return; }
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(46, 1, 6, 9000), world = new World(scene), bird = new Bird(scene);

  const START = { tilt: 0.36, far: 340 }, point = { on: false, x: 0, y: 0 }, hero = new Follow(Pet, 0, 0, 1), cam = { at: [0, 0, 0], behind: true, turn: PI + 0.5, lift: 0, over: 0, spin: 0, fast: 0, ...START };
  const put = (x, z, yaw) => { hero.ride = Snow.start(...Snow.push(x, z).slice(0, 2), yaw); hero.yaw = yaw; hero.action = null; hero.still = 0; cam.at = hero.ride.p.slice(); cam.lift = null; world.from = null; world.around(x, z, true); };
  const down = (k) => k * LONG - 60 * sin(1), SPOTS = { summit: () => { const k = round((hero.ride.p[2] - 800) / LONG); return [runX(0, down(k) + 90), down(k) + 90, 0]; }, lake: () => { const [x, z] = Snow.camp(round(hero.ride.p[0] / 4398), Math.floor(hero.ride.p[2] / LONG)); return [x - 230, z + 110, 0.25]; } };

  // ---- words, hearts and stars round the head
  const signs = {}, sign = (word, colour, size, n = 4) => { const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = cv.height = 128; c.font = '800 84px "Baloo 2", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 18; c.strokeStyle = '#fffdf8'; c.strokeText(word, 64, 68); c.fillStyle = colour; c.fillText(word, 64, 68); const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace; return Array.from({ length: n }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthTest: false, fog: false })); s.scale.set(size, size, 1); s.renderOrder = 9; s.visible = false; scene.add(s); return s; }); };
  function words(p, head) { const rx = cos(cam.turn), rz = -sin(cam.turn), rise = (list, a, pace) => list.forEach((s, i) => { const u = (p.fx * pace + i / list.length) % 1; show(s, a * sin(PI * u), 18 * sin(i * 2.4 + 2 * u), 20 + 38 * u); }), show = (s, a, dx, dy) => { s.visible = a > 0.02; s.material.opacity = clamp(a); s.position.set(head[0] + dx * rx, head[1] + dy, head[2] + dx * rz); };
    signs.z.forEach((s, i) => { const u = (p.fx + i / 4) % 1; show(s, p.zzz * sin(PI * u), 16 + 20 * u, 18 + 36 * u); }); signs.star.forEach((s, i) => { const a = (p.fx + i / 4) * PI * 2; show(s, p.stars, 30 * cos(a), 22 + 8 * sin(a)); }); rise(signs.heart, p.heart, 1.4); rise(signs.note, p.notes, 1.6); }

  // ---- input. Where the pointer is from the penguin is where it goes; on the penguin it brakes and stops
  let dragged = 0, holdTimer = 0, loadTimer = 0, lastDown = 0, strollUntil = 0;
  const onHud = (e) => e.target.closest?.('header, #moves, #lab'), at = (e) => { point.on = !onHud(e); point.x = e.clientX; point.y = e.clientY; $('drop').toggleAttribute('hidden', !point.on); $('drop').style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; hero.move(e.clientX, e.clientY, e.timeStamp / 1000); };
  addEventListener('pointermove', (e) => { if (e.buttons & 2) { cam.behind = false; show(); cam.turn -= e.movementX * 0.006; cam.tilt = clamp(cam.tilt + e.movementY * 0.004, 0.06, 1.3); dragged += hypot(e.movementX, e.movementY); return; } strollUntil = 0; at(e); });
  addEventListener('pointerdown', (e) => { if (onHud(e)) return; strollUntil = 0; if (e.button === 2) { dragged = 0; return; } at(e); if (e.button) return; const twice = e.timeStamp - lastDown < 320; lastDown = twice ? 0 : e.timeStamp; if (e.pointerType !== 'touch' || twice) hero.play(twice ? Pet.on.double : Pet.on.click); clearTimeout(holdTimer); if (e.pointerType !== 'touch') holdTimer = setTimeout(() => hero.play(Pet.on.hold), 480); }); // a finger that steers does not peck all the time
  for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, (e) => { clearTimeout(holdTimer); if (e.pointerType === 'touch') { point.on = false; $('drop').toggleAttribute('hidden', true); } if (n === 'pointerup' && e.button === 2 && dragged < 6 && !onHud(e)) hero.play(Pet.on.right); });
  document.addEventListener('pointerleave', () => { point.on = false; $('drop').toggleAttribute('hidden', true); }); addEventListener('contextmenu', (e) => e.preventDefault()); addEventListener('wheel', (e) => { cam.far = clamp(cam.far * exp(e.deltaY * 0.0011), 180, 1200); }, { passive: true });
  const keys = {}; addEventListener('keydown', (e) => { keys[e.key] = 1; if (e.key.startsWith('Arrow')) e.preventDefault(); }); addEventListener('keyup', (e) => { keys[e.key] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
  const show = () => { $('orbit').setAttribute('aria-pressed', !cam.behind); $('behind').setAttribute('aria-pressed', cam.behind); }; $('orbit').onclick = () => { Object.assign(cam, { behind: false, turn: hero.yaw + 0.7, ...START }); show(); }; $('behind').onclick = () => { Object.assign(cam, { behind: true, ...START }); show(); }; show();
  for (const name in SPOTS) $(name).onclick = () => { $('veil').classList.add('on'); setTimeout(() => { point.on = false; const [x, z, yaw] = SPOTS[name](); put(x, z, yaw); Object.assign(cam, { turn: yaw + PI + 0.5, spin: 0, ...START }); $('veil').classList.remove('on'); }, 260); };
  for (const [name, label] of [['walk', 'Slide'], [Pet.on.click, 'Peck'], [Pet.on.right, 'Stomp'], [Pet.on.hold, 'Keep warm'], [Pet.on.double, 'Call'], [Pet.on.scroll, 'Belly spin'], [Pet.on.soft, 'Happy'], [Pet.on.hard, 'Dizzy'], ['stretch', 'Shake'], ['loading', 'Load'], ['sleep', 'Sleep']]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; $('moves').append(b);
    b.onclick = () => { point.on = false; if (name === 'walk') { hero.action = null; strollUntil = performance.now() + 12000; } else if (name === 'sleep') { hero.action = null; hero.still = 99; } else if (name === 'loading') { hero.action = null; hero.loading = true; clearTimeout(loadTimer); loadTimer = setTimeout(() => { hero.loading = false; }, 3000); } else hero.play(name); }; }

  const along = (s) => { const n = round((s.p[0] / 700 + 0.4 * sin(s.p[2] / 900)) / PI), z = s.p[2] + 260; return atan2(runX(n, z) - s.p[0], 260); }; // down the nearest run
  const seen = new T.Vector3(); function wish(now) {
    const s = hero.ride, side = (keys.ArrowRight || 0) - (keys.ArrowLeft || 0); if (keys.ArrowDown) return null; if (side || keys.ArrowUp) return { yaw: s.yaw - side * 0.9, go: 1 };
    if (now < strollUntil) return { yaw: along(s), go: 1 };
    if (!point.on) return null; seen.set(s.p[0], s.p[1] + 34, s.p[2]).project(camera); const h = innerHeight / 2, x = (point.x - (seen.x + 1) * innerWidth / 2) / h, y = ((1 - seen.y) * h - point.y) / h, r = hypot(x, y); if (r < 0.14 || (cam.behind && y < -0.3 && abs(x) < 0.35)) return null; const go = clamp((r - 0.08) / 0.5); if (cam.behind && s.slide && abs(x) < 0.35 && cos(s.yaw) > 0.4 && Snow.run(s.p[0], s.p[2]) < 0.45) return { yaw: along(s) - 1.7 * x, go }; /* straight on means along the run */ return { yaw: cam.turn + PI - (cam.behind ? clamp(1.7 * x, -1.9, 1.9) : atan2(x, y * 1.6)), go };
  }

  // ---- what it leaves in the snow, and throws up
  const foot = [false, false]; let spray = 0; function traces(p, s, b, dt) {
    const lie = s.slide && !s.air, glass = ice(s.p[0], s.p[2]), v = s.speed, burst = (n, wide) => { for (let i = 0; i < n; i++) { const a = i / n * 2 * PI; world.puff(s.p[0] + cos(a) * wide, s.p[1] + 5, s.p[2] + sin(a) * wide); } }; world.slid(s.p[0], s.p[2], s.yaw, lie && v > 20 ? (glass ? 0.3 : 1) : 0);
    if (!s.slide && !s.air && v > 14) [p.footL, p.footR].forEach((l, i) => { if (l > 3) foot[i] = true; else if (foot[i] && l < 1) { foot[i] = false; if (!glass) world.print(b.feet[i][0], b.feet[i][2], s.yaw); } });
    if (s.landed > 130) burst(min(26, 6 + round(s.landed / 22)), 20); if (s.hit > 120) burst(10, 16); spray -= dt; if (lie && v > 210 && spray < 0) { spray = clamp(14 / v, 0.016, 0.06) / (0.5 + 1.6 * abs(s.carve)); const q = abs(s.carve) > 0.15 ? Math.sign(s.carve) : Math.random() < 0.5 ? 1 : -1; world.puff(s.p[0] - sin(s.yaw) * 20 - q * cos(s.yaw) * 18, s.p[1] + 3, s.p[2] - cos(s.yaw) * 20 + q * sin(s.yaw) * 18); }
  }

  // ---- frames. The detail comes down until the computer keeps up
  const LEVELS = [2, 1.25, 1, 0.85, 0.7]; let last = 0, frame = 0, clock = 0, shown = 0, slow = false, level = 0, locked = false, pace = 1 / 60, since = 0, was = ''; const times = [];
  function fit() { const r = min(devicePixelRatio, LEVELS[level]); renderer.setPixelRatio(r); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; World.looks.screen.value.set(innerWidth * r, innerHeight * r, r); }
  addEventListener('resize', fit); fit(); document.addEventListener('visibilitychange', () => { frame = 0; since = 0; times.length = 0; last = performance.now(); }); // time spent in another tab is not slowness
  if (matchMedia('(pointer: coarse)').matches) $('hint').textContent = 'Hold a finger where the penguin should go · downhill it slides';
  function view(dt) { // behind it and above the snow there, which on a slope is higher than where the penguin is
    const s = hero.ride; s.p.forEach((q, i) => { cam.at[i] += (q - cam.at[i]) * (1 - exp(-(i === 1 ? 9 : 14) * dt)); }); cam.spin += ((cam.behind && s.speed > 30 ? clamp(wrap(s.yaw + PI - cam.turn) * (s.slide ? 2.6 : 1.5), -1.9, 1.9) : 0) - cam.spin) * (1 - exp(-7 * dt)); cam.turn += cam.spin * dt; // it may bounce off a tree and turn round at once, the camera may not
    const [x, y, z] = cam.at, fast = cam.fast += ((still ? 0 : clamp((s.speed - 250) / 500)) - cam.fast) * (1 - exp(-2.5 * dt)), far = cam.far * (1 + 0.16 * fast), c = cos(cam.tilt) * far, X = x + sin(cam.turn) * c, Z = z + cos(cam.turn) * c, rise = clamp(height(X, Z) - y, -0.5 * c, 0.8 * c) * 0.85; cam.lift = cam.lift === null ? rise : cam.lift + (rise - cam.lift) * (1 - exp(-5 * dt)); let Y = y + 24 + sin(cam.tilt) * far + cam.lift, need = 0;
    for (let t = 0.45; t <= 1.01; t += 0.11) need = max(need, y + 24 + (height(x + (X - x) * t, z + (Z - z) * t) + 24 - y - 24) / t - Y); cam.over += (need - cam.over) * (1 - exp(-(need > cam.over ? 5 : 2) * dt)); Y = max(Y + cam.over, height(X, Z) + 12); // no bump between the eye and the penguin
    camera.position.set(X, Y, Z); camera.fov = (camera.aspect < 1 ? 60 : 46) + 9 * fast; camera.updateProjectionMatrix(); camera.lookAt(x - sin(cam.turn) * 30, y + 46, z - cos(cam.turn) * 30); camera.updateMatrixWorld();
  }
  function step(now) {
    const real = (now - last) / 1000, dt = clamp(real, 0.001, 0.05); last = now; frame++; if (!still) clock += dt;
    if (frame > 4) { times.push(real); since += real; /* judged by the middle one of many, so that a single hitch costs no detail */ if (since > 2.5 && times.length > 2) { pace = times.sort((a, b) => a - b)[times.length >> 1]; if (locked) slow = false; else if (pace > 1 / 42 && level < LEVELS.length - 1) { level = pace > 1 / 14 ? LEVELS.length - 1 : level + 1; fit(); } else if (pace > 1 / 12) { $('hint').textContent = 'No graphics acceleration here: the 2D version will run far better'; $('hint').classList.remove('seen'); slow = true; } since = 0; times.length = 0; } }
    if (now - shown > 500) { shown = now; $('fps').textContent = `${round(1 / pace)} fps`; }

    const s = hero.ride; s.want = wish(now); if (s.want) { hero.still = 0; if (!slow && s.speed > 260) $('hint').classList.add('seen'); } const { pose } = hero.update(dt), b = bird.pose(pose, s, dt, clock, camera); words(pose, b.head); traces(pose, s, b, dt); if (pose.thud > 0.5 && was !== hero.state) { was = hero.state; for (let i = 0; i < 12; i++) world.puff(s.p[0] + 20 * cos(i), s.p[1] + 4, s.p[2] + 20 * sin(i)); } if (pose.thud < 0.02) was = '';
    cam.tilt = clamp(cam.tilt + ((keys.w || 0) - (keys.s || 0)) * dt, 0.06, 1.3); view(dt); world.update(clock, s, max(0, s.p[1] - height(s.p[0], s.p[2])) + pose.y * 0.6, s.slide ? 1.7 : 1, camera); draw();
  }
  function draw() { renderer.render(scene, camera); }

  // ---- index.html#lab: the same places each time, every part of the drawing on a switch, the detail held still
  const nearest = (kind) => Snow.around(0, 2300, 3400).filter((o) => o.kind === kind).sort((a, b) => hypot(a.x, a.z - 2300) - hypot(b.x, b.z - 2300))[0], PLACES = { top: [0, 90, PI + 0.5, 0.25, 420], face: [0, 90, 0.35, 0.12, 190], side: [0, 90, PI / 2, 0.15, 220], down: ['run', 1100, PI, 0.3, 500], up: ['run', 2700, 0.15, 0.1, 700], camp: [560, 2760, 0.5, 0.2, 560], lake: [0, 2750, PI - 0.2, 0.3, 700], above: [0, 2050, PI, 0.55, 1100], stream: [2100, 3900, 1.9, 0.45, 900], tree: ['fir', 110, 0.5, 0.1, 480], rock: ['rock', 80, 0.5, 0.25, 300], twigs: ['twigs', 50, 0.5, 0.2, 260], grass: ['grass', 50, 0.5, 0.2, 260], berry: ['berry', 50, 0.5, 0.2, 240], ice: ['ice', 90, 0.5, 0.2, 320], pole: ['pole', 50, 0.5, 0.15, 330] };
  function look(name) { let [x, z, turn, tilt, far] = PLACES[name]; if (x === 'run') x = runX(0, z); else if (typeof x === 'string') { const o = nearest(x); x = o.x + z * cos(turn); z = o.z - z * sin(turn); } put(x, z, name === 'face' ? 0.1 : name === 'up' || name === 'camp' ? turn - 0.4 : 0.3); point.on = false; strollUntil = 0; Object.assign(cam, { turn, tilt, far, behind: false }); show(); }
  function hold(n) { locked = true; level = n; since = 0; times.length = 0; fit(); }
  if (location.hash === '#lab') {
    const lab = $('lab'), add = (label, click, on) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (on !== undefined) b.setAttribute('aria-pressed', on); b.onclick = () => click(b); lab.append(b); return b; }, flip = (b, on) => b.setAttribute('aria-pressed', on); lab.hidden = false; locked = true;
    for (const name in PLACES) add(name, () => look(name)); add('Dots', (b) => { const v = World.looks.stipple; v.value = 1 - v.value; flip(b, !!v.value); }, true); for (const [key, label] of [['things', 'Things'], ['casts', 'Shade'], ['trail', 'Groove'], ['flakes', 'Snowfall']]) add(label, (b) => { const m = world[key]; m.visible = !m.visible; flip(b, m.visible); }, true);
  }
  function start() { signs.z = sign('z', '#141b2c', 17); signs.star = sign('★', '#d99a14', 18); signs.heart = sign('♥', '#e2503f', 18, 3); signs.note = sign('♪', '#c9372b', 18, 3); put(0, 90, 0.3); last = performance.now(); renderer.setAnimationLoop(step); }
  Promise.race([document.fonts.load('800 84px "Baloo 2"'), new Promise((r) => setTimeout(r, 900))]).then(() => null).then(start, start);
  window.view3d = { hero, cam, renderer, world, bird, scene, camera, look, put, hold, draw, state: () => ({ level, fps: round(1 / pace) }) };
})();
