// node tools/shot.mjs <piece> <out.jpg> [cam json] [--poses N]  -- finish (or play N poses) and screenshot
import { findChrome } from './chrome.mjs';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../package.json', import.meta.url));
const puppeteer = require('puppeteer-core');
import path from 'node:path';
import http from 'node:http'; import fs from 'node:fs';
const [piece, out, camJson] = process.argv.slice(2);
const pi = process.argv.indexOf('--poses'), poses = pi > 0 ? +process.argv[pi + 1] : 0;
const server = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); fs.createReadStream('dist/index.html').pipe(r); });
await new Promise((r) => server.listen(+(process.env.PORT || 4321), '127.0.0.1', r));
const b = await puppeteer.launch({ executablePath: findChrome(), headless: 'new', protocolTimeout: 3600000,
  args: ['--no-sandbox', '--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1920,1080', '--hide-scrollbars'],
  env: { ...process.env, __NV_PRIME_RENDER_OFFLOAD: '1', __GLX_VENDOR_LIBRARY_NAME: 'nvidia' } });
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
await p.goto(`http://127.0.0.1:${process.env.PORT || 4321}/index.html?capture=1`, { waitUntil: 'load' });
await p.waitForFunction('window.__ready === true', { timeout: 120000 });
const t0 = Date.now();
const total = await p.evaluate((n) => window.__load(n), piece);
const info = poses ? await p.evaluate((k) => window.__poses(k), poses) : await p.evaluate(() => window.__finish());
const t1 = Date.now();
if (camJson) await p.evaluate((c) => window.__cam(c), JSON.parse(camJson));
await p.evaluate(() => window.__render(1));
await p.evaluate(() => window.__render(1.1));
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
await p.screenshot({ path: out, type: 'jpeg', quality: 93 });
console.log(piece, 'poses', JSON.stringify(info), 'of', total, 'build ms', t1 - t0, errs.slice(0, 6).join(' | ') || 'no errors');
await b.close(); server.close();
