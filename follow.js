/* Turns pointer input into an animal that chases it. The animal may bring its own way of moving (steer) and of bending into turns (lean). No DOM. Positions in CSS px, times in seconds.
   move(x, y, t)  play(clip)  loading = true|false  update(dt) -> { pose, x, y } */
(function (g) {
  'use strict';
  const { wrap, smooth, mixPose } = (g.sticker || require('./sticker.js'))(0);
  const { hypot, atan2, min, max, abs, PI } = Math;
  const REST_AT = { sit: 1.2, lie: 5, sleep: 7 }; // seconds without movement
  const FADE = 0.16;

  class Follow {
    constructor(pet, x, y, scale) {
      Object.assign(this, { pet, x, y, scale, px: x + pet.reach * scale * 0.7, py: y + 14, yaw: PI / 4, speed: 0, still: 0, phase: 0, state: 'idle', t: 0, action: null, loading: false, strokes: [], stroke: [0, 0], from: null, fade: 0, pose: pet.REST, cam: { x: 0, y: 0 } }); // x, y: in the world; px, py: on the screen; cam: the world under the screen's corner
    }
    move(x, y, t) {
      const dx = x - this.px, dy = y - this.py; this.px = x; this.py = y;
      if (hypot(dx, dy) < 1) return;
      if (this.state === 'sleep' && !this.action) this.play('wake');
      this.still = 0;
      // shaking: quick strokes back and forth
      const [sx, sy] = this.stroke;
      if (dx * sx + dy * sy >= 0) { this.stroke = [sx + dx, sy + dy]; return; }
      const len = hypot(sx, sy); this.stroke = [dx, dy];
      if (len < 12) return;
      this.strokes = [...this.strokes.filter((s) => t - s.t < 1), { t, len }];
      if (this.strokes.length < 4 || this.action) return;
      const mid = this.strokes.map((s) => s.len).sort((a, b) => a - b)[(this.strokes.length - 1) >> 1]; // the middle one: the long way here is no shake
      this.play(this.pet.on[mid > 130 ? 'hard' : 'soft']);
    }
    play(name) { this.action = name; this.strokes = []; this.still = 0; this.enter(name); }
    enter(name) { this.state = name; this.t = 0; this.from = { ...this.pose, yaw: wrap(this.pose.yaw), roll: wrap(this.pose.roll) }; this.fade = 0; }
    get aimY() { if (this.via) return this.via[1]; const a = this.area; return a ? max(a.top, min(max(a.top, a.bottom), this.py)) + this.cam.y : this.py + this.cam.y; } // the pointer may leave the ground it can walk on
    get aimX() { return this.via ? this.via[0] : this.px + this.cam.x; } // via: a place to pass first, on the way round something
    get resting() { return this.still > REST_AT.sit; }
    steer(dt) { // -> speed along the way it goes (units/s), and radians turned
      if (this.pet.steer) return this.pet.steer(this, dt);
      if (this.action || this.resting) return { v: 0, turn: 0 };
      const k = this.scale, SE = this.pet.SE, dx = (this.aimX - this.x) / k, dz = (this.aimY - this.y) / k / SE, d = hypot(dx, dz) || 1;
      let turn = 0, v = 0;
      if (d > 16) { turn = wrap(atan2(dx, dz) - this.yaw) * (1 - Math.exp(-11 * dt)); this.yaw = wrap(this.yaw + turn); }
      const gap = d - this.pet.reach;
      if (abs(gap) > 2) v = gap > 0 ? min(gap * 9, 4500) : max(gap * 5, -130);
      this.x += dx / d * v * dt * k; this.y += dz / d * v * dt * k * SE;
      return { v, turn };
    }
    update(dt) {
      dt = min(dt, 0.05);
      const { clips } = this.pet, { v, turn } = this.steer(dt);
      this.speed += (abs(v) - this.speed) * (1 - Math.exp(-18 * dt));
      this.still += dt; this.t += dt;

      if (this.action && this.t >= clips[this.action].dur) this.action = null;
      if (!this.action) {
        const s = this.speed, spin = abs(turn) / dt, running = this.state === 'run';
        const next = this.loading ? 'loading' : s > (running ? 170 : 240) ? 'run' : s > 14 || spin > 1 ? 'walk'
          : this.still > REST_AT.sleep ? 'sleep' : this.still > REST_AT.lie ? 'lie' : this.still > REST_AT.sit ? 'sit' : 'idle';
        if (next !== this.state) this.enter(next);
      }
      const c = clips[this.state];
      let u = c.loop ? (this.t / c.dur) % 1 : min(1, this.t / c.dur);
      if (c.from) u = c.from + (1 - c.from) * u;
      if (c.travel) { // steps follow the distance covered, up to a pace that can still be read
        const way = v < 0 ? -1 : 1, rate = min((this.speed + (abs(turn) / dt) * 14) / c.travel, 4.2);
        this.phase = (this.phase + way * rate * dt + 1) % 1; u = this.phase;
      }
      let p = c.pose(u);
      if (this.from) { this.fade += dt / FADE; if (this.fade >= 1) this.from = null; else p = mixPose(this.from, p, smooth(this.fade)); }
      this.pose = p;
      if (this.pet.lean) p = this.pet.lean(this, p);
      return { pose: { ...p, yaw: p.yaw + this.yaw }, x: this.x, y: this.y };
    }
  }
  if (typeof module !== 'undefined') module.exports = Follow; else g.Follow = Follow;
})(typeof window !== 'undefined' ? window : globalThis);
