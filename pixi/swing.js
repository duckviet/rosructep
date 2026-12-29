/* How a gibbon gets about: it hangs by one hand, swings, lets go and catches the next vine, always towards the pointer. Only the rules; jungle.js draws them.
   Places are in the world, in CSS px, times in seconds; y grows downwards and the ground is y = 0.
   grove() -> { trunks, vines, places, rope }: the same forest every time, and where in it the places of song.js are
   new Swing(vines, x, y, guest): takes hold of what is nearest; a guest leaves moving the vines to the other. block(x, y): where it may not go; lock: a hold it stays on; power: how far it swings there; other: a second one, whose vine is taken
    update(dt, tx, ty); then x, y: the middle of its body, tilt, hands: [[x, y], [x, y]], hand: the one that holds, vx, vy, flying, caught: a vine just taken */
(function (g) {
  'use strict';
  const { sin, cos, hypot, abs, min, max, sign, exp, atan2, PI } = Math, clamp = (v, a, b) => min(b, max(a, v));
  const ARM = 84, REACH = 300, LEAP = 560; // body to hand; how far it goes in one swing, and at most, where nothing nearer helps
  const EDGE = 2800, TOP = -2400, SPANS = 12;

  // a vine between two trunks, or one that hangs free (x1 is null, y1 its end). It gives where it is held: bend, at `held` of its length
  class Vine {
    constructor(x0, y0, x1, y1, sag = 0) { Object.assign(this, { x0, y0, x1, y1, sag, loose: x1 === null, held: 0.5, bend: [0, 0], v: [0, 0], load: null }); }
    at(s) {
      const u = this.held, k = this.loose ? min(1, s / u) : min(s / u, (1 - s) / (1 - u)), x = this.loose ? this.x0 + 9 * sin(s * 5 + this.x0) * s : this.x0 + (this.x1 - this.x0) * s;
      return [x + this.bend[0] * k, this.y0 + (this.y1 - this.y0) * s + this.sag * 4 * s * (1 - s) + this.bend[1] * k];
    }
    grab(s) { const [x, y] = this.at(s); this.held = s; const [a, b] = this.at(s); this.bend[0] += x - a; this.bend[1] += y - b; } // the hold does not jump under the hand
    update(dt) { for (const i of [0, 1]) { this.v[i] += (((this.load ? this.load[i] : 0) - this.bend[i]) * 170 - this.v[i] * 9) * dt; this.bend[i] += this.v[i] * dt; } }
    get still() { return !this.load && hypot(...this.bend) + hypot(...this.v) < 0.05; }
  }

  function grove() {
    let n = 7; const r = () => { n = (n * 16807) % 2147483647; return n / 2147483647; }, trunks = [], vines = [];
    for (let i = 0; i <= SPANS; i++) trunks.push({ x: -EDGE + i * 2 * EDGE / SPANS + (r() - 0.5) * 110, k: 0.95 + r() * 0.5, flip: r() < 0.5 });
    for (let i = 0; i < SPANS; i++) for (let y = -190 - (i % 2) * 90; y > TOP; y -= 190 + r() * 70) {
      const v = new Vine(trunks[i].x + 42 * trunks[i].k, y + (r() - 0.5) * 120, trunks[i + 1].x - 42 * trunks[i + 1].k, y + (r() - 0.5) * 120, 55 + r() * 60); vines.push(v);
      if (r() < 0.75) { const s = 0.25 + r() * 0.5, [x, y0] = v.at(s), len = 90 + r() * 90; const h = new Vine(x, y0, null, min(-80, y0 + len)); h.from = [v, s]; vines.push(h); }
    }
    const mid = (i) => (trunks[i].x + trunks[i + 1].x) / 2, across = (i, y) => new Vine(trunks[i].x + 42 * trunks[i].k, y, trunks[i + 1].x - 42 * trunks[i + 1].k, y + 20, 80);
    trunks[6].high = trunks[7].high = true; vines.push(across(6, TOP - 60), across(6, TOP - 230)); // the two tallest, for the end
    const rope = new Vine(mid(0) + 120, -800, null, -500), level = vines.filter((v) => !v.loose && v.x0 > trunks[11].x && v.x0 < trunks[12].x).map((v) => v.at(0.5)).sort((a, b) => abs(a[1] + 1150) - abs(b[1] + 1150))[0]; vines.push(rope);
    const places = { frog: { x: mid(5), y: -330 }, cicada: { x: trunks[8].x, y: -1240 }, bamboo: { x: mid(3), y: -200 }, hornbill: { x: mid(2), y: -1700 }, elephant: { x: mid(9), y: -100 }, falls: { x: mid(11), y: level[1] + 70 }, bell: { x: mid(0), y: -560 }, summit: { x: mid(6), y: TOP - 70 } };
    return { trunks, vines, places, rope };
  }

  class Swing {
    constructor(vines, x, y, guest = false) {
      this.vines = vines; this.holds = vines.flatMap((v) => { const n = Math.ceil((v.loose ? v.y1 - v.y0 : hypot(v.x1 - v.x0, v.y1 - v.y0)) / 34); return Array.from({ length: n - 1 }, (_, i) => { const s = (i + 1) / n; return { v, s, at: v.at(s) }; }); });
      Object.assign(this, { th: 0.3, om: 0, hand: 0, fly: null, vx: 0, vy: 0, tilt: 0, face: 1, reach: 0, caught: null, guest, going: false, power: 0.3, mixed: 0, feet: [[13, 37], [-9, 42]] });
      this.hold = this.holds.reduce((a, b) => (hypot(a.at[0] - x, a.at[1] + ARM - y) < hypot(b.at[0] - x, b.at[1] + ARM - y) ? a : b)); this.hold.v.grab(this.hold.s); this.place(); this.hands = [this.pin.slice(), [this.x + 20, this.y + 20]];
    }
    get pin() { return this.hold.v.at(this.hold.s); }
    get flying() { return !!this.fly; }
    hangFrom(v, s) { return this.holds.filter((h) => h.v === v).reduce((a, b) => (abs(a.s - s) < abs(b.s - s) ? a : b)); }
    place() { const [x, y] = this.pin; this.x = x + ARM * sin(this.th); this.y = y + ARM * cos(this.th); }
    next(gx, gy) { // the hold that brings the hand nearest to where it should be, by a swing of a good length
      const [ax, ay] = this.hold.at /* unbent, or two vines that give under it would each seem the better one, for ever */, d0 = hypot(gx - ax, gy - ay), stride = clamp(d0 * 0.45, 60, 270), out = this.block?.(ax, ay); if (d0 < 30 && !out) return null;
      for (const far of [REACH, LEAP]) {
        let best = null, least = Infinity;
        for (const h of this.holds) { const [x, y] = h.at, d = hypot(x - ax, y - ay), left = hypot(gx - x, gy - y); if (d < 24 || d > far || (left > d0 - 16 && !out) || this.block?.(x, y) || h.v === this.other?.hold.v) continue; const cost = left + 0.5 * abs(d - stride); if (cost < least) { least = cost; best = h; } }
        if (best) return best;
      } return null;
    }
    update(dt, tx, ty) {
      if (!this.guest) for (const v of this.vines) if (!v.still) v.update(dt);
      if (!this.guest) for (const v of this.vines) if (v.from) { const [x, y] = v.from[0].at(v.from[1]); v.y1 += y - v.y0; v.x0 = x; v.y0 = y; } // what hangs from a vine goes with it
      const x0 = this.x, y0 = this.y, gx = tx, gy = ty - ARM * 0.8; this.caught = null;
      if (this.fly) {
        const f = this.fly; f.u = min(1, f.u + dt / f.T); const u = f.u, a = f.to.v.at(f.to.s), p1 = [a[0] + ARM * sin(f.th), a[1] + ARM * cos(f.th)], u2 = u * u, u3 = u2 * u;
        const go = (i) => (2 * u3 - 3 * u2 + 1) * f.p[i] + (u3 - 2 * u2 + u) * f.T * f.v0[i] + (3 * u2 - 2 * u3) * p1[i] + (u3 - u2) * f.T * f.v1[i]; this.x = go(0); this.y = go(1);
        if (u >= 1) { this.hold = f.to; this.hand ^= 1; this.th = f.th; this.om = f.om; this.fly = null; this.hold.v.grab(this.hold.s); this.hold.v.v[1] += 170; this.hold.v.v[0] += f.v1[0] * 0.1; this.caught = this.hold.v; this.place(); }
      } else {
        const to = this.lock ? (this.hold === this.lock ? null : this.lock) : this.next(gx, gy), lean = this.lock ? clamp((tx - this.pin[0]) / 170, -1, 1) * this.power : clamp((tx - this.pin[0]) / 260, -0.3, 0.3); let left = null; this.going = !!to;
        if (to) {
          const [ax, ay] = this.pin, dx = to.at[0] - ax, dir = sign(dx) || 1, pace = clamp(hypot(gx - ax, gy - ay) * 2.2, 400, 1150), swing = abs(dx) > 45;
          if (swing) this.om += (dir * max(5.5, pace / ARM) - this.om) * (1 - exp(-16 * dt));
          if (!swing || this.th * dir > 0.55) left = { to, dir, pace, swing };
        } else this.om += (-20 * sin(this.th - lean) - 2.2 * this.om) * dt; // at rest it hangs, leaning to the pointer
        this.th = clamp(this.th + this.om * dt, -1.5, 1.5); this.place();
        this.hold.v.load = this.hold.v.loose ? [26 * sin(this.th), 3] : [14 * sin(this.th), 15 + min(12, abs(this.om))];
        if (left) { // lets go
          const { to: h, dir, pace, swing } = left, th = swing ? -0.6 * dir : 0, w = [cos(this.th) * this.om * ARM, -sin(this.th) * this.om * ARM], p1 = [h.at[0] + ARM * sin(th), h.at[1] + ARM * cos(th)], T = max(0.15, hypot(p1[0] - this.x, p1[1] - this.y) / pace), om = swing ? dir * pace / ARM : 0;
          this.fly = { u: 0, T, to: h, p: [this.x, this.y], v0: w, v1: [cos(th) * om * ARM, -sin(th) * om * ARM], th, om, from: this.pin }; this.hold.v.load = null;
        }
      }
      this.vx = (this.x - x0) / dt; this.vy = (this.y - y0) / dt; if (abs(this.vx) > 60) this.face = sign(this.vx); else if (!this.fly && abs(tx - this.x) > 40) this.face = sign(tx - this.x);
      // the hands: one holds, or the old one still trails while the other goes out to the next vine
      const ease = (h, x, y, rate) => { const k = 1 - exp(-rate * dt); h[0] += this.x - x0 + (x - (h[0] + this.x - x0)) * k; h[1] += this.y - y0 + (y - (h[1] + this.y - y0)) * k; }, held = this.hands[this.hand], free = this.hands[this.hand ^ 1], f = this.fly;
      if (f) { const a = f.to.v.at(f.to.s), k = min(1, f.u * 1.5) ** 2; free[0] += this.x - x0; free[1] += this.y - y0; free[0] += (a[0] - free[0]) * k; free[1] += (a[1] - free[1]) * k; if (hypot(f.from[0] - this.x, f.from[1] - this.y) < ARM * 1.08) [held[0], held[1]] = f.from; else ease(held, this.x - this.face * 34, this.y + 14, 12); }
      else { [held[0], held[1]] = this.pin; const dx = tx - this.x, dy = ty - this.y, d = hypot(dx, dy) || 1, near = d < 190 ? 1 : 0; ease(free, this.x + (near ? dx / d * min(d, 72) : this.face * 44), this.y + (near ? dy / d * min(d, 72) : 30), 10); }
      const back = clamp(-this.vx * 0.022, -20, 20), up = clamp(-this.vy * 0.012, -10, 8), soft = 1 - exp(-12 * dt); this.feet.forEach((o, i) => { o[0] += ((i ? -9 : 13) * this.face + back - o[0]) * soft; o[1] += ((i ? 42 : 36) + up - abs(back) * 0.25 - o[1]) * soft; }); // they lag behind
      const lean = f ? atan2(this.x - (f.to.v.at(f.to.s)[0]), 90) * 0.5 : this.face * 0.3 - this.th; this.tilt += ((f ? clamp(lean, -0.6, 0.6) : lean) - this.tilt) * (1 - exp(-14 * dt));
    }
  }
  const api = { grove, Vine, Swing, ARM, EDGE, TOP }; if (typeof module !== 'undefined') module.exports = api; else g.Jungle = api;
})(typeof window !== 'undefined' ? window : globalThis);
