/* Input, camera and the frame loop. How it swings is forest.js, how it behaves ../../follow.js, unchanged. */
(function () {
  'use strict';
  const T = THREE, { sin, cos, PI, hypot, min, max, exp, round, atan2 } = Math, { K, TOP } = Forest, { clamp, wrap } = sticker(24);
  const $ = (id) => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)').matches, Pet = { ...Gibbon, steer: Forest.steer, lean: Forest.lean };
  let renderer; try { renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); } catch { $('sorry').hidden = false; return; }
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, 20, 9000), world = new World(scene), ape = new Ape(scene);

  const point = { on: false, x: 0, y: 0 }, hero = new Follow(Pet, 0, 0, K), START = { turn: 0.5, tilt: 0.16, far: 640 }, cam = { at: [0, 560, 0], behind: false, ...START }; hero.goal = null; hero.swing = new Forest.Swing(0, 560, 0);
  const seen = new T.Vector3(); let wish = null;
  function pick() { // the vine under the pointer, a near one rather than a far one; the last choice stays unless another is clearly better
    const s = hero.swing, half = innerHeight / 2; let least = Infinity, best = null; for (const h of s.holds) { const d = hypot(h.at[0] - s.p[0], h.at[1] - s.p[1], h.at[2] - s.p[2]); if (d > 1100) continue; seen.set(...h.at).project(camera); if (seen.z > 1 || Math.abs(seen.x) > 1.2) continue; const cost = hypot((seen.x + 1) * innerWidth / 2 - point.x, (1 - seen.y) * half - point.y - 20) + 0.07 * d - (h === wish ? 14 : 0); if (cost < least) { least = cost; best = h; } } return best;
  }

  // ---- words and stars round the head
  const signs = {}, sign = (word, colour, size, n = 4) => { const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = cv.height = 128; c.font = '800 84px "Baloo 2", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 18; c.strokeStyle = '#fffdf8'; c.strokeText(word, 64, 68); c.fillStyle = colour; c.fillText(word, 64, 68); const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace; return Array.from({ length: n }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthTest: false, fog: false })); s.scale.set(size, size, 1); s.renderOrder = 9; s.visible = false; scene.add(s); return s; }); };
  function words(p, k) {
    const w = 1, rx = cos(cam.turn), rz = -sin(cam.turn), show = (s, a, dx, dy) => { s.visible = a > 0.02; s.material.opacity = clamp(a); s.position.set(k.head[0] + dx * rx, k.head[1] + dy, k.head[2] + dx * rz); };
    signs.z.forEach((s, i) => { const u = (p.fx + i / 4) % 1; show(s, p.zzz * sin(PI * u), (24 + 20 * u) * w, 12 + 36 * u); }); signs.star.forEach((s, i) => { const a = (p.fx + i / 4) * PI * 2; show(s, p.stars, 32 * cos(a), 18 + 9 * sin(a)); }); signs.note.forEach((s, i) => { const u = p.fx * 1.6 - i * 0.2; show(s, u > 0 && u < 1 ? p.notes * min(1, (1 - u) * 3) : 0, (26 + 36 * u) * w, 6 + 42 * u + 7 * sin(i * 2 + 5 * u)); });
  }

  // ---- input
  let dragged = 0, holdTimer = 0, loadTimer = 0, lastDown = 0, strollUntil = 0;
  const onHud = (e) => e.target.closest?.('header, #moves, #lab');
  const at = (e) => { point.on = !onHud(e); point.x = e.clientX; point.y = e.clientY; $('drop').toggleAttribute('hidden', !point.on); $('drop').style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; hero.move(e.clientX, e.clientY, e.timeStamp / 1000); };
  addEventListener('pointermove', (e) => { if (e.buttons & 2) { cam.behind = false; show(); cam.turn -= e.movementX * 0.006; cam.tilt = clamp(cam.tilt + e.movementY * 0.004, -0.5, 0.8); dragged += hypot(e.movementX, e.movementY); return; } strollUntil = 0; at(e); });
  addEventListener('pointerdown', (e) => {
    if (onHud(e)) return; strollUntil = 0; if (e.button === 2) { dragged = 0; return; } at(e); if (e.button) return;
    const twice = e.timeStamp - lastDown < 320; lastDown = twice ? 0 : e.timeStamp; hero.play(twice ? Pet.on.double : Pet.on.click); clearTimeout(holdTimer); holdTimer = setTimeout(() => hero.play(Pet.on.hold), 480);
  });
  for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, (e) => { clearTimeout(holdTimer); if (e.pointerType === 'touch') { point.on = false; $('drop').toggleAttribute('hidden', true); } if (n === 'pointerup' && e.button === 2 && dragged < 6 && !onHud(e)) hero.play(Pet.on.right); });
  document.addEventListener('pointerleave', () => { point.on = false; $('drop').toggleAttribute('hidden', true); }); addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('wheel', (e) => { cam.far = clamp(cam.far * exp(e.deltaY * 0.0011), 330, 1500); }, { passive: true });
  const turn = {}; addEventListener('keydown', (e) => { turn[e.key] = 1; }); addEventListener('keyup', (e) => { turn[e.key] = 0; }); addEventListener('blur', () => { for (const k in turn) turn[k] = 0; });
  const show = () => { $('orbit').setAttribute('aria-pressed', !cam.behind); $('behind').setAttribute('aria-pressed', cam.behind); }; $('orbit').onclick = () => { Object.assign(cam, START, { behind: false }); show(); }; $('behind').onclick = () => { Object.assign(cam, { behind: true, tilt: 0.1, far: 520 }); show(); }; show();
  const hours = ['dusk', 'dawn', 'day'].map($), hour = (n, now) => { world.goal = n; if (now) world.hour = n - 1e-6; hours.forEach((b, i) => b.setAttribute('aria-pressed', i === n)); }; hours.forEach((b, i) => { b.onclick = () => hour(i); }); hour(0);
  for (const [name, label] of [['walk', 'Swing'], [Pet.on.click, 'Grab'], [Pet.on.right, 'Throw'], [Pet.on.hold, 'Sing'], [Pet.on.double, 'Somersault'], [Pet.on.scroll, 'Twirl'], [Pet.on.soft, 'Wave'], [Pet.on.hard, 'Tangled'], ['stretch', 'Show off'], ['loading', 'Load'], ['sleep', 'Rest']]) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; $('moves').append(b);
    b.onclick = () => { if (name === 'walk') strollUntil = performance.now() + 5000; else if (name === 'sleep') { hero.action = null; hero.still = 99; } else if (name === 'loading') { hero.action = null; hero.loading = true; clearTimeout(loadTimer); loadTimer = setTimeout(() => { hero.loading = false; }, 3000); } else hero.play(name); };
  }

  // ---- frames. The detail comes down until the computer keeps up
  const LEVELS = [2, 1.25, 1, 0.85, 0.7]; let last = 0, frame = 0, clock = 0, shown = 0, slow = false, level = 0, locked = false, pace = 1 / 60, since = 0; const times = [];
  function fit() { const r = min(devicePixelRatio, LEVELS[level]); renderer.setPixelRatio(r); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); World.looks.screen.value.set(innerWidth * r, innerHeight * r, r); world.casts.visible = level < 3; }
  addEventListener('resize', fit); fit(); document.addEventListener('visibilitychange', () => { frame = 0; since = 0; times.length = 0; last = performance.now(); }); // time spent in another tab is not slowness
  if (matchMedia('(pointer: coarse)').matches) $('hint').textContent = 'Hold a finger where the gibbon should go';
  function step(now) {
    const real = (now - last) / 1000, dt = clamp(real, 0.001, 0.05); last = now; frame++; if (!still) clock += dt;
    if (frame > 4) { // past the first frames, which compile the shaders
      times.push(real); since += real; // judged by the middle one of many, so that a single hitch costs no detail
      if (since > 2.5 && times.length > 2) { pace = times.sort((a, b) => a - b)[times.length >> 1]; if (locked) slow = false; else if (pace > 1 / 42 && level < LEVELS.length - 1) { level = pace > 1 / 14 ? LEVELS.length - 1 : level + 1; fit(); } else if (pace > 1 / 12) { $('hint').textContent = 'No graphics acceleration here: the 2D version will run far better'; $('hint').classList.remove('seen'); slow = true; } since = 0; times.length = 0; }
    }
    if (now - shown > 500) { shown = now; $('fps').textContent = `${round(1 / pace)} fps`; }

    // where it is wanted
    const s = hero.swing; if (strollUntil > now) { const a = now / 2600, to = [s.p[0] + sin(a) * 620, 560 + 240 * sin(now / 1700), s.p[2] + cos(a) * 620]; wish = s.holds.reduce((m, h) => { const d = hypot(...h.at.map((v, i) => v - to[i])); return d < m[0] ? [d, h] : m; }, [Infinity, null])[1]; hero.still = 0; } else wish = point.on ? pick() : null;
    hero.goal = wish; if (s.going && !hero.action) hero.still = 0;
    const { pose } = hero.update(dt), at = s.p, { v, s: u } = s.hold, [a, b] = [v.at(max(0, u - 0.02)), v.at(min(1, u + 0.02))], run = hypot(...b.map((q, i) => q - a[i])) || 1, grip = b.map((q, i) => (q - a[i]) / run); if (s.caught) { World.looks.gust.value = 1; world.rustle(s.pin); }
    watch += (clamp(wrap(cam.turn - s.turn), -1.2, 1.2) * (s.going || s.flying ? 0 : 1) - watch) * (1 - exp(-4 * dt)); /* at rest it looks round to the viewer */ const bones = ape.pose({ ...pose, look: pose.look + watch }, at, s.turn, s.flying ? -1 : s.hand, Math.abs(grip[1]) > 0.8 ? [cos(s.turn), 0, -sin(s.turn)] : grip, camera); words(pose, bones);
    ring.visible = !!wish && wish !== s.hold; if (ring.visible) { ring.position.set(...wish.v.at(wish.s)); ring.scale.setScalar(26 + 4 * sin(now / 160)); }

    // the camera waits while the gibbon is near its middle, and is pulled along when it goes further
    const loose = cam.behind ? 25 : 90, o = at.map((q, i) => q - cam.at[i]), l = hypot(...o); if (l > loose) { const k = (l - loose) / l * (1 - exp(-5 * dt)); o.forEach((q, i) => { cam.at[i] += q * k; }); if (!slow) $('hint').classList.add('seen'); }
    if (cam.behind && hypot(s.v[0], s.v[2]) > 120) cam.turn += wrap(s.turn + PI - cam.turn) * (1 - exp(-1.3 * dt)); cam.turn += ((turn.ArrowLeft || 0) - (turn.ArrowRight || 0)) * 1.6 * dt; cam.tilt = clamp(cam.tilt + ((turn.ArrowUp || 0) - (turn.ArrowDown || 0)) * dt, -0.5, 0.8);
    const [x, y, z] = cam.at; camera.position.set(x + sin(cam.turn) * cos(cam.tilt) * cam.far, max(45, y + sin(cam.tilt) * cam.far), z + cos(cam.turn) * cos(cam.tilt) * cam.far); camera.lookAt(x, y, z); camera.updateMatrixWorld();
    world.update(clock, dt, at, camera); renderer.render(scene, camera);
  }
  let watch = 0; const ring = sign('○', '#e0637c', 26, 1)[0];

  // ---- index.html#lab: the same places each time, every part of the drawing on a switch, the detail held still
  const rock = (() => { for (let n = 0; ; n++) for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const t = Forest.tree(i, j); if (t.rock) return t; } })(), old = Forest.around(0, 0, 9000).filter((c) => c.gate).map((c) => c.gate).sort((a, b) => hypot(a.x, a.z) - hypot(b.x, b.z))[0], PLACES = { gate: [old.x + 260 * sin(old.turn), 420, old.z + 260 * cos(old.turn), old.turn + 0.5, 0.25, 760], gateSide: [old.x + 260 * sin(old.turn), 420, old.z + 260 * cos(old.turn), old.turn + 1.35, 0.5, 700], vines: [0, 560, 0, 0.5, 0.16, 700], back: [0, 560, 0, 0.5 + PI, 0.16, 700], face: [0, 560, 0, 0.5, 0.05, 340], ground: [0, 230, 0, 1.2, 0.12, 620], fall: [rock.x + 60, 600, rock.z + 330, 0.15, 0.1, 800], top: [0, 980, 0, 0.5, 0.6, 900], up: [0, 420, 0, 2.2, -0.35, 560] };
  function look(name) { const [x, y, z, turn, tilt, far] = PLACES[name], s = hero.swing = new Forest.Swing(x, y, z); wish = null; point.on = false; Object.assign(hero, { goal: null, action: null, still: 0 }); Object.assign(cam, { at: s.p.slice(), turn, tilt, far, behind: false }); show(); }
  function hold(n) { locked = true; level = n; since = 0; times.length = 0; fit(); }
  if (location.hash === '#lab') {
    const lab = $('lab'), add = (label, click, on) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (on !== undefined) b.setAttribute('aria-pressed', on); b.onclick = () => click(b); lab.append(b); return b; }, flip = (b, on) => b.setAttribute('aria-pressed', on); lab.hidden = false; locked = true;
    for (const [name, label] of [['vines', 'Vines'], ['back', 'Other side'], ['face', 'Close'], ['ground', 'Ground'], ['fall', 'Waterfall'], ['gate', 'Gate'], ['top', 'From above'], ['up', 'From below']]) add(label, () => look(name));
    for (const [key, label] of [['grain', 'Paper grain'], ['edges', 'Cut edges']]) add(label, (b) => { const v = World.looks[key]; v.value = 1 - v.value; flip(b, !!v.value); }, true); for (const [key, label] of [['plants', 'Plants'], ['casts', 'Paper shade'], ['leaves', 'Vine leaves'], ['beams', 'Sunbeams'], ['flies', 'Fireflies']]) add(label, (b) => { const m = world[key]; m.visible = !m.visible; flip(b, m.visible); }, true);
  }
  function start() { signs.z = sign('z', '#17121a', 19); signs.star = sign('★', '#e0a21b', 20); signs.note = sign('♪', '#c9472a', 24); last = performance.now(); renderer.setAnimationLoop(step); }
  Promise.race([document.fonts.load('800 84px "Baloo 2"'), new Promise((r) => setTimeout(r, 900))]).then(() => world.ready).then(start, start);
  window.view3d = { hero, cam, renderer, world, scene, camera, look, hold, hour, state: () => ({ level, fps: round(1 / pace) }) };
})();
