/* A stream fell asleep under the sand, and only a fennec still hears it. Seven things keep it from flowing: undo one, run ahead, and the water follows in your tracks to the next, down to the dry lake.
   Then night falls. Keep still, hear the thunder far away, and call the rain. Only the rules; sand.js draws them. Places are in the world, in CSS px, times in seconds.
   new Creek(home, places): the den, and the middle of each place in TRIALS, and lake. course: the bed of the stream, a list of points; flow: how much of it the water has run, of len
   update, says, guide, count, total, lift: as in huddle.js. save() -> plain data for restore(). bursts: what just happened, for the picture */
(function (g) {
  'use strict';
  const Quest = g.Quest || require('./quest.js'), Follow = g.Follow || require('../follow.js'), Fennec = g.Fennec || require('../fennec.js');
  const { hypot, min, max, sin, cos, abs, PI } = Math, { reach, SE } = Fennec;
  const NEAR = 400, TOUCH = 175, ARRIVE = 125, STEP = 26; // px: a place tells what it wants; you can reach it; the water has been led there; from one point of its bed to the next
  const LAG = { dig: 0.9, stomp: 0.36, whirl: 0.7, pounce: 0.5, yip: 0.4, play: 0.7 }; // from the start of what you do to its effect
  const CRACK = [78, 250], RUNUP = 210, LAKE = [390, 225]; // half the width and height of the crevice, and of the lake; px of running that carry you over
  const TRIALS = {
    spring: { name: 'Spring', act: 'dig', times: 2, wants: 'Water murmurs behind the stones. Hold the button to dig' },
    rock: { name: 'Boulder', act: 'stomp', times: 2, wants: 'A boulder blocks the way. Right-click to stomp it loose', more: 'It wobbles! Once more' },
    crack: { name: 'Crevice', times: 1, wants: 'The water would fall in here. Take a run-up and leap across with the vines' },
    dune: { name: 'Dune', act: 'whirl', times: 3, wants: 'A dune has swallowed the old bed. Scroll to whirl the sand away' },
    dam: { name: 'Branches', act: 'pounce', times: 3, wants: 'Dry branches are in the way. Click to pounce on them' },
    turtle: { name: 'Tortoise', act: 'yip', times: 2, wants: 'Someone snores in the middle of the bed. Double-click to call', more: 'It blinks. Once more!' },
    thorns: { name: 'Thorns', act: 'play', times: 1, wants: 'A shy jerboa hides in the thorns. Shake gently to make it laugh' },
  };
  const NAMES = Object.keys(TRIALS), KIN = [['rose', 0.62, -150, -20], ['kit', 0.44, -95, 60], ['kit', 0.42, 130, 50]]; // the family: coat, size, place by the lake

  class Creek {
    constructor(home, places) {
      Object.assign(this, { home, at: places, n: 0, phase: 'wake', since: 0, clock: 0, left: TRIALS.spring.times, course: [], along: [], len: 0, flow: 0, mark: 0, lake: 0, dark: 0, rain: 0, bloom: 0, hush: 0, flash: 0, joy: 0, told: 0, hint: '', here: false, due: [], bursts: [], was: null, wasT: 0, pace: 0, dash: 0, last: null, leap: null, kin: [], quiet: 0 });
    }
    static get NAMES() { return NAMES; }
    get kind() { return NAMES[this.n] || null; } // whose turn it is
    get count() { return this.n + (this.phase === 'free' ? 1 : 0); }
    get total() { return NAMES.length + 1; }
    get lift() { return this.leap ? this.leap.high * sin(PI * this.leap.u) : 0; }
    get still() { return ['fill', 'dusk', 'hush', 'thunder', 'rain'].includes(this.phase); } // the view stays at the lake
    has(kind) { return this.n > NAMES.indexOf(kind); }
    // where the water comes in at a place, and where it leaves
    gate(k, out) {
      const o = this.at[k]; if (k === 'lake') return [o.x + 60, o.y - LAKE[1] * 0.62]; if (k === 'crack') return [o.x + (out ? 1 : -1) * (CRACK[0] + 48), o.y]; if (k === 'spring') return [o.x, o.y + (out ? 74 : 6)];
      const i = NAMES.indexOf(k), to = this.at[out ? NAMES[i + 1] || 'lake' : NAMES[i - 1]], d = hypot(to.x - o.x, to.y - o.y); return [o.x + (to.x - o.x) / d * 66, o.y + (to.y - o.y) / d * 66];
    }
    add(x, y) { // one more point of the bed; a sharp corner before it is eased, unless water runs there already
      const c = this.course, a = this.along, m = c.length; if (m) { const [u, v] = c[m - 1], d = hypot(x - u, y - v); if (d < 1) return; if (m > 1 && a[m - 2] > this.flow + 30) { const [s, t] = c[m - 2]; c[m - 1] = [(s + 2 * u + x) / 4, (t + 2 * v + y) / 4]; a[m - 1] = a[m - 2] + hypot(c[m - 1][0] - s, c[m - 1][1] - t); } }
      c.push([x, y]); a.push(m ? a[m - 1] + hypot(x - c[m - 1][0], y - c[m - 1][1]) : 0); this.len = a[m];
    }
    spot(s) { // the point after s px of the bed
      const { course: c, along: a } = this; let lo = 0, hi = c.length - 1; if (hi < 1) return c[0]; s = min(max(s, 0), this.len); while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m] <= s) lo = m; else hi = m; } const u = (s - a[lo]) / (a[hi] - a[lo] || 1); return [c[lo][0] + (c[hi][0] - c[lo][0]) * u, c[lo][1] + (c[hi][1] - c[lo][1]) * u];
    }
    save() { return { n: this.n, course: this.course.filter(([], i) => this.along[i] <= this.mark).map((p) => p.map(Math.round)) }; }
    restore(data) { // up to the last thing undone; anything odd is left out
      const { n, course } = data || {}; if (!Number.isInteger(n) || n < 1 || n > NAMES.length || !Array.isArray(course) || course.length < 2 || !course.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))) return;
      this.n = n; this.phase = 'lead'; this.flow = Infinity; /* it has run there: nothing is eased again */ for (const [x, y] of course) this.add(x, y); this.flow = this.mark = this.len;
    }
    say(text) { this.hint = text; this.told = 3; }
    burst(o, kind) { this.bursts.push({ x: o.x, y: o.y, kind }); }
    next(phase) { this.phase = phase; this.since = 0; }
    clear() { // the way is free
      const k = this.kind; if (k === 'spring') this.add(...this.gate(k)); else if (k !== 'crack') this.add(this.at[k].x, this.at[k].y); this.add(...this.gate(k, true)); this.mark = this.len; this.n++; this.joy = 4; this.burst(this.at[k], 'joy'); this.next('lead');
    }
    get goal() { return this.phase === 'wake' ? this.at[this.kind] : this.phase === 'lead' ? this.at[this.kind || 'lake'] : null; }
    get says() {
      const k = this.kind, tail = ` · ${this.n}/${NAMES.length}`, p = this.phase;
      if (p === 'free') return this.since < 14 ? 'The desert is in bloom, and the family has come to drink' : ''; if (p === 'rain') return 'Rain!'; if (p === 'thunder') return 'Thunder, far away. Double-click to call the rain'; if (p === 'hush') return 'Now keep quite still, and listen'; if (p === 'dusk') return 'Night falls over the lake'; if (p === 'fill') return 'The stream has found the lake!';
      if (this.told > 0) return this.hint; const t = k && TRIALS[k];
      if (p === 'wake') return !this.here ? `Water, somewhere under the sand… Keep still, and your ears will find it${tail}` : (this.left < t.times ? t.more || `Go on · ${t.times - this.left}/${t.times}` : t.wants + tail);
      return this.joy > 0 ? `It flows! Run ahead, the water follows in your tracks${tail}` : k ? `Lead the water on. Keep still to hear where to${tail}` : 'All is free! Lead the stream to the dry lake';
    }
    did(act, pet) {
      const near = (o, R) => hypot(o.x - pet.x, o.y - pet.y) < R, t = this.kind && TRIALS[this.kind]; this.burst(pet, act);
      if (this.phase === 'wake' && act === t.act && near(this.at[this.kind], TOUCH)) { this.left--; this.burst(this.at[this.kind], this.kind); if (!this.left) this.clear(); }
      if (this.phase === 'thunder' && act === 'yip') { this.next('rain'); this.flash = 1; }
    }
    lead(pet) { // the bed grows behind you, as long as you come closer to where it should go
      const to = this.gate(this.kind || 'lake'), c = this.course, [x, y] = c[c.length - 1], step = hypot(pet.x - x, pet.y - y), far = hypot(pet.x - to[0], pet.y - to[1]), best = hypot(x - to[0], y - to[1]), run = this.len - this.mark, span = hypot(c[0][0] - to[0], c[0][1] - to[1]);
      if (far < ARRIVE) { this.add(...to); if (this.kind) { this.left = TRIALS[this.kind].times; this.next('wake'); } else this.next('fill'); return; }
      if (this.leap || step < STEP || far > best + (run < 1500 + 0.3 * span ? 70 : -STEP)) return; const m = max(1, Math.round(step / 60)); for (let i = 1; i <= m; i++) this.add(x + (pet.x - x) * i / m, y + (pet.y - y) * i / m); // it may wind, but not for ever
    }
    ground(dt, pet) { // the crevice, and how fast you have been going
      const c = this.at.crack, done = () => { const moved = this.last ? hypot(pet.x - this.last[0], pet.y - this.last[1]) : 0, v = moved / dt; this.pace += ((v > 4000 ? 0 : v) - this.pace) * min(1, dt * 14); this.dash = this.pace > 230 ? this.dash + min(moved, 120) : 0; this.last = [pet.x, pet.y]; }; // measured once the ground has had its say
      if (this.leap) { const l = this.leap; l.u = min(1, l.u + dt / 0.6); pet.x = l.x + (l.to - l.x) * l.u; pet.y = l.y; if (l.u === 1) { this.leap = null; this.burst(pet, 'land'); if (this.kind === 'crack' && this.phase === 'wake') { this.left = 0; this.clear(); } } return done(); }
      const dx = pet.x - c.x, dy = pet.y - c.y, d = hypot(dx / CRACK[0], dy / CRACK[1]);
      if (d < 1 && !(this.has('crack') && abs(dy) < 44)) { // the bridge of vines may be walked
        const side = dx < 0 ? -1 : 1; if (this.dash >= RUNUP && abs(dy) < CRACK[1] * 0.8) this.leap = { u: 0, x: pet.x, y: pet.y, to: c.x - side * (CRACK[0] + 40), high: 74 };
        else { const k = 1 / (d || 0.01); if (d < 0.02) pet.x = c.x - CRACK[0]; else { pet.x = c.x + dx * k; pet.y = c.y + dy * k; } if (pet.speed > 60 && !this.told) this.say('Too slow! Start from further away'); }
      }
      done();
    }
    stay(s) { const d = reach * s.scale; s.px = s.x + sin(s.yaw) * d; s.py = s.y + cos(s.yaw) * d * SE; }
    go(s, x, y, pace, gap) { // as in huddle.js
      const k = s.scale, d = hypot((x - s.x) / k, (y - s.y) / k / SE); if (d < gap + (s.speed > 14 ? 6 : gap ? 40 : 12)) { this.stay(s); return true; }
      if (s.state === 'sleep') s.play('wake'); const f = (reach + min(d - gap, pace / 9 / k)) / d; s.still = 0; s.px = s.x + (x - s.x) * f; s.py = s.y + (y - s.y) * f; return false; // it goes 9 times the gap a second, see follow.js
    }
    update(dt, pet) {
      this.clock += dt; this.since += dt; this.told = max(0, this.told - dt); this.joy = max(0, this.joy - dt); this.flash = max(0, this.flash - dt * 1.6); this.quiet = pet.still || 0;
      const act = pet.action; if (act && (act !== this.was || pet.t < this.wasT)) { this.due = this.due.filter((d) => d.act !== 'pounce'); if (LAG[act]) this.due.push({ act, in: LAG[act] }); } this.was = act; this.wasT = pet.t; // the first click of two is no pounce
      for (const d of this.due) d.in -= dt; const now = this.due.filter((d) => d.in <= 0); this.due = this.due.filter((d) => d.in > 0); for (const d of now) this.did(d.act, pet);
      this.ground(dt, pet); if (this.phase === 'lead') this.lead(pet);
      if (this.n) { const rest = this.len - this.flow - (this.phase === 'lead' ? 70 : 0); this.flow = min(this.len, this.flow + max(0, min(rest, dt * (260 + 1.1 * max(0, rest))))); } // it keeps a little behind you
      const to = this.goal, L = this.at.lake; this.here = this.phase === 'wake' && hypot(pet.x - to.x, pet.y - to.y) < NEAR;
      if (this.phase === 'fill' && this.flow >= this.len - 1) { this.lake = min(1, this.lake + dt / 7); if (this.lake === 1) this.next('dusk'); }
      if (this.phase === 'dusk') { this.dark = min(1, this.since / 5); if (this.since > 5.5) this.next('hush'); }
      if (this.phase === 'hush') { this.hush = this.quiet > 0.6 ? this.hush + dt : max(0, this.hush - dt * 2); if (this.hush > 3) { this.next('thunder'); this.flash = 0.7; } }
      if (this.phase === 'thunder' && this.since > 4) { this.since = 0; this.flash = 0.45; } // it rumbles on until you call
      if (this.phase === 'rain') { this.rain = min(1, this.since / 2); this.bloom = min(1, this.since / 11); if (this.since > 13) { this.next('free'); this.lake = 1; this.kin = KIN.map(([coat, size, x, y], i) => { const s = new Follow(Fennec, L.x + (x < 0 ? -700 : 700), L.y - 160 + i * 60, size); return { s, coat, x: L.x + x * 3.1, y: L.y + y }; }); } }
      if (this.phase === 'free') { this.bloom = 1; this.rain = max(0, 1 - this.since / 5); this.dark = min(1, max(0, (45 - this.since) / 14)); this.kin.forEach((q, i) => { const s = q.s, kit = q.coat === 'kit', first = i > 1 ? this.kin[i - 1].s : pet; if (kit && this.since > 16 ? this.go(s, first.x, first.y, 700, 95) : this.go(s, q.x, q.y, 420, 0)) s.still = min(s.still, 3); s.update(dt); }); }
      const sound = to || (this.phase === 'thunder' || this.phase === 'hush' ? { x: L.x + 900, y: L.y - 1500 } : null); pet.sound = sound && [sound.x, sound.y];
    }
    guide(cam, w, h) { // only the ears know, and only when it is quiet
      const to = this.goal; if (!to || this.here || this.quiet < 0.8) return null; return Quest.rim(to, cam, w, h, this.phase === 'wake' && !this.n ? 'drip… drip…' : TRIALS[this.kind]?.name || 'Dry lake');
    }
  }
  Object.assign(Creek, { CRACK, LAKE, TRIALS });
  if (typeof module !== 'undefined') module.exports = Creek; else g.Creek = Creek;
})(typeof window !== 'undefined' ? window : globalThis);
