/* The wind has carried six things off before the feast of lanterns. Sniff them out, get at each in its own way, and carry them home to the porch, one at a time. Only the rules; scene.js draws them.
   Places are in the world, in CSS px, times in seconds. new Fetch(marks): the landmarks round the start. update, says, guide, count, night: as in quest.js */
(function (g) {
  'use strict';
  const Quest = g.Quest || require('./quest.js');
  const { hypot, min, max, sin, cos, atan2, exp, PI } = Math;
  const NEAR = 420, REACH = 48, DIG = 105, DIGS = 6, PORCH = 130; // px: the hint shows; it takes a thing up; it digs or rolls there; strokes to dig a thing out; it is home
  const CROW = { after: 4, waits: 5, far: 900 }; // seconds till it comes, and till it snatches; it stays away from the house
  const NIGHT = 60;
  const LAG = { pawLeft: 0.2, pawRight: 0.2, pawBoth: 0.5, bark: 0.2, roll: 0.6, dizzy: 0.3 };
  const THINGS = {
    sandal: { in: 'vegetables', slot: -142, hint: 'Which mound smells of home? Dig: click, right-click, click...' },
    fan: { in: 'bamboo', slot: -98, hint: 'Something hangs in the bamboo. Hold to reach up and shake it' },
    chime: { in: 'torii', slot: 18, hint: 'It is lost in the grass. Double-click to bark, and listen' },
    ball: { in: 'pond', slot: 62, hint: 'It drifts on the water. Click to splash: that pushes it away from you' },
    scarf: { in: 'maple', slot: 106, hint: 'It lies under the leaves. Scroll to roll in a pile' },
    lantern: { in: 'flowers', slot: 150, hint: 'The flowers drown the scent. Dig where the butterflies gather' },
  };

  class Fetch {
    constructor(marks) {
      const house = marks.filter((m) => m.kind === 'house').sort((a, b) => hypot(a.x - 1900, a.y - 410) - hypot(b.x - 1900, b.y - 410))[0], far = (m) => hypot(m.x - house.x, m.y - house.y), place = (kind) => marks.filter((m) => m.kind === kind).sort((a, b) => far(a) - far(b))[0];
      Object.assign(this, { house, porch: { x: house.x, y: house.y + 62 }, since: 0, was: null, wasT: 0, due: [], held: null, heat: 0, wag: 0, turn: 0, crow: null, ting: 0, other: 0, empty: 0, bursts: [], clock: 0, sniff: 0 });
      this.things = Object.entries(THINGS).map(([name, o]) => ({ name, ...o, mark: place(o.in), state: 'hidden', x: 0, y: 0, z: 0, wait: 0, vx: 0, vy: 0, crow: name === 'sandal' })); const [sandal, fan, chime, ball, scarf, lantern] = this.things, put = (q, x, y) => { q.x = x; q.y = y; };
      const V = sandal.mark, M = scarf.mark, L = lantern.mark; this.stalks = fan.mark.things.filter((s) => s.h > 250); this.stalk = [...this.stalks].sort((a, b) => b.y - a.y)[2];
      this.spots = [...[[-150, -4], [60, -4], [-150, 98], [60, 98]].map(([x, y], i) => ({ x: V.x + x, y: V.y + y, mound: true, item: i === 3 ? sandal : null })), { x: L.x + 130, y: L.y + 46, item: lantern }].map((s) => ({ ...s, dug: 0, paw: '' }));
      this.piles = [[-95, 125, null], [95, 118, null], [235, 66, scarf]].map(([x, y, item]) => ({ x: M.x + x, y: M.y + y, item, gone: 0 }));
      for (const s of [...this.spots, ...this.piles]) if (s.item) put(s.item, s.x, s.y); put(fan, this.stalk.x + 10, this.stalk.y + 1); fan.z = 158; put(chime, chime.mark.x - 235, chime.mark.y + 96); put(ball, ball.mark.x, ball.mark.y);
    }
    get count() { return this.things.filter((q) => q.state === 'home').length; }
    get total() { return this.things.length; }
    get names() { return this.things.filter((q) => q.state === 'home').map((q) => q.name); }
    get night() { return this.count < this.total ? 0 : max(0, min(1, (this.since - 2) / 6, (NIGHT - this.since) / 6)); }
    get says() {
      const n = this.total, left = n - this.count; if (!left) return this.since < 16 ? 'Every lantern is lit, and the door is open. Good dog!' : '';
      const q = this.next, near = q && q.far < NEAR; let text;
      if (this.crow && this.crow.state !== 'go') text = this.crow.state === 'steal' ? 'It has snatched it! It will not get far' : 'A crow is after it! Double-click to bark';
      else if (this.held) text = `Carry the ${this.held.name} home to the porch`;
      else if (this.other > 0) text = 'Now the other paw: click and right-click in turn';
      else if (this.empty > 0) text = 'Nothing here. The tail knows better';
      else if (near) text = q.state === 'loose' ? `There is the ${q.name}. Go and take it` : q.hint;
      else text = this.sniff > 0.3 ? 'Follow the scent. The closer, the faster the tail' : `${left} thing${left > 1 ? 's' : ''} blew away. Keep still to sniff`;
      return `${text} · ${n - left}/${n}`;
    }
    restore(names) { for (const q of this.things) if (names.includes(q.name)) { this.bring(q); for (const s of this.spots) if (s.item === q) s.dug = DIGS; for (const s of this.piles) if (s.item === q) s.gone = 1; } }
    bring(q) { Object.assign(q, { state: 'home', x: this.house.x + q.slot, y: this.house.y + 8, z: 0 }); this.since = 0; }
    lit(x, y) { return hypot(x - this.house.x, y - this.house.y) < (this.count === this.total ? 1e9 : 320 + this.count * 620); } // the light spreads from the house
    loose(q, x, y, wait = 0.6) { if (this.held === q) this.held = null; Object.assign(q, { state: 'loose', x, y, wait }); }
    did(act, pet) {
      const close = (list, R) => list.map((s) => [hypot(s.x - pet.x, (s.y - pet.y) * 1.3), s]).filter(([d]) => d < R).sort((a, b) => a[0] - b[0])[0]?.[1], item = (name) => this.things.find((q) => q.name === name);
      if (act === 'pawLeft' || act === 'pawRight') {
        const s = close(this.spots.filter((o) => o.dug < DIGS), DIG), ball = item('ball'), d = hypot(ball.x - pet.x, ball.y - pet.y) || 1;
        if (ball.state === 'hidden' && d < 200) { ball.vx += (ball.x - pet.x) / d * 150; ball.vy += (ball.y - pet.y) / d * 110; this.bursts.push({ kind: 'splash', x: (pet.x + ball.x) / 2, y: (pet.y + ball.y) / 2 }); }
        if (!s) return; if (s.paw === act) { this.other = 2.5; return; } this.other = 0; s.paw = act; s.dug++; this.bursts.push({ kind: 'soil', x: s.x, y: s.y });
        if (s.dug === DIGS) { if (s.item) this.loose(s.item, s.x, s.y + 10); else this.empty = 3; }
      }
      if (act === 'pawBoth') { const s = close(this.stalks, 95), fan = item('fan'); if (s) { s.shake = 1; this.bursts.push({ kind: 'leaf', x: s.x, y: s.y, up: 150 }); if (s === this.stalk && fan.state === 'hidden') this.loose(fan, fan.x, fan.y + 12, 1); } }
      if (act === 'roll') { const s = close(this.piles.filter((o) => !o.gone), DIG); if (s) { s.gone = 0.01; for (let i = 0; i < 4; i++) this.bursts.push({ kind: 'leaf', x: s.x, y: s.y, up: 12 }); if (s.item) this.loose(s.item, s.x, s.y, 0.8); else this.empty = 3; } }
      if (act === 'bark') { const c = item('chime'); if (c.state === 'hidden' && c.far < 700) { this.ting = 1.6; c.heard = true; } if (this.crow && this.crow.state !== 'steal') this.crow.state = 'go'; }
      if ((act === 'bark' || act === 'dizzy') && this.held) this.loose(this.held, pet.x + sin(pet.yaw) * 34, pet.y + cos(pet.yaw) * 16, 1); // an open mouth holds nothing
    }
    fly(dt, pet) { // the crow. z: its height
      const c = this.crow, q = this.held, to = (x, y, z, v) => { const d = hypot(x - c.x, y - c.y), k = min(1, v * dt / (d || 1)); if (d > 4) c.way = x < c.x ? -1 : 1; c.x += (x - c.x) * k; c.y += (y - c.y) * k; c.z += (z - c.z) * (1 - exp(-3 * dt)); return d < 12; };
      if (!c) { if (q && !q.crow && (q.time += dt) > CROW.after && hypot(pet.x - this.house.x, pet.y - this.house.y) > CROW.far) { q.crow = true; this.crow = { x: pet.x - 520, y: pet.y - 60, z: 260, way: 1, state: 'come', t: 0 }; } return; }
      c.t += dt;
      if (c.state === 'come') { to(pet.x + 70 * sin(c.t * 1.7), pet.y + 6, 105 + 14 * sin(c.t * 4), 780); if (!q) c.state = 'go'; else if (c.t > CROW.waits) { c.state = 'steal'; c.loot = q; this.held = null; q.state = 'beak'; const a = atan2(pet.y - this.house.y, pet.x - this.house.x); c.at = [pet.x + cos(a) * 300, max(200, pet.y + sin(a) * 200)]; } }
      if (c.state === 'steal') { const there = to(...c.at, 90, 420); Object.assign(c.loot, { x: c.x, y: c.y, z: c.z - 14 }); if (there) { this.loose(c.loot, c.x, c.y, 0.3); c.state = 'go'; } }
      if (c.state === 'go') { to(c.x + c.way * 400, c.y - 200, 420, 620); c.left = (c.left || 0) + dt; if (c.left > 2.5) this.crow = null; }
    }
    update(dt, pet) {
      this.since += dt; this.clock += dt; this.ting -= dt; this.other -= dt; this.empty -= dt; for (const s of this.stalks) s.shake = max(0, (s.shake || 0) - dt); for (const s of this.piles) if (s.gone) s.gone = min(1, s.gone + dt * 2.5);
      for (const q of this.things) q.far = hypot(q.x - pet.x, q.y - pet.y);
      const act = pet.action; if (act && (act !== this.was || pet.t < this.wasT) && LAG[act]) this.due.push({ act, in: LAG[act] }); this.was = act; this.wasT = pet.t;
      for (const d of this.due) d.in -= dt; const now = this.due.filter((d) => d.in <= 0); this.due = this.due.filter((d) => d.in > 0); for (const d of now) this.did(d.act, pet);

      const ball = this.things[3]; if (ball.state === 'hidden') { ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.vx *= exp(-1.1 * dt); ball.vy *= exp(-1.1 * dt); if (!ball.mark.water(ball.x, ball.y)) this.loose(ball, ball.x + ball.vx * 0.12, ball.y + ball.vy * 0.12, 0.3); }
      for (const q of this.things) if (q.state === 'loose') { q.z = max(0, q.z - 260 * dt); if ((q.wait -= dt) <= 0 && !this.held && !act && q.z < 4 && q.far < REACH) { q.state = 'held'; q.time = 0; this.held = q; } }
      const c = this.things[2]; if (c.state === 'hidden' && c.heard && c.far < REACH) this.loose(c, c.x, c.y, 0);
      if (this.held) { const q = this.held; q.x = pet.x; q.y = pet.y; if (hypot(pet.x - this.porch.x, (pet.y - this.porch.y) * 1.4) < PORCH) { this.held = null; this.bring(q); if (this.crow) this.crow.state = 'go'; } }
      this.fly(dt, pet);

      // the scent: how strong, and the way it points
      this.next = this.things.filter((q) => ['hidden', 'loose'].includes(q.state)).sort((a, b) => a.far - b.far)[0]; const q = this.next, lost = q && q.name === 'lantern' && q.state === 'hidden' && q.far < 520; // among the flowers it is of no use
      this.heat = this.held ? 0.5 : !q ? 0.4 : lost ? 0.45 + 0.4 * sin(this.clock * 0.9) : q.far < 100 ? 1 : 0.8 * max(0, 1 - q.far / 1500) ** 1.5;
      this.turn += (1 + (this.heat === 1 ? 4.5 : 2.6 * this.heat)) * 2 * PI * dt; this.wag = (this.heat === 1 ? 0.95 : 0.1 + 0.5 * this.heat) * sin(this.turn);
      const to = this.held ? this.porch : q; this.sniff += ((pet.still > 0.7 && to && !act && (this.held || q.far > 100) ? 1 : 0) - this.sniff) * (1 - exp(-4 * dt)); this.reach = to ? hypot(to.x - pet.x, to.y - pet.y) : 0; if (to) this.scent = lost ? this.clock * 1.4 : atan2(to.y - pet.y, to.x - pet.x);
    }
    guide(cam, w, h) {
      if (this.ting > 0) { const c = this.things[2]; return Quest.rim(c, cam, w, h, 'ting!') || { x: c.x - cam.x, y: c.y - cam.y - 40, angle: null, text: 'ting!' }; }
      return this.held ? Quest.rim(this.porch, cam, w, h, 'Home') : null;
    }
  }
  if (typeof module !== 'undefined') module.exports = Fetch; else g.Fetch = Fetch;
})(typeof window !== 'undefined' ? window : globalThis);
