/* The three lands of the PixiJS version: the meadow of ../scene.js, a garden along a fence, and a stream that winds on for ever.
   A land makes its ground in square chunks and says what stands there; pixi/scene.js shows it. Everything follows from the position alone. */
const landsCode = function () {
  'use strict';
  const S = Scene.parts, { CHUNK, DARK, PINK, TREE, sprite, glow, oval, shape, clump, random, noise, nap, pick, foliage, limb, stone, flower, film, cherry, kennel, lantern, bush, seedOf } = S;
  const { sin, cos, PI, min, max, hypot, abs, floor, round, sqrt } = Math, TAU = PI * 2, clamp = (v, a = 0, b = 1) => min(b, max(a, v));
  const once = {}, keep = (k, f) => (once[k] ||= f()), art = (kind) => keep('flower' + kind, () => flower(kind).cv);
  // Late light from the upper left: the ground is deep in colour, so that whatever stands on it shines; shadows fall long to the right.
  const EVE = ['#23431d', '#2d5424', '#3a672c', '#4a7c36', '#619344', '#8cb557'], LEAF = ['#1f3f22', '#2c5529', '#3e6d32', '#56883e', '#7aa84d', '#b0cc6b'], GROUND = '#3f6f2f', FLAG = ['#6f7568', '#959a88', '#b4b6a0'], rock = (c, r, x, y, s) => { glow(c, x + 9 * s, y + 9 * s, 46 * s, 18 * s, '6,40,48', 0.6); stone(c, r, x, y, 29 * s, 16 * s, 0.7, ['#4f5f56', '#75837a', '#98a598']); };
  const shade = (c, x, y, rx, ry, a = 0.5) => glow(c, x, y, rx, ry, '8,26,12', a), long = (c, x, y, w, l, a = 0.5) => { shade(c, x + l * 0.45, y + 3, l * 0.62, max(9, w * 0.3), a); shade(c, x, y + 1, w * 0.7, max(7, w * 0.2), a); };
  const RED = ['#7d2a1c', '#a83a22', '#c9512b', '#dd7235', '#eb9645', '#f6bd62'];
  const f1 = (v) => (Number.isInteger(v) ? v + '.0' : String(v));

  // ---- pictures
  const tree = (kind) => keep('tree' + kind, () => (kind === 'maple' ? cherry(RED) : cherry()));
  const torii = () => keep('torii', () => sprite(300, 250, (c) => {
    const post = (x) => { shape(c, `M${x - 11} 236L${x - 8} 62H${x + 8}L${x + 11} 236Z`, '#c8402b'); shape(c, `M${x - 11} 236L${x - 8} 62H${x - 3}L${x - 5} 236Z`, '#e2634a'); shape(c, `M${x + 5} 236L${x + 4} 62H${x + 8}L${x + 11} 236Z`, '#9c2c1d'); shape(c, `M${x - 14} 242V214H${x + 14}V242Q${x} 247 ${x - 14} 242Z`, '#33302d'); shape(c, `M${x - 14} 240V214H${x - 7}V243Z`, '#57524c'); };
    post(62); post(238); shape(c, 'M36 92H264V108H36Z', '#c8402b'); shape(c, 'M36 92H264V96H36Z', '#e87a5f'); shape(c, 'M36 105H264V108H36Z', '#962a1b');
    shape(c, 'M20 48Q150 62 280 48L284 62Q150 74 16 62Z', '#c8402b'); shape(c, 'M20 48Q150 62 280 48L281 52Q150 66 19 52Z', '#e87a5f'); shape(c, 'M8 30Q150 52 292 30L286 49Q150 63 14 49Z', '#33302d'); shape(c, 'M8 30Q150 52 292 30L291 35Q150 57 9 35Z', '#5d5852');
    shape(c, 'M134 62H166V104H134Z', '#33302d'); shape(c, 'M138 66H162V100H138Z', '#e9c56a'); c.strokeStyle = '#6b4a1d'; c.lineWidth = 2; c.stroke(new Path2D('M145 74H155M150 71V95M144 84H156'));
    c.strokeStyle = '#e8d9ae'; c.lineWidth = 5; c.stroke(new Path2D('M66 118Q150 142 234 118')); c.strokeStyle = '#c2ab72'; c.lineWidth = 1; for (let x = 72; x < 232; x += 7) { const u = (x - 66) / 168, y = 118 + 48 * u * (1 - u); c.beginPath(); c.moveTo(x, y - 2); c.lineTo(x + 4, y + 3); c.stroke(); }
    for (const x of [108, 150, 192]) { const u = (x - 66) / 168, y = 120 + 48 * u * (1 - u); shape(c, `M${x - 4} ${y}H${x + 4}L${x + 1} ${y + 9} ${x + 6} ${y + 9} ${x + 1} ${y + 21} ${x + 2} ${y + 12} ${x - 4} ${y + 12}Z`, '#fffaf0'); }
  }));
  const house = () => keep('house', () => sprite(420, 270, (c) => {
    const r = random(14); shape(c, 'M44 236H376V252H44Z', '#8b6a4a'); shape(c, 'M44 236H376V241H44Z', '#b08a62'); for (let x = 52; x < 372; x += 40) shape(c, `M${x} 250H${x + 12}V263H${x}Z`, '#5d4633');
    shape(c, 'M62 140H358V237H62Z', '#f1e6cf'); c.fillStyle = 'rgba(70,50,30,.32)'; c.fillRect(62, 140, 296, 20);
    for (const [x, w] of [[74, 62], [142, 62], [216, 62], [284, 62]]) { shape(c, `M${x} 156H${x + w}V237H${x}Z`, '#6e4e34'); shape(c, `M${x + 3} 159H${x + w - 3}V${x === 142 ? 237 : 216}H${x + 3}Z`, x === 142 ? '#3a291d' : '#fff8e2'); if (x !== 142) { c.strokeStyle = '#8f6c49'; c.lineWidth = 1.4; c.beginPath(); for (let i = 1; i < 4; i++) { c.moveTo(x + i * w / 4, 159); c.lineTo(x + i * w / 4, 216); } for (const y of [173, 187, 201]) { c.moveTo(x + 3, y); c.lineTo(x + w - 3, y); } c.stroke(); } else { glow(c, x + 31, 205, 30, 34, '255,205,110', 0.75); shape(c, 'M145 159H201V184H188V181H174V185H160V181H145Z', '#35557a'); oval(c, 173, 171, 6, 6, '#f1e6cf'); } }
    for (const x of [62, 208, 350]) shape(c, `M${x} 140H${x + 8}V237H${x}Z`, '#5d4230');
    const roof = new Path2D('M8 146Q52 128 92 46Q210 34 328 46Q368 128 412 146Q210 164 8 146Z'); c.fillStyle = '#4c5a66'; c.fill(roof); c.save(); c.clip(roof);
    for (let y = 48, j = 0; y < 160; y += 11, j++) for (let x = (j % 2) * 9; x < 420; x += 18) { c.fillStyle = pick(['#495762', '#566571', '#62727f', '#51606c'], r()); c.beginPath(); c.moveTo(x, y - 2); c.lineTo(x + 17, y - 2); c.lineTo(x + 17, y + 6); c.quadraticCurveTo(x + 8.5, y + 13, x, y + 6); c.fill(); }
    const sun = c.createLinearGradient(0, 40, 0, 160); sun.addColorStop(0, 'rgba(255,250,225,.34)'); sun.addColorStop(1, 'rgba(20,26,34,.3)'); c.fillStyle = sun; c.fillRect(0, 0, 420, 170); c.restore();
    shape(c, 'M82 48Q210 28 338 48L334 34Q210 18 86 34Z', '#3b4750'); shape(c, 'M86 34Q210 18 334 34L333 39Q210 24 87 39Z', '#7b8b96'); shape(c, 'M8 146Q210 164 412 146L410 152Q210 171 10 152Z', '#39444d');
    c.strokeStyle = '#4a3a2b'; c.lineWidth = 1.5; c.stroke(new Path2D('M108 154V168M312 154V168')); for (const x of [108, 312]) { oval(c, x, 178, 9, 11, '#d8452f'); oval(c, x - 3, 176, 3, 7, '#f0806a'); c.fillStyle = '#33302d'; c.fillRect(x - 5, 166, 10, 3); c.fillRect(x - 5, 187, 10, 3); }
  }));
  const bamboo = (n) => keep('bamboo' + n, () => sprite(120, 290, (c) => {
    const r = random(50 + n); for (const [x, top, w, lean] of [[44, 34, 4.4, -7], [66, 14, 5, 5], [86, 58, 3.8, 11]]) {
      for (let i = 0; i < 11; i++) { const a = i / 11, b = (i + 1) / 11, X = (u) => x + lean * u * u, Y = (u) => 280 + (top - 280) * u; shape(c, `M${X(a) - w} ${Y(a)}L${X(b) - w} ${Y(b) + 2}H${X(b) + w}L${X(a) + w} ${Y(a)}Z`, '#6f9c4a'); shape(c, `M${X(a) - w} ${Y(a)}L${X(b) - w} ${Y(b) + 2}H${X(b) - w * 0.2}L${X(a) - w * 0.2} ${Y(a)}Z`, '#a0c56d'); oval(c, X(b), Y(b) + 1.5, w + 0.8, 1.7, '#55793a'); }
      for (let i = 0; i < 46; i++) { const u = 0.42 + r() * 0.6, side = r() < 0.5 ? -1 : 1, X = x + lean * u * u + side * r() * 24, Y = 280 + (top - 280) * u + r() * 12; c.fillStyle = pick(['#3f6d34', '#54853f', '#6fa04d', '#8fbb62', '#b0d37d'], 0.25 + u * 0.4 + r() * 0.35); c.save(); c.translate(X, Y); c.rotate(side * (0.5 + r() * 0.8)); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(3.4, 8, 0, 21); c.quadraticCurveTo(-3.4, 8, 0, 0); c.fill(); c.restore(); }
    }
  }));
  const crop = (kind) => keep('crop' + kind, () => sprite(44, 44, (c) => {
    if (kind === 0) { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; oval(c, 22 + cos(a) * 10, 28 + sin(a) * 6, 8.5, 6, i % 2 ? '#5f9a56' : '#77b066', a); } oval(c, 22, 26, 10, 8, '#a4cf83'); oval(c, 20, 24, 6.5, 5, '#c4e39f'); c.strokeStyle = '#7fb468'; c.lineWidth = 1; c.stroke(new Path2D('M14 28Q20 22 29 24M17 32Q23 26 31 30')); }
    if (kind === 1) { oval(c, 22, 33, 5, 3.5, '#ef8634'); for (let i = 0; i < 9; i++) { const a = -0.9 + i * 0.225; c.strokeStyle = i % 2 ? '#4f8a43' : '#73ad58'; c.lineWidth = 2; c.beginPath(); c.moveTo(22, 32); c.quadraticCurveTo(22 + sin(a) * 9, 20, 22 + sin(a) * 19, 32 - cos(a) * 22); c.stroke(); for (let k = 0; k < 3; k++) oval(c, 22 + sin(a) * (9 + k * 5), 32 - cos(a) * (12 + k * 5), 2.6, 1.7, i % 2 ? '#5b994c' : '#86bd67', a); } }
    if (kind === 2) { oval(c, 22, 29, 15, 10.5, '#dc7426'); oval(c, 14, 29, 6, 9.5, '#ee8d37'); oval(c, 22, 29, 6, 10, '#f5a24b'); oval(c, 30, 29, 6, 9.5, '#e67f2c'); shape(c, 'M20 20 21 13 26 12 24 20Z', '#5f7d3c'); oval(c, 33, 19, 6, 4, '#6fa04d', 0.5); }
  }));
  const sunflower = () => keep('sunflower', () => sprite(50, 120, (c) => { limb(c, 26, 112, 24, 34, 2.4, 1.8, 3); shape(c, 'M25 80Q8 70 4 82 14 92 25 84Z', '#5f9a4a'); shape(c, 'M25 66Q42 56 47 68 37 78 25 70Z', '#73ad58'); shape(c, 'M24 112L23 36H26L28 112Z', '#5a8a40'); for (let i = 0; i < 15; i++) { const a = i / 15 * TAU; oval(c, 24 + cos(a) * 13, 26 + sin(a) * 12, 6.5, 3, i % 2 ? '#f3b72c' : '#ffd24f', a); } oval(c, 24, 26, 8.5, 8, '#6b4124'); oval(c, 22, 24, 4.5, 4, '#8a5a34'); }));
  const scarecrow = () => keep('scarecrow', () => sprite(110, 150, (c) => {
    limb(c, 55, 142, 55, 60, 3.5, 3); limb(c, 12, 72, 98, 72, 3, 3); shape(c, 'M36 64H74L80 112Q55 120 30 112Z', '#4d73a0'); shape(c, 'M36 64H52L46 116 30 112Z', '#6b90ba'); shape(c, 'M36 64 12 67V79L36 80ZM74 64 98 67V79L74 80Z', '#4d73a0'); for (const [x, s] of [[12, -1], [98, 1]]) for (let i = 0; i < 6; i++) { c.strokeStyle = i % 2 ? '#e2c069' : '#c9a24a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, 73); c.lineTo(x + s * 11, 66 + i * 3); c.stroke(); }
    shape(c, 'M62 92H74V104H62Z', '#d9694c'); oval(c, 55, 48, 14, 14.5, '#ecd3a0'); oval(c, 50, 47, 1.7, 2, '#3a2a1c'); oval(c, 61, 47, 1.7, 2, '#3a2a1c'); c.strokeStyle = '#3a2a1c'; c.lineWidth = 1.5; c.stroke(new Path2D('M48 54Q55 60 62 54')); oval(c, 55, 37, 26, 6, '#c79a45'); shape(c, 'M41 37Q43 17 55 15 67 17 69 37 55 42 41 37Z', '#dcb562'); shape(c, 'M41 35Q55 41 69 35V31Q55 37 41 31Z', '#b8492f'); }));
  const bridge = () => keep('bridge', () => sprite(170, 560, (c) => { // seen from above, leading away over the water
    const r = random(33); for (let y = 6; y < 552; y += 13) { const b = 7 * sin(PI * y / 560); c.fillStyle = pick(['#b98a5a', '#c79868', '#ab7c4e', '#d0a475'], r()); c.fillRect(30 - b, y, 110 + 2 * b, 12); c.fillStyle = 'rgba(255,240,205,.35)'; c.fillRect(30 - b, y, 110 + 2 * b, 2); c.fillStyle = 'rgba(80,45,20,.3)'; c.fillRect(30 - b, y + 11, 110 + 2 * b, 2); }
    const light = c.createLinearGradient(0, 0, 0, 560); light.addColorStop(0, 'rgba(50,30,20,.25)'); light.addColorStop(0.45, 'rgba(255,245,215,.25)'); light.addColorStop(1, 'rgba(50,30,20,.1)'); c.fillStyle = light; c.fillRect(24, 6, 122, 546);
    for (const s of [0, 1]) { const X = (y) => (s ? 143 + 7 * sin(PI * y / 560) : 27 - 7 * sin(PI * y / 560)); for (const [w, col, dx] of [[12, '#9c2c1d', 1.5], [9, '#d04a33', 0], [3, '#f08a70', -2]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (let y = 10; y <= 548; y += 10) c[y === 10 ? 'moveTo' : 'lineTo'](X(y) + dx, y - 14); c.stroke(); } for (let y = 26; y < 552; y += 58) { shape(c, `M${X(y) - 6} ${y + 6}V${y - 22}H${X(y) + 6}V${y + 6}Z`, '#b23a26'); oval(c, X(y), y - 23, 7.5, 5, '#3b3733'); oval(c, X(y) - 1, y - 25, 4.5, 2.6, '#6e675f'); } }
  }));
  const boat = () => keep('boat', () => sprite(190, 100, (c) => { glow(c, 98, 66, 88, 24, '20,70,78', 0.5); shape(c, 'M8 48Q50 18 128 22 170 28 184 50 168 76 122 80 48 82 8 48Z', '#7a5234'); shape(c, 'M14 46Q54 22 126 26 164 32 176 49 160 66 122 70 52 72 14 46Z', '#4d3322'); shape(c, 'M20 46Q56 27 126 30 158 35 169 49 154 60 122 64 56 66 20 46Z', '#a87b4e'); for (const x of [62, 104, 142]) { shape(c, `M${x} 28H${x + 13}L${x + 11} 66H${x - 2}Z`, '#c79868'); shape(c, `M${x} 28H${x + 4}L${x + 1} 66H${x - 2}Z`, '#dcb588'); } c.strokeStyle = '#8b6238'; c.lineWidth = 4; c.stroke(new Path2D('M36 78 134 34')); shape(c, 'M22 78Q24 90 38 82L42 74Q30 70 22 78Z', '#a87b4e'); }));
  const CRAG = ['#3f4d46', '#4d5c53', '#5d6d61', '#6f7f70', '#84927f'], gate = () => keep('gate', () => sprite(230, 250, (c) => { // rocks and leaves before the falling water
    const r = random(71), block = (x, y, a, b) => stone(c, r, x, y, a, b, 0.6, ['#46544c', '#64746a', '#87957f']);
    for (const [x, y, a, b] of [[60, 34, 17, 11], [172, 30, 19, 12], [104, 40, 12, 8], [52, 92, 15, 13], [181, 112, 16, 15], [48, 160, 17, 15], [184, 176, 17, 14], [44, 218, 26, 17], [78, 230, 17, 10], [188, 220, 27, 18], [154, 232, 15, 9]]) block(x, y, a, b);
    foliage(c, r, [[42, 28, 14], [192, 26, 15], [38, 122, 11], [196, 144, 12], [28, 204, 13], [208, 206, 13]], LEAF, 3.4, 0.9);
  }));
  const lily = (n) => keep('lily' + n, () => sprite(116, 100, (c) => { // n: three leaves, then the same with a lotus
    const a = [0.5, 2.4, 4.3][n % 3], R = 46; c.translate(58, 58); c.scale(1, 0.74); const leaf = (q, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(cos(a) * q * 0.1, sin(a) * q * 0.1); c.arc(0, 0, q, a + 0.2, a + TAU - 0.2); c.closePath(); c.fill(); };
    glow(c, 6, 12, 52, 50, '20,80,90', 0.45); c.translate(0, 3); leaf(R, '#4f8a55'); c.translate(0, -3); leaf(R, '#6ba35f'); leaf(R * 0.93, '#7db36c'); glow(c, -14, -16, 34, 32, '205,232,150', 0.5); c.strokeStyle = 'rgba(196,226,160,.6)'; c.lineWidth = 1.2; c.beginPath(); for (let i = 1; i < 9; i++) { const q = a + i * TAU / 9; c.moveTo(0, 0); c.lineTo(cos(q) * R * 0.78, sin(q) * R * 0.78); } c.stroke();
    if (n > 2) { c.translate(-cos(a) * 11, -sin(a) * 11 - 5); c.scale(1.25, 1.35); for (const [k, L, W, col] of [[8, 13, 5.5, n % 2 ? '#f29db4' : '#f4e3e6'], [7, 9, 4.6, '#f9c4d0'], [5, 5, 3.4, '#fde6ea']]) for (let i = 0; i < k; i++) { const q = i * TAU / k + k; oval(c, cos(q) * L * 0.75, sin(q) * L * 0.75, L * 0.72, W, col, q); } oval(c, 0, 0, 4, 4, '#ffd25e'); }
  }));

  // ---- what the garden and the stream have in common: landmarks on a coarse grid, chunks made when asked for
  function plot({ kinds, near, origin, step, wander, rows, avoid }) {
    const names = Object.keys(kinds).filter((k) => k !== 'home'), marks = new Map(), chunks = new Map();
    const slot = (i, j) => { const r = random(seedOf(i, j, 21)), kind = near[`${i},${j}`] || (i || j ? pick(names, r()) : null); return { kind, x: origin[0] + i * step[0] + (i || j ? (r() - 0.5) * wander[0] : 0), y: origin[1] + j * step[1] + (j ? (r() - 0.5) * wander[1] : 0), r }; }; // what and where, before it is made
    function mark(i, j) {
      const key = `${i},${j}`; if (marks.has(key)) return marks.get(key); let m = null;
      if (j >= rows[0] && j <= rows[1]) { const { r, ...at } = slot(i, j), { kind } = at; if (kind) { m = { ...at, r: 0, clumps: [], blooms: [], things: [], shades: [], walls: [] }; if (avoid) avoid(m); kinds[kind](m, r); } }
      marks.set(key, m); return m;
    }
    function marksIn(x0, y0, x1, y1, pad) { const out = [], [a, b] = [(v) => floor((v - origin[0]) / step[0]), (v) => floor((v - origin[1]) / step[1])]; for (let j = max(rows[0], b(y0 - pad) - 1); j <= min(rows[1], b(y1 + pad) + 2); j++) for (let i = a(x0 - pad) - 1; i <= a(x1 + pad) + 2; i++) { const m = mark(i, j); if (m && m.x > x0 - pad && m.x < x1 + pad && (rows[1] === 0 || (m.y > y0 - pad && m.y < y1 + pad))) out.push(m); } return out; }
    const chunk = (fill) => (cx, cy) => { const key = `${cx},${cy}`; if (chunks.has(key)) return chunks.get(key); const q = { cx, cy, clumps: [], blooms: [], things: [], shades: [] }; fill(q, random(seedOf(cx, cy, 31)), cx * CHUNK, cy * CHUNK); chunks.set(key, q); return q; };
    return { chunks, marksIn, chunk, slot };
  }
  const canvas = (q, base, draw) => { const cv = document.createElement('canvas'), k = min(devicePixelRatio || 1, 1.5), X = q.cx * CHUNK, Y = q.cy * CHUNK, n = CHUNK + 1; cv.width = cv.height = round(n * k); const c = cv.getContext('2d', { alpha: false }); c.setTransform(k, 0, 0, k, 0, 0); c.lineCap = c.lineJoin = 'round'; c.translate(-X, -Y); c.fillStyle = base; c.fillRect(X, Y, n, n); draw(c, X, Y); q.cv = cv; };
  const patches = (c, q, lush, k = 0.24) => { for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const r = random(seedOf(q.cx + i, q.cy + j, 32)); for (let n = 0; n < 17; n++) { const x = (q.cx + i + r()) * CHUNK, y = (q.cy + j + r()) * CHUNK; glow(c, x, y, 90 + r() * 130, 34 + r() * 42, lush(x / 210, y / 105) > 0.5 ? '176,196,84' : '8,34,16', k); } } };
  const lay = (m, x, y, foot, a = 0.55) => m.shades.push([x, y, foot * 1.5, foot * 2 + 34, a]);
  function put(m, pics, x, y, foot, more = {}, r) { // a thing with its shadow, and grass round its foot
    const s = pics.cv ? pics : { ...TREE, parts: pics }; m.things.push({ parts: s.parts || [s.cv], w: s.w, h: s.h, x, y, hideW: s.w * 0.42, hideH: s.h * 0.8, ...more }); lay(m, x, y, foot);
    if (r) for (let i = 0; i < foot / 6; i++) { const u = r() * 2 - 1; m.clumps.push(clump(r, x + u * foot, y + 5 * sqrt(1 - u * u) + r() * 3, 8 + r() * 8, 0.4 + r() * 0.4, 6)); }
  }
  const lamp = (m, x, y, r) => { put(m, keep('lantern', lantern), x, y, 28, { light: [[0, -62, 120]] }, r); (m.lamps ||= []).push([x, y, 130]); }; // light: glows, from the foot, and their size
  const HOME = [[-105, -70, 130], [105, -70, 150]];
  const crownShade = (c, x, y, petals) => { const r = random(floor(x) ^ 77); shade(c, x + 60, y + 6, 215, 62, 0.72); for (let i = 0; i < 26; i++) { const a = r() * TAU, d = sqrt(r()); glow(c, x + 34 + cos(a) * d * 135, y + 2 + sin(a) * d * 34, 8 + r() * 9, 3 + r() * 3, '214,216,110', 0.42); } for (let i = 0; i < 150; i++) { const a = r() * TAU, d = r() ** 0.7; oval(c, x + 24 + cos(a) * d * 190, y + 10 + sin(a) * d * 58, 2.7, 1.6, pick(petals, r()), r() * 3); } };
  const SHED = { cherry: ['#eeabbc', '#f8cbd5', '#fde4e9'], maple: ['#c9512b', '#eb9645', '#dd7235'] };
  const plantTree = (m, kind, x, y, r) => { put(m, tree(kind), x, y, 40, { sway: 0.016, hideW: 130, hideH: 230 }, r); (m.crowns ||= []).push([x, y, SHED[kind]]); };
  const bloom = (r, x, y, kind, k = 1) => ({ x, y, h: (11 + r() * 9) * k, art: art(kind), s: (kind === 'bell' ? 15 : 12) * k * (0.85 + r() * 0.3), tip: 0.5 });
  const family = (r, out, X, Y, kinds, ok) => { const kind = pick(kinds, r()); for (let k = 0; k < 4 + r() * 6; k++) { const x = X + (r() + r() - 1) * 58, y = Y + (r() + r() - 1) * 24; if (ok(x, y)) out.push(bloom(r, x, y, kind)); } };
  const markGround = (c, m, X, Y) => { const near = (x, y, w, h) => x > X - w && x < X + CHUNK + w && y > Y - h && y < Y + CHUNK + h; // most of it lies beside this chunk
    for (const [x, y, petals] of m.crowns || []) if (near(x, y, 290, 80)) crownShade(c, x, y, petals); for (const s of m.shades || []) if (near(s[0], s[1], s[2] + s[3] * 1.1, max(30, s[2] * 0.32))) long(c, ...s); for (const [x, y, R] of m.lamps || []) if (near(x, y, R, R * 0.5)) glow(c, x, y + 6, R, R * 0.42, '255,176,80', 0.34); if (m.ground) m.ground(c); };
  const BUSH = [['#e07f9b', '#f3a9bc'], ['#e6e4d8', '#fffdf6'], ['#7f8fd8', '#aab6ee']], shrub = (n) => keep('bush' + n, () => bush(3 + n * 5, BUSH[n], LEAF));

  // ================================================================ garden: endless to the left, to the right and downwards; the fence is its upper end
  function garden() {
    const lush = noise(random(77)), pathY = (x) => 640 + 70 * sin(x / 520) + 25 * sin(x / 210 + 1), meadow = S.makeWorld(false);
    const kinds = {
      home(m, r) { plantTree(m, 'cherry', 480, 262, r); put(m, keep('kennel', kennel), 160, 338, 54, {}, r); lamp(m, 1160, 425, r); put(m, shrub(0), 1050, 205, 66, { sway: 0.02 }, r); put(m, shrub(1), 60, 520, 66, { sway: 0.02 }, r); },
      cherry(m, r) { m.r = 260; plantTree(m, 'cherry', m.x - 150, m.y - 30, r); plantTree(m, 'cherry', m.x + 170, m.y + 50, r); put(m, shrub(1), m.x + 20, m.y + 105, 66, { sway: 0.02 }, r); },
      maple(m, r) { m.r = 260; plantTree(m, 'maple', m.x + 130, m.y - 40, r); plantTree(m, 'maple', m.x - 180, m.y + 40, r); lamp(m, m.x + 10, m.y + 80, r); },
      pond(m, r) { if (m.y < 500) m.y = 372; meadow.kinds.pond(m, r); m.fish = true; put(m, shrub(0), m.x - 330, m.y - 40, 66, { sway: 0.02 }, r); lamp(m, m.x + 330, m.y + 10, r); },
      torii(m, r) {
        m.r = 210; m.ground = (c) => { const q = random(5); for (let i = -4; i < 6; i++) { const x = m.x + (i % 2 ? 9 : -9), y = m.y + i * 30; shade(c, x + 4, y + 5, 46, 14, 0.4); stone(c, q, x, y, 38 + q() * 6, 12, 0.4, FLAG); } };
        put(m, torii(), m.x, m.y, 20, { hideW: 130, hideH: 200 }); m.shades.length = 0; for (const s of [-1, 1]) { m.shades.push([m.x + s * 88, m.y - 6, 30, 170, 0.5]); lamp(m, m.x + s * 165, m.y + 60, r); }
      },
      house(m, r) { m.r = 270; put(m, house(), m.x, m.y + 30, 175, { hideW: 190, hideH: 220, light: HOME }, r); (m.lamps ||= []).push([m.x, m.y + 50, 300]); put(m, shrub(1), m.x - 245, m.y + 45, 66, { sway: 0.02 }, r); put(m, shrub(0), m.x + 250, m.y + 30, 66, { sway: 0.02 }, r); lamp(m, m.x + 130, m.y + 105, r); },
      vegetables(m, r) {
        m.r = 290; const beds = [[-150, -50], [60, -50], [-150, 50], [60, 50]];
        m.ground = (c) => { const q = random(6); for (const [x, y] of beds) { const X = m.x + x, Y = m.y + y; shade(c, X + 6, Y + 8, 120, 40, 0.5); shape(c, `M${X - 92} ${Y - 30}H${X + 92}V${Y + 34}H${X - 92}Z`, '#8b6238'); shape(c, `M${X - 92} ${Y - 30}H${X + 92}V${Y - 25}H${X - 92}Z`, '#c79868'); shape(c, `M${X - 86} ${Y - 24}H${X + 86}V${Y + 26}H${X - 86}Z`, '#5b4030'); for (let i = 0; i < 170; i++) oval(c, X - 84 + q() * 168, Y - 22 + q() * 46, 1 + q() * 2.4, 0.8 + q() * 1.2, pick(['#4a3325', '#6d4e39', '#7d5b43'], q())); } };
        beds.forEach(([x, y], b) => { for (let j = 0; j < 2; j++) for (let i = 0; i < 5; i++) m.things.push({ parts: [crop([0, 1, 2, 0][b]).cv], w: 44, h: 44, x: m.x + x - 68 + i * 34, y: m.y + y + 2 + j * 22, sway: b === 1 ? 0.05 : 0, hideW: 1, hideH: 1 }); });
        put(m, scarecrow(), m.x - 45, m.y + 8, 10, { sway: 0.012 }); for (let i = 0; i < 6; i++) m.things.push({ parts: [sunflower().cv], w: 50, h: 120, x: m.x + 190 + (i % 3) * 32, y: m.y - 40 + i * 17, sway: 0.03, hideW: 14 });
      },
      bamboo(m, r) { m.r = 270; const list = []; for (let k = 0; k < 300 && list.length < 13; k++) { const a = r() * TAU, d = sqrt(r()), x = m.x + cos(a) * d * 250, y = m.y + sin(a) * d * 105; if (list.every((q) => hypot(q[0] - x, (q[1] - y) * 1.6) > 72)) list.push([x, y]); } for (const [x, y] of list) put(m, bamboo(floor(r() * 3)), x, y, 26, { sway: 0.03, hideW: 40, hideH: 230 }, r); },
      flowers(m, r) { m.r = 60; m.ground = (c) => glow(c, m.x, m.y, 330, 150, '190,200,90', 0.4); const kind = pick([['bell', 'bell', 'daisy'], ['buttercup', 'daisy', 'buttercup']], r()); for (let i = 0; i < 230; i++) { const a = r() * TAU, d = r() ** 0.62, x = m.x + cos(a) * d * 310, y = m.y + sin(a) * d * 125; m.blooms.push(bloom(r, x, y, pick(kind, r()), 1.1)); } },
    };
    const land = plot({ kinds, near: { '0,0': 'home', '1,0': 'house', '-1,0': 'pond', '2,0': 'bamboo', '-2,0': 'torii', '3,0': 'cherry', '-3,0': 'maple', '0,1': 'torii', '1,1': 'vegetables', '-1,1': 'maple', '2,1': 'pond', '-2,1': 'flowers', '0,2': 'cherry' }, origin: [650, 410], step: [1250, 860], wander: [260, 150], rows: [0, 1e6] });
    const chunk = land.chunk((q, r, X, Y) => {
      const around = land.marksIn(X, Y, X + CHUNK, Y + CHUNK, 420), free = (x, y, pad = 0) => y > 172 + pad && abs(y - pathY(x)) > 34 + pad && around.every((m) => hypot((x - m.x) / (m.r || 1), (y - m.y) / ((m.r || 1) * 0.58)) > 1 && m.things.every((s) => hypot(s.x - x, (s.y - y) * 1.6) > pad * 1.6));
      if (Y === 0) for (let x = X; x < X + CHUNK; x += 9 + r() * 13) q.clumps.push(clump(r, x, 133 + r() * 6, 8 + r() * 7, lush(x / 210, 1.3), 5));
      for (let i = 0; i < 80; i++) { const x = X + r() * CHUNK, y = Y + r() * CHUNK, size = 9 + r() * 10; if (lush(x / 95 + 20, y / 55) > 0.5 + r() * 0.14 && free(x, y)) q.clumps.push(clump(r, x, y, size, lush(x / 210, y / 105), 7)); }
      for (let i = 0; i < 6; i++) family(r, q.blooms, X + r() * CHUNK, Y + r() * CHUNK, ['daisy', 'buttercup', 'daisy', 'bell'], free);
      for (let i = 0; i < 2; i++) { const x = X + 60 + r() * (CHUNK - 120), y = Y + r() * CHUNK, k = r(); if (hypot(x - 650, y - 400) < 560 || !free(x, y, 70) || k > 0.6) continue; if (k < 0.12) plantTree(q, k < 0.07 ? 'cherry' : 'maple', x, y, r); else put(q, shrub(floor(r() * 3)), x, y, 66, { sway: 0.02 }, r); }
    });
    function fence(c, X) {
      const sky = c.createLinearGradient(0, 0, 0, 126); sky.addColorStop(0, '#8fb9c4'); sky.addColorStop(0.45, '#f0c98e'); sky.addColorStop(1, '#ffe7ad'); c.fillStyle = sky; c.fillRect(X, 0, CHUNK + 1, 126); const each = (gap, pad, k, f) => { for (let i = floor((X - pad) / gap); i <= (X + CHUNK + pad) / gap; i++) f(i * gap, random(seedOf(i, k, 41))); };
      each(290, 130, 1, (x, r) => { const y = 16 + r() * 24; for (let k = 0; k < 6; k++) glow(c, x + (k - 2.5) * 22, y + (k % 2) * 5, 34, 13, '255,236,205', 0.6); });
      each(40, 60, 2, (x, r) => foliage(c, r, [[x + r() * 20, 96 - r() * 21, 31 * (0.7 + r() * 0.6)]], ['#6d8f68', '#7f9c6c', '#96ab72', '#b1ba79', '#d3cb8c'], 5, 0.7)); c.fillStyle = LEAF[1]; c.fillRect(X, 108, CHUNK + 1, 24); each(27, 50, 3, (x, r) => foliage(c, r, [[x + r() * 12, 114 - r() * 15, 22 * (0.7 + r() * 0.6)]], LEAF.slice(0, 5), 4.2, 0.8));
      const f = c.createLinearGradient(0, 126, 0, 152); f.addColorStop(0, 'rgba(8,26,12,.6)'); f.addColorStop(1, 'rgba(8,26,12,0)'); c.fillStyle = f; c.fillRect(X, 126, CHUNK + 1, 26);
      for (const y of [89, 111]) { c.fillStyle = '#c9a97d'; c.fillRect(X, y, CHUNK + 1, 7); c.fillStyle = '#dcc199'; c.fillRect(X, y, CHUNK + 1, 2.5); }
      each(26, 30, 4, (x, r) => { const t = 72 + r() * 4, s = (r() - 0.5) * 1.6, d = `M${x} 131L${x + s} ${t + 8}Q${x + 8 + s} ${t - 7} ${x + 17 + s} ${t + 8}L${x + 17} 131Z`; shape(c, d, pick(['#e6c594', '#efd1a1', '#dcb984'], r())); c.save(); c.clip(new Path2D(d)); c.fillStyle = 'rgba(110,62,30,.34)'; c.fillRect(x + 13.5, 60, 6, 80); c.fillStyle = 'rgba(255,253,240,.6)'; c.fillRect(x - 1, 60, 3.5, 80); for (const y of [92, 114]) oval(c, x + 8.5, y, 1.1, 1.1, '#9a7a52'); glow(c, x + 8, 134, 14, 13, '30,60,22', 0.6); c.restore(); });
    }
    const paint = (q) => canvas(q, GROUND, (c, X, Y) => {
      patches(c, q, lush); nap(c, random(seedOf(q.cx, q.cy, 33)), lush, X, Y, CHUNK, CHUNK, () => 1.1, EVE);
      for (let i = floor((X - 60) / 62); i <= (X + CHUNK + 60) / 62; i++) { const r = random(seedOf(i, 0, 34)), x = i * 62, y = pathY(x) + (i % 2 ? 13 : -13) + (r() - 0.5) * 6; if (y < Y - 50 || y > Y + CHUNK + 50) continue; shade(c, x + 5, y + 6, 40, 18, 0.5); stone(c, r, x, y, 29 + r() * 7, 14, 0.4, FLAG); }
      for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) markGround(c, chunk(q.cx + i, q.cy + j), X, Y); for (const m of land.marksIn(X, Y, X + CHUNK, Y + CHUNK, 560)) markGround(c, m, X, Y); if (q.cy === 0) fence(c, X);
    });
    return { ...land, chunk, paint, base: GROUND, pal: EVE, stem: '#5a8a40', top: 0, reach: [4600, 2700], feet: true, bit: '#8fb052', tip: [0.84, 0.82, 0.38], dim: [0.62, 0.72, 0.76], edge: 0.4, sun: 1.15, left: true, drift: { kind: 'petal', n: 26, motes: 34 }, butterflies: 5,
      bound(cam) { cam.y = max(0, cam.y); }, area: (cam, h) => ({ top: max(110, 168 - cam.y), bottom: h - 150 }), road: (x, y) => abs(y - pathY(x)) < 32, frames: () => film('swim', Koi, 'walk', 20, PI / 2, 'red', [210, 150, 105, 66]),
      grow: 'float grow(vec2 p, float z) { float k = smoothstep(26.0, 38.0, abs(p.y - (640.0 + 70.0 * sin(p.x / 520.0) + 25.0 * sin(p.x / 210.0 + 1.0))) + z * 7.0) * smoothstep(140.0, 156.0, p.y); for (int i = 0; i < 3; i++) k *= smoothstep(1.05, 1.13, shore(uPonds[i], p)); return k * 0.8; }' };
  }

  // ================================================================ stream: seen from higher up, running to the right, now narrow, now wide
  function stream() {
    const lush = noise(random(31)), MID = round(innerHeight / 2 - 66), mid = (x) => MID + 120 * sin(x / 1100) + 60 * sin(x / 470 + 2), half = (x) => 235 + 60 * sin(x / 900 + 3.6) + 30 * sin(x / 370 + 1);
    // some landmarks move the banks (width of that stretch, how far up and down) or set islands into the stream (place along it and off its middle, half sizes)
    const SHAPES = { fork: { cove: [800, 105, 105], isles: [[0, 0, 430, 98]] }, falls: { cove: [520, -70, 60], isles: [] }, islets: { cove: [700, 75, 75], isles: [[-360, -75, 100, 40], [-90, 80, 135, 48], [190, -80, 110, 44], [420, 70, 95, 38]] } };
    const slots = new Map(), around = (x) => { const k = round((x - 650) / 1500); if (!slots.has(k)) slots.set(k, [k - 1, k, k + 1].flatMap((i) => { const { kind, x } = land.slot(i, 0), s = SHAPES[kind]; const room = s && s.isles.length ? max(0, 262 - half(x - 250), 262 - half(x), 262 - half(x + 250)) : 0; return s ? [{ kind, cove: [x, s.cove[0], s.cove[1] + room, s.cove[2] + room], isles: s.isles.map(([dx, off, rx, ry]) => ({ x: x + dx, off, rx, ry })) }] : []; })); return slots.get(k); };
    const swell = ([X, w], x) => { const u = 1 - ((x - X) / w) ** 2; return u > 0 ? u * u : 0; }, moved = (x, k) => around(x).reduce((s, q) => s + swell(q.cove, x) * q.cove[k], 0);
    const top = (x) => mid(x) - half(x) - moved(x, 2) + 9 * sin(x / 130) + 5 * sin(x / 47 + 1), low = (x) => mid(x) + half(x) + moved(x, 3) + 8 * sin(x / 150 + 2) + 4 * sin(x / 41);
    const rough = (e, a) => 1 + 0.07 * sin(3 * a + ((e.x % TAU) + TAU) % TAU) + 0.04 * sin(5 * a), off = (e, x, y) => { const u = (x - e.x) / e.rx, v = (y - mid(x) - e.off) / e.ry; return (hypot(u, v) / rough(e, Math.atan2(v, u)) - 1) * e.ry; }; // off: how far from an island's shore
    const islesAt = (x) => around(x).flatMap((q) => q.isles), fallsAt = (x) => around(x).filter((q) => q.kind === 'falls').map((q) => [q.cove[0], top(q.cove[0]) + 14]);
    const bed = ([X, Y], y) => X + 34 * sin((Y - 205 - y) / 85), wide = (f, y) => 25 + 25 * clamp(1 - (f[1] - 204 - y) / 110) ** 2, brook = (f, x, y) => (y < f[1] - 200 ? wide(f, y) - abs(x - bed(f, y)) : -999); // the brook that feeds a waterfall, wider towards the edge
    const rise = (f, x) => 190 * max(0, 1 - ((x - f[0]) / 420) ** 2) ** 1.2, brow = (f, x) => top(x) - rise(f, x) + min(1, rise(f, x) / 40) * (5 * sin(x / 23) + 3 * sin(x / 9)); // the hill it falls from: height of its rock face, and the upper edge of that
    const inside = (x, y) => fallsAt(x).reduce((d, f) => max(d, brook(f, x, y), rise(f, x) > 8 ? min(y - brow(f, x), top(x) - y) + 12 : -999), islesAt(x).reduce((d, e) => min(d, off(e, x, y)), min(y - top(x), low(x) - y)));
    const rim = (e, n) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, k = rough(e, a), x = e.x + cos(a) * k * e.rx; return [x, mid(x) + e.off + sin(a) * k * e.ry]; });
    const bar = (e, x) => (e.ry * 1.1 + 24) * sqrt(max(0, 1 - ((x - e.x) / (e.rx * 1.06 + 24)) ** 2)); // half the height a fish must keep off
    const sideOf = (e, x, y) => (y < mid(x) + e.off ? -1 : 1);
    function ashore(p) { for (const e of islesAt(p.x)) { const b = bar(e, p.x), c = mid(p.x) + e.off; if (abs(p.y - c) < b) p.y = c + sideOf(e, p.x, p.y) * b; } }
    function via(p, x, y, x0, x1) { // to the far side of an island: past the nearer end that is in view
      for (const e of islesAt(p.x)) {
        const side = sideOf(e, x, y); if (abs(p.x - e.x) > e.rx + 160 || sideOf(e, p.x, p.y) === side || off(e, x, y) < 20) continue; let shut = false; for (let i = 1; i < 16; i++) if (off(e, p.x + (x - p.x) * i / 16, p.y + (y - p.y) * i / 16) < 12) shut = true; if (!shut) continue;
        const ends = [-1, 1].map((s) => e.x + s * (e.rx + 95)).filter((X) => X > x0 + 30 && X < x1 - 30).sort((a, b) => abs(p.x - a) + abs(x - a) - abs(p.x - b) - abs(x - b)); if (!ends.length) return null; const X = ends[0], c = mid(X) + e.off;
        return [X, abs(p.x - e.x) > e.rx + 40 ? c + side * (e.ry + 60) : c + sideOf(e, p.x, p.y) * 20];
      } return null;
    }
    function lane(x, v, wave) { // the way of a red koi or a leaf: v 0..1 across the stream, parting before the islands
      const a = top(x) + 34, b = low(x) - 34; let y = a + v * (b - a) + wave;
      for (const e of islesAt(x)) { const u = (x - e.x) / (e.rx * 1.3); if (abs(u) >= 1) continue; const c = mid(x) + e.off, side = top(e.x) + 34 + v * (low(e.x) - top(e.x) - 68) < mid(e.x) + e.off ? -1 : 1, q = (e.ry * 1.1 + 34) * sqrt(1 - u * u); y = c + side * hypot(y - c, q); }
      return clamp(y, a - 8, b + 8);
    }
    const pad = (m, r, x, y, s, lotus) => m.things.push({ pad: true, pic: lily(floor(r() * 3) + (lotus ? 3 : 0)), x, y, s, a: r() * 9, ox: 0, oy: 0 });
    const shores = (m, r, list) => { for (const e of list) rim(e, floor((e.rx + e.ry) / 5)).forEach(([x, y], i) => { if (r() < 0.75) m.clumps.push(clump(r, x, y + 4, r() < 0.16 ? 24 + r() * 12 : 8 + r() * 9, 0.2 + r() * 0.6, 6)); }); };
    function hill(c, f, edge) { // the bank rises to a hill whose side is bare rock: blocks laid in rows, lit from the upper left
      const [X] = f, x0 = X - 408, x1 = X + 408, face = new Path2D(); for (let x = x0; x <= x1; x += 6) face[x === x0 ? 'moveTo' : 'lineTo'](x, edge(x)); for (let x = x1; x >= x0; x -= 6) face.lineTo(x, top(x) + 7 + 3 * sin(x / 17)); face.closePath();
      shade(c, X + 40, top(X) + 22, 430, 52, 0.55); c.fillStyle = '#27342e'; c.fill(face); c.save(); c.clip(face);
      const at = (i, j) => { const q = random(seedOf(i, j, 51)), x = X + i * 40 + (j % 2 ? 20 : 0) + (q() - 0.5) * 20; return [x, top(X + i * 40) + 14 - j * 29 + (q() - 0.5) * 13]; };
      for (let j = 7; j >= 0; j--) for (let i = -11; i <= 11; i++) {
        const q = random(seedOf(i, j, 52)), two = q() < 0.3 ? 2 : 1, [a, b, d, e] = [at(i, j + 1), at(i + two, j + 1), at(i + two, j), at(i, j)], cx = (a[0] + b[0] + d[0] + e[0]) / 4, cy = (a[1] + b[1] + d[1] + e[1]) / 4, P = new Path2D(), pts = [a, b, d, e].map(([x, y]) => [cx + (x - cx) * 0.86, cy + (y - cy) * 0.82]);
        pts.forEach(([x, y], k) => { const [u, v] = pts[(k + 1) % 4]; if (!k) P.moveTo((x + u) / 2, (y + v) / 2); const [g, h] = pts[(k + 2) % 4]; P.quadraticCurveTo(u, v, (u + g) / 2, (v + h) / 2); }); P.closePath();
        const tone = clamp(0.34 + j * 0.055 - (cx - X) / 1500 + (q() - 0.5) * 0.42), g = c.createLinearGradient(cx - 8, cy - 18, cx + 8, cy + 18); g.addColorStop(0, pick(CRAG, tone + 0.2)); g.addColorStop(1, pick(CRAG, tone - 0.18)); c.fillStyle = g; c.strokeStyle = pick(CRAG, tone - 0.1); c.lineWidth = 7; c.stroke(P); c.fill(P);
        c.strokeStyle = 'rgba(222,228,198,.3)'; c.lineWidth = 2; c.beginPath(); c.moveTo(pts[0][0] + 4, pts[0][1] + 1); c.lineTo(pts[1][0] - 5, pts[1][1] + 1); c.stroke();
        if (q() < 0.38) for (let k = 0; k < 9; k++) oval(c, pts[0][0] + q() * (pts[1][0] - pts[0][0]), pts[0][1] - 2 + q() * 8, 2 + q() * 4, 1.4 + q() * 2, pick(['#55762f', '#6d8f3b', '#8dac4c'], q()));
      }
      shade(c, X, top(X) - 80, 105, 150, 0.75); const wet = c.createLinearGradient(0, top(X) - 190, 0, top(X)); wet.addColorStop(0, '#2a7479'); wet.addColorStop(1, '#174a50'); c.fillStyle = wet; c.fillRect(X - 46, top(X) - 200, 92, 210);
      const along = (dy) => { const P = new Path2D(); for (let x = x0; x <= x1; x += 6) P[x === x0 ? 'moveTo' : 'lineTo'](x, edge(x) + dy); return P; }; c.strokeStyle = 'rgba(6,18,10,.32)'; for (const [w, dy] of [[34, 8], [20, 6], [10, 4]]) { c.lineWidth = w; c.stroke(along(dy)); }
      const damp = c.createLinearGradient(0, top(X) - 40, 0, top(X) + 10); damp.addColorStop(0, 'rgba(8,40,40,0)'); damp.addColorStop(1, 'rgba(8,40,40,.55)'); c.fillStyle = damp; c.fillRect(x0, top(X) - 60, x1 - x0, 90);
      const r = random(53); foliage(c, r, [[X - 118, top(X) - 112, 16], [X - 210, top(X) - 58, 18], [X + 128, top(X) - 86, 15], [X + 226, top(X) - 66, 19], [X - 292, top(X) - 26, 15], [X + 96, top(X) - 24, 13]], LEAF, 3.8, 0.9); c.restore();
      for (let x = x0 + 14; x < x1 - 14; x += 2.6) { if (abs(x - X) < 52) continue; const y = edge(x), l = 5 + r() * 13; c.strokeStyle = pick(EVE.slice(1), 0.15 + r() * 0.75); c.lineWidth = 1.6 + r() * 1.6; c.beginPath(); c.moveTo(x, y - 5); c.quadraticCurveTo(x + (r() - 0.4) * 5, y + 1, x + (r() - 0.5) * 9, y + l); c.stroke(); } // grass hanging over the edge
    }
    const kinds = {
      bridge(m, r) { let best = m.x; for (let x = m.x - 420; x < m.x + 420; x += 20) if (half(x) < half(best)) best = x; m.x = best; const a = top(best) - 62, b = low(best) + 62; m.ground = (c) => { c.fillStyle = 'rgba(20,70,78,.3)'; c.fillRect(best - 34, a + 40, 112, b - a - 60); for (const y of [a, b]) { glow(c, best, y, 110, 46, '128,112,72', 0.8); } }; m.things.push({ parts: [bridge().cv], w: 170, h: b - a, oy: b - a, x: best, y: b, over: true, hideW: 90, hideH: b - a }); for (const [x, y] of [[-130, a + 4], [130, a + 4], [-130, b + 34], [130, b + 34]]) lamp(m, best + x, y, r); },
      lotus(m, r) { const got = []; for (let i = 0; i < 400 && got.length < 34; i++) { const x = m.x + (r() + r() - 1) * 520, y = top(x) + 30 + r() * (2 * half(x) - 60), s = 0.6 + r() * 0.55; if (got.every((q) => hypot(q[0] - x, (q[1] - y) * 1.3) > 40 * (s + q[2]))) { got.push([x, y, s]); pad(m, r, x, y, s, r() < 0.5); } } },
      rapids(m, r) { m.rush = true; const list = []; for (let i = 0; i < 200 && list.length < 13; i++) { const x = m.x + (r() - 0.5) * 420, y = top(x) + 24 + r() * (2 * half(x) - 48), s = 0.7 + r() * 0.8; if (list.every((q) => hypot(q[0] - x, q[1] - y) > 92)) list.push([x, y, s]); } m.walls = list.map(([x, y, s]) => [x, y - 2, 30 * s + 16]); m.ground = (c) => list.forEach(([x, y, s], i) => rock(c, random(i + 9), x, y, s)); },
      torii(m, r) { const y = mid(m.x) + 40; m.ground = (c) => { for (const s of [-1, 1]) glow(c, m.x + s * 88 + 12, y + 4, 60, 18, '20,70,78', 0.6); }; m.things.push({ parts: [torii().cv], w: 300, h: 250, x: m.x, y, hideW: 130, hideH: 210 }); plantTree(m, 'cherry', m.x - 60, top(m.x - 60) - 70, r); plantTree(m, 'cherry', m.x + 250, top(m.x + 250) - 60, r); },
      falls(m, r) {
        const y = top(m.x) + 14, f = [m.x, y], edge = (x) => brow(f, x); m.fall = f;
        const list = [[-385, 10, 0.9], [-330, 22, 0.6], [-160, 30, 0.95], [-112, 58, 0.6], [142, 36, 1], [190, 66, 0.6], [330, 14, 0.8], [392, 4, 1]].map(([dx, dy, s]) => [m.x + dx, top(m.x + dx) + dy, s]);
        m.ground = (c) => { hill(c, f, edge); list.forEach(([x, y, s], i) => rock(c, random(i + 30), x, y, s)); };
        m.things.push({ parts: [gate().cv], w: 230, h: 250, oy: 236, x: m.x, y, fall: true, hideW: 1, hideH: 1 }); m.walls.push([m.x - 60, y - 40, 84], [m.x, y - 40, 84], [m.x + 60, y - 40, 84]); for (const [x, y, s] of list) m.walls.push([x, y - 2, 30 * s + 16]);
        put(m, shrub(0), m.x - 158, edge(m.x - 158) - 12, 60, { sway: 0.02 }, r); put(m, shrub(1), m.x + 172, edge(m.x + 172) - 14, 60, { sway: 0.02 }, r); plantTree(m, 'maple', m.x + 318, edge(m.x + 318) - 40, r); plantTree(m, 'cherry', m.x - 330, edge(m.x - 330) - 46, r);
        for (let x = m.x - 400; x < m.x + 400; x += 13 + r() * 16) if (abs(x - m.x) > 62) m.clumps.push(clump(r, x, edge(x) - 1, 8 + r() * 9, 0.4 + r() * 0.5, 6));
      },
      fork(m, r) {
        const e = around(m.x).find((q) => q.kind === 'fork' && q.cove[0] === m.x).isles[0], at = (dx, dy) => [m.x + dx, mid(m.x + dx) + dy]; shores(m, r, [e]);
        plantTree(m, 'cherry', ...at(-190, 24), r); plantTree(m, 'maple', ...at(165, 30), r); lamp(m, ...at(-20, 44), r); put(m, shrub(1), ...at(-310, 18), 50, { sway: 0.02 }, r); put(m, shrub(0), ...at(300, 14), 50, { sway: 0.02 }, r);
        for (let i = 0; i < 5; i++) family(r, m.blooms, ...at((r() - 0.5) * 600, (r() - 0.5) * 90), ['daisy', 'buttercup', 'bell'], (x, y) => off(e, x, y) < -16);
        for (const [dx, dy, s] of [[-520, -30, 0.8], [-560, 40, 0.65], [530, 30, 0.75], [575, -30, 0.6]]) pad(m, r, ...at(dx, dy), s, dx > 0);
      },
      islets(m, r) {
        const list = around(m.x).find((q) => q.kind === 'islets' && q.cove[0] === m.x).isles; shores(m, r, list); const on = (i, dx, dy) => { const e = list[i], x = e.x + dx; return [x, mid(x) + e.off + dy]; };
        plantTree(m, 'cherry', ...on(1, 10, 12), r); put(m, shrub(2), ...on(0, 0, 14), 50, { sway: 0.02 }, r); lamp(m, ...on(2, 20, 12), r); put(m, shrub(1), ...on(3, -4, 14), 50, { sway: 0.02 }, r);
        for (const [dx, dy, s] of [[-210, 30, 0.7], [60, -20, 0.75], [300, 10, 0.65], [-480, 40, 0.8]]) pad(m, r, m.x + dx, mid(m.x + dx) + dy, s, r() < 0.6);
      },
      maples(m, r) { for (const [x, d] of [[-300, -58], [-20, -80], [270, -56]]) plantTree(m, 'maple', m.x + x, top(m.x + x) + d, r); plantTree(m, 'maple', m.x - 150, low(m.x - 150) + 270, r); plantTree(m, 'maple', m.x + 180, low(m.x + 180) + 262, r); },
      landing(m, r) { const y = low(m.x); m.ground = (c) => { const q = random(8); c.fillStyle = 'rgba(20,70,78,.3)'; c.fillRect(m.x - 22, y - 84, 62, 100); for (let i = 0; i < 14; i++) { c.fillStyle = pick(['#b98a5a', '#c79868', '#ab7c4e'], q()); c.fillRect(m.x - 30, y - 92 + i * 11, 60, 10); } for (const [dx, dy] of [[-30, -88], [28, -88], [-30, -20], [28, -20]]) { oval(c, m.x + dx, y + dy, 6, 5, '#6e4e34'); oval(c, m.x + dx, y + dy - 3, 5, 3.5, '#a87b4e'); } }; m.things.push({ parts: [boat().cv], w: 190, h: 100, oy: 60, x: m.x + 140, y: y - 72, bob: true, hideW: 95, hideH: 40 }); m.walls.push([m.x, y - 50, 56], [m.x + 105, y - 72, 46], [m.x + 175, y - 72, 46]); put(m, house(), m.x - 40, low(m.x) + 285, 175, { hideW: 1, hideH: 1, light: HOME }, r); },
    };
    const land = plot({ kinds, near: { '1,0': 'falls', '-1,0': 'fork', '2,0': 'bridge', '-2,0': 'lotus', '3,0': 'islets', '-3,0': 'rapids', '4,0': 'torii', '-4,0': 'landing', '-5,0': 'falls' }, origin: [650, 0], step: [1500, 1], wander: [260, 0], rows: [0, 0], avoid: (m) => { m.y = mid(m.x); } });
    const stones = (X, pad, f) => { for (let i = floor((X - pad) / 170); i <= (X + CHUNK + pad) / 170; i++) { const r = random(seedOf(i, 1, 42)), x = i * 170 + r() * 110, up = r() < 0.5; if (r() < 0.68) f(x, up ? top(x) + 6 : low(x) - 3, 0.65 + r() * 0.55, r); } };
    const chunk = land.chunk((q, r, X, Y) => {
      const has = (y) => y >= Y && y < Y + CHUNK, dry = (d) => (x, y) => inside(x, y) < -d, near = land.marksIn(X, Y, X + CHUNK, Y + CHUNK, 420);
      for (const [edge, dy] of [[top, 3], [low, 5]]) for (let x = X; x < X + CHUNK; x += 7 + r() * 15) { const y = edge(x) + dy, k = [r(), r()]; if (lush(x / 80, dy * 9) > 0.36 && has(y) && !(edge === top && near.some((m) => m.fall && abs(m.x - x) < 190))) q.clumps.push(clump(r, x, y, 9 + k[0] * 10, lush(x / 90, dy), 6)); }
      for (let i = 0; i < 4; i++) { const below = r() < 0.6, X0 = X + r() * CHUNK; for (let k = 0; k < 6; k++) { const x = X0 + (r() - 0.5) * 60, y = below ? low(x) + 6 : top(x) + 4, h = (below ? 40 : 25) + r() * 16; if (has(y)) { q.clumps.push(clump(r, x, y, h, 0.1 + r() * 0.5, 5)); if (below && k < 3) q.blooms.push({ x: x + 3, y, h: 30 + r() * 14, s: 15, art: cattail(), tip: 0.5 }); } } }
      for (let i = 0; i < 60; i++) { const x = X + r() * CHUNK, y = Y + r() * CHUNK, size = 9 + r() * 10; if (inside(x, y) < -18 && lush(x / 95 + 20, y / 55) > 0.5 + r() * 0.14) q.clumps.push(clump(r, x, y, size, lush(x / 210, y / 105), 7)); }
      for (let i = 0; i < 6; i++) family(r, q.blooms, X + r() * CHUNK, Y + r() * CHUNK, ['daisy', 'buttercup', 'bell'], dry(16));
      for (let i = 0; i < 3; i++) { const x = X + 40 + r() * (CHUNK - 80), y = Y + r() * CHUNK, k = r(), d = -inside(x, y), below = y > mid(x); if (d < 46 || near.some((m) => abs(m.x - x) < 430 && m.kind !== 'lotus' && m.kind !== 'rapids')) continue; if (k < 0.42) { if (!below || d > 235) plantTree(q, k < 0.22 ? 'cherry' : 'maple', x, y, r); } else if (!below || d > 95) put(q, shrub(floor(r() * 3)), x, y, 66, { sway: 0.02 }, r); }
      for (let i = 0; i < 3; i++) { const x = X + r() * CHUNK, up = r() < 0.5, y = up ? top(x) + 34 + r() * 30 : low(x) - 34 - r() * 30, s = 0.6 + r() * 0.4, lotus = r() < 0.4; if (has(y) && r() < 0.6 && near.every((m) => abs(m.x - x) > 330)) pad(q, r, x, y, s, lotus); }
    });
    const cattail = () => keep('cattail', () => sprite(18, 18, (c) => { oval(c, 9, 10, 3, 8, '#6b4129'); oval(c, 8, 8, 1.1, 5.5, '#9a6a45'); }).cv);
    const paint = (q) => canvas(q, GROUND, (c, X, Y) => {
      let wetIn = 0, all = 1; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) { const d = inside(X + i * 64, Y + j * 64); if (d > -20) wetIn = 1; if (d < 24) all = 0; }
      if (!all) { patches(c, q, lush); nap(c, random(seedOf(q.cx, q.cy, 43)), lush, X, Y, CHUNK, CHUNK, () => 1.1, EVE); }
      if (wetIn) {
        const line = (edge) => { const P = new Path2D(); for (let x = X - 40; x <= X + CHUNK + 40; x += 8) P[x === X - 40 ? 'moveTo' : 'lineTo'](x, edge(x)); return P; }, a = line(top), b = line(low), body = new Path2D(a); for (let x = X + CHUNK + 40; x >= X - 40; x -= 8) body.lineTo(x, low(x)); body.closePath();
        const isles = islesAt(X + CHUNK / 2).filter((e) => abs(e.x - X - CHUNK / 2) < e.rx * 1.12 + CHUNK / 2 + 40).map((e) => { const P = new Path2D(); rim(e, 90).forEach(([x, y], i) => P[i ? 'lineTo' : 'moveTo'](x, y)); P.closePath(); body.addPath(P); return P; });
        for (const f of fallsAt(X + CHUNK / 2)) if (abs(f[0] - X - CHUNK / 2) < CHUNK / 2 + 90 && Y < f[1] - 194) { const P = new Path2D(), y0 = f[1] - 194; for (let y = y0; y > y0 - 1400; y -= 12) P[y === y0 ? 'moveTo' : 'lineTo'](bed(f, y) - wide(f, y), y); for (let y = y0 - 1392; y <= y0; y += 12) P.lineTo(bed(f, y) + wide(f, y), y); P.closePath(); body.addPath(P); isles.push(P); }
        const edge = (w, col) => { c.lineWidth = w; c.strokeStyle = col; c.stroke(a); c.stroke(b); for (const P of isles) c.stroke(P); }; edge(24, 'rgba(16,36,14,.45)'); edge(14, '#6f6440'); edge(8, '#a08f60');
        c.save(); c.clip(body, 'evenodd'); c.fillStyle = '#226f73'; c.fillRect(X, Y, CHUNK + 1, CHUNK + 1); for (const w of [230, 165, 110, 64]) edge(w, 'rgba(126,206,184,.15)');
        for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const r = random(seedOf(q.cx + i, q.cy + j, 44)); for (let k = 0; k < 90; k++) { const s = 5 + r() * 15, x = (q.cx + i + r()) * CHUNK, y = (q.cy + j + r()) * CHUNK, t = r(); if (x < X - 20 || x > X + CHUNK + 20 || y < Y - 20 || y > Y + CHUNK + 20) continue; oval(c, x + 2, y + 3, s, s * 0.7, 'rgba(6,44,52,.18)', t); oval(c, x, y, s, s * 0.68, ['rgba(150,204,184,.2)', 'rgba(20,84,90,.3)', 'rgba(214,204,150,.2)', 'rgba(70,146,140,.26)'][k % 4], t); } }
        edge(42, 'rgba(6,50,56,.2)'); edge(26, 'rgba(6,50,56,.24)'); edge(10, '#a08f60'); c.restore();
      }
      stones(X, 60, (x, y, s, r) => { if (y > Y - 50 && y < Y + CHUNK + 50) rock(c, r, x, y, s); });
      for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) markGround(c, chunk(q.cx + i, q.cy + j), X, Y); for (const m of land.marksIn(X, Y, X + CHUNK, Y + CHUNK, 620)) markGround(c, m, X, Y);
    });
    return { ...land, chunk, paint, base: GROUND, pal: EVE, stem: '#5a8a40', swims: true, reach: [7900, 900], bit: '#8fb052', tip: [0.84, 0.82, 0.38], dim: [0.62, 0.74, 0.8], edge: 0.42, sun: 1.1, left: true, drift: { kind: 'petal', n: 16, motes: 30 }, mid, top_: top, low_: low, inside, ashore, via, lane, islesAt, coves: (x) => around(x).map((q) => q.cove), shoal: 14, frames: () => film('swim', Koi, 'walk', 20, PI / 2, 'red', [210, 150, 105, 66]),
      bound(cam, w, h, dt) { const x = cam.x + w / 2, room = (low(x) - top(x)) * 0.275, lift = around(x).reduce((s, q) => s + (q.kind === 'falls' ? swell(q.cove, x) * 120 : 0), 0), c = mid(x) - h / 2 + 66 - lift, y = clamp(cam.y, c - room, c + room + lift); cam.y += (y - cam.y) * (1 - Math.exp(-6 * dt)); },
      area: (cam, h, pet) => ({ top: top(pet.x) + 40 - cam.y, bottom: min(h - 120, low(pet.x) - 40 - cam.y) }),
      wet: `float mid_(float x) { return ${f1(MID)} + 120.0 * sin(x / 1100.0) + 60.0 * sin(x / 470.0 + 2.0); } uniform vec4 uCoves[3]; uniform vec4 uIsles[8]; float half_(float x) { return 235.0 + 60.0 * sin(x / 900.0 + 3.6) + 30.0 * sin(x / 370.0 + 1.0); }
        float brook_(vec4 f, vec2 p) { float y = f.y - 204.0 - p.y, k = clamp(1.0 - y / 110.0, 0.0, 1.0); return y < -4.0 ? -999.0 : 25.0 + 25.0 * k * k - abs(p.x - f.x - 34.0 * sin((y - 1.0) / 85.0)); }
        float wet(vec2 p) { float x = p.x, m = mid_(x), h = half_(x), up = h, down = h; for (int i = 0; i < 3; i++) { vec4 c = uCoves[i]; float u = (x - c.x) / c.y; u = max(0.0, 1.0 - u * u); u *= u; up += u * c.z; down += u * c.w; }
          float d = min(p.y - (m - up + 9.0 * sin(x / 130.0) + 5.0 * sin(x / 47.0 + 1.0)), m + down + 8.0 * sin(x / 150.0 + 2.0) + 4.0 * sin(x / 41.0) - p.y);
          for (int i = 0; i < 8; i++) { vec4 e = uIsles[i]; if (e.w <= 0.0 || abs(x - e.x) > e.z * 1.5) continue; vec2 q = vec2((x - e.x) / e.z, (p.y - m - e.y) / e.w); float a = atan(q.y, q.x + 1e-5); d = min(d, (length(q) / (1.0 + 0.07 * sin(3.0 * a + mod(e.x, 6.2831853)) + 0.04 * sin(5.0 * a)) - 1.0) * e.w); }
          for (int i = 0; i < 2; i++) { vec4 f = uFalls[i]; if (f.w > 0.0) d = max(d, brook_(f, p)); } return d; }`,
      flow: 85, squash: 0.74, grow: 'float grow(vec2 p, float z) { float w = -wet(p), k = 1.0; for (int i = 0; i < 2; i++) { vec4 f = uFalls[i]; float u = (p.x - f.x) / 420.0; if (f.w > 0.0 && abs(u) < 1.0 && brook_(f, p) < 0.0) { float h = 190.0 * pow(1.0 - u * u, 1.2); k *= 1.0 - step(8.0, h) * step(w, h - 2.0); } } return smoothstep(6.0, 20.0, w + z * 6.0) * 0.8 * k; }' };
  }

  // ================================================================ meadow, as it is in ../scene.js
  const track = (x) => 610 + 150 * sin(x / 620) + 55 * sin(x / 233 + 1);
  const meadow = (inWorker) => ({ ...S.makeWorld(!inWorker), base: '#2c4b20', pal: DARK, stem: '#4c7434', reach: [3000, 3000], feet: true, bit: '#8fb052', tip: [0.66, 0.74, 0.35], dim: [0.66, 0.76, 0.77], edge: 0.42, sun: 1, drift: { kind: 'seed', n: 46 }, bound() {}, area: (cam, h) => ({ top: 110, bottom: h - 150 }), road: (x, y) => abs(y - track(x)) < 34,
    grow: 'float grow(vec2 p, float z) { float k = smoothstep(20.0, 32.0, abs(p.y - (610.0 + 150.0 * sin(p.x / 620.0) + 55.0 * sin(p.x / 233.0 + 1.0))) + z * 7.0); for (int i = 0; i < 3; i++) k *= smoothstep(1.05, 1.13, shore(uPonds[i], p)); return k; }' });
  window.Lands = { Sheep: meadow, Shiba: garden, Koi: stream, art: { tree, torii, house, shrub, lantern: () => keep('lantern', lantern) } }; // art: for sky.js
};
landsCode();
