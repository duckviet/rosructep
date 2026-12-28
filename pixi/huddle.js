/* A penguin minds an egg, and a storm is coming. Alone it is too cold; its seven friends are scattered over the snow. Each needs help of its own kind, then they stand close together until it is over.
   Only the rules; snow.js draws them. Places are in the world, in CSS px, times in seconds.
   new Huddle(home, places): where the egg lies, and the middle of each place in TRIALS (floe: only its x counts)
   update, says, guide, count, names, restore: as in quest.js. lift: how high the penguin is in the air. coast(x): the y at which the sea begins */
(function (g) {
  'use strict';
  const Quest = g.Quest || require('./quest.js'), Follow = g.Follow || require('../follow.js'), Penguin = g.Penguin || require('../penguin.js');
  const { hypot, min, max, sin, cos, PI } = Math, { reach, SE } = Penguin;
  const NEAR = 430, HOME = 300; // px: a place tells what it wants; its friends know the way from here
  const LAG = { peck: 0.28, stomp: 0.34, call: 0.5, spin: 0.6, happy: 0.45 }; // from the start of what you do to its effect
  const GAP = [170, 0.72], RUNUP = 230, LAKE = [340, 205], CREEP = 190; // the crevasse: radius, flattened by; px of sliding that carry you over; the lake; px a second that thin ice bears
  const TREES = [[-165, -30], [5, -110], [160, -12], [-15, 95]], PILLARS = [[-64, 60], [0, 76], [64, 60]], STORM = 26; // seconds to hold out
  const TRIALS = {
    slope: ['Crevasse', 'A crevasse! Take a long run-up and slide across', 'orange'],
    ice: ['Thin ice', 'Thin ice. Creep to the middle, slowly', 'teal'],
    cave: ['Ice cave', 'Ice blocks the cave. Click to peck it away', 'blue'],
    pines: ['Pines', 'Someone is buried under a pine. Right-click to stomp the snow down', 'green'],
    camp: ['Camp', 'Snoring in the tent! Double-click to call', 'yellow'],
    snowman: ['Snowman', 'Someone shy hides behind the snowman. Shake gently to make it laugh', 'pink'],
    floe: ['Ice floe', 'Adrift! Scroll to spin on the shore and make waves', 'violet'],
  };
  const NAMES = Object.keys(TRIALS), coast = (x) => 1500 + 70 * sin(x / 330) + 34 * sin(x / 127 + 1);

  class Huddle {
    constructor(home, places) {
      const at = this.at = { ...places, floe: { x: places.floe.x, y: coast(places.floe.x) } }, on = (p, list, more) => list.map(([x, y]) => ({ x: p.x + x, y: p.y + y, ...more }));
      Object.assign(this, { home, phase: 'seek', since: 0, clock: 0, joy: 0, told: 0, hint: '', here: null, due: [], bursts: [], was: null, wasT: 0, pace: 0, dash: 0, last: null, crack: 0, leap: null, calls: 0, drift: 3, adrift: 3, heat: 1, endured: 0, wind: 0, dark: 0, hatch: 0, chick: null });
      this.trees = on(at.pines, TREES, { bare: false, shake: 0 }); this.pillars = on(at.cave, PILLARS, { left: 2 });
      const start = { slope: [0, 0], ice: [0, 0], cave: [0, 4], pines: [TREES[2][0], TREES[2][1] + 14], camp: [0, 34], snowman: [44, -16], floe: [0, 190] };
      this.friends = NAMES.map((kind, i) => { const bird = new Follow(Penguin, at[kind].x + start[kind][0], at[kind].y + start[kind][1], 0.62); bird.yaw = 0.3 - i * 0.1; return { kind, coat: TRIALS[kind][2], bird, state: 'lost', turn: PI * (0.8 + i * 0.233) }; }); // turn: its place round the egg; the front stays free for you
    }
    static get NAMES() { return NAMES; }
    get found() { return this.friends.filter((q) => q.state !== 'lost'); }
    get names() { return this.found.map((q) => q.kind); }
    get count() { return this.found.length + (this.phase === 'free' ? 1 : 0); }
    get total() { return NAMES.length + 1; }
    get lift() { return this.leap ? this.leap.high * sin(PI * this.leap.u) : 0; }
    get still() { return ['storm', 'dawn', 'hatch'].includes(this.phase); } // the view stays at home
    has(kind) { return this.friends[NAMES.indexOf(kind)].state !== 'lost'; }
    bed(q) { const k = this.still ? [82, 56] : [128, 88]; return [this.home.x + k[0] * cos(q.turn), this.home.y + k[1] * sin(q.turn)]; }
    restore(names) {
      for (const q of this.friends) if (names.includes(q.kind)) { q.state = 'home'; [q.bird.x, q.bird.y] = this.bed(q); }
      if (this.has('cave')) for (const p of this.pillars) p.left = 0; if (this.has('pines')) this.trees[2].bare = true; if (this.has('floe')) this.drift = this.adrift = 0;
    }
    win(kind) { const q = this.friends[NAMES.indexOf(kind)]; if (q.state !== 'lost') return; q.state = 'freed'; q.bird.play('happy'); this.joy = 3.5; this.bursts.push({ x: q.bird.x, y: q.bird.y, kind: 'joy' }); }
    say(text) { this.hint = text; this.told = 3; }
    get says() {
      const n = this.found.length, tail = ` · ${n}/${NAMES.length}`, k = this.here;
      if (this.phase === 'free') return this.since < 12 ? 'It has hatched! Welcome to the world, little one' : '';
      if (this.phase === 'hatch') return this.hatch ? 'Crack… crack…' : 'Something taps from within. Double-click to call to it'; if (this.phase === 'dawn') return 'The storm is over. Look up!';
      if (this.phase === 'storm') return this.since < 4 ? 'Here comes the storm. All close together!' : this.heat < 0.25 ? 'The egg grows cold! Hold the button to keep it warm' : 'Hold the button to keep the egg warm';
      if (this.told > 0) return this.hint; if (this.joy > 0) return `Found! It comes along${tail}`;
      if (!k) return n === NAMES.length ? 'All seven! Quick, home to the egg' : n ? `Clouds are gathering. Find the others${tail}` : `A storm is coming, and one alone cannot keep an egg warm. Find your friends${tail}`;
      if (k === 'ice' && this.crack > 0.3) return 'It cracks! Slower!'; if (k === 'cave' && this.pillars.some((p) => p.left < 2)) return `Peck on · ${this.pillars.filter((p) => !p.left).length}/3`; if (k === 'camp' && this.calls) return 'A light goes on. Once more!'; if (k === 'floe' && this.adrift < 3) return `It comes closer. Spin on · ${3 - this.adrift}/3`; return TRIALS[k][1] + tail;
    }
    did(act, pet) {
      const by = (o, R) => hypot(o.x - pet.x, o.y - pet.y) < R, puff = (o, kind) => this.bursts.push({ x: o.x, y: o.y, kind }), closest = (list, R) => list.filter((o) => by(o, R)).sort((a, b) => hypot(a.x - pet.x, a.y - pet.y) - hypot(b.x - pet.x, b.y - pet.y))[0], { at } = this;
      if (act === 'peck') puff(pet, 'peck');
      if (act === 'stomp') { puff(pet, 'snow'); const t = closest(this.trees, 115); if (t && !t.bare) { t.bare = true; t.shake = 1; puff(t, 'fall'); if (t === this.trees[2]) this.win('pines'); else this.say('Only snow. Look for the pine that trembles'); } }
      if (act === 'peck') { const p = closest(this.pillars.filter((o) => o.left), 95); if (p) { p.left--; puff(p, 'ice'); if (this.pillars.every((o) => !o.left)) this.win('cave'); } }
      if (act === 'call') { if (this.phase === 'hatch' && !this.hatch) this.hatch = 0.001; else if (!this.has('camp') && by(at.camp, 300) && ++this.calls === 2) this.win('camp'); }
      if (act === 'happy' && by(at.snowman, 230)) this.win('snowman');
      if (act === 'spin' && !this.has('floe') && by(at.floe, 230) && this.adrift) { this.adrift--; this.bursts.push({ x: pet.x, y: coast(pet.x) + 26, kind: 'splash' }); }
    }
    stay(s) { const d = reach * s.scale; s.px = s.x + sin(s.yaw) * d; s.py = s.y + cos(s.yaw) * d * SE; }
    go(s, x, y, pace, gap) { // up to a gap from there; true once it is there
      const k = s.scale, d = hypot((x - s.x) / k, (y - s.y) / k / SE), slack = gap ? 40 : 12; if (d < gap + (s.speed > 14 ? 6 : slack)) { this.stay(s); return true; }
      if (s.state === 'sleep') s.play('wake'); const f = (reach + min(d - gap, pace / 6.5 / k)) / d; s.still = 0; s.px = s.x + (x - s.x) * f; s.py = s.y + (y - s.y) * f; return false; // it goes 6.5 times the gap a second, see koi.js
    }
    ground(dt, pet) { // what the ground does to you
      const { at } = this, done = () => { const moved = this.last ? hypot(pet.x - this.last[0], pet.y - this.last[1]) : 0, v = moved / dt; this.pace += ((v > 4000 ? 0 : v) - this.pace) * min(1, dt * 14); this.dash = this.pace > 240 ? this.dash + min(moved, 120) : 0; this.last = [pet.x, pet.y]; }; // measured once the ground has had its say, or pushing against a rim would count as a run-up
      if (this.leap) { const l = this.leap; l.u = min(1, l.u + dt / l.time); pet.x = l.x + (l.to.x - l.x) * l.u; pet.y = l.y + (l.to.y - l.y) * l.u; if (l.u === 1) { this.leap = null; if (l.wins) this.win(l.wins); this.bursts.push({ x: pet.x, y: pet.y, kind: 'snow' }); } return done(); }
      if (!this.has('slope')) {
        const c = at.slope, dx = pet.x - c.x, dy = (pet.y - c.y) / GAP[1], d = hypot(dx, dy) || 1;
        if (d < GAP[0]) { if (this.dash >= RUNUP) this.leap = { u: 0, x: pet.x, y: pet.y, to: { x: c.x + dx / d * 46, y: c.y + dy / d * 46 * GAP[1] }, high: 62, time: 0.55, wins: 'slope' }; else { pet.x = c.x + dx / d * GAP[0]; pet.y = c.y + dy / d * GAP[0] * GAP[1]; if (pet.speed > 60 && !this.told) this.say('Too slow! Start from further away'); } }
      }
      if (!this.has('ice')) {
        const c = at.ice, dx = pet.x - c.x, dy = pet.y - c.y, d = hypot(dx / LAKE[0], dy / LAKE[1]) || 0.01;
        this.crack = max(0, this.crack + dt * (d < 0.96 && this.pace > CREEP ? min(4, (this.pace - CREEP) / 90) : -0.3));
        if (this.crack >= 1) { this.crack = 0; this.leap = { u: 0, x: pet.x, y: pet.y, to: { x: c.x + dx / d * 1.14, y: c.y + dy / d * 1.14 }, high: 90, time: 0.8 }; this.bursts.push({ x: pet.x, y: pet.y, kind: 'splash' }); this.say('Brrr! Slower next time'); } else if (d < 0.2) this.win('ice');
      } else this.crack = max(0, this.crack - dt);
      pet.y = min(pet.y, coast(pet.x) - 16); done();
    }
    update(dt, pet) {
      this.clock += dt; this.since += dt; this.told = max(0, this.told - dt); this.joy = max(0, this.joy - dt); for (const t of this.trees) t.shake = max(0, t.shake - dt); const { home, at } = this, far = (o) => hypot(pet.x - o.x, pet.y - o.y), next = (phase) => { this.phase = phase; this.since = 0; };
      const act = pet.action; if (act && (act !== this.was || pet.t < this.wasT)) { this.due = this.due.filter((d) => d.act !== 'peck'); if (LAG[act]) this.due.push({ act, in: LAG[act] }); } this.was = act; this.wasT = pet.t; // the first click of two is no peck
      for (const d of this.due) d.in -= dt; const now = this.due.filter((d) => d.in <= 0); this.due = this.due.filter((d) => d.in > 0); for (const d of now) this.did(d.act, pet);
      this.ground(dt, pet); this.drift += (this.adrift - this.drift) * min(1, dt * 1.8); if (!this.adrift && this.drift < 0.08) this.win('floe');
      this.here = this.phase === 'seek' ? NAMES.filter((k) => !this.has(k) && far(at[k]) < NEAR).sort((a, b) => far(at[a]) - far(at[b]))[0] || null : null;

      const line = this.friends.filter((q) => q.state === 'following').sort((a, b) => a.since - b.since);
      for (const q of this.friends) {
        const s = q.bird;
        if (q.state === 'lost') { if (q.kind === 'floe') s.y = at.floe.y + 5 + 62 * this.drift; this.stay(s); if (q.kind !== 'camp') s.still = min(s.still, 1); }
        else if (q.state === 'freed') { this.stay(s); if (!s.action) { q.state = 'following'; q.since = this.clock; } }
        else if (q.state === 'following') { const i = line.indexOf(q), first = i > 0 ? line[i - 1].bird : pet; if (hypot(s.x - home.x, s.y - home.y) < HOME) q.state = 'home'; else this.go(s, first.x, first.y, 640, 84); }
        else if (this.go(s, ...this.bed(q), 300, 0)) { const to = Math.atan2(home.x - s.x, (home.y - s.y) / SE), off = to - s.yaw; s.yaw += Math.atan2(sin(off), cos(off)) * min(1, dt * 5); this.stay(s); s.still = min(s.still, this.still ? 1 : 3); }
        s.update(dt); if (q.state !== 'lost') s.y = min(s.y, coast(s.x) - 16);
      }

      if (this.phase === 'seek' && far(home) < 230 && this.friends.every((q) => q.state === 'home')) next('storm');
      if (this.phase === 'storm') {
        this.wind = min(1, this.wind + dt / 4); this.heat = min(1, max(0, this.heat - dt * 0.055 * this.wind * (far(home) > 200 ? 2 : 1) + (pet.action === 'hug' && far(home) < 200 ? 0.28 * dt : 0))); if (this.heat > 0.25 && this.wind === 1) this.endured += dt; if (this.endured > STORM) next('dawn');
      } else this.wind = max(0, this.wind - dt / 4);
      if (this.phase === 'dawn') { this.dark = min(1, this.since / 5); if (this.since > 6.5) next('hatch'); }
      if (this.phase === 'hatch' && this.hatch) { this.hatch = min(1, this.hatch + dt / 3); if (this.hatch === 1) { next('free'); this.chick = new Follow(Penguin, home.x, home.y + 6, 0.46); this.chick.yaw = 0; this.chick.play('happy'); this.bursts.push({ x: home.x, y: home.y, kind: 'joy' }); } }
      if (this.phase === 'free') { this.dark = min(1, max(0, (90 - this.since) / 12)); const c = this.chick; if (!c.action) this.go(c, pet.x, pet.y, 700, 110); else this.stay(c); c.update(dt); c.y = min(c.y, coast(c.x) - 16); }
    }
    guide(cam, w, h) {
      if (this.phase !== 'seek' || this.here) return null; const rim = (to, text) => Quest.rim(to, cam, w, h, text), x = cam.x + w / 2, y = cam.y + h / 2, left = NAMES.filter((k) => !this.has(k));
      if (!left.length) return rim(this.home, 'Home'); const k = left.sort((a, b) => hypot(this.at[a].x - x, this.at[a].y - y) - hypot(this.at[b].x - x, this.at[b].y - y))[0]; return rim(this.at[k], TRIALS[k][0]);
    }
  }
  Object.assign(Huddle, { coast, GAP, LAKE });
  if (typeof module !== 'undefined') module.exports = Huddle; else g.Huddle = Huddle;
})(typeof window !== 'undefined' ? window : globalThis);
