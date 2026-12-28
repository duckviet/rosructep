/* The swallow comes early, to a sky where the wind has fallen asleep. It wakes seven places along the wires by the way it flies; each then sends a wind home. A sulking little cloud makes the rainbow, and then it is home to the nest.
   Only the rules; sky.js draws them. Places are in the world, in CSS px, times in seconds.
   new Spring(home, places, lanterns, balloon): the middle of each place and of the rainbow; lanterns: things with a place `at`, [x, y]; balloon: the one that strayed, moved here
   update, says, guide, count, names, restore: as in quest.js. slow: what is left of its speed */
(function (g) {
  'use strict';
  const Quest = g.Quest || require('./quest.js');
  const { hypot, min, max, sin, cos, abs, exp, PI, atan2, random } = Math, TAU = PI * 2;
  const TURNS = 3, RING = { reach: 74, time: 5 }, FLAME = 4, LIT = 9, STRAWS = 5, NEAR = 640; // rounds about the windmill; how near to a ring, seconds to the next; how long the flame lasts on the way, lanterns to light; px at which a place tells what it wants
  const WIND = 560, BREADTH = 120; // px a second a wind adds, and how far from its middle it carries
  const CLOUD = { pace: 210, reach: 105, wet: 5, sulks: 14 }; // how fast it comes, how near it rains on you, seconds you stay wet, seconds till it tries again
  const LAG = { snap: 0.24, gust: 0.36, climb: 0.12, chirp: 0.4, roll: 0.3 };
  const TRIALS = {
    windmill: ['Windmill', 'The sails stand still. Fly rounds about them'],
    torii: ['Gate', 'Rings of wind. Fly through all six before they fade'],
    lanterns: ['Lanterns', 'One still burns. Carry its flame from lantern to lantern'],
    balloons: ['Balloons', 'The golden one has strayed. Get behind it and right-click to blow it home'],
    falls: ['Waterfall', 'Frozen. Go to its foot and hold to soar up along it'],
    house: ['House', 'The nest is falling apart. Click to catch straws'],
    blossom: ['Cherry trees', 'Small swallows are lost in the mist. Right-click to blow it away'],
  };
  const NAMES = Object.keys(TRIALS);

  class Spring {
    static get NAMES() { return NAMES; }
    constructor(home, places, lanterns, balloon) {
      Object.assign(this, { home, at: places, lanterns, balloon, done: [], clock: 0, since: 0, gleam: 0, was: null, wasT: 0, due: [], bursts: [], phase: 'fly', turned: 0, angle: null, spin: 0, ring: 0, left: 0, flame: 0, ice: 3, caught: 0, wet: 0, colour: 0, way: 0, ride: null });
      const T = places.torii, B = places.rainbow; this.rings = [[-430, 60], [-260, -150], [0, -62], [230, -200], [430, -70], [300, 170]].map(([x, y]) => ({ x: T.x + x, y: T.y + y }));
      this.arc = [165, 138, 111, 84, 57, 30].map((a) => ({ x: B.x + 490 * cos(a / 180 * PI), y: B.y + 290 - 505 * sin(a / 180 * PI) }));
      this.nest = { x: places.house.x + 52, y: places.house.y - 66 }; this.straws = Array.from({ length: STRAWS }, (_, i) => ({ i, got: false, x: 0, y: 0 })); this.blow();
      this.fog = Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, d = 90 + 26 * i; return { x: places.blossom.x + d * cos(a) * 1.25, y: places.blossom.y - 70 + d * sin(a) * 0.62, gone: 0, blown: false }; });
      this.flight = { x: 0, y: 0 }; if (balloon) { this.berth = { x: balloon.x, y: balloon.y }; balloon.x += 1050; balloon.y += 90; }
      if (lanterns.length) lanterns[0].lit = true;
      this.cloud = { x: home.x + 900, y: home.y - 500, mood: 'asleep', rest: 0, rain: 0 };
    }
    get count() { return this.done.length + (this.phase === 'free' ? 1 : 0); }
    get total() { return NAMES.length + 1; } // the rainbow is the last
    get names() { return this.done; }
    get slow() { return this.wet > 0 ? 0.5 : 1; }
    get falling() { return this.phase === 'down'; } // on the way home: nothing to steer
    has(k) { return this.done.includes(k); }
    awake(x, y) { // whether spring has come to a place: as to the nearest of those that can wake
      if (this.colour > 0) return true; let best = hypot(x - this.home.x, y - this.home.y), ok = true; for (const k of [...NAMES, 'rainbow']) { const p = this.at[k], d = hypot(x - p.x, y - p.y); if (d < best) { best = d; ok = this.has(k); } } return ok;
    }
    restore(names) {
      this.done = NAMES.filter((k) => names.includes(k)); const has = (k) => this.has(k); if (has('windmill')) this.spin = 1; if (has('lanterns')) for (const l of this.lanterns) l.lit = true; if (has('balloons')) Object.assign(this.balloon, this.berth); if (has('falls')) this.ice = 0; if (has('house')) for (const s of this.straws) s.got = true; if (has('blossom')) for (const f of this.fog) { f.blown = true; f.gone = 1; } if (this.done.length) this.cloud.mood = 'cross'; if (this.done.length === NAMES.length) this.grieve();
    }
    win(name) { if (this.has(name)) return; this.done.push(name); this.since = 0; this.gleam = 1; if (this.cloud.mood === 'asleep') { this.cloud.mood = 'cross'; this.cloud.rest = 8; } if (this.done.length === NAMES.length) this.grieve(); }
    grieve() { Object.assign(this.cloud, { mood: 'sad', x: this.home.x + 90, y: this.home.y - 330, rain: 0 }); this.wet = 0; }
    get says() {
      const n = this.done.length, tail = ` · ${n}/${NAMES.length}`, c = this.cloud;
      if (this.phase === 'free') return this.since < 9 ? 'Spring has come' : ''; if (this.phase === 'down') return this.since > 16 ? 'Home, under the eaves' : this.since > 4 ? 'Home along the wires, and spring with you' : ''; if (this.phase === 'bow') return `Lead the birds along the rainbow · ${this.way}/${this.arc.length}`; if (this.phase === 'rain') return 'Sun and rain together!';
      if (this.wet > 0) return 'Wet wings! Scroll to roll and shake it off'; if (this.gleam > 0.2) return `Spring wakes, and sends you a wind${tail}`;
      if (n === NAMES.length) return c.mood === 'friend' ? 'It comes along. Lead it to the rainbow' : this.close ? 'It only cries because all fly from it. Double-click to sing to it' : 'The rainbow is grey. It wants sun, and rain. Who had rain?';
      const k = this.here; if (!k) return `Spring is late. Follow the wires, fly low, wake the seven places${tail}`;
      if (k === 'windmill' && this.turned) return `Round and round · ${min(TURNS, abs(this.turned) / TAU).toFixed(1)}/${TURNS}`; if (k === 'torii' && this.ring) return `Go on! · ${this.ring}/${this.rings.length}`; if (k === 'lanterns' && this.lit > 1) return `${this.flame > 0 ? 'You carry the flame' : 'Fetch the flame again'} · ${min(LIT, this.lit)}/${LIT}`;
      if (k === 'falls' && this.ice < 3) return `The ice breaks. Once more · ${3 - this.ice}/3`; if (k === 'house' && this.caught) return this.caught < STRAWS ? `Straws · ${this.caught}/${STRAWS}` : 'Now to the nest, under the eaves'; if (k === 'blossom' && this.clear) return 'There they are! Double-click to call them';
      return TRIALS[k][1] + tail;
    }
    get lit() { return this.lanterns.filter((l) => l.lit).length; }
    get clear() { return this.fog.filter((f) => f.blown).length >= 7; }
    blow() { const H = this.at.house, t = this.clock; for (const s of this.straws) { const a = s.i * TAU / STRAWS + t * 0.32, r = 1 + 0.16 * sin(t * 0.9 + s.i * 2); s.x = H.x + 370 * r * cos(a); s.y = H.y - 40 + 215 * r * sin(a) + 14 * sin(t * 2.2 + s.i); } }
    did(act, pet) {
      const by = (o, R) => hypot(o.x - pet.x, o.y - pet.y) < R, puff = (x, y, kind) => this.bursts.push({ x, y, kind });
      if (act === 'roll') { if (this.wet > 0) { this.wet = 0; puff(pet.x, pet.y, 'drops'); } }
      if (act === 'chirp' && this.cloud.mood === 'sad' && by(this.cloud, 300)) { this.cloud.mood = 'friend'; puff(this.cloud.x, this.cloud.y, 'petals'); }
      if (act === 'snap' && !this.has('house')) { const s = this.straws.filter((o) => !o.got && by(o, 100)).sort((a, b) => hypot(a.x - pet.x, a.y - pet.y) - hypot(b.x - pet.x, b.y - pet.y))[0]; if (s) { s.got = true; this.caught++; } }
      if (act === 'gust') {
        if (!this.has('blossom')) for (const f of this.fog) if (!f.blown && by(f, 210)) { f.blown = true; const d = hypot(f.x - pet.x, f.y - pet.y) || 1; f.dx = (f.x - pet.x) / d; f.dy = (f.y - pet.y) / d; }
        const b = this.balloon; if (!this.has('balloons') && by(b, 300)) { const a = this.aim(pet); this.flight.x += cos(a) * 420; this.flight.y += sin(a) * 420; puff(b.x, b.y, 'wind'); }
      }
      if (act === 'chirp' && this.clear && !this.has('blossom') && by(this.at.blossom, 520)) { this.win('blossom'); puff(this.at.blossom.x, this.at.blossom.y - 60, 'petals'); }
      if (act === 'climb' && !this.has('falls')) { const F = this.at.falls; if (abs(pet.x - F.x) < 150 && pet.y > F.y + 80 && pet.y < F.y + 520) { this.ice--; for (let i = 0; i < 3; i++) puff(F.x, F.y + 130 + 110 * this.ice + 30 * i, 'ice'); if (!this.ice) this.win('falls'); } }
    }
    aim(pet) { // which way a gust sends the balloon: away from you, or straight home if that is about the same
      const b = this.balloon, a = atan2(b.y - pet.y, b.x - pet.x), home = atan2(this.berth.y - b.y, this.berth.x - b.x); this.true = cos(a - home) > 0.45; return this.true ? home : a;
    }
    storm(dt, pet) { // the little cloud
      const c = this.cloud, dx = pet.x - c.x, dy = pet.y - 95 - c.y, d = hypot(dx, dy); c.rest = max(0, c.rest - dt); this.close = d < 420; this.wet = max(0, this.wet - dt); c.rain += ((c.mood === 'cross' && d < 190 && !c.rest ? 1 : c.mood === 'sad' ? 0.6 : this.phase === 'rain' ? 1 : 0) - c.rain) * min(1, dt * 3);
      const go = (v) => { const k = min(1, v * dt / (d || 1)); c.x += dx * k; c.y += dy * k; };
      if (c.mood === 'cross') { if (c.rest) { c.x += -40 * dt; return; } if (d > 1700) { c.x = pet.x - dx / d * 1300; c.y = pet.y - dy / d * 1300; } go(CLOUD.pace); if (d < CLOUD.reach) { this.wet = CLOUD.wet; c.rest = CLOUD.sulks; } }
      else if (c.mood === 'friend') { if (d > 130) go(max(240, min(900, d * 2.2))); if (this.phase === 'fly' && hypot(c.x - this.at.rainbow.x, c.y - this.at.rainbow.y) < 480) { this.phase = 'rain'; this.since = 0; } }
    }
    carry(dt, pet, vx, vy) { // a wind between home and a place that is awake takes you along, whichever way you go -> how far, [x, y]
      this.ride = null; const v = hypot(vx, vy); if (this.phase === 'down' || v < 150) return [0, 0];
      for (const k of this.done) { const A = this.home, B = this.at[k], L = hypot(B.x - A.x, B.y - A.y), ux = (B.x - A.x) / L, uy = (B.y - A.y) / L, s = (pet.x - A.x) * ux + (pet.y - A.y) * uy, off = (pet.x - A.x) * uy - (pet.y - A.y) * ux, along = (vx * ux + vy * uy) / v; if (s > 60 && s < L - 200 && abs(off) < BREADTH && abs(along) > 0.75) { const d = Math.sign(along) * WIND * dt; this.ride = k; return [ux * d, uy * d]; } } return [0, 0];
    }
    update(dt, pet) {
      this.clock += dt; this.since += dt; this.gleam = max(0, this.gleam - dt / 3.5); const { at } = this;
      const act = pet.action; if (act && (act !== this.was || pet.t < this.wasT) && LAG[act]) this.due.push({ act, in: LAG[act] }); this.was = act; this.wasT = pet.t;
      for (const d of this.due) d.in -= dt; const now = this.due.filter((d) => d.in <= 0); this.due = this.due.filter((d) => d.in > 0); if (this.phase !== 'down') for (const d of now) this.did(d.act, pet);
      const far = (k) => hypot(pet.x - at[k].x, pet.y - at[k].y), has = (k) => this.has(k); this.here = NAMES.filter((k) => !has(k) && far(k) < NEAR).sort((a, b) => far(a) - far(b))[0]; if (!this.here && this.balloon && !has('balloons') && hypot(pet.x - this.balloon.x, pet.y - this.balloon.y) < 420) this.here = 'balloons';
      { const x = pet.x - at.windmill.x, y = pet.y - at.windmill.y + 160, d = hypot(x, y), a = atan2(y, x); if (!has('windmill') && d > 55 && d < 460) { if (this.angle !== null) { const s = atan2(sin(a - this.angle), cos(a - this.angle)); this.turned += s; this.spin += abs(s) * 0.12; } this.angle = a; if (abs(this.turned) > TURNS * TAU) this.win('windmill'); } else { this.angle = null; if (d > 900) this.turned = 0; } this.spin = has('windmill') ? max(1, this.spin - dt) : this.spin * exp(-0.35 * dt); }
      if (!has('torii')) { this.left -= dt; if (this.ring && this.left < 0) this.ring = 0; const r = this.rings[this.ring]; if (hypot(pet.x - r.x, pet.y - r.y) < RING.reach) { this.bursts.push({ ...r, kind: 'ring' }); this.ring++; this.left = RING.time; if (this.ring === this.rings.length) this.win('torii'); } }
      if (!has('lanterns')) { this.flame = max(0, this.flame - dt); for (const l of this.lanterns) if (l.at && hypot(pet.x - l.at[0], pet.y - l.at[1]) < 78 * max(0.8, l.s || 1)) { if (l.lit) this.flame = FLAME; else if (this.flame > 0) { l.lit = true; this.flame = FLAME; this.bursts.push({ x: l.at[0], y: l.at[1], kind: 'spark' }); } } if (this.lit >= LIT) { for (const l of this.lanterns) l.lit = true; this.flame = 0; this.win('lanterns'); } }
      if (!has('balloons') && this.balloon) { const b = this.balloon, f = this.flight, k = exp(-1.1 * dt); b.x += f.x * dt; b.y += f.y * dt; f.x *= k; f.y *= k; const hx = this.berth.x - b.x, hy = this.berth.y - b.y, d = hypot(hx, hy); if (d < 330) { b.x += hx * min(1, dt * 1.6); b.y += hy * min(1, dt * 1.6); if (d < 24) this.win('balloons'); } else if (d > 1500) { b.x += hx * dt * 0.2; b.y += hy * dt * 0.2; } }
      if (!has('house')) { this.blow(); if (this.caught === STRAWS && hypot(pet.x - this.nest.x, pet.y - this.nest.y) < 95) this.win('house'); }
      for (const f of this.fog) if (f.blown && f.gone < 1) { f.gone = min(1, f.gone + dt / 1.6); f.x += (f.dx || 0) * 190 * dt * (1 - f.gone); f.y += (f.dy || 0) * 190 * dt * (1 - f.gone); }
      if (pet.action === 'climb' && !this.falling && abs(pet.x - at.falls.x) < 150 && abs(pet.y - at.falls.y - 260) < 330) pet.y -= 190 * dt;
      if (this.phase !== 'down') this.storm(dt, pet);
      if (this.phase === 'rain') { this.colour = min(1, this.since / 4); if (this.since > 4.5) { this.phase = 'bow'; this.since = 0; this.cloud.mood = 'happy'; } }
      else if (this.phase === 'bow') { const r = this.arc[this.way]; if (hypot(pet.x - r.x, pet.y - r.y) < 95) { this.bursts.push({ ...r, kind: 'ring' }); if (++this.way === this.arc.length) { this.phase = 'down'; this.since = 0; } } }
      else if (this.phase === 'down') { pet.action = null; if (this.since > 23) { this.phase = 'free'; this.since = 0; } }
    }
    guide(cam, w, h, pet) {
      if (this.falling || this.phase === 'free' || this.phase === 'rain') return null; const rim = (to, text) => Quest.rim(to, cam, w, h, text);
      if (this.phase === 'bow') return rim(this.arc[this.way], 'Rainbow'); if (this.done.length === NAMES.length) return this.cloud.mood === 'friend' ? rim(this.at.rainbow, 'Rainbow') : rim(this.cloud, 'The little cloud');
      if (this.here === 'balloons') return rim(this.balloon, 'Stray balloon') || rim(this.berth, 'Its place'); if (this.here === 'house' && this.caught === STRAWS) return rim(this.nest, 'Nest'); if (this.here) return null;
      const x = cam.x + w / 2, y = cam.y + h / 2, k = NAMES.filter((k) => !this.has(k)).sort((a, b) => hypot(this.at[a].x - x, this.at[a].y - y) - hypot(this.at[b].x - x, this.at[b].y - y))[0]; return rim(this.at[k], TRIALS[k][0]);
    }
  }
  if (typeof module !== 'undefined') module.exports = Spring; else g.Spring = Spring;
})(typeof window !== 'undefined' ? window : globalThis);
