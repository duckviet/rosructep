/* The lamp at the bottom of the sea has gone out, and its seven pearls lie scattered. An octopus, the best of all at hiding, brings them back one to an arm, and then has to let itself be seen.
   Only the rules; sea.js draws them. Places are in the world, in CSS px, times in seconds; y grows with the depth.
   new Lamp(home, places): where the octopus lives, and the middle of each place in TRIALS, of the lamp, and `caves`, a list of places to hide
   update, says, guide, count, names, restore: as in quest.js */
(function (g) {
  'use strict';
  const Quest = g.Quest || require('./quest.js');
  const { hypot, min, max, sin, cos, atan2, PI } = Math, TAU = PI * 2;
  const NEAR = 430, HIDE = [10, 0.8]; // px at which a place tells what it wants; seconds it stays unseen, and how much less with every pearl
  const SHARK = { roam: 190, hunt: 320, sees: 400, bite: 66, rest: 38, bored: 13 }; // px a second, px, seconds between two visits, seconds till it gives up
  const LAG = { grab: 0.28, ink: 0.36, blend: 0.5, spin: 0.45, hello: 0.4, squeeze: 0.2 };
  const TRIALS = {
    clam: ['Giant clam', 'It opens and shuts. Click to take a stone, then click to wedge it open'],
    reef: ['Anemone', 'Clownfish let no stranger in. Double-click to take on its colours'],
    kelp: ['Kelp', 'Kelp has wound itself round the pearl. Scroll to whirl it loose'],
    turtle: ['Turtle', 'A turtle in a net! Click its four knots'],
    wreck: ['Wreck', 'A chest in the hold. Hold the button at the hole to squeeze in'],
    eel: ['Jars', 'An eel sits on a pearl in one of the jars. Right-click to ink it out'],
    jelly: ['Jellyfish', 'Watch how they light up, then click them in the same order'],
  };
  const NAMES = Object.keys(TRIALS), HULL = [300, 104], KNOTS = [[-62, -34], [60, -38], [-56, 40], [64, 36]], JARS = [[-150, 20], [10, -40], [160, 34]], STONES = [[-190, 60], [170, 96], [-120, 150]], SONG = [2, 0, 3, 1];
  class Lamp {
    constructor(home, places) {
      const at = places, on = (p, list) => list.map(([x, y]) => ({ x: p.x + x, y: p.y + y, done: false }));
      Object.assign(this, { home, at, done: [], loose: [], clock: 0, since: 0, gleam: 0, was: null, wasT: 0, due: [], bursts: [], phase: 'seek', cloak: 0, holding: false, gape: 0, shut: 0, wound: 3, inside: false, slip: null, jar: 1, song: 0, turn: 0, wrong: 0, lit: 0, set: 0, here: null, hint: '' });
      this.stones = on(at.clam, STONES); this.knots = on(at.turtle, KNOTS); this.jars = on(at.eel, JARS); this.jellies = [0, 1, 2, 3, 4].map((i) => ({ x: at.jelly.x + 235 * cos(i * TAU / 5 - PI / 2), y: at.jelly.y + 165 * sin(i * TAU / 5 - PI / 2), glow: 0 }));
      this.hole = { x: at.wreck.x - 205, y: at.wreck.y + 112 }; this.chest = { x: at.wreck.x + 130, y: at.wreck.y + 6 }; this.shark = { x: home.x + 2000, y: home.y, mood: 'away', rest: 14, yaw: 0, since: 0 };
    }
    get count() { return this.done.length + (this.phase === 'free' ? 1 : 0); }
    get total() { return NAMES.length + 1; }
    get names() { return this.done; }
    get riding() { return this.phase === 'ride'; } // nothing to steer
    get held() { return this.done.filter((k) => !this.loose.some((p) => p.name === k)); }
    get longest() { return HIDE[0] - HIDE[1] * this.held.length; }
    has(k) { return this.done.includes(k); }
    restore(names) { this.done = NAMES.filter((k) => names.includes(k)); if (this.has('kelp')) this.wound = 0; if (this.has('turtle')) for (const k of this.knots) k.done = true; }
    win(name) { if (this.has(name)) return; this.done.push(name); this.gleam = 1; this.since = 0; this.holding = false; this.bursts.push({ ...(name === 'wreck' ? this.chest : name === 'eel' ? this.jars[this.jar] : this.at[name]), kind: 'pearl' }); }
    say(text) { this.hint = text; this.told = 3.2; }
    get says() {
      const n = this.held.length, tail = ` · ${n}/${NAMES.length}`, s = this.shark;
      if (this.phase === 'free') return this.since < 9 ? 'The sea is bright again, and all can see you' : ''; if (this.riding) return this.since > 16 ? '' : this.since > 1 ? 'Hold on tight!' : ''; if (this.phase === 'dawn') return 'The lamp burns! And somebody answers…';
      if (this.phase === 'dim') return this.since < 3.5 ? 'It only flickers. One light is missing…' : 'All in you says hide. Shake gently: wave, glow, be seen!'; if (this.phase === 'setting') return 'One pearl after the other…';
      if (s.mood === 'hunt') return 'It has seen you! Right-click for ink, or double-click and keep still'; if (this.told > 0) return this.hint; if (this.gleam > 0.2) return `A pearl, and a little more light${tail}`; if (s.mood === 'roam' && s.far < 620 && this.here !== 'jelly') return this.cloak > 0 ? 'Keep still…' : 'A shark! Hide: double-click, or a cave';
      if (this.loose.length) return `You dropped a pearl. Fetch it${tail}`; if (n === NAMES.length) return 'All seven! Down to the lamp, where it is darkest';
      const k = this.here; if (!k) return `The lamp of the deep is out. Find its seven pearls${tail}`;
      if (k === 'clam' && this.holding) return this.gape > 0.6 ? 'Now! Click to wedge it' : 'Wait till it opens'; if (k === 'reef' && this.cloak > 0) return 'They take you for one of theirs. Swim in, slowly'; if (k === 'kelp' && this.wound < 3) return `Whirl on · ${3 - this.wound}/3`; if (k === 'turtle' && this.knots.some((o) => o.done)) return `Knots · ${this.knots.filter((o) => o.done).length}/4`;
      if (k === 'wreck' && this.inside) return 'There is the chest! Click to open it'; if (k === 'jelly') return this.song < SONG.length ? 'Watch how they light up…' : `Now you: click them in that order · ${this.turn}/${SONG.length}`; return TRIALS[k][1] + tail;
    }
    did(act, pet) {
      const by = (o, R) => hypot(o.x - pet.x, o.y - pet.y) < R, puff = (o, kind) => this.bursts.push({ x: o.x, y: o.y, kind }), { at } = this, has = (k) => this.has(k), s = this.shark;
      if (act === 'blend') { this.cloak = this.longest; }
      if (act === 'ink') { puff(pet, 'ink'); this.cloak = 0; if (s.mood !== 'away' && by(s, 420)) this.leave('scared'); if (!has('eel')) { const i = this.jars.findIndex((o) => by(o, 125)); if (i === this.jar) this.win('eel'); else if (i >= 0) { this.jars[i].done = true; this.say('Only bubbles. Look for two eyes'); puff(this.jars[i], 'bubbles'); } } }
      if (act === 'spin' && !has('kelp') && by(at.kelp, 135)) { this.wound--; puff(at.kelp, 'leaves'); if (!this.wound) this.win('kelp'); }
      if (act === 'squeeze' && !this.slip && (this.inside || by(this.hole, 125))) this.slip = { u: 0, x: pet.x, y: pet.y, to: this.inside ? { x: this.hole.x, y: this.hole.y + 62 } : { x: this.hole.x + 55, y: at.wreck.y + 4 } };
      if (act === 'hello' && this.phase === 'dim' && by(at.lamp, 420)) { this.phase = 'dawn'; this.since = 0; puff(pet, 'pearl'); s.mood = 'flee'; s.since = 0; }
      if (act === 'grab') {
        if (!has('clam')) {
          if (this.holding && by(at.clam, 135)) { if (this.gape > 0.45) this.win('clam'); else this.say('It is shut. Wait till it opens'); }
          else if (!this.holding) { const o = this.stones.find((o) => by(o, 85)); if (o) { this.holding = true; o.done = true; } else if (by(at.clam, 110)) { this.shut = 2.5; this.say('Snap! Too quick for an arm. A stone could keep it open'); } }
        }
        if (!has('turtle')) { const k = this.knots.filter((o) => !o.done && by(o, 80)).sort((a, b) => hypot(a.x - pet.x, a.y - pet.y) - hypot(b.x - pet.x, b.y - pet.y))[0]; if (k) { k.done = true; puff(k, 'bubbles'); if (this.knots.every((o) => o.done)) this.win('turtle'); } }
        if (!has('wreck') && this.inside && by(this.chest, 115)) this.win('wreck');
        if (!has('jelly') && this.song >= SONG.length) { const i = this.jellies.map((o, i) => [hypot(o.x - pet.x, o.y - pet.y), i]).sort((a, b) => a[0] - b[0])[0]; if (i[0] < 100) { const o = this.jellies[i[1]]; o.glow = 1; if (i[1] === SONG[this.turn]) { if (++this.turn === SONG.length) this.win('jelly'); } else { this.turn = 0; this.song = -1.5; this.say('Not that one. Watch once more'); } } }
      }
    }
    leave(why) { Object.assign(this.shark, { mood: 'flee', since: 0, why }); }
    hidden(pet) { return this.cloak > 0 || this.inside || this.at.caves.some((c) => hypot(c.x - pet.x, c.y - pet.y) < 62); }
    prowl(dt, pet) { // the shark: roams near, hunts what it sees, takes a pearl and lets it fall
      const s = this.shark, to = (x, y, v) => { const dx = x - s.x, dy = y - s.y, a = atan2(dy, dx), off = atan2(sin(a - s.yaw), cos(a - s.yaw)); s.yaw += off * min(1, dt * 2.6); s.x += cos(s.yaw) * v * dt; s.y += sin(s.yaw) * v * dt; }; s.since += dt; s.far = hypot(pet.x - s.x, pet.y - s.y);
      if (s.mood === 'away') { if (this.phase === 'seek' && this.held.length > 1 && !this.inside && this.here !== 'jelly') s.rest -= dt; if (s.rest <= 0) { const a = this.clock * 7 % TAU; Object.assign(s, { mood: 'roam', since: 0, x: pet.x + 1000 * cos(a), y: pet.y + 1000 * sin(a), yaw: a + PI, side: sin(a * 5) > 0 ? 1 : -1 }); } return; }
      if (s.mood === 'flee') { to(s.x + (s.x - pet.x), s.y + (s.y - pet.y) + 1, 430); if (s.since > 4 && s.far > 900) Object.assign(s, { mood: 'away', rest: SHARK.rest }); return; }
      if (this.phase === 'dim') { const a = this.clock * 0.7, R = max(230, 620 - this.since * 60); to(this.at.lamp.x + R * cos(a), this.at.lamp.y + R * 0.7 * sin(a), 260); return; }
      const unseen = this.hidden(pet);
      if (s.mood === 'roam') { const a = this.clock * 0.35 * s.side, near = 270 + 60 * sin(this.clock); to(pet.x + near * cos(a), pet.y + near * sin(a), SHARK.roam); if (!unseen && s.far < SHARK.sees && s.since > 2.5) { s.mood = 'hunt'; s.since = 0; } else if (s.since > SHARK.bored) this.leave('bored'); }
      else if (s.mood === 'hunt') {
        if (unseen) { s.mood = 'roam'; s.since = SHARK.bored - 5; return; } to(pet.x, pet.y, SHARK.hunt); if (s.since > SHARK.bored) { this.leave('bored'); return; }
        if (s.far < SHARK.bite) { const k = this.held.at(-1); if (k) { const a = s.yaw; this.loose.push({ name: k, x: pet.x + 250 * cos(a), y: max(this.home.y - 400, pet.y + 170 * sin(a)), age: 0 }); this.say('Ouch! It took a pearl, and lets it fall'); this.bursts.push({ x: pet.x, y: pet.y, kind: 'bubbles' }); } this.leave('fed'); }
      }
    }
    update(dt, pet) {
      this.clock += dt; this.since += dt; this.gleam = max(0, this.gleam - dt / 3.5); this.told = max(0, (this.told || 0) - dt); const { at } = this, has = (k) => this.has(k), far = (o) => hypot(pet.x - o.x, pet.y - o.y);
      const act = pet.action; if (act && (act !== this.was || pet.t < this.wasT) && LAG[act]) this.due.push({ act, in: LAG[act] }); this.was = act; this.wasT = pet.t;
      for (const d of this.due) d.in -= dt; const now = this.due.filter((d) => d.in <= 0); this.due = this.due.filter((d) => d.in > 0); if (!this.riding) for (const d of now) this.did(d.act, pet);
      this.here = this.phase === 'seek' ? NAMES.filter((k) => !has(k) && far(at[k]) < NEAR).sort((a, b) => far(at[a]) - far(at[b]))[0] : null;
      this.cloak = max(0, this.cloak - dt * (pet.speed > 260 ? 2.4 : 1)); this.shut = max(0, this.shut - dt);
      this.gape += ((has('clam') ? 1 : !this.shut && this.clock % 5.4 < 3 ? 1 : 0) - this.gape) * min(1, dt * 7);
      if (!has('reef')) { const d = far(at.reef); if (this.cloak > 0) { if (d < 62) this.win('reef'); } else if (d < 165) { const k = 165 / (d || 1); pet.x = at.reef.x + (pet.x - at.reef.x) * k; pet.y = at.reef.y + (pet.y - at.reef.y) * k; } this.cross = this.cloak <= 0 && d < 300; } else this.cross = false;
      if (this.slip) { const s = this.slip; s.u = min(1, s.u + dt / 0.9); const k = s.u * s.u * (3 - 2 * s.u); pet.x = s.x + (s.to.x - s.x) * k; pet.y = s.y + (s.to.y - s.y) * k; if (s.u === 1) { this.inside = !this.inside; this.slip = null; } }
      else { const x = (pet.x - at.wreck.x) / HULL[0], y = (pet.y - at.wreck.y) / HULL[1], d = hypot(x, y) || 1, k = this.inside ? min(1, 0.72 / d) : max(1, 1 / d); if (k !== 1) { pet.x = at.wreck.x + (pet.x - at.wreck.x) * k; pet.y = at.wreck.y + (pet.y - at.wreck.y) * k; } }
      for (const o of this.jellies) o.glow = max(0, o.glow - dt * 1.3); if (this.here === 'jelly' && this.song < SONG.length) { const was = this.song; this.song = was + dt / 0.85; const i = Math.floor(this.song); if (i !== Math.floor(was) && i >= 0 && i < SONG.length) this.jellies[SONG[i]].glow = 1; if (this.song >= SONG.length) this.turn = 0; } else if (this.here !== 'jelly' && !has('jelly')) { this.song = -1.2; this.turn = 0; }
      this.loose = this.loose.filter((p) => { p.age += dt; return p.age < 1.2 || far(p) > 62; });
      this.prowl(dt, pet);
      if (this.phase === 'seek' && this.held.length === NAMES.length && far(at.lamp) < 190) { this.phase = 'setting'; this.since = 0; this.shark.mood = 'away'; this.shark.rest = 99; }
      else if (this.phase === 'setting') { this.set = min(NAMES.length, Math.floor(this.since / 0.55)); if (this.since > 4.6) { this.phase = 'dim'; this.since = 0; Object.assign(this.shark, { mood: 'roam', since: 0, x: at.lamp.x - 900, y: at.lamp.y - 200, yaw: 0 }); } }
      else if (this.phase === 'dawn') { this.lit = min(1, this.since / 5); if (this.since > 7) { this.phase = 'ride'; this.since = 0; } }
      else if (this.riding) { pet.action = null; this.cloak = 0; if (this.since > 25) { this.phase = 'free'; this.since = 0; pet.still = 0; } }
      if (this.phase === 'dawn' || this.riding || this.phase === 'free') this.set = NAMES.length;
    }
    guide(cam, w, h) {
      if (this.phase !== 'seek') return null; const rim = (to, text) => Quest.rim(to, cam, w, h, text), x = cam.x + w / 2, y = cam.y + h / 2;
      if (this.loose.length) return rim(this.loose[0], 'Pearl'); if (this.done.length === NAMES.length) return rim(this.at.lamp, 'The lamp'); if (this.here) return null;
      const k = NAMES.filter((k) => !this.has(k)).sort((a, b) => hypot(this.at[a].x - x, this.at[a].y - y) - hypot(this.at[b].x - x, this.at[b].y - y))[0]; return rim(this.at[k], TRIALS[k][0]);
    }
  }
  Lamp.HULL = HULL; Lamp.NAMES = NAMES;
  if (typeof module !== 'undefined') module.exports = Lamp; else g.Lamp = Lamp;
})(typeof window !== 'undefined' ? window : globalThis);
