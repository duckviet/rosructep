/* A lost sheep sleeps among the poppies: call it (baa), wake it, lead it home to the oak. Only the rules; scene.js draws them. Places are in the world, in CSS px, times in seconds.
   update(dt, pet)   guide(cam, w, h) -> { x, y, angle, text }: what to show at the rim of the screen, or null */
(function (g) {
  'use strict';
  const Follow = g.Follow || require('../follow.js'), Sheep = g.Sheep || require('../sheep.js');
  const { hypot, min, max, sin, cos, atan2 } = Math, { SE, reach } = Sheep;
  const NEAR = 240, HEARS = 1000, LOSES = 620, HOME = 260; // px: it wakes or joins you; it still hears you; it loses sight of you; it knows the way
  const PACE = 400, DASH = 700, BED = [30, 96]; // px a second, and after a call; where it lies down, from the foot of the oak
  const SAYS = {
    asleep: 'A sheep is missing. Double-click to call it', heard: 'Follow the answer, then call again close by', following: 'It follows you. Lead it to the big oak',
    waiting: 'It lost sight of you. Call it, or go back', arriving: 'It knows the way from here', home: 'Home at last. Sleep well!',
  };

  class Quest {
    constructor(lost, home) {
      this.sheep = new Follow(Sheep, lost.x, lost.y, 0.92); this.sheep.enter('sleep'); this.sheep.still = 99; this.home = home; this.bed = { x: home.x + BED[0], y: home.y + BED[1] };
      Object.assign(this, { state: 'asleep', heard: false, call: 0, reply: 0, dash: 0, cheer: 0, again: 0, since: 0, last: 0 }); // call: how long its answer still shows
    }
    get says() { return this.state === 'home' && this.since > 8 ? '' : SAYS[this.state === 'asleep' && this.heard ? 'heard' : this.state]; }
    enter(state) { this.state = state; this.since = 0; }
    stay() { const s = this.sheep, d = reach * s.scale; s.px = s.x + sin(s.yaw) * d; s.py = s.y + cos(s.yaw) * d * SE; }
    go(x, y, pace) { // up to its reach from there
      const s = this.sheep, k = s.scale, d = hypot((x - s.x) / k, (y - s.y) / k / SE), f = min(1, (reach + pace / 9 / k) / d); // Follow runs 9 times the gap a second
      if (d < reach + (s.speed > 14 ? 3 : 45)) { this.stay(); return d < reach + 45; }
      if (s.state === 'sleep') s.play('wake');
      s.still = 0; s.px = s.x + (x - s.x) * f; s.py = s.y + (y - s.y) * f; return false;
    }
    answer(far) {
      if (this.state === 'asleep') { if (far < NEAR) { this.sheep.play('wake'); this.enter('waking'); } else { this.heard = true; this.call = 3; } }
      if (this.state === 'waiting') { if (far < HEARS) this.join(); else this.bleat(); }
      if (this.state === 'following') this.dash = 1.6;
    }
    join() { this.enter('following'); this.dash = 2.6; }
    bleat() { this.sheep.play('baa'); this.call = 3; this.again = 6; }
    update(dt, pet) {
      const s = this.sheep, far = hypot(pet.x - s.x, pet.y - s.y), baa = pet.action === 'baa'; this.since += dt; this.call -= dt; this.dash -= dt; this.cheer -= dt;
      if (baa && (!this.last || pet.t < this.last)) this.reply = 0.8; this.last = baa ? pet.t : 0; // a second call in a row starts the clip anew
      if (this.reply > 0 && (this.reply -= dt) <= 0) this.answer(far);
      if (this.state === 'waking' && !s.action) { s.play('hop'); this.enter('following'); }
      if (this.state === 'waiting') { this.stay(); s.still = min(s.still, 1); if (far < NEAR) this.join(); else if ((this.again -= dt) < 0) this.bleat(); }
      if (this.state === 'following') {
        this.go(pet.x, pet.y, this.dash > 0 ? DASH : PACE);
        if (hypot(s.x - this.home.x, s.y - this.home.y) < HOME) { s.play('hop'); this.enter('arriving'); } else if (far > LOSES && this.dash <= 0) { this.enter('waiting'); this.bleat(); } // not while it comes running to a call
      }
      if (this.state === 'arriving' && this.go(this.bed.x, this.bed.y, PACE) && !s.action) { s.play('baa'); this.cheer = 1.6; this.enter('home'); }
      if (this.state === 'asleep' || this.state === 'home') this.stay();
      s.update(dt);
    }
    guide(cam, w, h) {
      const to = this.call > 0 ? this.sheep : this.state === 'following' ? this.home : null; if (!to) return null;
      const x = to.x - cam.x, y = to.y - cam.y - 40, X = min(w - 70, max(70, x)), Y = min(h - 220, max(110, y));
      return X === x && Y === y ? null : { x: X, y: Y, angle: atan2(y - Y, x - X), text: to === this.home ? 'Oak' : this.state === 'asleep' ? 'baa… zzz' : 'Baa!' };
    }
  }
  if (typeof module !== 'undefined') module.exports = Quest; else g.Quest = Quest;
})(typeof window !== 'undefined' ? window : globalThis);
