/* The forest has forgotten its song, and without it the sun will not rise. A gibbon finds the seven voices again, one place after the other, and then sings it from the tallest tree. And somebody answers.
   Only the rules; jungle.js draws them. Places are in the world, in CSS px, times in seconds; the ground is y = 0.
   new Song(places, rope): from Jungle.grove(). update(dt, pet, aim): aim is the pointer in the world, { x, y, down }
   says, guide, count, total, names, restore: as in quest.js. calls: voices just heard, for the ear; bursts: what just happened, for the eye. phase: seek, chorus, hush, answer, dawn, free */
(function (g) {
  'use strict';
  const Quest = g.Quest || require('./quest.js');
  const { hypot, min, max, sin, cos, abs, sign, PI } = Math, TAU = PI * 2;
  const NEAR = 470, ARM = 380; // px at which a place tells what it wants; how far from the gibbon a click still counts
  const TRIALS = {
    frog: ['Frogs', 'Three frogs, one little tune. Listen, then click them in that order'],
    cicada: ['Cicada', 'Something hums on the trunk. Come close, then keep quite still'],
    bamboo: ['Bamboo', 'Hollow stems love to knock together. Shake your mouse'],
    hornbill: ['Hornbill', 'A hungry hornbill! Click the figs to pick one'],
    elephant: ['Elephant calf', 'The calf is caught in vines! Press on a knot and drag it away'],
    falls: ['Waterfall', 'A flute lies behind the water. Wait until it runs thin, then go in'],
    bell: ['Temple bell', 'Hang on the rope and swing: move left, right, left, right'],
  };
  const NAMES = Object.keys(TRIALS), TUNE = [1, 0, 2, 1], FROGS = [[-150, 40], [10, -50], [160, 50]], KNOTS = [[-120, -80], [10, -150], [120, -50]], KNOCKS = 2, FIGS = 3, PUMPS = 6;
  class Song {
    constructor(places, rope) {
      const at = places, on = (p, list) => list.map(([x, y]) => ({ x: p.x + x, y: p.y + y, done: false, u: 0, pull: null }));
      Object.assign(this, { at, rope, done: [], phase: 'seek', clock: 0, since: 0, gleam: 0, here: null, hint: '', told: 0, due: [], was: null, wasT: 0, bursts: [], calls: [], tune: -1.2, turn: 0, calm: 0, near: 0, knocks: 0, fed: 0, fig: null, thrown: null, dragging: null, onRope: false, pumps: 0, side: 0, pumped: 0, joined: 0 });
      this.frogs = on(at.frog, FROGS); this.knots = on(at.elephant, KNOTS); this.figs = { x: at.hornbill.x - 130, y: at.hornbill.y + 60 };
    }
    get count() { return this.done.length + (this.phase === 'free' ? 1 : 0); }
    get total() { return NAMES.length + 1; }
    get names() { return this.done; }
    has(k) { return this.done.includes(k); }
    restore(names) { this.done = NAMES.filter((k) => names.includes(k)); if (this.has('elephant')) for (const k of this.knots) k.done = true; }
    // the hour, 0 to 2: before the song, half the voices, sunrise
    get hour() { const n = this.done.length / NAMES.length; return this.phase === 'free' ? 2 : this.phase === 'dawn' ? 1.45 + 0.55 * min(1, this.since / 5) : 1.45 * n; }
    get day() { return this.phase === 'free' ? 1 : this.phase === 'dawn' ? min(1, this.since / 6) : 0; } // how far the sun is up
    get thin() { return this.has('falls') || this.clock % 6.4 < 3; }
    wet(x, y) { return !this.thin && abs(x - this.at.falls.x) < 150; } // no way through
    get bird() { const a = this.clock * 0.55, { x, y } = this.at.hornbill; return { x: x + 60 + 250 * cos(a), y: y - 120 + 80 * sin(2 * a), way: -sin(a) >= 0 ? 1 : -1 }; }
    win(k) { if (this.has(k)) return; this.done.push(k); this.gleam = 1; this.since = 0; this.told = 0; this.dragging = null; this.calls.push(k); this.bursts.push({ ...this.at[k], kind: 'voice' }); }
    say(text) { this.hint = text; this.told = 2.8; }
    get says() {
      const n = this.done.length, tail = ` · ${n}/${NAMES.length}`;
      if (this.phase === 'free') return this.since < 9 ? 'Someone was listening all along' : ''; if (this.phase === 'dawn') return 'Good morning, forest'; if (this.phase === 'answer') return 'Somebody answers!'; if (this.phase === 'hush') return '…'; if (this.phase === 'chorus') return 'All the voices join in';
      if (this.told > 0) return this.hint; if (this.gleam > 0.2) return n === NAMES.length ? 'The last voice! The song is whole again' : `A voice comes back, and with it some light${tail}`;
      if (n === NAMES.length) return this.top ? 'Hold the button, and sing' : 'All seven voices. Climb to the top of the tallest tree';
      const k = this.here; if (!k) return `The forest has forgotten its song, and the sun will not rise. Find its voices${tail}`;
      if (k === 'frog') return this.tune < TUNE.length ? 'Listen to the frogs…' : `Now you: click them in that order · ${this.turn}/${TUNE.length}`; if (k === 'cicada' && this.calm > 0) return 'Quite still…'; if (k === 'bamboo' && this.knocks) return `Once more! · ${this.knocks}/${KNOCKS}`;
      if (k === 'hornbill') return this.fig ? 'Click where the bird is flying to' : this.fed ? `It wants another fig · ${this.fed}/${FIGS}` : TRIALS[k][1] + tail; if (k === 'elephant' && this.knots.some((o) => o.done)) return `Knots · ${this.knots.filter((o) => o.done).length}/${KNOTS.length}`;
      if (k === 'falls') return this.thin ? 'Now! Through the water' : TRIALS[k][1] + tail; if (k === 'bell' && this.pumps > 1) return this.pumps > 3 ? 'Higher! Almost there' : 'Yes, go on: left, right'; return TRIALS[k][1] + tail;
    }
    did(act, pet, aim) {
      const by = (o, R) => hypot(o.x - aim.x, o.y - aim.y) < R && hypot(o.x - pet.x, o.y - pet.y) < ARM + 60, has = (k) => this.has(k);
      if ((act === 'sway' || act === 'dizzy') && this.here === 'bamboo' && hypot(pet.x - this.at.bamboo.x, pet.y - this.at.bamboo.y) < NEAR) { this.calls.push('bamboo'); this.bursts.push({ ...this.at.bamboo, kind: 'leaves' }); if (++this.knocks >= KNOCKS) this.win('bamboo'); }
      if (act === 'sing' && this.phase === 'seek' && this.top) { this.phase = 'chorus'; this.since = 0; this.joined = 0; this.calls.push('gibbon'); this.bursts.push({ x: pet.x, y: pet.y, kind: 'voice' }); }
      if (act !== 'pick' && act !== 'toss') return;
      if (this.here === 'frog' && !has('frog') && this.tune >= TUNE.length) { const i = this.frogs.findIndex((o) => by(o, 85)); if (i >= 0) { this.frogs[i].u = 1; this.calls.push(`frog${i}`); if (i !== TUNE[this.turn]) { this.turn = 0; this.tune = -1.4; this.say('Not that one. Listen once more'); } else if (++this.turn === TUNE.length) this.win('frog'); } }
      if (this.here === 'hornbill' && !has('hornbill')) {
        if (this.fig) { this.fig = null; this.thrown = { u: 0, x: pet.x, y: pet.y, to: { x: aim.x, y: aim.y } }; }
        else if (!this.thrown && by(this.figs, 130)) this.fig = true;
      }
    }
    update(dt, pet, aim) {
      this.clock += dt; this.since += dt; this.gleam = max(0, this.gleam - dt / 3.2); this.told = max(0, this.told - dt); const { at } = this, has = (k) => this.has(k), far = (o) => hypot(pet.x - o.x, pet.y - o.y);
      const act = pet.action; if (act && (act !== this.was || pet.t < this.wasT)) this.due.push({ act, in: act === 'sing' ? 0.35 : 0.1 }); this.was = act; this.wasT = pet.t;
      this.here = this.phase === 'seek' ? NAMES.filter((k) => !has(k) && far(at[k]) < NEAR).sort((a, b) => far(at[a]) - far(at[b]))[0] || null : null; this.top = this.done.length === NAMES.length && far(at.summit) < 330;
      for (const d of this.due) d.in -= dt; const now = this.due.filter((d) => d.in <= 0); this.due = this.due.filter((d) => d.in > 0); for (const d of now) this.did(d.act, pet, aim);
      // the frogs sing it, until one listens to the end
      for (const o of this.frogs) o.u = max(0, o.u - dt * 1.9); if (this.here === 'frog' && this.tune < TUNE.length) { const was = this.tune; this.tune += dt / 0.8; const i = Math.floor(this.tune); if (i !== Math.floor(was) && i >= 0 && i < TUNE.length) { this.frogs[TUNE[i]].u = 1; this.calls.push(`frog${TUNE[i]}`); } } else if (this.here !== 'frog' && !has('frog')) { this.tune = -1.2; this.turn = 0; }
      // the cicada falls silent as soon as one moves
      this.near = has('cicada') ? 0 : max(0, 1 - far(at.cicada) / 900); if (!has('cicada') && far(at.cicada) < 260) { if (pet.speed < 30 && pet.still > 0.2) { this.calm += dt; if (this.calm > 3) this.win('cicada'); } else this.calm = 0; } else this.calm = 0;
      const f = this.thrown; if (f) { f.u = min(1, f.u + dt / 0.5); f.at = [f.x + (f.to.x - f.x) * f.u, f.y + (f.to.y - f.y) * f.u - 150 * f.u * (1 - f.u) * 4 * 0.5]; if (f.u === 1) { const b = this.bird; this.thrown = null; if (hypot(b.x - f.to.x, b.y - f.to.y) < 165) { this.calls.push('hornbill'); this.bursts.push({ x: b.x, y: b.y, kind: 'leaves' }); if (++this.fed >= FIGS) this.win('hornbill'); } else this.say('Missed! Throw it a little ahead of the bird'); } }
      // a knot goes with the pointer, until it gives
      if (!has('elephant')) { if (!aim.down) this.dragging = null; else if (!this.dragging && !this.wasDown && far(at.elephant) < NEAR) this.dragging = this.knots.find((o) => !o.done && hypot(o.x - aim.x, o.y - aim.y) < 80) || null; for (const o of this.knots) o.pull = o === this.dragging ? [aim.x - o.x, aim.y - o.y] : null; const k = this.dragging; if (k && hypot(...k.pull) > 150) { k.done = true; k.pull = this.dragging = null; this.calls.push('bamboo'); this.bursts.push({ x: k.x, y: k.y, kind: 'leaves' }); if (this.knots.every((o) => o.done)) this.win('elephant'); } } this.wasDown = aim.down;
      if (!has('falls') && this.thin && far(at.falls) < 150) this.win('falls');
      // the rope: every change of side in time makes the swing wider
      const r = this.rope, dx = aim.x - r.x0, off = hypot(dx, aim.y - (r.y1 - 20)); this.onRope = this.phase === 'seek' && !has('bell') && hypot(pet.x - r.x0, pet.y - r.y1) < 420 && off < (this.onRope ? 520 : 330);
      if (this.onRope) { this.pumped += dt; if (abs(dx) > 70 && sign(dx) !== this.side) { this.side = sign(dx); this.pumps++; this.pumped = 0; } if (this.pumped > 1.6) this.pumps = 0; if (this.pumps >= PUMPS) this.win('bell'); } else { this.pumps = 0; this.side = 0; }
      // the end
      if (this.phase === 'chorus') { const n = min(NAMES.length, Math.floor(this.since / 0.75)); while (this.joined < n) { const k = NAMES[this.joined++]; this.calls.push(k); this.bursts.push({ x: pet.x, y: pet.y, kind: 'voice' }); } if (this.since > 7) { this.phase = 'hush'; this.since = 0; } }
      else if (this.phase === 'hush' && this.since > 2.2) { this.phase = 'answer'; this.since = 0; this.calls.push('mate'); }
      else if (this.phase === 'answer' && this.since > 5) { this.phase = 'dawn'; this.since = 0; this.calls.push('gibbon'); }
      else if (this.phase === 'dawn' && this.since > 8) { this.phase = 'free'; this.since = 0; }
    }
    guide(cam, w, h) {
      if (this.phase !== 'seek') return null; const rim = (to, text) => Quest.rim(to, cam, w, h, text), x = cam.x + w / 2, y = cam.y + h / 2; if (this.done.length === NAMES.length) return this.top ? null : rim(this.at.summit, 'The tallest tree'); if (this.here) return null;
      const k = NAMES.filter((k) => !this.has(k)).sort((a, b) => hypot(this.at[a].x - x, this.at[a].y - y) - hypot(this.at[b].x - x, this.at[b].y - y))[0]; return rim(this.at[k], TRIALS[k][0]);
    }
  }
  Song.NAMES = NAMES; Song.PUMPS = PUMPS; if (typeof module !== 'undefined') module.exports = Song; else g.Song = Song;
})(typeof window !== 'undefined' ? window : globalThis);
