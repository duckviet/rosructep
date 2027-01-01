// node promo/make.cjs <folder for the frames> [beat ...]: every frame of film.html as a JPEG, or only those at the beats named. Wants playwright-core (PLAYWRIGHT=its folder), Chrome, and for the film ffmpeg and python3 with numpy.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright-core'), fs = require('fs'), path = require('path'), http = require('http'), { execFileSync } = require('child_process');
const [out, ...beats] = process.argv.slice(2), ROOT = path.join(__dirname, '..'), HANDS = 8; fs.mkdirSync(out, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = http.createServer((q, s) => { const f = path.join(ROOT, path.normalize(new URL(q.url, 'http://x').pathname)); fs.readFile(f, (e, d) => { s.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); s.end(d); }); });
server.listen(0, '127.0.0.1', async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'] }); let next = 0, list;
  await Promise.all(Array.from({ length: HANDS }, async () => {
    const p = await (await b.newContext()).newPage(); p.on('pageerror', (e) => { console.error(e.message); process.exit(1); }); await p.goto(`http://127.0.0.1:${server.address().port}/promo/film.html#still`); const total = await p.evaluate(() => ready); list ??= beats.length ? beats.map((x) => Math.round(x * 60 / 128 * 60)) : Array.from({ length: total }, (_, i) => i);
    while (next < list.length) { const i = next++, url = await p.evaluate((f) => { draw(f); return c.canvas.toDataURL('image/jpeg', 0.93); }, list[i]); fs.writeFileSync(path.join(out, `${String(i).padStart(5, '0')}.jpg`), Buffer.from(url.slice(23), 'base64')); }
  }));
  await b.close(); server.close(); if (beats.length) return;
  execFileSync('python3', [path.join(__dirname, 'score.py'), path.join(out, 'score.wav')], { stdio: 'inherit' });
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '60', '-i', path.join(out, '%05d.jpg'), '-i', path.join(out, 'score.wav'), '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', path.join(__dirname, 'promo.mp4')], { stdio: 'inherit' });
});
