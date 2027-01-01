/* Input, camera and the frame loop. The fox's behaviour is ../../follow.js, unchanged: here one unit of the skeleton is one unit of the world. */
(function () {
  'use strict';
  const T = THREE, { sin, cos, PI, hypot, atan2, min, max, abs, floor, tan } = Math, { push, height, oases } = Land, { wrap, clamp, SE } = sticker(24);
  const $ = (id) => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const Pet = { ...Fennec, SE: 1 };

  let renderer; try { renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, stencil: true, powerPreference: 'high-performance' }); } catch { $('sorry').hidden = false; return; }
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, 8, 9000), world = new World(scene), fox = new Fox(scene);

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
  const cam = { x: 0, z: 0, y: height(0, 0), turn: 0, tilt: 0.5, far: 480, behind: false };

  // ---- words and stars round the head
  const signs = {}, sign = (word, colour, size) => { const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = 256; cv.height = 128; c.font = '800 84px "Baloo 2", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 18; c.strokeStyle = '#fffdf8'; c.strokeText(word, 128, 68); c.fillStyle = colour; c.fillText(word, 128, 68); const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace; return Array.from({ length: word === 'YIP!' ? 1 : 4 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthTest: false, fog: false })); s.scale.set(size * 2, size, 1); s.renderOrder = 9; s.visible = false; scene.add(s); return s; }); };
  function words(p, k, x, y, z) {
    const right = [cos(cam.turn), 0, -sin(cam.turn)], show = (s, a, dx, dy) => { s.visible = a > 0.02; s.material.opacity = a; s.position.set(k.head[0] + x + right[0] * dx, k.head[1] + y + dy, k.head[2] + z + right[2] * dx); };
    signs.z.forEach((s, i) => { const u = (p.fx + i / 4) % 1; show(s, p.zzz * sin(PI * u), 16 + 20 * u, 22 + 38 * u); }); signs.star.forEach((s, i) => { const a = (p.fx + i / 4) * PI * 2; show(s, p.stars, 28 * cos(a), 26 + 8 * sin(a)); }); show(signs.yip[0], clamp(p.woof), 0, 62 + 5 * p.woof);
  }

  // ---- input
  let dragged = 0, holdTimer = 0, loadTimer = 0, lastDown = 0, strollUntil = 0, fingers = 0;
  const onHud = (e) => e.target.closest?.('header, #moves, #views, #lab');
  const at = (e) => { point.on = !onHud(e); point.x = e.clientX; point.y = e.clientY; $('drop').toggleAttribute('hidden', !point.on); $('drop').style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; hero.move(e.clientX, e.clientY, e.timeStamp / 1000); };
  addEventListener('pointermove', (e) => { if (e.buttons & 2) { cam.behind = false; show(); cam.turn -= e.movementX * 0.006; cam.tilt = clamp(cam.tilt + e.movementY * 0.004, 0.1, 1.35); dragged += hypot(e.movementX, e.movementY); return; } strollUntil = 0; at(e); });
  addEventListener('pointerdown', (e) => {
    if (onHud(e)) return; if (e.pointerType === 'touch') fingers++; strollUntil = 0; if (e.button === 2) { dragged = 0; return; } at(e); if (e.button) return;
    const twice = e.timeStamp - lastDown < 320; lastDown = twice ? 0 : e.timeStamp; hero.play(twice ? Pet.on.double : Pet.on.click); clearTimeout(holdTimer); holdTimer = setTimeout(() => hero.play(Pet.on.hold), 480);
  });
  for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, (e) => { clearTimeout(holdTimer); if (e.pointerType === 'touch') { point.on = false; $('drop').toggleAttribute('hidden', true); } if (n === 'pointerup' && e.button === 2 && dragged < 6 && !onHud(e)) hero.play(Pet.on.right); });
  document.addEventListener('pointerleave', () => { point.on = false; $('drop').toggleAttribute('hidden', true); }); addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('wheel', (e) => { cam.far = clamp(cam.far * Math.exp(e.deltaY * 0.0011), 240, 1500); }, { passive: true });
  const turn = {}; addEventListener('keydown', (e) => { turn[e.key] = 1; }); addEventListener('keyup', (e) => { turn[e.key] = 0; }); addEventListener('blur', () => { for (const k in turn) turn[k] = 0; });
  const show = () => { $('orbit').setAttribute('aria-pressed', !cam.behind); $('behind').setAttribute('aria-pressed', cam.behind); };
  $('orbit').onclick = () => { cam.behind = false; Object.assign(cam, { turn: 0, tilt: 0.5, far: 480 }); show(); }; $('behind').onclick = () => { cam.behind = true; Object.assign(cam, { tilt: 0.24, far: 330 }); show(); }; show();
  let dark = 0; const hour = (n, now) => { dark = n; if (now || still) World.looks.night.value = n; $('day').setAttribute('aria-pressed', !n); $('night').setAttribute('aria-pressed', !!n); }; $('day').onclick = () => hour(0); $('night').onclick = () => hour(1); hour(0);
  for (const [name, label] of [['walk', 'Move'], [Pet.on.click, 'Pounce'], [Pet.on.right, 'Stomp'], [Pet.on.hold, 'Dig'], [Pet.on.double, 'Yip'], [Pet.on.scroll, 'Whirl'], [Pet.on.soft, 'Play'], [Pet.on.hard, 'Dizzy'], ['stretch', 'Stretch'], ['loading', 'Load'], ['sleep', 'Rest']]) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; $('moves').append(b);
    b.onclick = () => { if (name === 'walk') strollUntil = performance.now() + 2600; else if (name === 'sleep') { hero.action = null; hero.still = 99; } else if (name === 'loading') { hero.action = null; hero.loading = true; clearTimeout(loadTimer); loadTimer = setTimeout(() => { hero.loading = false; }, 3000); } else hero.play(name); };
  }

  const slope = (x, z, yaw) => { const a = sin(yaw) * 18, b = cos(yaw) * 18; return atan2(height(x + a, z + b) - height(x - a, z - b), 36) * 0.9; };
  const up = {}; function tread(pose, k, water) { // a print where a paw comes down, and sand thrown up when it comes down hard
    for (const n of ['fl', 'fr', 'bl', 'br']) { const [a, c, b] = k.legs[n].paw, x = hero.x + a, z = hero.y + b, high = c - 5 + height(hero.x, hero.y) - height(x, z); if (high > 3.5) { up[n] = true; continue; } if (!up[n] || high > 2) continue; up[n] = false; if (Land.shore(water, x, z) < 1.05) continue; world.print(x, z, pose.yaw); if (hero.speed > 130 || ['pounce', 'stomp', 'dig', 'whirl', 'play'].includes(hero.action)) for (let i = 0; i < 2; i++) world.puff(x + 8 * i - 4, z); }
  }

  // ---- frames. The detail comes down until the computer keeps up
  const LEVELS = [2, 1.25, 1, 0.7]; let last = 0, frame = 0, clock = 0, shown = 0, slow = false, level = 0, locked = false, pace = 1 / 60, since = 0; const times = [];
  function fit() { const r = min(devicePixelRatio, LEVELS[level]); renderer.setPixelRatio(r); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); World.looks.screen.value.set(innerWidth * r, innerHeight * r, r); }
  addEventListener('resize', fit); fit(); document.addEventListener('visibilitychange', () => { frame = 0; since = 0; times.length = 0; last = performance.now(); }); // time spent in another tab is not slowness
  if (matchMedia('(pointer: coarse)').matches) $('hint').textContent = 'Hold a finger where the fox should go';
  function step(now) {
    const real = (now - last) / 1000, dt = min(0.05, real); last = now; frame++; if (!still) clock += dt;
    if (frame > 4) { // past the first frames, which compile the shaders
      times.push(real); since += real; // judged by the middle one of many, so that a single hitch costs no detail
      if (since > 2.5 && times.length > 2) { pace = times.sort((a, b) => a - b)[times.length >> 1]; if (locked) slow = false; else if (pace > 1 / 42 && level < LEVELS.length - 1) { level = pace > 1 / 14 ? LEVELS.length - 1 : level + 1; fit(); } else if (pace > 1 / 12) { $('hint').textContent = 'No graphics acceleration here: the 2D version will run far better'; $('hint').classList.remove('seen'); slow = true; } since = 0; times.length = 0; }
    }
    if (now - shown > 500) { shown = now; $('fps').textContent = `${Math.round(1 / pace)} fps`; }

    // where it is wanted
    const front = [hero.x + sin(hero.yaw) * Pet.reach, hero.y + cos(hero.yaw) * Pet.reach]; let to = front;
    if (strollUntil > now) { const a = now / 420; to = [cam.x + cos(a) * 130, cam.z + sin(a) * 130]; hero.still = 0; } else if (point.on) to = ground(point.x, point.y);
    let dx = to[0] - hero.x, dz = to[1] - hero.y; const d = hypot(dx, dz) || 1; if (d > AHEAD) { dx *= AHEAD / d; dz *= AHEAD / d; if (!hero.action) hero.still = 0; } hero.aim = [hero.x + dx, hero.y + dz];
    const [water] = oases(hero.x, hero.y, 1); hero.sound = [water.x, hero.y + (water.z - hero.y) * SE]; // standing still, its ears find the nearest water
    const { pose, x, y: z } = hero.update(dt); [hero.x, hero.y] = push(x, z, 30); const p = { ...pose, pitch: pose.pitch + (hero.action ? 0 : slope(hero.x, hero.y, pose.yaw)) }, bones = fox.pose(p, hero.x, height(hero.x, hero.y), hero.y, camera); words(pose, bones, hero.x, height(hero.x, hero.y), hero.y); tread(pose, bones, water);

    // the camera stands still while the fox is near its middle, and is pulled along when it goes further
    const loose = cam.behind ? 20 : 150, ox = hero.x - cam.x, oz = hero.y - cam.z, o = hypot(ox, oz); if (o > loose) { const k = (o - loose) / o * (1 - Math.exp(-9 * dt)); cam.x += ox * k; cam.z += oz * k; if (!slow) $('hint').classList.add('seen'); }
    cam.y += (height(cam.x, cam.z) - cam.y) * (1 - Math.exp(-5 * dt)); if (cam.behind && hero.speed > 40) cam.turn += wrap(hero.yaw + PI - cam.turn) * (1 - Math.exp(-1.7 * dt));
    cam.turn += ((turn.ArrowLeft || 0) - (turn.ArrowRight || 0)) * 1.6 * dt; cam.tilt = clamp(cam.tilt + ((turn.ArrowUp || 0) - (turn.ArrowDown || 0)) * dt, 0.1, 1.35);
    const X = cam.x + sin(cam.turn) * cos(cam.tilt) * cam.far, Z = cam.z + cos(cam.turn) * cos(cam.tilt) * cam.far; camera.position.set(X, max(cam.y + 44 + sin(cam.tilt) * cam.far, height(X, Z) + 26), Z); camera.lookAt(cam.x, cam.y + 44, cam.z); camera.updateMatrixWorld();

    const N = World.looks.night; N.value += clamp(dark - N.value, -dt / 1.6, dt / 1.6); world.update(clock, cam.x, cam.z, [hero.x, hero.y, pose.y, 1], camera); renderer.render(scene, camera);
  }
  // ---- index.html#lab: the same places each time, every part of the drawing on a switch, the detail held still
  const PLACES = { den: [0, 0, 0, 0.5, 560], low: [0, 0, 0.35, 0.14, 380], face: [0, 40, 0, 0.2, 210], water: [560, -380, -0.5, 0.36, 620], rocks: [0, 0, 0.3, 0.3, 800], tree: [0, 0, 0.5, 0.12, 620], treeTop: [0, 0, 2.2, 0.9, 700], dead: [0, 0, 0.9, 0.15, 420], thorn: [0, 0, 0.9, 0.35, 300] };
  const find = () => { for (let n = 1; n < 9; n++) for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const m = Land.plan(i, j).find((o) => o.kind === 'mesa'); if (m) return [m.x - 60, m.z + 320]; } };
  function look(name) { let [x, z, turn, tilt, far] = PLACES[name]; if (name === 'rocks') [x, z] = find(); const kind = { tree: 'acacia', treeTop: 'acacia', dead: 'dead', thorn: 'thorn' }[name]; if (kind) { const o = Land.near(0, 0, 5).filter((q) => q.kind === kind).sort((a, b) => hypot(a.x, a.z) - hypot(b.x, b.z))[0]; [x, z] = [o.x + 90 * cos(turn), o.z - 90 * sin(turn)]; } Object.assign(hero, { x, y: z, aim: [x, z], action: null, still: 0 }); Object.assign(cam, { x, z, y: height(x, z), turn, tilt, far, behind: false }); world.around(x, z, true); show(); }
  function hold(n) { locked = true; level = n; since = 0; times.length = 0; fit(); }
  if (location.hash === '#lab') {
    const lab = $('lab'), add = (label, click, on) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (on !== undefined) b.setAttribute('aria-pressed', on); b.onclick = () => click(b); lab.append(b); return b; }, flip = (b, on) => b.setAttribute('aria-pressed', on); lab.hidden = false; locked = true;
    for (const [name, label] of [['den', 'Den'], ['low', 'Low'], ['face', 'Close'], ['water', 'Oasis'], ['rocks', 'Rocks'], ['tree', 'Tree'], ['treeTop', 'Tree, above'], ['dead', 'Dead tree'], ['thorn', 'Thorn']]) add(label, () => look(name));
    for (const [key, label] of [['strokes', 'Brush'], ['ripples', 'Ripples']]) add(label, (b) => { const v = World.looks[key]; v.value = 1 - v.value; flip(b, !!v.value); }, true); for (const [key, label] of [['plants', 'Plants'], ['casts', 'Plant shade'], ['prints', 'Tracks'], ['drift', 'Blown sand']]) add(label, (b) => { const m = world[key]; m.visible = !m.visible; flip(b, m.visible); }, true);
  }
  function start() { signs.z = sign('z', '#33211c', 17); signs.star = sign('★', '#e0a21b', 20); signs.yip = sign('YIP!', '#14716f', 30); world.around(0, 0, true); last = performance.now(); renderer.setAnimationLoop(step); }
  Promise.race([document.fonts.load('800 84px "Baloo 2"'), new Promise((r) => setTimeout(r, 900))]).then(start, start);
  window.view3d = { hero, cam, renderer, world, scene, camera, look, hold, hour, draw: () => renderer.render(scene, camera), state: () => ({ level, fps: Math.round(1 / pace) }) };
})();
