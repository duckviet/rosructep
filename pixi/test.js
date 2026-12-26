// node pixi/test.js: a place must look the same whenever one returns to it, and the stream must stay passable.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'getImageData' ? () => ({ data: [] }) : () => ctx()), set: (o, k, v) => { o[k] = v; return true; } });
function lands() {
  const g = { console, Math, performance, innerWidth: 1300, innerHeight: 800, devicePixelRatio: 1, Path2D: class { constructor() { return ctx(); } }, matchMedia: () => ({ matches: false }), document: { createElement: () => ({ width: 1, height: 1, style: {}, getContext: ctx, append() {}, remove() {} }), getElementById: () => null } };
  g.window = g; vm.createContext(g); for (const f of ['../sticker.js', '../shiba.js', '../koi.js', '../sheep.js', '../trees.js', '../scene.js', 'worlds.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), g); return g.Lands;
}
const near = [[0, 0], [1, 0], [-3, 1], [9, 0], [-14, 1]], look = (q) => JSON.stringify([q.clumps, q.blooms, q.things.map((s) => [s.x, s.y, s.w, s.h])]);
const A = lands(), Z = lands();
for (const name of ['Shiba', 'Koi']) {
  const a = A[name](), z = Z[name](), seen = near.map(([x, y]) => look(a.chunk(x, y))), back = [...near].reverse().map(([x, y]) => look(z.chunk(x, y))).reverse();
  assert.deepStrictEqual(back, seen, name + ': the order of visits changes the place'); assert(new Set(seen).size === near.length, name + ': places repeat');
}
const s = A.Koi(); for (let x = -60000; x < 60000; x += 37) assert(s.low_(x) - s.top_(x) > 260, 'too narrow at ' + x);
for (let x = -60000; x < 60000; x += 37) for (const e of s.islesAt(x)) if (Math.abs(x - e.x) < e.rx * 1.1) { const c = s.mid(x) + e.off, h = e.ry * 1.11; assert(c - h - s.top_(x) > 60 && s.low_(x) - c - h > 60, 'no way round the island at ' + x); }
for (const m of s.marksIn(-40000, -900, 40000, 900, 0)) for (const [x, y, r] of m.walls) assert(m.walls.every(([X, Y, R]) => (X === x && Y === y) || m.kind !== 'rapids' || Math.hypot(X - x, Y - y) > 60), 'rocks shut the way');

// the lost sheep: called, woken, left behind, called back and led home
const Quest = require('./quest.js'), oak = { x: 2100, y: 1450 }, q = new Quest({ x: 650, y: 1450 }, oak), hero = { x: 650, y: 400, action: null, t: 0 };
const run = (sec, go) => { for (let i = 0; i < sec * 60; i++) { if (hero.action && (hero.t += 1 / 60) > 1.1) hero.action = null; if (go) go(1 / 60); q.update(1 / 60, hero); assert([q.sheep.x, q.sheep.y].every(Number.isFinite)); } }, call = () => { hero.action = 'baa'; hero.t = 0; run(1.5); };
const gap = () => Math.hypot(hero.x - q.sheep.x, hero.y - q.sheep.y), east = (v) => (dt) => { hero.x += v * dt; };
run(3); assert.equal(q.state, 'asleep'); assert.equal(q.guide({ x: 0, y: 0 }, 1300, 800), null); call(); assert.equal(q.state, 'asleep', 'too far to wake it'); assert(q.heard && q.guide({ x: 0, y: 0 }, 1300, 800).angle > 1, 'the answer comes from below');
hero.y = 1400; hero.x = 750; run(1); assert.equal(q.state, 'asleep', 'only a call wakes it'); call(); run(3); assert.equal(q.state, 'following');
run(1.5, east(300)); run(2); assert.equal(q.state, 'following'); assert(gap() < 120, 'it keeps up at a walk');
run(1.5, east(1000)); assert.equal(q.state, 'waiting', 'it cannot keep up with a run'); const x = q.sheep.x; run(3); assert.equal(q.sheep.x, x, 'it waits'); hero.x = x - 800; call(); assert.equal(q.state, 'following', 'a call brings it back');
hero.x = oak.x - 150; hero.y = oak.y; run(2); call(); run(12); assert.equal(q.state, 'home'); assert(Math.hypot(q.sheep.x - oak.x, q.sheep.y - oak.y) < 180); assert.equal(q.sheep.state, 'sleep'); assert.equal(q.says, '');
console.log('ok');
