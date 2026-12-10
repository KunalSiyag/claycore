// node tools/film.mjs <piece> <outDir> [--every n]
// Films the making (one frame per `every` poses, overhead rig) and then an ending: the finished
// piece kept alive while the camera moves from overhead down to a raking close-up (24 fps).
import { findChrome } from './chrome.mjs';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../package.json', import.meta.url));
const puppeteer = require('puppeteer-core');
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const [piece, out] = process.argv.slice(2);
const opt = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const every = +opt('every', 1), port = +opt('port', 4331);
const server = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); fs.createReadStream('dist/index.html').pipe(r); });
await new Promise((r) => server.listen(port, '127.0.0.1', r));
const b = await puppeteer.launch({ executablePath: findChrome(), headless: 'new', protocolTimeout: 3600000,
  args: ['--no-sandbox', '--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1920,1080', '--hide-scrollbars'],
  env: { ...process.env, __NV_PRIME_RENDER_OFFLOAD: '1', __GLX_VENDOR_LIBRARY_NAME: 'nvidia' } });
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`http://127.0.0.1:${port}/index.html?capture=1`, { waitUntil: 'load' });
await p.waitForFunction('window.__ready === true', { timeout: 120000 });
const total = await p.evaluate((n) => window.__load(n), piece);
const info = await p.evaluate(() => { const pc = window.__piece(); return { focus: pc.focus, hero: pc.hero, over: pc.over || null }; });
for (const d of ['making', 'ending']) { fs.rmSync(path.join(out, d), { recursive: true, force: true }); fs.mkdirSync(path.join(out, d), { recursive: true }); }
const shot = async (dir, n) => p.screenshot({ path: path.join(out, dir, `f${String(n).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
const over = { pos: [0, -14, 94], look: [0, 0, 0], fov: 24, aperture: 0.3, focus: null, ...(info.over || {}) };
await p.evaluate((c) => window.__cam(c), over);
let n = 0, t = 0, done = false;
await p.evaluate((t) => window.__render(t), 0); await shot('making', n++);
while (!done) {
  const r = await p.evaluate((k) => window.__poses(k), every);
  done = r.done; t += 1 / 12;
  await p.evaluate((t) => window.__render(t), t); await shot('making', n++);
  if (n % 50 === 0) process.stdout.write(`${n} `);
}
// hold the finished piece for a beat
for (let k = 0; k < 6; k++) { t += 1 / 12; await p.evaluate((t) => window.__render(t), t); await shot('making', n++); }
// ending: overhead -> raking close-up over 7 s at 24 fps, the live layer re-made every 2 frames
const W2 = (f) => [f[0] - 28, f[1] - 17];
const [hx, hy] = W2(info.hero);
const close = { pos: [hx - 9, hy - 22, 15], look: [hx + 0.5, hy + 1.5, 0], fov: 26, aperture: 0.75 };
const ease = (x) => x * x * (3 - 2 * x);
const lerp = (a, b2, k) => a.map((v, i) => v + (b2[i] - v) * k);
const N = 24 * 7; let m = 0;
for (let f = 0; f < N + 24; f++) {
  const k = ease(Math.min(1, f / N));
  if (f % 2 === 0) await p.evaluate((ph) => window.__live(ph), f / 2 + 1);
  await p.evaluate((c) => window.__cam(c), { pos: lerp(over.pos, close.pos, k), look: lerp(over.look, close.look, k), fov: over.fov + (close.fov - over.fov) * k, aperture: over.aperture + (close.aperture - over.aperture) * k, focus: null });
  await p.evaluate((t) => window.__render(t), t + f / 24); await shot('ending', m++);
}
console.log(`\n${piece}: making ${n} frames (${total} poses), ending ${m} frames`, errs.slice(0, 4).join(' | ') || 'no errors');
await b.close(); server.close();
