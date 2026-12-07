// main.js — Kestrel Reach: the game loop, screens, HUD and mission flow.
// Space mode: fly, scan, land, dock. Surface mode: drive the rover.
// ?shot=title|orbit|surface|victory stages a deterministic scene for the
// maker's screenshots; normal play always starts on the title screen.
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createWorld, logAdd, setMessage, scanTarget, beginLanding, dockAtStation, checkWin, checkLose, updateWorld, nearestTarget, totalSamples, surveyCount, missionTime } from './world.js';
import { updateShip } from './ship.js';
import { updateSurface, liftOff } from './surface.js';
import { setupCanvas, drawSpace, drawSurface, drawTitleBackdrop, shipSpeedText } from './render.js';
import { ALL_TARGETS, MISSION, PLANETS } from './data.js';

const canvas = document.getElementById('game');
const audio = createAudio();
const input = createInput(canvas);
const world = createWorld();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

// --- DOM handles -----------------------------------------------------------
const $ = (id) => document.getElementById(id);
const hud = $('hud');
const logList = $('log-list');
const msgBar = $('message');
const promptBar = $('prompt');
const titleScreen = $('title-screen');
const endScreen = $('end-screen');
const endTitle = $('end-title');
const endText = $('end-text');
const endStats = $('end-stats');

let lastTime = performance.now();
let lastLogRendered = -1;
let paused = false;

function fmt(n) {
  return Math.round(n).toLocaleString('en-US');
}

function updateHud() {
  $('stat-fuel').textContent = `${Math.round(world.fuel)}`;
  $('bar-fuel').style.width = `${Math.max(0, world.fuel)}%`;
  $('stat-hull').textContent = `${Math.round(world.hull)}`;
  $('bar-hull').style.width = `${Math.max(0, world.hull)}%`;
  $('stat-credits').textContent = fmt(world.credits);
  $('stat-samples').textContent = `${totalSamples(world)} / ${MISSION.samplesToWin}`;
  $('stat-survey').textContent = `${surveyCount(world)} / 6`;
  $('stat-speed').textContent = shipSpeedText(world.ship);
  $('stat-time').textContent = missionTime(world);
  const tgt = world.target;
  $('stat-target').textContent = tgt ? tgt.name : '—';
  $('bar-fuel').className = 'bar-fill' + (world.fuel < 25 ? ' low' : '');
  $('bar-hull').className = 'bar-fill' + (world.hull < 30 ? ' low' : '');
  // Sample breakdown chips.
  const chips = Object.entries(world.samples)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => `${k} ${v}`)
    .join(' · ');
  $('stat-cargo').textContent = chips || 'Cargo empty';
}

function renderLog() {
  if (world.logSeq === lastLogRendered) return;
  lastLogRendered = world.logSeq;
  logList.innerHTML = '';
  for (const entry of world.log.slice(0, 12)) {
    const li = document.createElement('li');
    li.className = `log-${entry.kind}`;
    li.textContent = `[${entry.t}] ${entry.text}`;
    logList.appendChild(li);
  }
}

function updatePrompt() {
  if (world.mode !== 'space') {
    promptBar.textContent = '';
    promptBar.style.display = 'none';
    return;
  }
  const near = nearestTarget(world, 340);
  let text = '';
  if (near) {
    const t = near.target;
    if (t.kind === 'station') text = '[F] Dock at Halcyon Gate — refuel · repair · sell samples';
    else if (t.kind === 'planet' && !world.surveyed.has(t.id)) text = `[E] Scan ${t.name}`;
    else if (t.kind === 'planet') text = `[L] Land on ${t.name} — collect ${t.resource}`;
    else if (!world.surveyed.has(t.id)) text = `[E] Scan ${t.name}`;
    else text = `${t.name} surveyed ✓`;
  } else if (world.ship.autopilot) {
    text = 'Autopilot engaged — click anywhere to cancel';
  } else {
    text = 'W/S thrust & brake · A/D steer · click a world to fly there';
  }
  promptBar.textContent = text;
  promptBar.style.display = text ? 'block' : 'none';
}

function showEnd(won) {
  endScreen.style.display = 'flex';
  endTitle.textContent = won ? 'SURVEY COMPLETE' : 'MISSION LOST';
  endTitle.className = won ? 'win' : 'lose';
  endText.textContent = world.endReason;
  endStats.innerHTML =
    `Targets surveyed <b>${surveyCount(world)}/6</b> · ` +
    `Samples collected <b>${world.stats.samplesCollected}</b> · ` +
    `Distance flown <b>${fmt(world.stats.distance / 1000)}k u</b> · ` +
    `Mission time <b>${missionTime(world)}</b> · ` +
    `Credits <b>${fmt(world.credits)}</b>`;
}

function hideScreens() {
  titleScreen.style.display = 'none';
  endScreen.style.display = 'none';
}

function startGame() {
  audio.unlock();
  hideScreens();
  if (world.mode === 'title') {
    world.mode = 'space';
    logAdd(world, 'SV Kestrel departs Halcyon Gate. Survey all six targets, collect 12 samples, return home.', 'info');
    logAdd(world, 'Tip: click a planet on the map to autopilot there. Scan with [E], land with [L].', 'info');
  }
}

function restartGame() {
  const fresh = createWorld();
  Object.assign(world, fresh);
  world.mode = 'space';
  hideScreens();
  logAdd(world, 'New survey launched from Halcyon Gate.', 'info');
  input.clearTransient();
}

// --- Screenshot staging ---------------------------------------------------
function stageShot(kind) {
  hideScreens();
  audio.setMuted(true);
  if (kind === 'title') {
    world.mode = 'title';
    titleScreen.style.display = 'flex';
    return;
  }
  if (kind === 'orbit') {
    world.mode = 'space';
    const thessa = PLANETS[1];
    world.ship.x = thessa.x - 320;
    world.ship.y = thessa.y + 190;
    world.ship.vx = 60;
    world.ship.vy = -30;
    world.ship.angle = -0.6;
    world.ship.thrusting = true;
    world.ship.autopilot = { x: thessa.x, y: thessa.y, label: 'Thessa' };
    world.camera.zoom = 1;
    world.target = thessa;
    world.fuel = 78;
    world.hull = 92;
    world.credits = 134;
    world.samples = { Ferrite: 2, 'Tidal Kelp': 1, 'Obsidian Glass': 0, 'Cryo-ice': 0 };
    world.surveyed.add('veyl');
    world.surveyed.add('meridian');
    world.clock = 312;
    logAdd(world, 'Surveyed Veyl: Dune seas of rust-red sand. Ferrite veins glitter in the troughs.', 'survey');
    logAdd(world, 'Collected Ferrite sample on Veyl (+1).', 'info');
    logAdd(world, 'Salvaged the Meridian log core (+40 cr).', 'credit');
    logAdd(world, 'Surveyed SS Meridian: A derelict survey ship, dark for forty years.', 'survey');
    logAdd(world, 'Solar scoop active — refuelling from Ilyra.', 'info');
    logAdd(world, 'SV Kestrel departs Halcyon Gate. Survey all six targets, collect 12 samples, return home.', 'info');
    return;
  }
  if (kind === 'surface') {
    world.mode = 'space';
    const karg = PLANETS[2];
    world.ship.x = karg.x;
    world.ship.y = karg.y - karg.radius - 130;
    world.surveyed.add('karg');
    world.fuel = 64;
    world.hull = 88;
    world.credits = 96;
    world.samples = { Ferrite: 3, 'Tidal Kelp': 2, 'Obsidian Glass': 1, 'Cryo-ice': 0 };
    world.clock = 486;
    logAdd(world, 'Surveyed Karg: Fresh lava flows under a sulphur haze.', 'survey');
    if (beginLanding(world)) {
      world.surface.rover.x = -120;
      world.surface.nodes[0].taken = true;
      world.surface.collected = 1;
    }
    return;
  }
  if (kind === 'victory') {
    world.mode = 'won';
    world.endReason = 'Survey complete — all six targets charted and twelve samples home.';
    for (const t of ALL_TARGETS) world.surveyed.add(t.id);
    world.stats.samplesCollected = 12;
    world.stats.distance = 184000;
    world.clock = 1247;
    world.fuel = 41;
    world.hull = 76;
    world.credits = 312;
    world.samples = { Ferrite: 3, 'Tidal Kelp': 3, 'Obsidian Glass': 3, 'Cryo-ice': 3 };
    logAdd(world, 'MISSION COMPLETE: the Ilyra survey is filed. Kestrel Reach is mapped.', 'win');
    logAdd(world, 'Recorded the Whisper signal (+60 cr).', 'credit');
    logAdd(world, 'Sold samples at Halcyon Gate (+144 cr).', 'credit');
    showEnd(true);
    return;
  }
}

// --- Input handling ---------------------------------------------------------
function handleClicks() {
  for (const click of input.takeClicks()) {
    if (world.mode === 'title') {
      startGame();
      continue;
    }
    if (world.mode === 'won' || world.mode === 'lost') continue;
    if (world.mode === 'surface') continue;
    // Space mode: clicking picks the nearest target within 90 world units of
    // the click, else sets an autopilot waypoint there.
    const rect = canvas.getBoundingClientRect();
    const cam = world.camera;
    const wx = cam.x + (click.x - rect.width / 2) / cam.zoom;
    const wy = cam.y + (click.y - rect.height / 2) / cam.zoom;
    let best = null;
    let bestD = 120;
    for (const t of ALL_TARGETS) {
      const d = Math.hypot(t.x - wx, t.y - wy);
      if (d < bestD + (t.radius || 0)) {
        bestD = d;
        best = t;
      }
    }
    if (best) {
      world.target = best;
      world.ship.autopilot = { x: best.x, y: best.y, label: best.name };
      setMessage(world, `Autopilot: ${best.name}`, 3);
    } else {
      world.target = null;
      world.ship.autopilot = { x: wx, y: wy, label: 'Waypoint' };
      setMessage(world, 'Autopilot: waypoint set', 2);
    }
  }
  const wheel = input.takeWheel();
  if (wheel !== 0 && world.mode === 'space') {
    world.camera.zoom = Math.max(0.55, Math.min(1.6, world.camera.zoom - wheel * 0.0006));
  }
}

function handleKeys() {
  if (input.pressed('Enter')) {
    if (world.mode === 'title') startGame();
    else if (world.mode === 'won' || world.mode === 'lost') restartGame();
  }
  if (input.pressed('KeyM')) {
    audio.setMuted(!audio.isMuted());
    setMessage(world, audio.isMuted() ? 'Sound muted [M]' : 'Sound on [M]', 2);
  }
  if (input.pressed('KeyP') && (world.mode === 'space' || world.mode === 'surface')) {
    paused = !paused;
    setMessage(world, paused ? 'Paused — [P] to resume' : 'Resumed', 2);
  }
  if (world.mode === 'space') {
    if (input.pressed('KeyE')) {
      if (scanTarget(world)) audio.scan();
    }
    if (input.pressed('KeyL')) {
      if (beginLanding(world)) audio.land();
    }
    if (input.pressed('KeyF')) {
      if (dockAtStation(world)) audio.dock();
    }
  } else if (world.mode === 'surface') {
    if (input.pressed('KeyX')) {
      const res = liftOff(world);
      if (res) {
        audio.land();
        logAdd(world, `Lifted off ${res.planet.name} with ${res.got} sample${res.got === 1 ? '' : 's'}.`, 'info');
        setMessage(world, `Lifted off ${res.planet.name}. Return to Halcyon Gate when the survey is done.`, 4);
        checkWin(world);
      }
    }
  }
  if ((world.mode === 'won' || world.mode === 'lost') && input.pressed('KeyR')) {
    restartGame();
  }
}

// --- Main loop ---------------------------------------------------------------
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  handleKeys();
  handleClicks();

  const { ctx, w, h } = setupCanvas(canvas);

  if (!paused) {
    if (world.mode === 'space') {
      updateShip(world.ship, input, dt, world.fuel);
      updateWorld(world, dt, input);
      audio.setThrust(world.ship.thrusting);
    } else if (world.mode === 'surface') {
      const picked = updateSurface(world, input, dt);
      if (picked) {
        audio.pickup();
        logAdd(world, `Collected ${picked.picked} sample on ${world.landedPlanet.name} (+1).`, 'info');
        setMessage(world, `${picked.picked} sample secured (${world.surface.collected}/${world.landedPlanet.samples} here).`, 3);
        if (world.surface.collected >= world.landedPlanet.samples) {
          audio.discovery();
          logAdd(world, `${world.landedPlanet.name} fully sampled. Lift off with [X].`, 'survey');
        }
      }
      world.clock += dt;
      world.time += dt;
      if (world.messageTimer > 0) world.messageTimer -= dt;
    } else {
      world.time += dt;
      audio.setThrust(false);
    }
  }

  // Camera follows the ship smoothly.
  if (world.mode === 'space') {
    const cam = world.camera;
    cam.x += (world.ship.x - cam.x) * Math.min(1, dt * 4);
    cam.y += (world.ship.y - cam.y) * Math.min(1, dt * 4);
  }

  // Draw.
  if (world.mode === 'title') drawTitleBackdrop(ctx, world, w, h);
  else if (world.mode === 'surface') drawSurface(ctx, world, w, h);
  else drawSpace(ctx, world, w, h);

  // HUD + log + messages.
  const inGame = world.mode === 'space' || world.mode === 'surface';
  hud.style.display = inGame ? 'block' : 'none';
  $('log-panel').style.display = inGame ? 'block' : 'none';
  $('controls-hint').style.display = world.mode === 'space' ? 'block' : 'none';
  if (inGame) {
    updateHud();
    renderLog();
    updatePrompt();
  }
  if (world.messageTimer > 0 && world.message) {
    msgBar.textContent = world.message;
    msgBar.style.display = 'block';
  } else {
    msgBar.style.display = 'none';
  }

  // End screens appear once, when the mode flips.
  if ((world.mode === 'won' || world.mode === 'lost') && endScreen.style.display !== 'flex') {
    audio.setThrust(false);
    if (world.mode === 'won') audio.discovery();
    else audio.warning();
    showEnd(world.mode === 'won');
  }

  requestAnimationFrame(frame);
}

// Buttons on the overlays.
$('start-button').addEventListener('click', () => {
  audio.unlock();
  startGame();
});
$('restart-button').addEventListener('click', () => restartGame());
$('how-button').addEventListener('click', () => {
  $('how-panel').style.display = $('how-panel').style.display === 'block' ? 'none' : 'block';
});

// First user gesture unlocks audio anywhere on the page.
window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
window.addEventListener('keydown', () => audio.unlock(), { once: true });

// Debug handle for playtesting (read-only from the console).
window.__kestrel = world;

if (shot) stageShot(shot);
requestAnimationFrame(frame);
