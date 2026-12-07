// shots.mjs — my own playtest + screenshot driver for Kestrel Reach.
// Uses playwright-core from the local shot-tools install and the cached
// Chromium build. Serves game/ over a loopback static server (so module
// scripts load), loads each ?shot= scene, checks for console errors, waits
// for the canvas to paint, and writes JPEG screenshots.
import { chromium } from '/home/hatch/workspace/makefun/shot-tools/node_modules/playwright-core/index.mjs';
import http from 'node:http';
import { readFileSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.argv[2] || '/home/hatch/workspace/makefun/space-exploration-build';
const OUT = join(ROOT, 'screenshots');
const GAME = join(ROOT, 'game');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  const path = join(GAME, url === '/' ? 'index.html' : url);
  if (!path.startsWith(GAME) || !existsSync(path) || !statSync(path).isFile()) {
    res.writeHead(404);
    res.end('not found');
    return;
  }
  res.writeHead(200, { 'Content-Type': MIME[extname(path)] || 'application/octet-stream' });
  res.end(readFileSync(path));
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
console.log('server on', port);

const browser = await chromium.launch({ executablePath: '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--no-sandbox'] });
mkdirSync(OUT, { recursive: true });

const scenes = [
  { shot: 'orbit', file: '1-orbit.jpg', wait: 4500 },
  { shot: 'title', file: '2-title.jpg', wait: 2500 },
  { shot: 'surface', file: '3-surface.jpg', wait: 4000 },
  { shot: 'victory', file: '4-victory.jpg', wait: 2500 },
];

let failures = 0;
for (const scene of scenes) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${port}/index.html?shot=${scene.shot}`, { waitUntil: 'load' });
  await page.waitForTimeout(scene.wait);
  const shotPath = join(OUT, scene.file);
  await page.screenshot({ path: shotPath, type: 'jpeg', quality: 82 });
  const bytes = statSync(shotPath).size;
  console.log(`${scene.file}: ${bytes} bytes, console errors: ${errors.length}`, errors.slice(0, 3));
  if (errors.length > 0) failures += 1;
  if (bytes > 262144) { console.log(`  OVER 256 KiB!`); failures += 1; }
  await page.close();
}

// Interactive playtest: start from title, click Launch, thrust, check HUD/log.
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.click('#start-button');
await page.waitForTimeout(500);
await page.keyboard.down('KeyW');
await page.waitForTimeout(2500);
await page.keyboard.up('KeyW');
await page.waitForTimeout(1000);
const hud = await page.evaluate(() => ({
  fuel: document.getElementById('stat-fuel').textContent,
  speed: document.getElementById('stat-speed').textContent,
  logItems: document.querySelectorAll('#log-list li').length,
  hudVisible: document.getElementById('hud').style.display,
}));
console.log('playtest HUD:', JSON.stringify(hud), 'console errors:', errors.length, errors.slice(0, 3));
if (errors.length > 0) failures += 1;
await page.close();

// Probe: fuel-bar geometry + rover screen position in the surface scene.
const probe = await browser.newPage({ viewport: { width: 1280, height: 800 } });
probe.on('pageerror', (e) => { errors.push(String(e)); });
await probe.goto(`http://127.0.0.1:${port}/index.html?shot=surface`, { waitUntil: 'load' });
await probe.waitForTimeout(2500);
const probeOut = await probe.evaluate(() => {
  const bar = document.getElementById('bar-fuel');
  const track = bar.parentElement.getBoundingClientRect();
  const fill = bar.getBoundingClientRect();
  const w = window.__kestrel;
  const groundY = 800 * 0.62 + 60;
  return {
    fuelText: document.getElementById('stat-fuel').textContent,
    barStyleWidth: bar.style.width,
    trackWidth: Math.round(track.width),
    fillWidth: Math.round(fill.width),
    rover: w.surface ? { x: Math.round(w.surface.rover.x), y: Math.round(w.surface.rover.y) } : null,
    roverScreenY: w.surface ? Math.round(groundY - 14 - (150 - w.surface.rover.y) * 0.9) : null,
    groundY: Math.round(groundY),
    mode: w.mode,
  };
});
console.log('probe:', JSON.stringify(probeOut));
await probe.screenshot({ path: join(ROOT, 'probe-rover.jpg'), type: 'jpeg', quality: 85, clip: { x: 440, y: 380, width: 400, height: 220 } });
await probe.close();

// Autopilot test: fly to Thessa by autopilot and check the ship arrives.
const ap = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await ap.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'load' });
await ap.waitForTimeout(1200);
await ap.click('#start-button');
await ap.waitForTimeout(400);
await ap.evaluate(() => {
  const w = window.__kestrel;
  w.ship.autopilot = { x: 2950, y: 850, label: 'Thessa' };
});
await ap.waitForTimeout(12000);
const arrived = await ap.evaluate(() => {
  const w = window.__kestrel;
  return {
    dist: Math.round(Math.hypot(w.ship.x - 2950, w.ship.y - 850)),
    speed: Math.round(Math.hypot(w.ship.vx, w.ship.vy)),
    autopilot: !!w.ship.autopilot,
    fuel: Math.round(w.fuel),
    hull: Math.round(w.hull),
  };
});
console.log('autopilot arrival:', JSON.stringify(arrived));
if (arrived.dist > 220) { console.log('  AUTOPILOT DID NOT ARRIVE'); failures += 1; }
await ap.close();

await browser.close();
server.close();
console.log(failures === 0 ? 'ALL CHECKS PASSED' : `FAILURES: ${failures}`);
process.exit(failures === 0 ? 0 : 1);
