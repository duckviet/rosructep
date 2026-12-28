/* The main page: the animals sleep in the pictures of their worlds. Point at one and it wakes, jumps out and chases the pointer over the whole page; the one before runs home to sleep. */
'use strict';
const $ = (id) => document.getElementById(id), { hypot } = Math, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const ZOOM = 1.45, BOX = 240 * ZOOM; // larger than in the game; the side of an animal's own canvas
const GESTURES = [['click', 'Click'], ['right', 'Right-click'], ['hold', 'Hold'], ['double', 'Double-click'], ['scroll', 'Scroll'], ['soft', 'Shake gently'], ['hard', 'Shake hard']];
const pointer = { x: 0, y: 0, seen: false }; // on the screen; the page may scroll under it
const keys = Object.keys(PETS), pets = {};
let awake = null;

keys.forEach((key, i) => {
  const { name, story } = PETS[key], Pet = window[name], href = `pixi/index.html?pet=${key}`;
  const img = el('img', { src: `home/${key}.webp`, alt: '', width: 1700, height: 1114, draggable: false });
  const card = el('a', { className: 'card', href, draggable: false }, el('span', { className: 'view' }, img), el('span', { className: 'foot' }, el('span', { className: 'name', textContent: name }), el('span', { className: 'story', textContent: story }), el('span', { className: 'play', textContent: 'Play' })));
  card.style.setProperty('--i', i - (keys.length - 1) / 2);
  card.addEventListener('pointerenter', () => wake(key)); card.addEventListener('focus', () => { if (card.matches(':focus-visible')) { pointer.seen = false; wake(key); } });
  $('deck').append(card);
  const icon = el('button', { type: 'button', title: name }, el('img', { src: `${key}.svg`, alt: name, width: 52, height: 52 }));
  icon.onclick = () => wake(key);
  $('pets').append(icon);
  const cv = el('canvas', {}); $('loose').append(cv);
  const follow = new Follow(Pet, 0, 0, Pet.scale * ZOOM); settle(follow);
  pets[key] = { key, name, Pet, card, img, icon, cv, follow, home: true };
});

function settle(f) { f.still = 99; for (let k = 0; k < 9; k++) f.update(0.05); } // sound asleep at once

function wake(key) {
  if (awake?.key === key) return;
  if (awake) { awake.card.classList.remove('open'); awake.icon.setAttribute('aria-pressed', false); awake.follow.action = null; }
  awake = pets[key]; awake.card.classList.add('open'); awake.home = false;
  for (const p of Object.values(pets)) p.icon.setAttribute('aria-pressed', p === awake);
  const { ui } = PETS[key], { follow: f, Pet } = awake;
  if (f.state === 'sleep') f.enter('idle'); // no yawning: it is off at once
  f.still = 0;
  for (const c of ['ground', 'ink', 'text', 'paper']) document.documentElement.style.setProperty(`--${c}`, ui[c]);
  $('who').textContent = awake.name; $('yard').style.backgroundImage = `url(home/${key}.webp)`; $('go').href = `pixi/index.html?pet=${key}`; $('go').ariaLabel = `Play ${awake.name}`;
  $('moves').replaceChildren(...GESTURES.map(([on, label]) => {
    const b = el('button', { type: 'button' }, el('b', {}, label), Pet.clips[Pet.on[on]].label);
    b.dataset.clip = Pet.on[on]; b.onclick = () => f.play(Pet.on[on]);
    return b;
  }));
}

// where an animal sleeps: the middle of its picture, on the page
function bed({ img, card }) { const a = card.getBoundingClientRect(), b = img.getBoundingClientRect(); return [(a.left + a.right) / 2 + scrollX, b.top + b.height * 0.56 + scrollY]; }

const DPR = Math.min(devicePixelRatio || 1, 2);
for (const { cv } of Object.values(pets)) { cv.width = cv.height = BOX * DPR; cv.style.width = cv.style.height = `${BOX}px`; }
function show(p, { pose, x, y }) {
  const c = p.cv.getContext('2d'), s = p.follow.scale * DPR, floor = BOX * p.Pet.at.cursor;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, p.cv.width, p.cv.height);
  c.setTransform(s, 0, 0, s, BOX * DPR / 2, floor * DPR); p.Pet.draw(c, pose);
  put(p, x, y);
}
const put = (p, x, y) => { p.cv.style.transform = `translate(${x - BOX / 2}px, ${y - BOX * p.Pet.at.cursor}px)`; };

let last = 0, frame = 0;
function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; frame++;
  const all = Object.values(pets), beds = all.map(bed); // read all before anything is written
  all.forEach((p, i) => {
    const f = p.follow, [bx, by] = beds[i], reach = p.Pet.reach * f.scale;
    if (p.home) { // asleep: it goes where its picture goes, and breathes a few times a second
      f.x = bx; f.y = by; f.px = bx + reach; f.py = by; f.still = 99;
      if (frame === 1 || (!still && (frame + i) % 4 === 0)) show(p, f.update(0.05)); else put(p, bx, by);
      return;
    }
    if (p === awake && pointer.seen) { f.px = pointer.x + scrollX; f.py = pointer.y + scrollY; }
    else {
      const dx = bx - f.x, dy = by - f.y, d = hypot(dx, dy) || 1;
      if (d < 26 && p !== awake) { p.home = true; f.x = bx; f.y = by; if (still) settle(f); show(p, f.update(0.05)); return; }
      if (d > 26) { f.px = bx + dx / d * reach; f.py = by + dy / d * reach; f.still = 0; } // aims past its bed, as it stops short of what it chases
    }
    show(p, f.update(dt));
  });
  for (const b of $('moves').children) b.classList.toggle('on', b.dataset.clip === awake.follow.action);
  requestAnimationFrame(tick);
}

function at(e) { pointer.x = e.clientX; pointer.y = e.clientY; pointer.seen = true; awake.follow.move(e.clientX + scrollX, e.clientY + scrollY, e.timeStamp / 1000); }
let lastDown = 0, holdTimer = 0;
addEventListener('pointermove', at);
addEventListener('pointerdown', (e) => {
  at(e);
  if (e.target.closest('a, button')) return;
  const { follow, Pet } = awake;
  if (e.button === 2 && e.target.closest('#yard')) return follow.play(Pet.on.right);
  if (e.button !== 0) return;
  const twice = e.timeStamp - lastDown < 320; lastDown = twice ? 0 : e.timeStamp;
  follow.play(Pet.on[twice ? 'double' : 'click']);
  clearTimeout(holdTimer); holdTimer = setTimeout(() => follow.play(Pet.on.hold), 480);
});
for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => clearTimeout(holdTimer));
$('yard').addEventListener('contextmenu', (e) => { if (!e.target.closest('a')) e.preventDefault(); });
$('yard').addEventListener('wheel', () => { const { follow, Pet } = awake; if (follow.action !== Pet.on.scroll) follow.play(Pet.on.scroll); }, { passive: true });

wake(petName); // from pets.js: the one in the address, or the Shiba
{ const [x, y] = bed(awake); Object.assign(awake.follow, { x, y, px: x + awake.Pet.reach * awake.follow.scale, py: y }); }
requestAnimationFrame(tick);
