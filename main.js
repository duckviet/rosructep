'use strict';
const $ = (id) => document.getElementById(id);
const PETS = { shiba: Shiba, koi: Koi, sheep: Sheep, ...(window.Swallow && { swallow: Swallow }), ...(window.Octopus && { octopus: Octopus }), ...(window.Penguin && { penguin: Penguin }), ...(window.Fennec && { fennec: Fennec }) }, wanted = new URLSearchParams(location.search).get('pet');
const petName = Object.hasOwn(PETS, wanted) ? wanted : 'shiba', Pet = PETS[petName];
const { wrap } = sticker(0), { clips } = Pet, FRAMES = 32, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const press = (group, on) => { for (const b of group.children) b.setAttribute('aria-pressed', b === on); };
// size a canvas for the screen and clear it; returns a context in CSS px
function fit(cv, w, h) {
  const r = Math.min(devicePixelRatio || 1, 2), ctx = cv.getContext('2d');
  cv.width = Math.round(w * r); cv.height = Math.round(h * r); ctx.setTransform(r, 0, 0, r, 0, 0);
  return ctx;
}
function petAt(ctx, pose, x, y, scale, bones) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); Pet.draw(ctx, pose);
  if (bones) Pet.drawBones(ctx, pose);
  ctx.restore();
}
const facing = (pose, yaw) => ({ ...pose, yaw: pose.yaw + yaw });

// ---------------------------------------------------------------- play
const SCALE = Pet.scale, BOX = 240, FLOOR = BOX * Pet.at.cursor; // the animal's own canvas, and where its floor point is in it
const pet = new Follow(Pet, innerWidth / 2, innerHeight / 2, SCALE);
const scene = new Scene(Pet.name); pet.area = scene.area; pet.cam = scene.cam;
$('pet').style.cssText = `width:${BOX}px;height:${BOX}px`;
const MOVES = [['walk', 'Move'], [Pet.on.click, 'Click'], [Pet.on.right, 'Right-click'], [Pet.on.hold, 'Hold'], [Pet.on.double, 'Double-click'], [Pet.on.scroll, 'Scroll'],
  [Pet.on.soft, 'Shake gently'], [Pet.on.hard, 'Shake hard'], ['loading', 'Load'], ['sleep', 'Rest']];
for (const [name, label] of MOVES) {
  const cv = el('canvas', {}), b = el('button', { type: 'button', title: clips[name].label }, cv, label);
  petAt(fit(cv, 100, 88), facing(clips[name].pose(Pet.pictures[name]), -Math.PI / 4), 48, 88 * Pet.at.tile + 6, 0.56);
  b.onclick = () => {
    if (name === 'loading') {
      const show = (on) => { pet.loading = on; b.setAttribute('aria-pressed', on); };
      clearTimeout(loadTimer); pet.action = null; show(true); loadTimer = setTimeout(show, 3000, false);
      return;
    }
    if (name === 'sleep') { pet.action = null; pet.still = 99; return; }
    if (name === 'walk') { strollUntil = performance.now() + 2600; return; }
    pet.play(name);
  };
  if (name === 'loading') b.setAttribute('aria-pressed', false);
  $('moves').append(b);
}
let strollUntil = 0, sceneTimer = 0, loadTimer = 0, holdTimer = 0, lastDown = 0, onMenu = false, touching = true;
const inPlay = () => document.documentElement.classList.contains('play');
const onButton = (e) => e.target.closest('button, a');
addEventListener('pointermove', (e) => {
  if (!inPlay()) return;
  strollUntil = 0;
  $('ball').hidden = false; pet.move(e.clientX, e.clientY, e.timeStamp / 1000); where(e);
});
const where = (e) => { onMenu = !!e.target.closest?.('header, #moves'); touching = true; }; // the world stands still while you are at the buttons
addEventListener('pointerdown', (e) => {
  if (!inPlay()) return;
  strollUntil = 0; $('ball').hidden = false; pet.move(e.clientX, e.clientY, e.timeStamp / 1000);
  scene.ring(e.clientX, e.clientY); where(e);
  if (onButton(e)) return;
  if (e.button === 2) { lastDown = 0; return pet.play(Pet.on.right); } // left, right, left in a hurry is no double click
  if (e.button !== 0) return;
  const twice = e.timeStamp - lastDown < 320; lastDown = twice ? 0 : e.timeStamp;
  pet.play(twice ? Pet.on.double : Pet.on.click);
  clearTimeout(holdTimer); holdTimer = setTimeout(() => pet.play(Pet.on.hold), 480);
});
for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, (e) => { clearTimeout(holdTimer); if (e.pointerType === 'touch') touching = false; }); // a lifted finger no longer points anywhere
document.addEventListener('pointerleave', () => { $('ball').hidden = true; });
addEventListener('contextmenu', (e) => { if (inPlay() && !onButton(e)) e.preventDefault(); });
addEventListener('wheel', (e) => { if (inPlay() && !e.target.closest('#moves') && pet.action !== Pet.on.scroll) pet.play(Pet.on.scroll); }, { passive: true });

function drawPlay(now, dt) {
  if (strollUntil > now) { // a demonstration walk in a circle, for touch and keyboard
    const a = now / 420; $('ball').hidden = false;
    pet.still = 0; pet.px = innerWidth / 2 + Math.cos(a) * 130; pet.py = innerHeight * 0.45 + Math.sin(a) * 70;
  }
  const moving = scene.pan(dt, pet.px, pet.py, touching && !onMenu && !$('ball').hidden && !pet.action && strollUntil <= now);
  if (moving) { pet.still = 0; $('hint').classList.add('seen'); }
  const f = pet.update(dt), cv = $('pet');
  petAt(fit(cv, BOX, BOX), f.pose, BOX / 2, FLOOR, SCALE);
  cv.style.transform = `translate(${f.x - scene.cam.x - BOX / 2}px, ${f.y - scene.cam.y - FLOOR}px)`;
  scene.draw(still ? 0 : now / 1000, dt, pet);
  $('ball').style.transform = `translate(${pet.px}px, ${pet.py}px)`;
}

// ---------------------------------------------------------------- sprite sheet
const player = { clip: 'idle', t: 0, run: !still, speed: 1, yaw: -Math.PI / 4, shown: -Math.PI / 4, bones: false };
const frameNo = () => Math.min(FRAMES - 1, Math.floor(player.t * FRAMES + 1e-6));
function setRun(on) { player.run = on; $('run').textContent = on ? '❚❚' : '▶'; $('run').setAttribute('aria-label', on ? 'Pause' : 'Play'); }
function step(n) { setRun(false); player.t = ((frameNo() + n + FRAMES) % FRAMES) / FRAMES; }
for (const name in clips) {
  const b = el('button', { type: 'button', textContent: clips[name].label });
  b.onclick = () => { player.clip = name; player.t = 0; if (!still) setRun(true); press($('clips'), b); };
  $('clips').append(b);
  const count = el('span', { textContent: `16 of ${FRAMES} frames, ${clips[name].dur} s` });
  const cv = el('canvas', {}); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `${clips[name].label}, 16 frames`); cv.dataset.clip = name;
  $('rows').append(el('section', {}, el('h2', {}, clips[name].label, count), cv));
}
press($('clips'), $('clips').firstChild);
$('prev').onclick = () => step(-1); $('next').onclick = () => step(1); $('run').onclick = () => setRun(!player.run);
$('scrub').oninput = (e) => { setRun(false); player.t = e.target.value / FRAMES; };
$('bones').onclick = () => { player.bones = !player.bones; $('bones').setAttribute('aria-pressed', player.bones); };
for (const s of [0.25, 0.5, 1]) {
  const b = el('button', { type: 'button', textContent: `${s}x` });
  b.onclick = () => { player.speed = s; press($('speeds'), b); };
  $('speeds').append(b); if (s === 1) press($('speeds'), b);
}
[['up left', -135], ['up', 180], ['up right', 135], ['left', -90], null, ['right', 90], ['down left', -45], ['down', 0], ['down right', 45]].forEach((d) => {
  if (!d) return $('dirs').append(el('span'));
  const b = el('button', { type: 'button', innerHTML: `<svg viewBox="0 0 20 20" aria-hidden="true" style="transform:rotate(${-d[1]}deg)"><path d="M10 3v14M4.5 11.5 10 17l5.5-5.5"/></svg>` });
  b.setAttribute('aria-label', `Face ${d[0]}`);
  b.onclick = () => { player.yaw = d[1] * Math.PI / 180; press($('dirs'), b); drawRows(); };
  $('dirs').append(b); if (d[1] === -45) press($('dirs'), b);
});
setRun(player.run);

function drawRows() {
  for (const cv of $('rows').querySelectorAll('canvas')) {
    const w = cv.clientWidth, cols = w >= 1200 ? 16 : w >= 640 ? 8 : 4, cell = w / cols, high = Math.min(cell * 1.1, 130), k = high / 165;
    cv.style.height = `${high * 16 / cols}px`;
    const ctx = fit(cv, w, high * 16 / cols);
    for (let i = 0; i < 16; i++) petAt(ctx, facing(clips[cv.dataset.clip].pose(i / 16), player.yaw), (i % cols + 0.47) * cell, (Math.floor(i / cols) + Pet.at.tile) * high, k);
  }
}
function drawView(dt) {
  const c = clips[player.clip];
  if (player.run) player.t = (player.t + dt * player.speed / c.dur) % 1;
  player.shown += wrap(player.yaw - player.shown) * (still ? 1 : 1 - Math.exp(-12 * dt));
  const n = frameNo(), t = player.run ? player.t : n / FRAMES;
  $('scrub').value = n; $('frame').textContent = `Frame ${n + 1} of ${FRAMES}`;
  const cv = $('view'), w = cv.clientWidth, h = cv.clientHeight, ctx = fit(cv, w, h), k = Math.min(h / 185, w / 230), x = w * 0.44, y = h * Pet.at.view, pose = facing(c.pose(t), player.shown);
  petAt(ctx, pose, x, y, k, player.bones);
  if (w > 620) petAt(ctx, pose, w - 90, h * 0.4, SCALE);
  // turntable, behind the animal
  ctx.globalCompositeOperation = 'destination-over';
  const disc = (a, r, size, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x + Math.sin(a) * r, y + Pet.deep * k + Math.cos(a) * r * Pet.SE, size, size * Pet.SE, 0, 0, 7); ctx.fill(); };
  disc(player.shown, 68 * k, 4 * k, Pet.disc[0]);
  for (let i = 0; i < 8; i++) disc(i * Math.PI / 4, 68 * k, 1.8 * k, Pet.disc[1]);
  disc(0, 0, 76 * k, Pet.disc[2]);
}

// ---------------------------------------------------------------- views
document.documentElement.classList.add(petName);
document.title = $('name').textContent = `${Pet.name} cursor`;
$('icon').href = $('logo').src = $('pets').querySelector(`[href*="pet=${petName}"] img`).src;
function route() {
  const sheet = location.hash === '#sheet';
  document.documentElement.classList.toggle('play', !sheet);
  $('hint').hidden = sheet || !scene.roams; $('play').hidden = $('pet').hidden = $('scene').hidden = $('over').hidden = sheet; $('sheet').hidden = !sheet; $('ball').hidden = true;
  for (const a of document.querySelectorAll('nav a')) a.hash === (sheet ? '#sheet' : '#play') ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  for (const a of $('pets').children) { a.hash = location.hash; a.search === `?pet=${petName}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); }
  scrollTo(0, 0); if (sheet) drawRows();
}
addEventListener('hashchange', route);
addEventListener('resize', () => {
  for (const [a, b, size] of [['x', 'px', innerWidth], ['y', 'py', innerHeight]]) { pet[a] = Math.min(pet[a], pet.cam[a] + size - 40); pet[b] = Math.min(pet[b], size - 20); }
  clearTimeout(sceneTimer); sceneTimer = setTimeout(() => { scene.resize(); pet.area = scene.area; pet.cam = scene.cam; }, 120); // painting it anew takes a moment
  if (!inPlay()) drawRows();
});
route();
let last = performance.now();
requestAnimationFrame(function loop(now) {
  const dt = Math.max(0.001, Math.min(0.05, (now - last) / 1000)); last = now;
  if (inPlay()) drawPlay(now, dt); else drawView(dt);
  requestAnimationFrame(loop);
});
