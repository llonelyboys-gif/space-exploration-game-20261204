// render.js — every pixel the game draws: the star system, the surfaces,
// the ship, the rover, and the minimap. All art is procedural canvas 2D.
import { SYSTEM, PLANETS, SITES, HOME_STATION } from './data.js';
import { shipSpeed } from './ship.js';

export function setupCanvas(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function ring(ctx, x, y, r, stroke, width) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width || 1;
  ctx.stroke();
}

function label(ctx, text, x, y, color, size) {
  ctx.font = `600 ${size || 12}px system-ui, sans-serif`;
  ctx.fillStyle = color || '#cfe6ff';
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y);
}

export function drawPlanetBody(ctx, planet, x, y, time, detail) {
  const r = planet.radius;
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(x, y, r * 0.7, x, y, r * 1.45);
  glow.addColorStop(0, planet.accent + '44');
  glow.addColorStop(1, planet.accent + '00');
  ctx.beginPath();
  ctx.arc(x, y, r * 1.45, 0, Math.PI * 2);
  ctx.fillStyle = glow;
  ctx.fill();
  // Lit disc: light falls from the star (top-left of the system).
  const lit = ctx.createRadialGradient(x - r * 0.45, y - r * 0.45, r * 0.1, x, y, r);
  lit.addColorStop(0, planet.sky);
  lit.addColorStop(0.65, planet.ground);
  lit.addColorStop(1, planet.groundDark);
  circle(ctx, x, y, r, lit);
  // Surface bands and craters, seeded by the planet's own position.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  const seed = planet.x * 0.37 + planet.y * 0.73;
  for (let i = 0; i < 7; i++) {
    const yy = y - r + ((i * 37 + seed) % (r * 2));
    ctx.beginPath();
    ctx.ellipse(x, yy, r * 1.1, r * 0.16, 0.08 * ((i % 3) - 1), 0, Math.PI * 2);
    ctx.fillStyle = i % 2 ? planet.groundDark + '88' : planet.accent + '33';
    ctx.fill();
  }
  for (let i = 0; i < 5; i++) {
    const cx = x + (((i * 53 + seed) % 100) / 100 - 0.5) * r * 1.4;
    const cy = y + (((i * 91 + seed) % 100) / 100 - 0.5) * r * 1.4;
    circle(ctx, cx, cy, r * (0.08 + (i % 3) * 0.03), planet.groundDark + '66');
  }
  if (detail) {
    // Terminator shadow on the far side.
    const sh = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    sh.addColorStop(0, '#00000000');
    sh.addColorStop(1, '#00000088');
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = sh;
    ctx.fill();
  }
  ctx.restore();
  ring(ctx, x, y, r, planet.accent + '99', 1.5);
}

function drawStar(ctx, x, y, r, time) {
  const pulse = 1 + Math.sin(time * 1.4) * 0.02;
  const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 3.2);
  g.addColorStop(0, '#fff6d8');
  g.addColorStop(0.25, '#ffd76a');
  g.addColorStop(0.6, '#ff9d3c33');
  g.addColorStop(1, '#ff9d3c00');
  ctx.beginPath();
  ctx.arc(x, y, r * 3.2, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  circle(ctx, x, y, r * pulse, '#ffe9a8');
  circle(ctx, x, y, r * 0.72 * pulse, '#fffbe8');
  label(ctx, 'ILYRA', x, y - r - 18, '#ffd76a', 13);
}

function drawStation(ctx, x, y, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(time * 0.5) * 0.06);
  // Ring habitat.
  ring(ctx, 0, 0, 46, '#8fd0ff', 6);
  ring(ctx, 0, 0, 46, '#123a5c', 2);
  // Spokes and core.
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * 46, Math.sin(a) * 46);
    ctx.strokeStyle = '#8fd0ff';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  circle(ctx, 0, 0, 12, '#d8f0ff');
  circle(ctx, 0, 0, 6, '#1d5a7d');
  // Docking beacon blinks.
  if (Math.floor(time * 2) % 2 === 0) circle(ctx, 0, -52, 4, '#7dff9a');
  ctx.restore();
  label(ctx, 'HALCYON GATE', x, y + 66, '#9fd8ff', 12);
}

function drawWreck(ctx, x, y, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.5);
  ctx.strokeStyle = '#b8c4cc';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-34, -6);
  ctx.lineTo(10, -10);
  ctx.lineTo(34, 2);
  ctx.lineTo(4, 10);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-34, -6);
  ctx.lineTo(-46, -18);
  ctx.stroke();
  if (Math.floor(time * 1.5) % 2 === 0) circle(ctx, 8, -14, 3, '#ff5d5d');
  ctx.restore();
  label(ctx, 'SS MERIDIAN', x, y + 62, '#c4cdd4', 12);
}

function drawAnomaly(ctx, x, y, time) {
  const r = 30 + Math.sin(time * 2.2) * 5;
  const g = ctx.createRadialGradient(x, y, 4, x, y, r * 2.4);
  g.addColorStop(0, '#e8b8ff');
  g.addColorStop(0.4, '#9d4edd55');
  g.addColorStop(1, '#9d4edd00');
  ctx.beginPath();
  ctx.arc(x, y, r * 2.4, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    ring(ctx, x, y, r * (0.55 + i * 0.28) + Math.sin(time * 3 + i) * 3, '#d8a0ff' + (90 - i * 22), 1.5);
  }
  circle(ctx, x, y, 5, '#ffffff');
  label(ctx, 'THE WHISPER', x, y + 66, '#d8a0ff', 12);
}

function drawAsteroid(ctx, a) {
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(a.rot);
  ctx.beginPath();
  const pts = 8;
  for (let i = 0; i <= pts; i++) {
    const ang = (i / pts) * Math.PI * 2;
    const rr = a.radius * (0.75 + 0.25 * Math.sin(a.seed + i * 2.4));
    if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = '#5a5148';
  ctx.fill();
  ctx.strokeStyle = '#8a7f72';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle + Math.PI / 2);
  // Engine flame while thrusting.
  if (ship.thrusting) {
    const len = 26 + Math.random() * 14;
    const flame = ctx.createLinearGradient(0, 12, 0, 12 + len);
    flame.addColorStop(0, '#fff3b0');
    flame.addColorStop(0.5, '#ff9d3c');
    flame.addColorStop(1, '#ff5d3c00');
    ctx.beginPath();
    ctx.moveTo(-6, 12);
    ctx.lineTo(0, 12 + len);
    ctx.lineTo(6, 12);
    ctx.closePath();
    ctx.fillStyle = flame;
    ctx.fill();
  }
  // Hull: a swept survey dart with a glass canopy and survey stripe.
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(13, 12);
  ctx.lineTo(6, 8);
  ctx.lineTo(0, 12);
  ctx.lineTo(-6, 8);
  ctx.lineTo(-13, 12);
  ctx.closePath();
  ctx.fillStyle = '#e8eef4';
  ctx.fill();
  ctx.strokeStyle = '#7fa8c9';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -6, 4.5, 8, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#2e7fa8';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(4, -8);
  ctx.lineTo(-4, -8);
  ctx.closePath();
  ctx.fillStyle = '#ff9d3c';
  ctx.fill();
  ctx.restore();
  // Soft shield ring when the autopilot is steering.
  if (ship.autopilot) {
    ring(ctx, ship.x, ship.y, 30 + Math.sin(time * 4) * 2, '#7fd4e866', 1.5);
  }
}

function drawRangeRing(ctx, x, y, r, color) {
  ctx.setLineDash([6, 8]);
  ring(ctx, x, y, r, color, 1);
  ctx.setLineDash([]);
}

export function drawSpace(ctx, world, w, h) {
  const cam = world.camera;
  const zoom = cam.zoom;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2 - cam.x * zoom, h / 2 - cam.y * zoom);
  ctx.scale(zoom, zoom);

  // Nebulae first, then the starfield.
  for (const n of world.nebulae) {
    const g = ctx.createRadialGradient(n.x, n.y, 10, n.x, n.y, n.r);
    g.addColorStop(0, `hsla(${n.hue}, 70%, 55%, ${n.alpha})`);
    g.addColorStop(1, `hsla(${n.hue}, 70%, 55%, 0)`);
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
  }
  for (const s of world.stars) {
    const a = 0.35 + 0.65 * Math.abs(Math.sin(world.time * 0.7 + s.tw));
    circle(ctx, s.x, s.y, s.r, s.warm ? `rgba(255, 220, 160, ${a})` : `rgba(210, 230, 255, ${a})`);
  }

  drawStar(ctx, SYSTEM.star.x, SYSTEM.star.y, SYSTEM.star.radius, world.time);

  // Survey range rings around the station and the star.
  drawRangeRing(ctx, HOME_STATION.x, HOME_STATION.y, 320, '#7fd4e833');
  drawRangeRing(ctx, SYSTEM.star.x, SYSTEM.star.y, SYSTEM.star.radius + 260, '#ffd76a44');

  for (const p of PLANETS) drawPlanetBody(ctx, p, p.x, p.y, world.time, true);
  drawStation(ctx, HOME_STATION.x, HOME_STATION.y, world.time);
  for (const s of SITES) {
    if (s.kind === 'wreck') drawWreck(ctx, s.x, s.y, world.time);
    else drawAnomaly(ctx, s.x, s.y, world.time);
  }
  for (const a of world.asteroids) drawAsteroid(ctx, a);

  // Target marker + autopilot line.
  if (world.target) {
    const t = world.target;
    ring(ctx, t.x, t.y, (t.radius || 40) + 16 + Math.sin(world.time * 3) * 3, '#ffd76a', 2);
    label(ctx, t.name.toUpperCase(), t.x, t.y - (t.radius || 40) - 26, '#ffd76a', 12);
  }
  if (world.ship.autopilot) {
    ctx.setLineDash([4, 10]);
    ctx.beginPath();
    ctx.moveTo(world.ship.x, world.ship.y);
    ctx.lineTo(world.ship.autopilot.x, world.ship.autopilot.y);
    ctx.strokeStyle = '#7fd4e866';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  drawShip(ctx, world.ship, world.time);

  // Survey checkmarks on completed targets.
  for (const p of PLANETS) {
    if (world.surveyed.has(p.id)) {
      ctx.font = '700 20px system-ui, sans-serif';
      ctx.fillStyle = '#7dff9a';
      ctx.textAlign = 'center';
      ctx.fillText('✓', p.x + p.radius + 8, p.y - p.radius - 4);
    }
  }
  for (const s of SITES) {
    if (world.surveyed.has(s.id)) {
      ctx.font = '700 18px system-ui, sans-serif';
      ctx.fillStyle = '#7dff9a';
      ctx.textAlign = 'center';
      ctx.fillText('✓', s.x + 40, s.y - 30);
    }
  }
  ctx.restore();

  drawMinimap(ctx, world, w, h);
}

function drawMinimap(ctx, world, w, h) {
  const size = 168;
  const pad = 14;
  const x0 = w - size - pad; // bottom-right: the log owns the top-right
  const y0 = h - size - pad - 48; // above the bottom control hint, label above the box
  const scale = size / SYSTEM.worldSize;
  ctx.save();
  ctx.fillStyle = 'rgba(6, 14, 28, 0.82)';
  ctx.strokeStyle = 'rgba(140, 190, 235, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x0 - 6, y0 - 6, size + 12, size + 12, 8);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.rect(x0, y0, size, size);
  ctx.clip();
  circle(ctx, x0 + SYSTEM.star.x * scale, y0 + SYSTEM.star.y * scale, 5, '#ffd76a');
  for (const p of PLANETS) {
    circle(ctx, x0 + p.x * scale, y0 + p.y * scale, 4, p.accent);
    if (world.surveyed.has(p.id)) circle(ctx, x0 + p.x * scale, y0 + p.y * scale, 7, 'rgba(125,255,154,0.7)');
  }
  for (const s of SITES) {
    circle(ctx, x0 + s.x * scale, y0 + s.y * scale, 3, s.kind === 'wreck' ? '#c4cdd4' : '#d8a0ff');
  }
  circle(ctx, x0 + HOME_STATION.x * scale, y0 + HOME_STATION.y * scale, 4, '#9fd8ff');
  // Ship marker: white triangle pointing along its heading.
  ctx.save();
  ctx.translate(x0 + world.ship.x * scale, y0 + world.ship.y * scale);
  ctx.rotate(world.ship.angle + Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(4.5, 5);
  ctx.lineTo(-4.5, 5);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();
  ctx.restore();
  label(ctx, 'KESTREL REACH — SYSTEM MAP', x0 + size / 2, y0 - 10, '#9fc4d8', 10);
}

export function drawSurface(ctx, world, w, h) {
  const s = world.surface;
  const planet = s.planet;
  ctx.clearRect(0, 0, w, h);
  // Sky gradient in the planet's own colours, with a big low sun.
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, planet.sky);
  sky.addColorStop(0.55, planet.ground);
  sky.addColorStop(1, planet.groundDark);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const sunX = w * 0.78;
  const sunY = h * 0.2;
  const sun = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 130);
  sun.addColorStop(0, 'rgba(255, 240, 200, 0.95)');
  sun.addColorStop(0.3, 'rgba(255, 210, 120, 0.4)');
  sun.addColorStop(1, 'rgba(255, 210, 120, 0)');
  ctx.beginPath();
  ctx.arc(sunX, sunY, 130, 0, Math.PI * 2);
  ctx.fillStyle = sun;
  ctx.fill();

  // Distant hills, parallaxed by the rover position.
  const horizon = h * 0.62;
  ctx.save();
  ctx.fillStyle = planet.groundDark;
  for (const hill of s.hills) {
    const hx = w / 2 + (hill.x - s.rover.x * 0.55) * 0.9;
    ctx.beginPath();
    ctx.ellipse(hx, horizon + 6, hill.w, hill.h, 0, Math.PI, 0);
    ctx.fill();
  }
  ctx.restore();

  // Ground.
  const groundY = horizon + 60;
  ctx.fillStyle = planet.ground;
  ctx.fillRect(0, groundY, w, h - groundY);
  ctx.fillStyle = planet.groundDark;
  ctx.fillRect(0, groundY, w, 5);
  // Ground texture: speckles seeded by the planet.
  for (let i = 0; i < 130; i++) {
    const gx = ((i * 97 + planet.x) % w + w) % w;
    const gy = groundY + 12 + ((i * 53 + planet.y) % (h - groundY - 16));
    circle(ctx, gx, gy, 1.6, planet.accent + '55');
  }

  const toScreenX = (wx) => w / 2 + (wx - s.rover.x);
  // Rocks.
  for (const rock of s.rocks) {
    const sx = toScreenX(rock.x);
    if (sx < -40 || sx > w + 40) continue;
    ctx.beginPath();
    ctx.ellipse(sx, groundY - rock.r * 0.4, rock.r, rock.r * 0.7, 0, Math.PI, 0);
    ctx.fillStyle = planet.groundDark;
    ctx.fill();
  }
  // Sample nodes: glowing, pulsing.
  for (const node of s.nodes) {
    if (node.taken) continue;
    const sx = toScreenX(node.x);
    if (sx < -40 || sx > w + 40) continue;
    const pulse = 1 + Math.sin(world.time * 4 + node.pulse) * 0.18;
    const g = ctx.createRadialGradient(sx, groundY - 16, 2, sx, groundY - 16, 26 * pulse);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, planet.accent);
    g.addColorStop(1, planet.accent + '00');
    ctx.beginPath();
    ctx.arc(sx, groundY - 16, 26 * pulse, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.translate(sx, groundY - 16);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  }

  // The rover, centred. Its wheels sit on the ground line; hopping lifts it.
  const rx = w / 2;
  const ry = groundY - 14 - (150 - s.rover.y) * 0.9;
  ctx.save();
  ctx.translate(rx, ry);
  ctx.rotate(s.rover.angle);
  ctx.fillStyle = '#dfe7ee';
  ctx.beginPath();
  ctx.roundRect(-26, -12, 52, 16, 5);
  ctx.fill();
  ctx.strokeStyle = '#7fa8c9';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#2e7fa8';
  ctx.beginPath();
  ctx.roundRect(-8, -20, 22, 12, 4);
  ctx.fill();
  ctx.fillStyle = '#ff9d3c';
  ctx.fillRect(14, -8, 8, 4);
  // Wheels.
  ctx.fillStyle = '#222a30';
  circle(ctx, -16, 6, 8, '#222a30');
  circle(ctx, 16, 6, 8, '#222a30');
  ctx.fillStyle = '#8a7f72';
  circle(ctx, -16, 6, 3, '#8a7f72');
  circle(ctx, 16, 6, 3, '#8a7f72');
  // Mast + dish.
  ctx.strokeStyle = '#dfe7ee';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-2, -20);
  ctx.lineTo(-2, -30);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-2, -30, 6, Math.PI, 0);
  ctx.stroke();
  ctx.restore();

  // Surface banner, bottom-left (the HUD owns the top of the screen).
  ctx.textAlign = 'left';
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${planet.name.toUpperCase()} — SURFACE SURVEY`, 24, h - 66);
  ctx.font = '400 14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`${planet.surfaceNote}  Samples here: ${s.collected}/${planet.samples}`, 24, h - 42);
  ctx.fillText('Drive with A / D or ← / → — hop with W / Space — lift off with [X]', 24, h - 20);
}

export function drawTitleBackdrop(ctx, world, w, h) {
  // Slow pan across the system behind the title screen.
  const cx = 2000 + Math.sin(world.time * 0.05) * 500;
  const cy = 2000 + Math.cos(world.time * 0.04) * 400;
  const fake = { ...world, camera: { x: cx, y: cy, zoom: 0.55 }, ship: { ...world.ship, x: cx, y: cy, angle: -Math.PI / 2, thrusting: false, autopilot: null } };
  drawSpace(ctx, fake, w, h);
}

export function shipSpeedText(ship) {
  return `${Math.round(shipSpeed(ship))} u/s`;
}
