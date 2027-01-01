/* Flight, camera and the frame loop. The pointer is where the swallow wants to go: to the side it turns, up and down it climbs and dives. Without a pointer it finds its own way. */
(function () {
  'use strict';
  const T = THREE, { sin, cos, PI, min, max, exp, hypot } = Math, { height, HOME, ROW } = Land, { mixPose, smooth, wrap, clamp } = sticker(48), clips = Swallow.clips, $ = (id) => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer; try { renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); } catch { $('sorry').hidden = false; return; }
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(48, 1, 10, 13000), world = new World(scene), swallow = new Bird(scene);

  const hero = { x: 0, y: height(0, 0) + 230, z: 0, yaw: PI, climb: 0, bank: 0, speed: 430, flap: 1, phase: 0, t: 0, trick: -1, knock: 0, jam: 0, flee: null, pose: Swallow.REST }, cam = { yaw: PI, climb: 0, back: 520, side: 0, tilt: 0.3, free: false, loose: 0 }, point = { on: false, x: 0, y: 0 };
  const onHud = (e) => e.target.closest?.('header, #lab');
  const at = (e) => { point.on = !onHud(e); point.x = e.clientX / innerWidth * 2 - 1; point.y = e.clientY / innerHeight * 2 - 1; $('dot').toggleAttribute('hidden', !point.on); $('dot').style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; if (point.on && hypot(point.x, point.y) > 0.4) $('hint').classList.add('seen'); };
  const trick = () => { if (hero.trick < 0) hero.trick = 0; }, leave = () => { point.on = false; $('dot').toggleAttribute('hidden', true); };
  // Around: the eye keeps its place beside the swallow, wherever it turns; Behind: it looks where the swallow goes
  const show = () => { $('orbit').setAttribute('aria-pressed', cam.free); $('behind').setAttribute('aria-pressed', !cam.free); }, free = (on, side, tilt) => { Object.assign(cam, { free: on, side, tilt }); show(); }; $('orbit').onclick = () => free(true, 2.5, 0.16); $('behind').onclick = () => free(false, 0, 0.3); show();
  let dark = 0; const hour = (n, now) => { dark = n; if (now || calm) World.looks.night.value = n; $('day').setAttribute('aria-pressed', !n); $('night').setAttribute('aria-pressed', !!n); }; $('day').onclick = () => hour(0); $('night').onclick = () => hour(1); hour(0);
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('pointermove', (e) => { if (e.buttons & 2) { free(true, wrap(cam.side - e.movementX * 0.006), clamp(cam.tilt + e.movementY * 0.004, -0.5, 1.2)); return; } at(e); }); addEventListener('pointerdown', (e) => { if (onHud(e) || e.button === 2) return; at(e); trick(); }); addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') leave(); }); addEventListener('pointercancel', leave); document.addEventListener('pointerleave', leave);
  addEventListener('wheel', (e) => { cam.back = clamp(cam.back * exp(e.deltaY * 0.001), 300, 1100); }, { passive: true });
  const keys = {}; addEventListener('keydown', (e) => { keys[e.key] = 1; if (e.key === ' ' && !onHud(e)) { e.preventDefault(); trick(); } }); addEventListener('keyup', (e) => { keys[e.key] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
  if (matchMedia('(pointer: coarse)').matches) $('hint').textContent = 'Hold a finger where the swallow should go · tap to roll';

  // ---- the wires sound when they are brushed: the notes and the voice of ../../pixi/sky.js
  const MUSIC = [784, 659.3, 587.3, 523.3, 440]; let audio = null, hush = false; try { hush = localStorage.getItem('cursor-quiet') === '1'; } catch { /* private windows may have none */ }
  const wake = () => { if (audio || hush) return; try { audio = new AudioContext(); } catch { hush = true; } }; for (const n of ['pointerdown', 'keydown']) addEventListener(n, wake); // browsers allow sound after the first click or key
  const say = () => { $('sound').textContent = hush ? '♪ off' : '♪'; $('sound').setAttribute('aria-label', hush ? 'Turn sound on' : 'Turn sound off'); }; say(); $('sound').onclick = () => { hush = !hush; try { localStorage.setItem('cursor-quiet', hush ? '1' : '0'); } catch { /* as above */ } wake(); say(); };
  function sing(w, span, loud) {
    if (!audio || hush || audio.state !== 'running') return; const t = audio.currentTime, g = audio.createGain(), f = MUSIC[w] * [1, 0.75, 0.6667, 1][((span % 4) + 4) % 4]; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.055 * loud, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0004, t + 1.5); g.connect(audio.destination);
    for (const [m, type] of [[1, 'triangle'], [2.003, 'sine']]) { const o = audio.createOscillator(); o.type = type; o.frequency.value = f * m; o.connect(g); o.start(t); o.stop(t + 1.6); }
  }
  const quiet = [0, 0, 0, 0, 0]; let rest = 0; function strum(dt) { rest -= dt; for (let w = 0; w < 5; w++) quiet[w] -= dt; const q = Land.brush(hero.x, hero.y, hero.z, 44); if (!q || rest > 0 || quiet[q.w] > 0) return; rest = 0.09; quiet[q.w] = 0.45; const hard = clamp(hero.speed / 520, 0.4, 1.2); world.pluck(q, hard); sing(q.w, q.span, hard); }

  function fly(dt) {
    hero.t += dt; const ground = height(hero.x, hero.z), over = hero.y - ground, side = (keys.ArrowRight || 0) - (keys.ArrowLeft || 0), lift = (keys.ArrowUp || 0) - (keys.ArrowDown || 0), dead = (v) => Math.sign(v) * max(0, Math.abs(v) - 0.06) / 0.94;
    let turn = side, climb = lift * 0.5; if (!side && !lift) { if (point.on) { const x = dead(point.x); turn = clamp(x * cos(cam.side) + max(0, -x * sin(cam.side)), -1, 1); /* to the side of the screen that is pointed at, also when seen from the front; from beside it, a pointer behind its tail turns it round */ climb = -dead(point.y) * 0.75; } else { turn = 0.16 * sin(hero.t * 0.23); climb = clamp((170 + 100 * sin(hero.t * 0.31) - over) / 300, -0.3, 0.3); } }
    if (hero.flee) { turn = clamp(-wrap(hero.flee.yaw - hero.yaw) * 2, -1.6, 1.6); climb = 0.35; if ((hero.flee.left -= dt) < 0) hero.flee = null; } // out of a corner, the way it came
    climb = max(climb, clamp((70 - over) / 90, -1, 0.5)); climb = min(climb, (1250 - over) / 300); // it skims the fields, and there is a top to the sky
    const near = (rate) => 1 - exp(-rate * dt); hero.bank += (turn - hero.bank) * near(4); hero.climb += (climb - hero.climb) * near(3.4); hero.yaw = wrap(hero.yaw - hero.bank * 1.25 * dt); hero.speed += ((430 - 420 * hero.climb) * (calm ? 0.5 : 1) - hero.speed) * near(1.1);
    const v = hero.speed * dt, c = cos(hero.climb), from = [hero.x, hero.y, hero.z]; hero.x += sin(hero.yaw) * c * v; hero.z += cos(hero.yaw) * c * v; hero.y = max(hero.y + sin(hero.climb) * v, height(hero.x, hero.z) + 24);
    hero.knock = max(0, hero.knock - dt * 1.7); const hit = Land.touch(hero.x, hero.y, hero.z);
    if (hit) { // it turns along what it meets; head-on it is thrown about a little and goes round
      const [a, b, e] = hit.n, d = [sin(hero.yaw) * c, sin(hero.climb), cos(hero.yaw) * c], into = -(d[0] * a + d[1] * b + d[2] * e); Object.assign(hero, { x: hit.x, y: max(hit.y, height(hit.x, hit.z) + 24), z: hit.z });
      if (into > 0) { if (into > 0.5 && !hero.knock) { hero.knock = 1; hero.speed *= 1 - 0.5 * into; } const k = into + 0.15, t = [d[0] + a * k, d[1] + b * k, d[2] + e * k]; if (hypot(t[0], t[2]) < 0.6 && Math.abs(b) < 0.8) { const s = d[0] * e - d[2] * a < 0 ? -0.8 : 0.8; t[0] += e * s; t[2] -= a * s; }
        const q = near(11); hero.yaw = wrap(hero.yaw + wrap(Math.atan2(t[0], t[2]) - hero.yaw) * q); hero.climb += (clamp(Math.atan2(t[1], hypot(t[0], t[2])), -0.5, 0.9) - hero.climb) * q; }
    }
    hero.jam = hit && hypot(hero.x - from[0], hero.y - from[1], hero.z - from[2]) < 0.35 * v ? hero.jam + dt : max(0, hero.jam - dt); if (hit && hero.jam > 0.3) { hero.jam = 0; hero.flee = { left: 1, yaw: hypot(hit.n[0], hit.n[2]) > 0.3 ? Math.atan2(hit.n[0], hit.n[2]) : hero.yaw + PI }; }
    // it beats its wings to climb and now and then to keep up, and glides the rest of the way
    const work = hero.climb > 0.1 || (hero.climb > -0.12 && hero.t % 3.4 < 1.5) ? 1 : 0; hero.flap += (work - hero.flap) * near(5); hero.phase = (hero.phase + dt * (1.9 + 1.4 * max(0, hero.climb))) % 1;
    let p = mixPose(clips.sit.pose((hero.t / clips.sit.dur) % 1), clips.walk.pose(hero.phase), smooth(hero.flap)), roll = 0; const dive = smooth(-hero.climb * 2.2); p = { ...p, sweep: p.sweep + 0.8 * dive, fan: p.fan * (1 - dive) + 0.5 * Math.abs(hero.bank) };
    if (hero.trick >= 0) { hero.trick += dt / 0.95; if (hero.trick >= 1) hero.trick = -1; else { const q = clips.roll.pose(hero.trick); roll = q.roll * (hero.bank < 0 ? -1 : 1); p.y += q.y; p.sweep = max(p.sweep, q.sweep); } }
    hero.pose = { ...p, yaw: hero.yaw, pitch: hero.climb * 0.9 + p.pitch, roll: p.roll * 0.4 + hero.bank * 0.85 + roll + 0.55 * hero.knock * sin(hero.knock * 17), mouth: max(p.mouth, hero.knock * 0.8) }; swallow.pose(hero.pose, hero.x, hero.y, hero.z);
  }
  const look = new T.Vector3(); function follow(dt) { // the camera lags behind, so that the swallow leans towards the pointer
    const k = 1 - exp(-2.6 * dt); cam.yaw += wrap(hero.yaw - cam.yaw) * k; cam.climb += (hero.climb * 0.62 - cam.climb) * k; cam.loose += ((cam.free ? 1 : 0) - cam.loose) * (1 - exp(-4 * dt)); cam.turn = (cam.turn ?? 0) + wrap(cam.side - (cam.turn ?? 0)) * (1 - exp(-12 * dt)); const f = cam.loose, way = cam.yaw + cam.turn, climb = cam.climb * (1 - f), c = cos(climb) * (1 - f + f * cos(cam.tilt)), dx = sin(way) * c, dz = cos(way) * c, dy = sin(climb), b = cam.back, rise = 0.36 * (1 - f) + sin(cam.tilt) * f, x = hero.x - dx * b, z = hero.z - dz * b;
    camera.position.set(x, max(hero.y - dy * b + b * rise, height(x, z) + 34), z); camera.up.set(0, 1, 0); look.set(hero.x + dx * 500 * (1 - f), hero.y + (dy * 500 - 40) * (1 - f), hero.z + dz * 500 * (1 - f)); if (!calm) { const s = hero.bank * 0.13 * (1 - f); camera.up.set(-cos(cam.yaw) * s, 1, sin(cam.yaw) * s); } camera.lookAt(look); camera.updateMatrixWorld();
  }

  // ---- frames. The detail comes down until the computer keeps up
  const LEVELS = [[2, 1], [1.5, 0.8], [1, 0.6], [0.7, 0.25]]; let level = 0, locked = false, paused = false, last = 0, frame = 0, since = 0, pace = 1 / 60, shown = 0; const times = [];
  function fit() { const [px, share] = LEVELS[level], r = min(devicePixelRatio, px); renderer.setPixelRatio(r); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 62 : 48; camera.updateProjectionMatrix(); World.looks.screen.value.set(innerWidth * r, innerHeight * r, r); world.quality(share); }
  addEventListener('resize', fit); fit(); document.addEventListener('visibilitychange', () => { frame = 0; since = 0; times.length = 0; last = performance.now(); }); // time spent in another tab is not slowness
  const draw = () => renderer.render(scene, camera);
  function step(now) {
    const real = (now - last) / 1000, dt = min(0.05, real); last = now; frame++;
    if (frame > 4) { times.push(real); since += real; if (since > 2.5 && times.length > 2) { pace = times.sort((a, b) => a - b)[times.length >> 1]; if (!locked && pace > 1 / 42 && level < LEVELS.length - 1) { level++; fit(); } since = 0; times.length = 0; } } // judged by the middle one of many
    if (now - shown > 500) { shown = now; $('fps').textContent = `${Math.round(1 / pace)} fps`; }
    if (!paused) { fly(dt); strum(dt); follow(dt); } const N = World.looks.night; N.value += clamp(dark - N.value, -dt / 1.6, dt / 1.6); world.update(hero.t, camera.position, hero, frame, camera); draw();
  }

  // ---- index.html#lab: the same places each time, every part of the print on a switch
  const PLACES = { wires: [60, 300, 900, PI - 0.12, 0], house: [HOME.x + 380, 190, HOME.z + 1100, PI + 0.38, -0.04], low: [-300, 40, -3000, 2.2, 0], high: [0, 900, 0, PI, -0.3] };
  function place(name) { const [x, up, z, yaw, climb] = PLACES[name]; Object.assign(hero, { x, z, y: height(x, z) + up, yaw, climb, bank: 0, flap: 1, phase: 0.1, t: 20, trick: -1, knock: 0 }); cam.yaw = yaw; cam.climb = climb * 0.62; fly(0); follow(0); world.update(hero.t, camera.position, hero, 0, camera); }
  if (location.hash === '#lab') {
    const lab = $('lab'), add = (label, click, on) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (on !== undefined) b.setAttribute('aria-pressed', on); b.onclick = () => click(b); lab.append(b); }, flip = (b, on) => b.setAttribute('aria-pressed', on); lab.hidden = false; locked = true;
    for (const [name, label] of [['wires', 'Wires'], ['house', 'House'], ['low', 'Low'], ['high', 'High']]) add(label, () => place(name)); add('Hold still', (b) => { paused = !paused; flip(b, paused); }, false);
    for (const [key, label] of [['strokes', 'Dry strokes'], ['steps', 'Blue distance']]) add(label, (b) => { const v = World.looks[key]; v.value = 1 - v.value; flip(b, !!v.value); }, true); for (const [key, label] of [['paper', 'Paper'], ['straw', 'Stubble']]) add(label, (b) => { world[key].visible = !world[key].visible; flip(b, world[key].visible); }, true);
  }
  window.view3d = { hour, fly, point, hero, cam, renderer, world, scene, camera, place, draw, pause: (on) => { paused = on; }, hold: (n) => { locked = true; level = n; fit(); }, state: () => ({ level, fps: Math.round(1 / pace) }) };
  last = performance.now(); renderer.setAnimationLoop(step);
})();
