// node test.js
const assert = require('node:assert'), { wrap } = require('./sticker.js')(0), PETS = [require('./shiba.js'), require('./koi.js'), require('./sheep.js'), require('./bird.js'), require('./octopus.js'), require('./penguin.js'), require('./fennec.js'), require('./gibbon.js')], Follow = require('./follow.js');
for (const S of PETS) {
  const keys = Object.keys(S.REST).sort();
  for (const [name, c] of Object.entries(S.clips)) {
    for (let i = 0; i <= 32; i++) {
      const p = c.pose(i / 32);
      assert.deepEqual(Object.keys(p).sort(), keys, name);
      assert(Object.values(p).every(Number.isFinite), `${name} frame ${i}`);
      assert(Object.values(S.solve(p)).flat(3).every((v) => typeof v !== 'number' || Number.isFinite(v)), name);
    }
    if (c.loop) { const a = c.pose(0), b = c.pose(1 - 1e-6); for (const k of keys) { const d = k === 'yaw' || k === 'turn' ? wrap(a[k] - b[k]) : a[k] - b[k]; if (k !== 'fx') assert(Math.abs(d) < 0.02, `${name} loops: ${k} ${d}`); } }
  }
  const run = (d, s) => { let f; for (let i = 0; i < s * 60; i++) f = d.update(1 / 60); return f; };
  let d = new Follow(S, 100, 100, 1);
  d.move(900, 500, 0); run(d, 0.1); assert.equal(d.state, 'run');
  run(d, 1); assert(Math.hypot(d.x - 900, d.y - 500) < S.reach * 1.25, `${S.name} reaches the ball`); assert.equal(d.state, 'idle');
  run(d, 1); assert.equal(d.state, 'sit');
  run(d, 7); assert.equal(d.state, 'sleep');
  d.move(920, 500, 9); assert.equal(d.state, 'wake'); run(d, 2); assert.notEqual(d.state, 'wake');
  const shake = (len, before = 0) => { const q = new Follow(S, 0, 0, 1); q.move(q.px + before, q.py, 0); for (let i = 0; i < 60; i++) { const s = Math.floor(i / 5) % 2 ? -1 : 1; q.move(q.px + s * len / 5, q.py, i / 60); q.update(1 / 60); } return q.action; };
  assert.equal(shake(60), S.on.soft); assert.equal(shake(60, 700), S.on.soft, 'a gentle shake after a long move'); assert.equal(shake(300), S.on.hard);
  d = new Follow(S, 0, 0, 1); d.move(400, 0, 0); assert.notEqual(run(d, 0.3) && d.action, S.on.soft, 'a straight move is no shake');
  d.loading = true; d.move(900, 500, 1); run(d, 2); assert.equal(d.state, 'loading'); assert(Math.hypot(d.x - 900, d.y - 500) < S.reach * 1.25, `${S.name} follows while loading`); d.loading = false;
  d.cam = { x: 5000, y: -3000 }; for (let i = 0; i < 30; i++) { d.still = 0; run(d, 0.1); } assert(Math.hypot(d.x - 5900, d.y + 2500) < S.reach * 1.3, `${S.name} follows the camera`);
  d.play(S.on.click); run(d, 0.8); assert.equal(d.action, null);
}
console.log('ok');
