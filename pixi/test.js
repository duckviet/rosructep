// node pixi/test.js: a place must look the same whenever one returns to it, and the stream must stay passable.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'getImageData' ? () => ({ data: [] }) : () => ctx()), set: (o, k, v) => { o[k] = v; return true; } });
function lands() {
  const g = { console, Math, performance, innerWidth: 1300, innerHeight: 800, devicePixelRatio: 1, Path2D: class { constructor() { return ctx(); } }, matchMedia: () => ({ matches: false }), document: { createElement: () => ({ width: 1, height: 1, style: {}, getContext: ctx, append() {}, remove() {} }), getElementById: () => null } };
  g.window = g; vm.createContext(g); for (const f of ['../sticker.js', '../shiba.js', '../koi.js', '../sheep.js', '../trees.js', '../scene.js', 'worlds.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), g); return g.Lands;
}
const near = [[0, 0], [1, 0], [-3, 1], [9, 0], [-14, 1]], look = (q) => JSON.stringify([q.clumps, q.blooms, q.things.map((s) => [s.x, s.y, s.w, s.h])]);
const A = lands(), Z = lands();
for (const name of ['Shiba']) {
  const a = A[name](), z = Z[name](), seen = near.map(([x, y]) => look(a.chunk(x, y))), back = [...near].reverse().map(([x, y]) => look(z.chunk(x, y))).reverse();
  assert.deepStrictEqual(back, seen, name + ': the order of visits changes the place'); assert(new Set(seen).size === near.length, name + ': places repeat');
}
const s = A.Koi(); for (let x = -60000; x < 60000; x += 37) assert(s.low_(x) - s.top_(x) > 260, 'too narrow at ' + x);
for (let x = -60000; x < 60000; x += 37) for (const e of s.islesAt(x)) if (Math.abs(x - e.x) < e.rx * 1.1) { const c = s.mid(x) + e.off, h = e.ry * 1.11; assert(c - h - s.top_(x) > 60 && s.low_(x) - c - h > 60, 'no way round the island at ' + x); }
for (const m of s.marksIn(-40000, -900, 40000, 900, 0)) for (const [x, y, r] of m.walls) assert(m.walls.every(([X, Y, R]) => (X === x && Y === y) || m.kind !== 'rapids' || Math.hypot(X - x, Y - y) > 60), 'rocks shut the way');

// the seven lost sheep: each riddle has one answer, and all seven get home
const Quest = require('./quest.js'), marks = A.Sheep().marksIn(-1700, -1500, 3200, 2100, 0), hero = { x: 650, y: 400, action: null, t: 0, still: 0, speed: 0 }; let q = new Quest(marks, () => bed), bed = [];
assert.equal(marks.length, 8); assert.equal(marks.filter((m) => m.kind === 'oak').length, 2);
const run = (sec, vx = 0) => { for (let i = 0; i < sec * 60; i++) { if (hero.action && (hero.t += 1 / 60) > 1.1) hero.action = null; hero.x += vx / 60; hero.speed = Math.abs(vx); hero.still = vx || hero.action ? 0 : hero.still + 1 / 60; q.update(1 / 60, hero); for (const o of q.lost) assert(Number.isFinite(o.sheep.x + o.sheep.y)); } };
const act = (name, sec = 1.5) => { hero.action = name; hero.t = 0; run(sec); }, one = (kind) => q.lost.find((o) => o.kind === kind), stand = (x, y) => { Object.assign(hero, { x, y, still: 0 }); run(0.1); }, by = (o) => stand(o.sheep.x - 90, o.sheep.y + 30);
const view = { x: 0, y: 0 };
run(3); assert.equal(q.guide(view, 1300, 800), null); act('baa'); assert(q.lost.every((o) => o.state === 'lost'), 'too far to win any'); assert(q.heard && q.guide(view, 1300, 800), 'one answers');
const wins = { poppies: 'baa', hay: 'butt', pines: 'butt', pond: 'stamp', stones: null, windmill: 'hop', oak: 'roll' };
for (const [kind, answer] of Object.entries(wins)) {
  q = new Quest(marks, () => bed); const o = one(kind); by(o); bed = [];
  for (const other of ['baa', 'butt', 'stamp', 'hop', 'roll']) if (other !== answer) { act(other); assert.equal(o.state, 'lost', `${kind} is not won by ${other}`); by(o); }
  if (kind === 'stones') { run(1, 60); assert.equal(o.state, 'lost'); run(12); } else { bed = [1, 2, 3]; act(answer); run(3); }
  assert.equal(o.state, 'following', `${kind} is won`);
}
q = new Quest(marks); const lamb = one('poppies'), s7 = lamb.sheep; by(lamb); act('baa'); run(3);
run(1.5, 300); run(2); assert(Math.hypot(hero.x - s7.x, hero.y - s7.y) < 130, 'it keeps up at a walk'); run(1.5, -1000); assert.equal(lamb.state, 'waiting', 'it cannot keep up with a run');
const x = s7.x; run(3); assert.equal(s7.x, x, 'it waits'); hero.x = x - 800; act('baa'); assert.equal(lamb.state, 'following', 'a call brings it back');
for (const o of q.lost) if (o !== lamb) { q.free(o); o.sheep.x = hero.x; o.sheep.y = hero.y; } run(3); assert.equal(q.flock.length, 7); run(3, 300); run(3); assert.equal(q.flock.length, 7, 'they go in line');
const oak = q.home; for (const o of q.flock) { o.sheep.x = oak.x - 420; o.sheep.y = oak.y; } stand(oak.x - 60, oak.y + 40); run(22); assert.equal(q.count, 7, 'all are home'); assert(q.lost.every((o) => o.sheep.state === 'sleep')); assert(q.night > 0.9); assert.equal(q.says, '');
for (const o of q.lost) assert(Math.hypot(o.sheep.x - o.bed.x, o.sheep.y - o.bed.y) < 12, `${o.kind} lies in its bed`);
run(60); assert.equal(q.night, 0, 'morning comes');
q = new Quest(marks); q.restore(['hay', 'pond']); run(1); assert.equal(q.count, 2); assert.deepEqual(q.names, ['hay', 'pond'], 'kept from the last visit');

// the six things the wind took: each has its own way out, and the porch takes them all
{
  const Fetch = require('./fetch.js'), land = A.Shiba().marksIn(-3200, 0, 4400, 1700, 0), dog = { x: 650, y: 400, yaw: 0, action: null, t: 0, still: 0, speed: 0 }; let f = new Fetch(land);
  const run = (sec, go) => { for (let i = 0; i < sec * 60; i++) { if (dog.action && (dog.t += 1 / 60) > 0.9) dog.action = null; dog.still = dog.action ? 0 : dog.still + 1 / 60; if (go) go(); f.update(1 / 60, dog); for (const o of f.things) assert(Number.isFinite(o.x + o.y + o.z)); } };
  const act = (name, sec = 1.1) => { dog.action = name; dog.t = 0; run(sec); }, stand = (x, y) => { Object.assign(dog, { x, y, still: 0, action: null }); run(0.1); }, one = (name) => f.things.find((o) => o.name === name), dig = () => { for (const p of ['pawLeft', 'pawRight', 'pawLeft', 'pawRight', 'pawLeft', 'pawRight']) act(p, 0.3); run(1); };
  run(2); assert(f.sniff > 0.9, 'it sniffs when it is still'); const [empty, , , right] = f.spots, sandal = one('sandal');
  stand(empty.x, empty.y - 30); assert(f.heat < 1, 'the tail is not fooled'); dig(); assert.equal(empty.dug, 6); assert.equal(f.held, null);
  stand(right.x + 60, right.y); assert.equal(f.heat, 1); for (let i = 0; i < 9; i++) act('pawLeft', 0.3); assert.equal(right.dug, 1, 'one paw alone does not dig'); act('pawRight'); assert.equal(right.dug, 2); right.paw = ''; dig(); stand(right.x, right.y); run(1); assert.equal(f.held, sandal);
  act('bark', 0.5); assert.equal(f.held, null, 'a bark drops it'); run(2); stand(sandal.x, sandal.y); run(1); assert.equal(f.held, sandal, 'and it is taken up again'); stand(f.porch.x, f.porch.y); assert.equal(f.count, 1);
  const fan = one('fan'), wrong = f.stalks.find((s) => s !== f.stalk && f.stalks.every((o) => o === s || Math.hypot(o.x - s.x, o.y - s.y) > 60)); stand(wrong.x, wrong.y); act('pawBoth'); if (fan.state !== 'hidden') assert(Math.hypot(wrong.x - f.stalk.x, wrong.y - f.stalk.y) < 95); stand(f.stalk.x, f.stalk.y + 5); act('pawBoth'); run(2); assert.equal(f.held, fan);
  run(10); assert(f.crow || fan.crow, 'the crow comes'); assert.equal(f.held, null, 'and snatches it if nobody barks'); run(4); assert.equal(fan.state, 'loose'); assert(fan.far < 420, 'not far'); assert.equal(f.crow, null); stand(fan.x, fan.y); run(1); assert.equal(f.held, fan); run(9); assert.equal(f.held, fan, 'it comes only once'); stand(f.porch.x, f.porch.y);
  const chime = one('chime'); stand(chime.x, chime.y); run(1); assert.equal(chime.state, 'hidden', 'not found without a sound'); act('bark'); run(1); assert.equal(f.held, chime); for (let i = 0; i < 300 && !(f.crow && f.crow.t > 1); i++) run(1 / 60); act('bark'); run(4); assert.equal(f.crow, null, 'a bark drives it off'); stand(chime.x, chime.y); run(1); assert.equal(f.held, chime); stand(f.porch.x, f.porch.y);
  const ball = one('ball'); for (let i = 0; i < 40 && ball.state === 'hidden'; i++) { stand(ball.x - 60, ball.y); act(i % 2 ? 'pawLeft' : 'pawRight'); } assert.equal(ball.state, 'loose', 'the ball gets ashore'); assert(!ball.mark.water(ball.x, ball.y)); stand(ball.x, ball.y); run(1); assert.equal(f.held, ball); stand(f.porch.x, f.porch.y);
  stand(f.piles[0].x, f.piles[0].y); act('roll'); assert.equal(one('scarf').state, 'hidden'); stand(f.piles[2].x, f.piles[2].y); act('roll', 1.5); run(1); assert.equal(f.held, one('scarf')); stand(f.porch.x, f.porch.y); assert.deepEqual(f.names.length, 5);
  const lantern = one('lantern'); stand(lantern.x + 40, lantern.y); dig(); stand(lantern.x, lantern.y); run(1); assert.equal(f.held, lantern); assert(!f.lit(-9000, 400)); stand(f.porch.x, f.porch.y); assert.equal(f.count, 6, 'all are home'); assert(f.lit(-9000, 400)); run(12); assert.equal(f.night, 1); run(60); assert.equal(f.night, 0); assert.equal(f.says, '');
  f = new Fetch(land); f.restore(['ball', 'scarf']); run(1); assert.equal(f.count, 2); assert.equal(f.piles[2].gone, 1);
}

// up the stream: seven scales, the leap, the dragon
{
  const Climb = require('./climb.js'), land = A.Koi(), fish = { x: 0, y: 0, yaw: 0, action: null, t: 0, still: 0, speed: 0, play(n) { this.action = n; this.t = 0; } }; let cover = false, c = new Climb(land.marksIn(-7800, -900, 8000, 900, 0), land, () => cover);
  const run = (sec, go) => { for (let i = 0; i < sec * 60; i++) { if (fish.action && (fish.t += 1 / 60) > 1) fish.action = null; if (go) go(1 / 60); c.update(1 / 60, fish); assert(Number.isFinite(fish.x + fish.y + c.push)); } }, act = (n, sec = 1.2) => { fish.play(n); run(sec); }, stand = (x, y) => { Object.assign(fish, { x, y, action: null }); run(1 / 60); }, lap = () => { c.wait = 1e9; c.heron = null; };
  assert.equal(c.gate.kind, 'falls'); assert(c.gate.x < c.at.landing.x, 'the gate is the last'); assert.equal(Object.values(c.at).every(Boolean), true); const xs = Object.values(c.at).map((m) => m.x); assert.deepEqual(xs, [...xs].sort((a, b) => b - a), 'each further up than the last');
  for (const p of [...c.fry, ...c.buds, c.caught, c.pearl]) assert(land.inside(p.x, p.y) > 20, 'in the water');
  stand(c.start.x, land.mid(c.start.x)); assert(c.push > 40, 'the current carries it'); stand(c.back + 5, land.mid(c.back + 5)); assert.equal(c.push, 0, 'but not for ever');
  stand(c.gate.fall[0], c.gate.fall[1] + 75); assert.equal(c.phase, 'swim', 'too soon for the gate');
  for (const f of c.fry) { stand(f.x + 60, f.y); act('nibble'); assert(!f.found); act('bubbles'); assert(f.found); } assert.deepEqual(c.done, ['islets']); lap();
  stand(c.at.bridge.x + 150, land.mid(c.at.bridge.x + 150)); for (let i = 0; i < 40 && c.done.length < 2; i++) { run(0.6); if (c.crumbs[0]) { stand(c.crumbs[0].x, c.crumbs[0].y); act('nibble', 0.4); } } assert.equal(c.done[1], 'bridge');
  stand(c.pearl.x, c.pearl.y + 80); act('slap'); assert.equal(c.done.length, 2); act('roll'); assert.equal(c.done[2], 'falls'); lap();
  const F = c.at.fork; stand(F.x, land.low_(F.x) - 60); stand(F.x - 250, land.low_(F.x - 250) - 60); assert(c.blocked, 'the lower arm is shut'); for (let y = land.mid(F.x - 330) + 110; y < land.low_(F.x - 330); y += 8) assert(c.logs.some(([X, Y, R]) => Math.abs(Y - y) < R), 'no gap in the driftwood'); stand(F.x - 480, land.mid(F.x - 480)); assert.equal(c.done[3], 'fork');
  for (let i = 0; i < 12 && c.done.length < 5; i++) { const b = c.buds.find((o) => !o.open); stand(b.x + 50, b.y); act('slap'); } assert.equal(c.done[4], 'lotus'); lap();
  const R = c.at.rapids; let least = 1e9, most = 0; stand(R.x, land.mid(R.x)); for (let i = 0; i < 400; i++) { run(1 / 60); const v = Math.max(...[-90, -45, 0, 45, 90].map((d) => c.current(R.x, land.mid(R.x) + d))); least = Math.min(least, v); most = Math.max(most, v); } assert(least < 400 && most > 640, 'one gets on between the surges only'); const [X, Y, r] = R.walls[0]; assert.equal(c.current(X + r + 10, Y), 0, 'still water behind a rock'); stand(R.x - 340, land.mid(R.x - 340)); assert.equal(c.done[5], 'rapids');
  // the heron: it strikes where you were, unless you hide
  const heron = (move, hide) => { stand(c.at.lotus.x - 700, land.mid(c.at.lotus.x - 700)); cover = hide; c.wait = 0; c.heron = null; run(3.2); assert(c.heron); if (move) fish.x -= 200; c.knock = 0; run(1); cover = false; const hit = c.knock > 0; run(2); lap(); return hit; }; assert(heron(false, false)); assert(!heron(true, false), 'darting away saves it'); assert(!heron(false, true), 'so does a leaf');
  stand(c.caught.x, c.caught.y); act('jump'); assert.equal(c.done.length, 6); act('jump'); assert.equal(c.done.length, 7); const copy = new Climb(land.marksIn(-7800, -900, 8000, 900, 0), land); copy.restore(['islets', 'bridge']); assert.equal(copy.count, 2); assert(copy.start.x < c.at.bridge.x);
  stand(c.gate.fall[0], c.gate.fall[1] + 75); assert.equal(c.phase, 'leap'); assert.equal(c.count, 7); assert(c.total > c.count, 'the gate still counts'); c.hold(true); run(0.3); c.hold(false); run(1); assert.equal(c.step, 0, 'too weak'); for (let i = 1; i < 4; i++) { c.hold(true); run(1); c.hold(false); run(1); assert.equal(c.step, i); }
  assert.equal(c.phase, 'dragon'); run(10); assert.equal(c.night, 1); assert(c.free); run(60); assert.equal(c.phase, 'free'); assert.equal(c.count, c.total); run(12); assert.equal(c.says, ''); assert.equal(c.night, 0);
}

// the swallow: every island wakes by its own way of flying and by no other, then the cloud, the rainbow and the earth
{
  const Spring = require('./spring.js'), at = { windmill: [2400, 0], falls: [-2400, 0], house: [0, -1700], torii: [0, 1700], rainbow: [2400, -1700], lanterns: [-2400, -1700], balloons: [2400, 1700], blossom: [-2400, 1700] }; for (const k in at) at[k] = { x: at[k][0], y: at[k][1] };
  const lamps = Array.from({ length: 20 }, (_, i) => ({ at: [at.lanterns.x + i * 100 - 900, at.lanterns.y + (i % 3) * 90], s: 1 })), stray = { x: 2150, y: 1640 }, bird = { x: 0, y: 0, yaw: 0, action: null, t: 0, still: 0, play(n) { this.action = n; this.t = 0; } }; let c = new Spring({ x: 0, y: 0 }, at, lamps, stray); c.cloud.x = 1e7;
  const run = (sec, go) => { for (let i = 0; i < Math.round(sec * 60); i++) { if (bird.action && (bird.t += 1 / 60) > 1) bird.action = null; if (go) go(i / 60); c.update(1 / 60, bird); assert(Number.isFinite(bird.x + bird.y)); } }, act = (n, sec = 1.2) => { bird.play(n); run(sec); }, stand = (x, y, sec = 1 / 60) => { Object.assign(bird, { x, y, action: null }); run(sec); }, calm = () => { Object.assign(c.cloud, { mood: 'asleep' }); c.wet = 0; };
  const round = (T, sec) => run(sec, (t) => { bird.x = at.windmill.x + 200 * Math.cos(t / T * 2 * Math.PI); bird.y = at.windmill.y - 160 + 150 * Math.sin(t / T * 2 * Math.PI); });
  assert(!c.awake(2400, 0)); assert(c.awake(50, 50)); round(2, 3); assert(!c.has('windmill')); assert(c.spin > 0.1); round(2, 7); assert(c.has('windmill'), 'three rounds'); assert(c.awake(2400, 0)); calm();
  c.rings.slice(0, 4).forEach((r) => stand(r.x, r.y, 0.3)); assert.equal(c.ring, 4); stand(0, 900, 6); assert.equal(c.ring, 0, 'they fade'); c.rings.forEach((r) => stand(r.x, r.y, 0.3)); assert(c.has('torii')); calm();
  stand(...lamps[5].at); assert(!lamps[5].lit, 'no flame, no light'); stand(...lamps[0].at); assert(c.flame > 3); stand(...lamps[1].at); assert(lamps[1].lit); stand(-2400, -900, 5); stand(...lamps[2].at.map((v, i) => v + (i ? 0 : 40))); assert(!lamps[6].lit); stand(...lamps[0].at); for (let i = 1; i < 12 && !c.has('lanterns'); i++) stand(...lamps[i].at, 0.3); assert(c.has('lanterns')); assert(lamps.every((l) => l.lit)); calm();
  stand(stray.x + 90, stray.y + 8); act('chirp'); assert(!c.has('balloons')); for (let i = 0; i < 9 && !c.has('balloons'); i++) { stand(stray.x + 110, stray.y + 12); act('gust', 2.2); } assert(c.has('balloons'), 'blown back'); calm();
  stand(at.falls.x, at.falls.y - 60); act('climb'); assert.equal(c.ice, 3, 'from its foot only'); for (let i = 0; i < 3; i++) { stand(at.falls.x + 20, at.falls.y + 400); act('climb', 1.5); } assert(c.has('falls')); calm();
  stand(c.nest.x, c.nest.y); assert(!c.has('house')); for (const s of c.straws) { stand(s.x, s.y); act('snap', 0.6); } assert.equal(c.caught, 5); stand(c.nest.x, c.nest.y); assert(c.has('house')); calm();
  stand(at.blossom.x, at.blossom.y); act('chirp'); assert(!c.has('blossom'), 'they cannot see it'); for (const f of c.fog) if (!f.blown) { stand(f.x + 20, f.y); act('gust', 0.8); } assert(c.clear); const copy = new Spring({ x: 0, y: 0 }, at, [{}, {}], { x: 5, y: 5 }); copy.restore(c.names); assert.equal(copy.count, 6); assert.equal(copy.balloon.x, 5);
  // the cloud wets the wings, a roll shakes it off
  Object.assign(c.cloud, { mood: 'cross', rest: 0, x: 200, y: -300 }); stand(0, 0); for (let i = 0; i < 400 && !c.wet; i++) run(1 / 60); assert(c.wet > 0 && c.slow < 1); act('roll', 0.5); assert.equal(c.slow, 1); assert(c.cloud.rest > 5, 'and leaves it alone for a while');
  assert.deepEqual(c.carry(1, { x: 1000, y: 30 }, 700, 0).map(Math.round), [560, 0], 'a wind to the windmill'); assert.equal(Math.round(c.carry(1, { x: 1000, y: 30 }, -700, 0)[0]), -560); assert.equal(c.carry(1, { x: 1000, y: 30 }, 0, 700)[0], 0); assert.equal(c.carry(1, { x: -1000, y: 900 }, 700, 0)[0], 0);
  stand(at.blossom.x, at.blossom.y); act('chirp'); assert.equal(c.done.length, 7); assert.equal(c.cloud.mood, 'sad'); assert(c.guide({ x: 0, y: 0 }, 1200, 800)); stand(at.rainbow.x, at.rainbow.y, 1); assert.equal(c.phase, 'fly', 'no rain, no rainbow');
  stand(c.cloud.x, c.cloud.y + 150); act('chirp'); assert.equal(c.cloud.mood, 'friend'); stand(at.rainbow.x, at.rainbow.y, 12); assert.equal(c.colour, 1); assert.equal(c.phase, 'bow'); for (const r of c.arc) stand(r.x, r.y, 0.2); assert.equal(c.phase, 'down'); assert(c.count < c.total); run(24); assert.equal(c.phase, 'free'); assert.equal(c.count, c.total); run(10); assert.equal(c.says, ''); assert(c.awake(9e4, 9e4));
}

// the octopus: each pearl has one way to it, the shark is fooled by hiding and by ink, and at the end it must be seen
{
  const Lamp = require('./lamp.js'), P = (x, y) => ({ x, y }), at = { clam: P(-820, 120), reef: P(860, 420), kelp: P(-780, 1750), turtle: P(820, 2050), wreck: P(620, 3350), eel: P(-820, 3500), jelly: P(-700, 5000), lamp: P(500, 5450), caves: [P(0, 900)] }, pet = { x: 0, y: 0, action: null, t: 0, speed: 0, still: 0, play(n) { this.action = n; this.t = 0; } }, c = new Lamp(P(0, 0), at);
  const run = (sec) => { for (let i = 0; i < Math.round(sec * 60); i++) { if (pet.action && (pet.t += 1 / 60) > 1) pet.action = null; c.update(1 / 60, pet); assert(Number.isFinite(pet.x + pet.y + c.shark.x + c.shark.y)); } }, stand = (o, dx = 0, dy = 0, sec = 1 / 60) => { Object.assign(pet, { x: o.x + dx, y: o.y + dy, action: null }); run(sec); }, act = (n, sec = 1.2) => { pet.play(n); run(sec); }, calm = () => Object.assign(c.shark, { mood: 'away', rest: 1e6 }); calm();
  const until = (f) => { for (let i = 0; i < 900 && !f(); i++) run(1 / 60); assert(f()); };
  stand(at.clam, 60, 40); until(() => c.gape > 0.95 && c.clock % 5.4 < 1); act('grab', 0.4); assert(!c.has('clam') && c.shut > 0, 'too quick for an arm'); stand(c.stones[0]); act('grab'); assert(c.holding); stand(at.clam, 60, 40); until(() => c.gape < 0.05); act('grab', 0.4); assert(!c.has('clam')); until(() => c.gape > 0.95); act('grab', 0.5); assert(c.has('clam'));
  stand(at.reef, 20, 0); assert(Math.hypot(pet.x - at.reef.x, pet.y - at.reef.y) > 160, 'no strangers'); act('blend', 0.7); assert(c.cloak > 5); stand(at.reef, 20, 0); assert(c.has('reef'));
  stand(at.kelp, 300); act('spin'); assert.equal(c.wound, 3); stand(at.kelp, 40); for (let i = 0; i < 3; i++) act('spin'); assert(c.has('kelp')); for (const k of c.knots) { stand(k); act('grab'); } assert(c.has('turtle'));
  stand(at.wreck, 30, 10); assert(Math.hypot((pet.x - at.wreck.x) / 300, (pet.y - at.wreck.y) / 104) > 0.99, 'planks'); stand(c.hole, 0, 40); act('squeeze', 1.6); assert(c.inside); stand(c.chest, -60); act('grab'); assert(c.has('wreck')); act('squeeze', 1.6); assert(!c.inside, 'and out again');
  stand(c.jars[0], 40, 20); act('ink'); assert(!c.has('eel')); stand(c.jars[c.jar], 40, 20); act('ink'); assert(c.has('eel')); const copy = new Lamp(P(0, 0), at); copy.restore(c.names); assert.equal(copy.count, 6); assert.equal(copy.wound, 0);
  // the shark: unseen when hidden, shy of ink, and what it takes can be fetched
  const hunt = () => Object.assign(c.shark, { mood: 'roam', since: 3, x: 350, y: 0, yaw: Math.PI, side: 1 }); c.cloak = 0; stand(c.home); hunt(); run(0.1); assert.equal(c.shark.mood, 'hunt'); act('blend', 0.7); assert.equal(c.shark.mood, 'roam'); c.cloak = 0; hunt(); run(0.1); act('ink', 0.6); assert.equal(c.shark.mood, 'flee'); hunt(); run(3); assert.equal(c.loose.length, 1, 'bitten'); assert.equal(c.held.length, 5); assert.equal(c.done.length, 6); assert(c.guide({ x: 5000, y: 0 }, 1200, 800)); run(2); stand(c.loose[0]); assert.equal(c.held.length, 6); stand(at.caves[0]); assert(c.hidden(pet)); calm();
  stand(at.jelly); assert(c.song < 0); run(6); assert(c.song >= 4); stand(c.jellies[4], 0, 40); act('grab', 0.5); assert(c.song < 0, 'the wrong one'); stand(at.jelly, 0, 0, 7); for (const i of [2, 0, 3, 1]) { stand(c.jellies[i], 0, 30); act('grab', 0.6); } assert(c.has('jelly')); assert.equal(c.done.length, 7);
  stand(at.lamp, 60, 80, 5); assert.equal(c.phase, 'dim'); run(12); assert.equal(c.phase, 'dim', 'it waits for you'); act('blend'); assert.equal(c.phase, 'dim'); act('hello'); assert.equal(c.phase, 'dawn'); run(8); assert(c.riding); assert.equal(c.lit, 1); assert(c.count < c.total); run(26); assert.equal(c.phase, 'free'); assert.equal(c.count, c.total); run(10); assert.equal(c.says, '');
}

// the penguin: each friend has one way to be helped, all come home by themselves, and the egg needs warmth, then a call
{
  const Huddle = require('./huddle.js'), P = (x, y) => ({ x, y }), at = { slope: P(1250, -700), ice: P(-1150, 350), cave: P(-450, -1500), pines: P(-1350, -750), camp: P(1250, 480), snowman: P(650, -1450), floe: P(250, 0) }, home = P(0, 0), pet = { x: 0, y: 0, action: null, t: 0, play(n) { this.action = n; this.t = 0; } }, c = new Huddle(home, at);
  const run = (sec) => { for (let i = 0; i < Math.round(sec * 60); i++) { if (pet.action && (pet.t += 1 / 60) > 1) pet.action = null; c.update(1 / 60, pet); assert([c, ...c.friends.map((q) => q.bird)].every((o) => Number.isFinite((o.x || 0) + (o.y || 0))) && Number.isFinite(pet.x + pet.y)); } }, stand = (o, dx = 0, dy = 0) => { Object.assign(pet, { x: o.x + dx, y: o.y + dy, action: null }); run(0.5); }, act = (n, sec = 1.2) => { pet.play(n); run(sec); };
  const slide = (x, y, v) => { while (Math.hypot(x - pet.x, y - pet.y) > v / 60 && !c.leap) { const d = Math.hypot(x - pet.x, y - pet.y); pet.x += (x - pet.x) / d * v / 60; pet.y += (y - pet.y) / d * v / 60; const [px, py] = [pet.x, pet.y]; run(1 / 60); if (Math.hypot(pet.x - px, pet.y - py) > 0.01) break; } }; // stops when the ground pushes back
  assert(c.guide({ x: -650, y: -400 }, 1300, 800)); assert(c.says.endsWith('0/7'));
  stand(at.slope, 230); slide(at.slope.x, at.slope.y, 600); assert(!c.leap && !c.has('slope'), 'no run-up, no leap'); assert(pet.x > at.slope.x + 165); stand(at.slope, 600); slide(at.slope.x, at.slope.y, 600); assert(c.leap); run(1); assert(c.has('slope'));
  stand(at.ice, 400); slide(at.ice.x, at.ice.y, 700); run(1.2); assert(!c.has('ice'), 'thin ice breaks'); assert(Math.hypot((pet.x - at.ice.x) / 340, (pet.y - at.ice.y) / 205) > 1); slide(at.ice.x, at.ice.y, 150); assert(c.has('ice'), 'and bears one that creeps');
  { // the same two with a pointer and a real penguin behind it
    const Follow = require('../follow.js'), real = (from, to, pace, kind) => { const q = new Huddle(home, at), f = new Follow(require('../penguin.js'), from.x, from.y, 0.72); let [x, y] = [from.x, from.y]; for (let i = 0; i < 900 && !q.has(kind); i++) { const d = Math.hypot(to.x - x, to.y - y), k = Math.min(1, pace / 60 / (d || 1)); x += (to.x - x) * k; y += (to.y - y) * k; f.move(x, y, i / 60); f.update(1 / 60); q.update(1 / 60, f); } return q.has(kind); }, off = (o, d) => P(o.x + d, o.y);
    assert(real(off(at.slope, 650), at.slope, 1500, 'slope')); assert(!real(off(at.slope, 215), at.slope, 1500, 'slope')); assert(real(off(at.ice, 420), at.ice, 110, 'ice'), 'creeping'); assert(!real(off(at.ice, 420), at.ice, 600, 'ice'), 'hurrying');
  }
  stand(at.cave, 0, 140); for (let i = 0; i < 2; i++) act('peck', 0.6); assert(!c.has('cave')); for (const p of c.pillars) { stand(p, 0, 40); act('peck', 0.6); act('peck', 0.6); } assert(c.has('cave'));
  stand(c.trees[0], 0, 40); act('stomp'); assert(!c.has('pines')); stand(c.trees[2], 0, 40); act('peck'); assert(!c.has('pines')); act('stomp'); assert(c.has('pines'));
  stand(at.camp, 0, 120); act('call'); assert(!c.has('camp')); act('call'); assert(c.has('camp')); stand(at.snowman, 0, 90); act('call'); assert(!c.has('snowman')); act('happy'); assert(c.has('snowman')); const copy = new Huddle(home, at); copy.restore(c.names); assert.equal(copy.count, 6); assert(copy.pillars.every((p) => !p.left)); assert.equal(copy.friends[6].state, 'lost');
  stand(P(250, 5000)); assert(pet.y < Huddle.coast(250), 'penguins of this tale stay ashore'); for (let i = 0; i < 3; i++) { assert(!c.has('floe')); act('spin', 1.5); } run(3); assert(c.has('floe')); assert.equal(c.phase, 'seek'); assert.equal(c.guide({ x: 3000, y: 0 }, 1300, 800).text, 'Home');
  stand(home, 0, 90); run(25); assert.equal(c.phase, 'storm', c.friends.map((q) => q.state).join()); run(60); assert.equal(c.phase, 'storm', 'it waits for you'); assert(c.heat < 0.25); for (let i = 0; i < 60 && c.phase === 'storm'; i++) act('hug', 1); assert.equal(c.phase, 'dawn'); run(7); assert.equal(c.phase, 'hatch'); run(20); assert.equal(c.phase, 'hatch'); assert(c.count < c.total); act('call'); run(3); assert.equal(c.phase, 'free'); assert.equal(c.count, c.total);
  stand(home, 700, 300); run(8); assert(Math.hypot(c.chick.x - pet.x, c.chick.y - pet.y) < 120, 'the little one follows'); run(90); assert.equal(c.dark, 0); assert.equal(c.says, '');
}

// the fennec: seven things in the way of a stream, each with its own cure; the water follows your tracks; then stillness, a call, and rain
{
  const Creek = require('./creek.js'), Follow = require('../follow.js'), Fennec = require('../fennec.js'), P = (x, y) => ({ x, y }), at = { spring: P(-450, -1500), rock: P(400, -1150), crack: P(1250, -700), dune: P(1500, 150), dam: P(650, 650), turtle: P(-450, 560), thorns: P(-1200, 1050), lake: P(-150, 1500) }, pet = { x: 0, y: 0, action: null, t: 0, still: 0, speed: 300, play(n) { this.action = n; this.t = 0; } }; let c = new Creek(P(0, 0), at);
  const run = (sec) => { for (let i = 0; i < Math.round(sec * 60); i++) { if (pet.action && (pet.t += 1 / 60) > 1.3) pet.action = null; c.update(1 / 60, pet); assert(Number.isFinite(pet.x + pet.y + c.flow + c.len)); assert(c.flow <= c.len + 1e-6); } }, act = (n, sec = 1.4) => { pet.play(n); run(sec); };
  const walk = (x, y, v = 600) => { for (let i = 0; i < 1200 && Math.hypot(x - pet.x, y - pet.y) > v / 60; i++) { if (!c.leap) { const d = Math.hypot(x - pet.x, y - pet.y); pet.x += (x - pet.x) / d * v / 60; pet.y += (y - pet.y) / d * v / 60; } run(1 / 60); } };
  assert(!c.guide({ x: -650, y: -400 }, 1300, 800), 'no help while you hurry'); pet.still = 2; run(0.1); assert(c.guide({ x: -650, y: -400 }, 1300, 800)); assert.deepEqual(pet.sound, [-450, -1500]); pet.still = 0;
  act('dig'); act('dig'); assert.equal(c.n, 0, 'too far away');
  const cure = { spring: ['dig', 2], rock: ['stomp', 2], dune: ['whirl', 3], dam: ['pounce', 3], turtle: ['yip', 2], thorns: ['play', 1] };
  for (const k of Creek.NAMES) {
    const o = at[k]; if (k === 'crack') { walk(o.x - 100, o.y); assert.equal(c.phase, 'wake'); run(0.5); walk(o.x, o.y); assert(!c.has('crack'), 'no run-up, no leap'); assert(pet.x < o.x - 60); walk(o.x - 420, o.y); walk(o.x + 150, o.y); run(1); assert(c.has('crack')); assert(pet.x > o.x + 78); walk(1450, -350); }
    else { walk(o.x + 20, o.y - 70); assert.equal(c.phase, 'wake', k); act(k === 'dam' ? 'dig' : 'pounce'); assert.equal(c.kind, k, 'the wrong thing'); for (let i = 0; i < cure[k][1]; i++) { assert.equal(c.kind, k); act(cure[k][0]); } assert(c.has(k), k); }
    assert.equal(c.phase, 'lead'); if (k === 'dam') { // a detour and a loop: the stream may wind, but stays finite, and what is saved comes back
      const len = c.len; for (let i = 0; i < 6; i++) { walk(1500, 1500); walk(700, 900); } assert(c.len - len < 1500, `${c.len - len}`); const copy = new Creek(P(0, 0), at); copy.restore(JSON.parse(JSON.stringify(c.save()))); assert.equal(copy.n, 5); assert.equal(copy.phase, 'lead'); assert(Math.abs(copy.len - c.mark) < 60); for (const bad of [null, 3, { n: 99, course: [] }, { n: 2, course: [[0, 0], ['x', 1]] }]) { const q = new Creek(P(0, 0), at); q.restore(bad); assert.equal(q.n, 0); }
    }
  }
  walk(at.lake.x + 40, at.lake.y - 200); assert.equal(c.phase, 'fill'); run(40); assert.equal(c.phase, 'hush', 'it waits until you keep still'); assert.equal(c.lake, 1); assert.equal(c.dark, 1); pet.still = 5; run(3.5); assert.equal(c.phase, 'thunder'); run(9); assert.equal(c.phase, 'thunder', 'and for your call'); assert(c.count < c.total); act('yip'); assert.equal(c.phase, 'rain'); run(14); assert.equal(c.phase, 'free'); assert.equal(c.count, c.total); run(30); assert(Math.hypot(c.kin[1].s.x - pet.x, c.kin[1].s.y - pet.y) < 120, 'a kit follows'); run(30); assert.equal(c.dark, 0); assert.equal(c.says, '');
  for (let i = 1; i < c.course.length; i++) assert(Math.hypot(c.course[i][0] - c.course[i - 1][0], c.course[i][1] - c.course[i - 1][1]) < 260, `a gap in the bed at ${i}`);
  { // the crevice with a pointer and a real fox behind it; and its ears
    const leap = (from) => { const q = new Creek(P(0, 0), at), f = new Follow(Fennec, at.crack.x - from, at.crack.y, 0.72); Object.assign(q, { n: 2, phase: 'wake', left: 1 }); q.add(0, 0); q.add(1100, -700); let x = f.x; for (let i = 0; i < 400 && !q.has('crack'); i++) { x = Math.min(at.crack.x + 160, x + 1500 / 60); f.move(x, at.crack.y, i / 60); f.update(1 / 60); q.update(1 / 60, f); } return q.has('crack'); }; assert(leap(600)); assert(!leap(130));
    const f = new Follow(Fennec, 0, 0, 1); f.yaw = 0; f.sound = [1000, 0]; for (let i = 0; i < 90; i++) f.update(1 / 60); const p = f.pet.lean(f, f.pose); assert(p.listen > 0.8 && Math.abs(f.yaw + p.hdYaw + p.hear - Math.PI / 2) < 0.2, 'they point at the sound');
  }
}
{ // the gibbon: from anywhere to anywhere it gets there, without a jump, and its hand is on the vine
  const { grove, Swing, EDGE, TOP } = require('./swing.js'), Song = require('./song.js'), Follow = require('../follow.js'), Gibbon = require('../gibbon.js'), { vines, places: at, rope } = grove(), q = new Swing(vines, 0, -900); let n = 3, worst = 0; const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 60; k++) {
    const x = (r() * 2 - 1) * (EDGE - 60), y = -120 + r() * (TOP + 450); let was = [q.x, q.y];
    for (let t = 0; t < 8; t += 1 / 60) { q.update(1 / 60, x, y); worst = Math.max(worst, Math.hypot(q.x - was[0], q.y - was[1])); was = [q.x, q.y]; if (!q.fly) assert(Math.hypot(q.hands[q.hand][0] - q.pin[0], q.hands[q.hand][1] - q.pin[1]) < 1e-6); }
    assert(!q.fly && Math.hypot(q.x - x, q.y - y) < 190, `it hangs ${Math.round(Math.hypot(q.x - x, q.y - y))} px from ${Math.round(x)}, ${Math.round(y)}`);
  }
  assert(worst < 45, `it jumps ${worst} px in one frame`);
  // the song: seven voices, each won in its own way and in no other, then the top of the tree, the answer, the sunrise
  const pet = new Follow(Gibbon, 0, 0, Gibbon.scale), s = pet.swing = new Swing(vines, 0, -900), c = new Song(at, rope), aim = { x: 0, y: -900, down: false }; s.block = (x, y) => c.wet(x, y); const line = s.hangFrom(rope, 0.8);
  const run = (sec, each) => { for (let t = 0; t < sec; t += 1 / 60) { each?.(t); if (pet.px !== aim.x || pet.py !== aim.y) pet.still = 0; pet.px = aim.x; pet.py = aim.y; s.lock = c.onRope ? line : null; pet.update(1 / 60); c.update(1 / 60, pet, aim); assert([pet.x, pet.y].every(Number.isFinite)); } }, go = (p, dx = 0, dy = 0, sec = 7) => { aim.x = p.x + dx; aim.y = p.y + dy; run(sec); }, act = (k) => { pet.play(k); run(1); };
  assert(c.guide({ x: 0, y: -900 }, 800, 500)); go(at.frog, 0, 0, 3); assert.equal(c.here, 'frog'); run(5); for (const i of [0, 1]) { aim.x = c.frogs[i].x; aim.y = c.frogs[i].y; act('pick'); } assert(!c.has('frog'), 'a wrong frog'); run(6); for (const i of [1, 0, 2, 1]) { aim.x = c.frogs[i].x; aim.y = c.frogs[i].y; act('pick'); } assert(c.has('frog'));
  go(at.cicada, 60, 60, 2); let calm = 0; run(4, (t) => { aim.x = at.cicada.x + (Math.floor(t * 2) % 2 ? 150 : -150); calm = Math.max(calm, c.calm); }); assert(!c.has('cicada') && calm < 1, 'not while one moves'); run(5); assert(c.has('cicada'));
  go(at.bamboo); act('pick'); assert(!c.has('bamboo')); act('sway'); run(1); act('dizzy'); run(2); assert(c.has('bamboo'));
  go(at.hornbill, -60, 60); const throwAt = (dx) => { aim.x = c.figs.x; aim.y = c.figs.y; run(0.6); pet.play('pick'); run(0.7); assert(c.fig); const b = c.bird; aim.x = b.x + dx; aim.y = b.y; pet.play('pick'); run(1); }; throwAt(600); assert.equal(c.fed, 0, 'a miss'); for (let i = 0; i < 3; i++) throwAt(0); assert(c.has('hornbill'));
  go(at.elephant, 0, -60); for (const k of c.knots) { aim.x = k.x; aim.y = k.y; run(0.2); aim.down = true; run(0.2); assert.equal(c.dragging, k); aim.x += 60; run(0.2); assert(!k.done); aim.y -= 160; run(0.2); aim.down = false; assert(k.done); run(0.3); } assert(c.has('elephant'));
  aim.x = at.falls.x - 420; aim.y = at.falls.y; run(9); while (c.thin) run(0.1); aim.x = at.falls.x; run(1.5); assert(!c.thin && Math.abs(pet.x - at.falls.x) > 100 && !c.has('falls'), 'no way through the water'); run(6); assert(c.has('falls'), 'in when it is thin');
  aim.x = rope.x0; aim.y = rope.y1; run(12); assert(c.onRope && s.hold === line); run(3); assert(!c.has('bell'), 'not by hanging about'); run(5, (t) => { aim.x = rope.x0 + 180 * Math.sin(t * 6); }); assert(c.has('bell'));
  assert.equal(c.count, 7); const copy = new Song(at, rope); copy.restore(c.names); assert.equal(copy.count, 7); act('sing'); assert.equal(c.phase, 'seek', 'only from the top'); go(at.summit, 0, 0, 12); assert(c.top, `at the top, ${Math.round(pet.x)}, ${Math.round(pet.y)}`); act('sing'); assert.equal(c.phase, 'chorus'); run(25); assert.equal(c.phase, 'free'); assert.equal(c.count, c.total); assert.equal(c.hour, 2);
}
{ // every animal in pets.js has all it names, the main page's picture and story too
  const PETS = require('../pets.js'), here = (f) => assert(fs.existsSync(path.join(__dirname, f)), `${f} is missing`), looks = fs.readFileSync(path.join(__dirname, 'looks.js'), 'utf8'), tokens = Object.keys(PETS.shiba.ui).join();
  for (const [k, { name, draws = `${k}.js`, files, look, grass, ui, story }] of Object.entries(PETS)) {
    assert(story, `${k} has no story`); here(`../home/${k}.webp`);
    here(`../${draws}`); here(`../${k}.svg`); for (const f of files) here(`${f}.js`); assert.equal(require(`../${draws}`).name, name); assert.equal(Object.keys(ui).join(), tokens, `${k}: a colour is missing`);
    for (const w of [look, grass]) if (w) assert(new RegExp(`^    ${w}: \\{`, 'm').test(looks), `${k}: looks.js has no ${w}`);
  }
}
console.log('ok');
