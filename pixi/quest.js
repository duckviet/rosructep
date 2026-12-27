/* Seven lost sheep, each at a landmark with a small riddle of its own. Solve it and the sheep follows; lead it home to the oak. Only the rules; scene.js draws them.
   Places are in the world, in CSS px, times in seconds. new Quest(marks, flowersAt): the landmarks round the start; the pictures of the flowers near a place
   update(dt, pet)   guide(cam, w, h) -> { x, y, angle, text }: what to show at the rim of the screen, or null */
(function (g) {
  'use strict';
  const Follow = g.Follow || require('../follow.js'), Sheep = g.Sheep || require('../sheep.js');
  const { hypot, min, max, sin, cos, atan2, abs, exp } = Math, { SE, reach } = Sheep;
  const NEAR = 240, HEARS = 1000, LOSES = 620, HOME = 260; // px: near enough for a riddle, or to join you; it still hears you; it loses sight of you; it knows the way
  const PACE = 400, DASH = 700, CREEP = 120; // px a second: following, after a call, and the shy one coming closer
  const LAG = { butt: 0.3, stamp: 0.25, baa: 0.8, hop: 0.7, roll: 0.9 }; // from the start of what you do to its effect
  const NIGHT = 60; // how long the night at the end lasts
  // where each stands, from the middle of its landmark; where it lies down, from the foot of the oak; what helps
  const LOST = {
    poppies: { at: [0, 0], bed: [20, 108], hint: 'It is fast asleep. Double-click to call it' },
    hay: { at: [-12, 14], bed: [112, 112], hint: 'It is walled in. Click to butt the bale in front' },
    pines: { at: [0, 0], bed: [-75, 130], hint: 'Someone hides behind a pine. Click to butt the right one' },
    pond: { at: [335, 12], bed: [-170, 94], hint: 'It is afraid of the ducks. Right-click to stamp' },
    stones: { at: [0, 0], bed: [205, 84], hint: 'It is shy. Come close, then keep quite still' },
    windmill: { at: [-62, 62], bed: [-20, 166], hint: 'The sails scare it. Shake gently to cheer it up' },
    oak: { at: [215, 24], bed: [75, 172], hint: 'It only trusts a sheep in bloom. Scroll to roll in some flowers' },
  };

  class Quest {
    constructor(marks, flowersAt = () => []) {
      const oaks = marks.filter((m) => m.kind === 'oak').sort((a, b) => b.x - a.x), place = (kind) => (kind === 'oak' ? oaks[1] : marks.find((m) => m.kind === kind));
      Object.assign(this, { home: oaks[0], pond: place('pond'), trees: place('pines').things, flowersAt, flowers: [], flock: [], due: [], cheer: 0, ducks: 0, calm: false, heard: false, since: 0, was: null, wasT: 0 }); // flock: those that follow, in line
      const hay = place('hay'); this.bale = { ...hay.things[0], prop: true, x: hay.x - 12, y: hay.y + 48, from: hay.y + 48, go: 0 };
      this.tree = [...this.trees].sort((a, b) => a.y - b.y)[this.trees.length >> 1];
      this.lost = Object.entries(LOST).map(([kind, { at, bed, hint }], i) => {
        const m = kind === 'pines' ? { x: this.tree.x + 24, y: this.tree.y - 12 } : place(kind), sheep = new Follow(Sheep, m.x + at[0], m.y + at[1], 0.92); sheep.yaw = 0.8 - i * 0.7;
        if (kind === 'poppies') { sheep.enter('sleep'); sheep.still = 99; }
        return { kind, hint, sheep, mid: m, bed: { x: this.home.x + bed[0], y: this.home.y + bed[1] }, state: 'lost', call: 0, dash: 0, again: 0 }; // call: how long its answer still shows
      });
    }
    get count() { return this.lost.filter((q) => q.state === 'home').length; }
    get total() { return this.lost.length; }
    get names() { return this.lost.filter((q) => q.state === 'home').map((q) => q.kind); }
    restore(names) { for (const q of this.lost) if (names.includes(q.kind)) { q.state = 'home'; const s = q.sheep; s.x = q.bed.x; s.y = q.bed.y; s.enter('sleep'); s.still = 99; if (q.kind === 'hay') this.bale.go = 1; if (q.kind === 'pond') this.calm = true; } }
    get night() { return this.count < this.lost.length ? 0 : max(0, min(1, (this.since - 3) / 6, (NIGHT - this.since) / 6)); }
    get says() {
      const n = this.lost.length, left = n - this.count, any = (state) => this.lost.some((q) => q.state === state); let text;
      if (!left) return this.since < 14 ? 'All seven are home. Good night, black sheep' : '';
      const close = this.lost.filter((q) => q.state === 'lost' && q.far < 420).sort((a, b) => a.far - b.far)[0];
      if (close) text = close.kind === 'oak' && this.flowers.length ? 'You are in bloom. Go up to it' : close.hint;
      else if (any('waiting')) text = 'One lost sight of you. Call it, or go back';
      else if (this.flock.length) text = `${this.flock.length > 1 ? 'They follow' : 'It follows'} you. Lead ${this.flock.length > 1 ? 'them' : 'it'} to the golden oak`;
      else if (any('arriving')) text = 'It knows the way from here';
      else text = this.heard ? 'Follow the answer' : `${left} sheep ${left > 1 ? 'are' : 'is'} missing. Double-click to call`;
      return `${text} · ${n - left}/${n}`;
    }
    stay(s) { const d = reach * s.scale; s.px = s.x + sin(s.yaw) * d; s.py = s.y + cos(s.yaw) * d * SE; }
    go(s, x, y, pace, gap = reach) { // up to a gap from there; true once it is there
      const k = s.scale, d = hypot((x - s.x) / k, (y - s.y) / k / SE), slack = gap ? 45 : 4;
      if (d < gap + (s.speed > 14 ? 3 : slack)) { this.stay(s); return d < gap + slack; }
      if (s.state === 'sleep') s.play('wake');
      const f = (reach + min(d - gap, pace / 9 / k)) / d; s.still = 0; s.px = s.x + (x - s.x) * f; s.py = s.y + (y - s.y) * f; return false; // Follow runs 9 times the gap a second
    }
    join(q) { q.state = 'following'; q.dash = 2.6; q.call = 0; this.flock.push(q); }
    free(q, first = 'hop') { q.sheep.play(first); q.state = 'freed'; q.call = 0; this.heard = false; }
    leave(q, state) { q.state = state; this.flock.splice(this.flock.indexOf(q), 1); }
    bleat(q) { if (q.sheep.state !== 'sleep') q.sheep.play('baa'); q.call = 3; q.again = 6; }
    did(act, pet) { // the hero has done something
      const near = (kind) => { const q = this.lost.find((o) => o.kind === kind); return q.state === 'lost' && q.far < NEAR ? q : null; }; let q;
      if (act === 'baa') {
        for (const o of this.flock) o.dash = 1.6; for (const o of this.lost) if (o.state === 'waiting') { if (o.far < HEARS) this.join(o); else this.bleat(o); }
        if ((q = near('poppies'))) return this.free(q, 'wake');
        q = this.lost.filter((o) => o.state === 'lost').sort((a, b) => a.far - b.far)[0]; if (q) { this.bleat(q); this.heard = true; if (q.kind === 'pines') this.tree.shake = 0.6; }
      }
      if (act === 'butt') {
        for (const t of this.trees) if (abs(t.x - pet.x) < 80 && abs(t.y - pet.y) < 60) { t.shake = 1; if (t === this.tree && (q = near('pines'))) this.free(q); }
        if (!this.bale.go && hypot(this.bale.x - pet.x, this.bale.y - pet.y) < 130) { this.bale.go = 0.001; if ((q = near('hay'))) this.free(q); }
      }
      if (act === 'stamp' && (q = this.lost.find((o) => o.kind === 'pond')).state === 'lost' && q.far < 400) { this.calm = true; this.free(q); }
      if (act === 'hop' && (q = near('windmill'))) this.free(q);
      if (act === 'roll') { const f = this.flowersAt(pet.x, pet.y); if (f.length > 2) this.flowers = f.slice(0, 6); }
    }
    alone(q, pet) { // not yet found, or not yet won
      const s = q.sheep, { mid, far } = q;
      if (q.kind === 'poppies') return this.stay(s);
      if (q.kind === 'oak' && this.flowers.length && far < NEAR && !s.action) return this.free(q);
      if (q.kind === 'stones' && !s.action) {
        if (pet.still > 2 && far < 480) { if (this.go(s, pet.x, pet.y, CREEP)) this.free(q); return; }
        const d = hypot(mid.x - pet.x, mid.y - pet.y) || 1; // to the far side of the ring
        if (pet.speed > 40 && far < NEAR) q.flee = [mid.x + (mid.x - pet.x) / d * 150, mid.y + (mid.y - pet.y) / d * 70];
        if (q.flee) { if (this.go(s, ...q.flee, PACE, 0)) q.flee = null; return; }
      }
      this.stay(s); s.still = min(s.still, 1);
    }
    update(dt, pet) {
      this.since += dt; this.cheer -= dt; this.ducks += ((this.calm ? 1 : 0) - this.ducks) * (1 - exp(-2.5 * dt)); for (const t of this.trees) t.shake = max(0, (t.shake || 0) - dt);
      if (this.bale.go) { const b = this.bale, u = b.go = min(1, b.go + dt / 0.9); b.y = b.from + 105 * u * (2 - u); }
      for (const q of this.lost) q.far = hypot(pet.x - q.sheep.x, pet.y - q.sheep.y);
      const act = pet.action; if (act && (act !== this.was || pet.t < this.wasT)) { this.due = this.due.filter((d) => d.act !== 'butt'); if (LAG[act]) this.due.push({ act, in: LAG[act] }); } this.was = act; this.wasT = pet.t; // the first click of two is no butt
      for (const d of this.due) d.in -= dt; const now = this.due.filter((d) => d.in <= 0); this.due = this.due.filter((d) => d.in > 0); for (const d of now) this.did(d.act, pet);

      for (const q of this.lost) {
        const s = q.sheep; q.call -= dt; q.dash -= dt;
        if (q.state === 'lost') this.alone(q, pet);
        else if (q.state === 'freed') { this.stay(s); if (!s.action) { if (q.kind === 'poppies') s.play('hop'); this.join(q); } }
        else if (q.state === 'waiting') { this.stay(s); s.still = min(s.still, 1); if (q.far < NEAR) this.join(q); else if ((q.again -= dt) < 0) this.bleat(q); }
        else if (q.state === 'following') {
          const i = this.flock.indexOf(q), first = i ? this.flock[i - 1].sheep : pet; this.go(s, first.x, first.y, q.dash > 0 ? DASH : PACE);
          if (hypot(s.x - this.home.x, s.y - this.home.y) < HOME) { s.play('hop'); this.leave(q, 'arriving'); }
          else if (q.far > LOSES + 90 * i && q.dash <= 0) { this.leave(q, 'waiting'); this.bleat(q); } // not while it comes running to a call
        } else if (q.state === 'arriving') { if (this.go(s, q.bed.x, q.bed.y, PACE, 0) && !s.action) { s.play('baa'); q.state = 'home'; this.cheer = 1.6; this.since = 0; } }
        else this.stay(s);
        s.update(dt);
      }
    }
    static rim(to, cam, w, h, text) { // where at the rim to point at something out of sight
      const x = to.x - cam.x, y = to.y - cam.y - 40, X = min(w - 90, max(90, x)), Y = min(h - 220, max(130, y));
      return X === x && Y === y ? null : { x: X, y: Y, angle: atan2(y - Y, x - X), text };
    }
    guide(cam, w, h) {
      const q = this.lost.filter((o) => o.call > 0).sort((a, b) => b.call - a.call)[0], to = q ? q.sheep : this.flock.length ? this.home : null; if (!to) return null;
      return Quest.rim(to, cam, w, h, !q ? 'Golden oak' : q.sheep.state === 'sleep' ? 'baa… zzz' : 'Baa!');
    }
  }
  if (typeof module !== 'undefined') module.exports = Quest; else g.Quest = Quest;
})(typeof window !== 'undefined' ? window : globalThis);
