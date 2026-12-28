/* The black koi turns round and swims up the stream, against the current. Seven trials give it seven golden scales; with those it can leap the Dragon Gate. Only the rules; pond.js draws them.
   Places are in the world, in CSS px, times in seconds. new Climb(marks, land, coverAt): the landmarks, the stream, whether something floats over a place
   push: how fast the water carries you off. update, says, guide, count, night: as in quest.js. hold(on): the button that gathers strength at the gate */
(function (g) {
  'use strict';
  const Quest = g.Quest || require('./quest.js');
  const { hypot, min, max, sin, cos, abs, exp, PI, random } = Math;
  const CURRENT = 75, RAPIDS = [250, 520], BEAT = 1.7; // px a second in the middle of the stream; in the rapids, at the least and what a surge adds; how quick the surges follow each other
  const HERON = { every: 26, circles: 3.6, aims: 0.7, reach: 78 }; // seconds between two; till it strikes; how long before that it has made up its mind; px
  const GATE = { charge: 1.1, good: 0.68, steps: [78, 150, 250] }; // seconds till full strength; the least that will do; how high each leap takes it
  const FLIGHT = 60, NEAR = 620; // seconds as a dragon; px from a landmark where its hint shows
  const LAG = { nibble: 0.22, slap: 0.32, jump: 0.3, bubbles: 0.45, roll: 0.3 };
  const TRIALS = { // in the order you meet them
    islets: 'Little ones are lost among the islands. Double-click to blow bubbles near them',
    bridge: 'Someone feeds the fish from the bridge. Click to snap the crumbs up',
    falls: 'A scale glints behind the fall. Scroll to roll through the water',
    fork: 'One arm is blocked. Follow the way the leaves come from',
    lotus: 'Wake the lotus buds. Right-click to slap the water beside them',
    rapids: 'Swim between the surges, and rest behind a rock',
    landing: 'A red koi hangs on a line. Hold to leap and snap it',
  };
  const NAMES = Object.keys(TRIALS);

  class Climb {
    constructor(marks, land, coverAt = () => false) {
      const place = (kind) => marks.filter((m) => m.kind === kind).sort((a, b) => abs(a.x - 650) - abs(b.x - 650))[0], at = {}; for (const k of NAMES) at[k] = place(k);
      const gate = marks.filter((m) => m.kind === 'falls').sort((a, b) => a.x - b.x)[0]; at.falls = marks.filter((m) => m.kind === 'falls' && m !== gate).sort((a, b) => abs(a.x - 650) - abs(b.x - 650))[0];
      Object.assign(this, { land, at, gate, coverAt, done: [], clock: 0, since: 0, was: null, wasT: 0, due: [], bursts: [], push: 0, phase: 'swim', step: 0, power: 0, holding: false, slip: 0, leap: 0, heron: null, wait: HERON.every, knock: 0, gleam: 0, rush: 0, blocked: false });
      const spot = (x, up) => { const a = land.top_(x), b = land.low_(x), c = (a + b) / 2; let best = [-1e9, c]; for (let i = 0; i <= 30; i++) { const y = up ? a + (c - a) * i / 30 : c + (b - c) * i / 30, d = min(70, land.inside(x, y)) - abs(i - 15) * 0.2; if (d > best[0]) best = [d, y]; } return { x, y: best[1] }; }; // open water on one side of the stream
      this.fry = [[320, 1], [40, 0], [-250, 1]].map(([dx, up]) => ({ ...spot(at.islets.x + dx, up), found: false }));
      this.crumbs = []; this.eaten = 0; this.drop = 0;
      this.pearl = { x: at.falls.fall[0], y: at.falls.fall[1] + 26 };
      this.open = -1; const F = at.fork, X = F.x - 330, isle = land.islesAt(F.x).find((e) => abs(e.x - F.x) < 1), y0 = land.mid(X) + isle.off + 20, y1 = land.low_(X) + 20; // open: the upper arm. The lower one is shut by driftwood, far enough in that you cannot see it from the fork
      this.logs = Array.from({ length: Math.ceil((y1 - y0) / 52) + 1 }, (_, i) => [X + (i % 2 ? 14 : -14), y0 + i * 52, 46]); F.walls.push(...this.logs);
      this.buds = [[270, 1], [0, 0], [-270, 1]].map(([dx, up]) => ({ ...spot(at.lotus.x + dx, up), open: 0 })); this.frog = 1;
      this.caught = { ...spot(at.landing.x - 170, 0), tugs: 0 }; this.caught.y = land.low_(this.caught.x) - 170;
      this.start = { x: place('torii').x, y: 0 }; this.start.x -= 190; this.start.y = land.mid(this.start.x);
    }
    get count() { return this.done.length + (this.phase === 'free' ? 1 : 0); }
    get total() { return NAMES.length + 1; } // the gate is the last
    get names() { return this.done; }
    get free() { return ['leap', 'dragon'].includes(this.phase); } // no longer held by the water
    get night() { return this.phase === 'dragon' ? max(0, min(1, this.since / 4)) : this.phase === 'free' ? max(0, 1 - this.since / 6) : 0; }
    get next() { return NAMES.find((k) => !this.done.includes(k)); }
    get back() { const k = this.done[this.done.length - 1]; return (k ? this.at[k].x : this.start.x) + 430; } // the water carries you no further down than this
    restore(names) { this.done = NAMES.filter((k) => names.includes(k)); if (!this.done.length) return; for (const f of this.fry) f.found = this.done.includes('islets'); if (this.done.includes('lotus')) { for (const b of this.buds) b.open = 1; this.frog = -1; } if (this.done.includes('landing')) this.caught.tugs = 2; const x = this.at[this.done[this.done.length - 1]].x - 480; this.start = { x, y: this.land.mid(x) }; }
    win(name) { if (this.done.includes(name)) return; this.done.push(name); this.since = 0; this.gleam = 1; }
    get says() {
      const n = this.done.length, tail = ` · ${n}/${NAMES.length}`; if (this.phase === 'free') return this.since < 10 ? 'Morning. The gold stays with you' : '';
      if (this.phase === 'dragon') return this.since < 14 ? 'You are the dragon. Fly!' : '';
      if (this.phase === 'leap') return this.slip > 0 ? 'Not enough. Let go when the ring is golden' : `Hold to gather strength, let go when the ring is golden · ${this.step}/3`;
      if (this.heron && this.heron.state === 'circle') return 'A heron! Hide under a leaf, roll to dive, or dart away';
      if (this.gleam > 0.2 && n) return `A golden scale!${tail}`;
      if (this.blocked) return `Driftwood. The leaves came another way${tail}`;
      if (n === NAMES.length) return this.nearGate ? 'The Dragon Gate. Swim into the fall' : 'Seven scales. Swim up to the Dragon Gate';
      if (this.nearGate) return `The gate is too high yet. Some scales are still down the stream${tail}`;
      return (this.here ? TRIALS[this.here] : 'Swim up the stream, against the current') + tail;
    }
    current(x, y) { // what the water does at a place
      const { top_, low_ } = this.land, v = max(0, min(1, (y - top_(x)) / (low_(x) - top_(x)))), across = sin(PI * v), R = this.at.rapids, near = max(0, min(1, (400 - abs(x - R.x)) / 90));
      for (const [X, Y, r] of R.walls) if (x > X && x < X + r + 60 && abs(y - Y) < r * 0.6) return 0; // still water behind a rock
      return across * (CURRENT + near * (RAPIDS[0] + RAPIDS[1] * this.rush));
    }
    hold(on) { if (this.phase !== 'leap' || this.leap > 0) return; if (!on && this.holding) this.go(this.power); this.holding = on; if (on) this.power = this.sweep = 0; }
    go(power) { this.power = 0; this.holding = false; if (power >= GATE.good) { this.from = this.step ? GATE.steps[this.step - 1] : 0; this.step++; this.leap = 0.7; } else this.slip = 2; this.leapt = power >= GATE.good; }
    did(act, pet) {
      const by = (o, R) => hypot(o.x - pet.x, (o.y - pet.y) * 1.2) < R, has = (k) => this.done.includes(k);
      if (this.phase !== 'swim') return;
      if (act === 'bubbles') { for (const f of this.fry) if (!f.found && by(f, 210)) f.found = true; if (this.fry.every((f) => f.found)) this.win('islets'); }
      if (act === 'nibble' && !has('bridge')) { const c = this.crumbs.filter((o) => by(o, 82)).sort((a, b) => hypot(a.x - pet.x, a.y - pet.y) - hypot(b.x - pet.x, b.y - pet.y))[0]; if (c) { this.crumbs.splice(this.crumbs.indexOf(c), 1); this.bursts.push([c.x, c.y, 26]); if (++this.eaten === 5) this.win('bridge'); } }
      if (act === 'roll' && by(this.pearl, 190)) this.win('falls');
      if (act === 'slap') { this.bursts.push([pet.x, pet.y, 110], [pet.x, pet.y, 66]); const i = this.buds.findIndex((b) => !b.open && by(b, 150)); if (i >= 0) { if (this.frog === i) { const other = this.buds.findIndex((b, k) => k !== i && !b.open); this.frog = other; } else this.buds[i].open = 0.01; } if (this.buds.every((b) => b.open)) this.win('lotus'); }
      if (act === 'jump' && this.caught.tugs < 2 && by(this.caught, 150)) { this.bursts.push([this.caught.x, this.caught.y, 70]); if (++this.caught.tugs === 2) this.win('landing'); }
    }
    hunt(dt, pet) { // the heron
      const h = this.heron; if (!h) { if (this.done.length && this.done.length < 7 && abs(pet.x - this.at.rapids.x) > 700 && (this.wait -= dt) < 0) this.heron = { x: pet.x + 260, y: pet.y - 160, t: 0, state: 'circle' }; return; }
      h.t += dt;
      if (h.state === 'circle') {
        if (h.t < HERON.circles - HERON.aims) { const k = 1 - exp(-2.6 * dt), r = 70 * max(0, 1 - h.t / 3); h.x += (pet.x + r * cos(h.t * 3) - h.x) * k; h.y += (pet.y + r * 0.6 * sin(h.t * 3) - h.y) * k; }
        if (h.t > HERON.circles) { const safe = pet.action === 'roll' || this.coverAt(pet.x, pet.y); h.state = 'strike'; h.t = 0; this.bursts.push([h.x, h.y, 80]); if (!safe && hypot(pet.x - h.x, pet.y - h.y) < HERON.reach) { this.knock = 1.2; pet.play('dizzy'); } }
      } else if (h.t > 1) { this.heron = null; this.wait = HERON.every * (0.8 + random() * 0.6); }
    }
    update(dt, pet) {
      this.clock += dt; this.since += dt; this.gleam = max(0, this.gleam - dt / 3); this.slip -= dt; this.knock -= dt; this.rush = max(0, sin(this.clock * BEAT)) ** 2;
      const act = pet.action; if (act && (act !== this.was || pet.t < this.wasT) && LAG[act]) { if (this.phase === 'leap') { if (act === 'jump' && !this.holding && !this.leap) this.go(1); } else this.due.push({ act, in: LAG[act] }); } this.was = act; this.wasT = pet.t;
      for (const d of this.due) d.in -= dt; const now = this.due.filter((d) => d.in <= 0); this.due = this.due.filter((d) => d.in > 0); for (const d of now) this.did(d.act, pet);
      const { at, gate } = this, dx = (k) => pet.x - at[k].x;
      this.here = NAMES.filter((k) => !this.done.includes(k) && abs(dx(k)) < NEAR).sort((a, b) => abs(dx(a)) - abs(dx(b)))[0]; this.nearGate = abs(pet.x - gate.x) < NEAR;
      for (const b of this.buds) if (b.open) b.open = min(1, b.open + dt * 1.4);

      if (this.phase === 'swim') {
        if (!this.done.includes('bridge')) { // crumbs fall under the bridge and go with the water
          const B = at.bridge, { low_, inside } = this.land; if (abs(dx('bridge')) < NEAR && (this.drop -= dt) < 0) { this.drop = 1.1; const x = B.x + (random() - 0.5) * 380, y = this.land.mid(x) + 20; this.crumbs.push({ x, y: y + random() * (low_(x) - 90 - y), t: 0 }); this.bursts.push([this.crumbs[this.crumbs.length - 1].x, this.crumbs[this.crumbs.length - 1].y, 22]); }
          for (const c of this.crumbs) { c.t += dt; c.x += 78 * dt; } this.crumbs = this.crumbs.filter((c) => c.x < B.x + 480 && inside(c.x, c.y) > 0);
        } else this.crumbs = [];
        const F = at.fork, R = at.rapids; this.blocked = pet.y > this.land.mid(pet.x) && this.logs.some(([x, y]) => hypot(x - pet.x, y - pet.y) < 150) && pet.x > F.x - 330;
        if (abs(dx('fork')) < 420) this.inFork = true; if (this.inFork && dx('fork') < -470) this.win('fork'); if (dx('fork') > 520) this.inFork = false;
        if (abs(dx('rapids')) < 250) this.inRapids = true; if (this.inRapids && pet.x < R.x - 330) this.win('rapids'); if (dx('rapids') > 420) this.inRapids = false;
        this.hunt(dt, pet);
        this.push = this.current(pet.x, pet.y) + (this.knock > 0 ? 330 : 0); if (pet.x > this.back) this.push = 0;
        if (this.done.length === NAMES.length && hypot(pet.x - gate.fall[0], pet.y - gate.fall[1] - 75) < 95) { this.phase = 'leap'; this.since = 0; this.push = 0; this.heron = null; }
      }
      if (this.phase === 'leap') {
        if (this.holding) { this.sweep += dt / GATE.charge; const u = this.sweep % 2; this.power = u < 1 ? u : 2 - u; }
        const S = GATE.steps, base = this.step ? S[this.step - 1] : 0; let up = base;
        if (this.leap > 0) { this.leap = max(0, this.leap - dt); const u = 1 - this.leap / 0.7; up = this.from + (base - this.from) * u * (2 - u) + 34 * sin(PI * u); }
        if (this.leapt) { this.leapt = false; pet.play('jump'); } else if (!this.leap) pet.action = null;
        pet.x = gate.fall[0]; pet.y = gate.fall[1] + 62 - up; pet.yaw = PI; pet.still = 0;
        if (this.step === 3 && !this.leap) { this.phase = 'dragon'; this.since = 0; pet.action = null; }
      }
      if (this.phase === 'dragon') pet.action = null;
      if (this.phase === 'dragon' && this.since > FLIGHT) { this.phase = 'free'; this.since = 0; }
    }
    guide(cam, w, h) {
      if (this.phase !== 'swim' || this.here || (this.nearGate && !this.next)) return null; const k = this.next, x = k ? this.at[k].x : this.gate.x;
      return Quest.rim({ x, y: cam.y + h * 0.42 }, cam, w, h, k ? 'A trial' : 'Dragon Gate');
    }
  }
  if (typeof module !== 'undefined') module.exports = Climb; else g.Climb = Climb;
})(typeof window !== 'undefined' ? window : globalThis);
