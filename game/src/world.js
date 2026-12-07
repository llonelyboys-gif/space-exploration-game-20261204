// world.js — the game state: resources, discoveries, log, asteroids, events.
// One object holds everything the renderer and the surface mode read, so a
// screenshot scene can be staged by filling it in and nothing else changes.
import { SYSTEM, PLANETS, SITES, HOME_STATION, ALL_TARGETS, MISSION, EVENT_TEXTS } from './data.js';
import { makeRng, hashString } from './rng.js';
import { createShip } from './ship.js';

export function createWorld() {
  const rng = makeRng(SYSTEM.seed);
  const stars = [];
  for (let i = 0; i < 900; i++) {
    stars.push({
      x: rng.range(0, SYSTEM.worldSize),
      y: rng.range(0, SYSTEM.worldSize),
      r: rng.range(0.6, 2.2),
      tw: rng.range(0, Math.PI * 2),
      warm: rng.chance(0.25),
    });
  }
  const nebulae = [];
  for (let i = 0; i < 14; i++) {
    nebulae.push({
      x: rng.range(200, SYSTEM.worldSize - 200),
      y: rng.range(200, SYSTEM.worldSize - 200),
      r: rng.range(220, 520),
      hue: rng.pick([265, 210, 320, 190, 15]),
      alpha: rng.range(0.05, 0.11),
    });
  }
  // The asteroid belt arcs between the inner planets and Karg, but leaves a
  // clear approach lane around every world and the station.
  const asteroids = [];
  let guard = 0;
  while (asteroids.length < 46 && guard < 600) {
    guard += 1;
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(1250, 1650);
    const x = 2000 + Math.cos(a) * r;
    const y = 2000 + Math.sin(a) * r * 0.9;
    const tooClose = [...PLANETS, HOME_STATION].some(
      (t) => Math.hypot(t.x - x, t.y - y) < (t.radius || 0) + 300,
    );
    if (tooClose) continue;
    asteroids.push({
      x,
      y,
      vx: rng.range(-14, 14),
      vy: rng.range(-14, 14),
      radius: rng.range(9, 26),
      rot: rng.range(0, Math.PI * 2),
      spin: rng.range(-0.4, 0.4),
      seed: rng.int(1, 99999),
    });
  }

  return {
    mode: 'title', // title | space | surface | won | lost
    time: 0,
    clock: 0, // mission elapsed seconds, shown in the HUD
    ship: createShip(HOME_STATION.x, HOME_STATION.y + 160),
    camera: { x: HOME_STATION.x, y: HOME_STATION.y + 160, zoom: 1 },
    fuel: MISSION.startFuel,
    hull: MISSION.startHull,
    credits: MISSION.startCredits,
    samples: { Ferrite: 0, 'Tidal Kelp': 0, 'Obsidian Glass': 0, 'Cryo-ice': 0 },
    surveyed: new Set(),
    landedPlanet: null,
    surface: null, // rover state while landed
    log: [],
    logSeq: 0,
    stars,
    nebulae,
    asteroids,
    events: [],
    eventTimer: 40,
    message: '',
    messageTimer: 0,
    endReason: '',
    stats: { distance: 0, scans: 0, landings: 0, samplesCollected: 0 },
    target: null, // currently selected target object
  };
}

export function missionTime(world) {
  const s = Math.floor(world.clock);
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function totalSamples(world) {
  return Object.values(world.samples).reduce((a, b) => a + b, 0);
}

export function surveyCount(world) {
  return world.surveyed.size;
}

export function logAdd(world, text, kind) {
  world.logSeq += 1;
  world.log.unshift({
    n: world.logSeq,
    t: missionTime(world),
    text,
    kind: kind || 'info',
  });
  if (world.log.length > 40) world.log.length = 40;
}

export function setMessage(world, text, seconds) {
  world.message = text;
  world.messageTimer = seconds || 4;
}

export function nearestTarget(world, maxDist) {
  const { x, y } = world.ship;
  let best = null;
  let bestD = maxDist || Infinity;
  for (const t of ALL_TARGETS) {
    const d = Math.hypot(t.x - x, t.y - y) - (t.radius || 0);
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return best ? { target: best, edgeDist: bestD } : null;
}

export function scanTarget(world) {
  const near = nearestTarget(world, 300);
  if (!near) {
    setMessage(world, 'Nothing in scan range — fly closer to a world or site.');
    return false;
  }
  const t = near.target;
  if (t.kind === 'station') {
    setMessage(world, 'Halcyon Gate: dock with [F] to refuel, repair and sell samples.');
    return false;
  }
  if (world.surveyed.has(t.id)) {
    setMessage(world, `${t.name} already surveyed — land with [L] to collect samples.`);
    return false;
  }
  world.surveyed.add(t.id);
  world.stats.scans += 1;
  if (t.kind === 'planet') {
    logAdd(world, `Surveyed ${t.name}: ${t.surveyText}`, 'survey');
    logAdd(world, `${t.name} holds ${t.resource}. Land with [L] to collect it.`, 'info');
  } else {
    logAdd(world, `Surveyed ${t.name}: ${t.surveyText}`, 'survey');
    if (t.reward) {
      world.credits += t.reward.credits;
      logAdd(world, t.reward.note, 'credit');
    }
  }
  setMessage(world, `${t.name} surveyed! (${surveyCount(world)}/6 targets)`, 5);
  return true;
}

export function beginLanding(world) {
  const near = nearestTarget(world, 320);
  if (!near || near.target.kind !== 'planet') {
    setMessage(world, 'No landable world in range — approach a planet first.');
    return false;
  }
  const planet = near.target;
  if (!world.surveyed.has(planet.id)) {
    setMessage(world, `Scan ${planet.name} first with [E] before landing.`);
    return false;
  }
  world.landedPlanet = planet;
  world.mode = 'surface';
  world.stats.landings += 1;
  world.surface = makeSurface(planet);
  logAdd(world, `Landed on ${planet.name}. Rover deployed.`, 'info');
  setMessage(world, `${planet.name} — ${planet.surfaceNote}`, 6);
  return true;
}

export function makeSurface(planet) {
  const rng = makeRng(hashString(planet.id) ^ SYSTEM.seed);
  const nodes = [];
  for (let i = 0; i < planet.samples; i++) {
    nodes.push({
      x: rng.range(-520, 520),
      y: rng.range(-140, 120),
      taken: false,
      pulse: rng.range(0, Math.PI * 2),
    });
  }
  const rocks = [];
  for (let i = 0; i < 26; i++) {
    rocks.push({ x: rng.range(-560, 560), y: rng.range(-170, 140), r: rng.range(6, 20) });
  }
  const hills = [];
  for (let i = 0; i < 9; i++) {
    hills.push({ x: rng.range(-600, 600), h: rng.range(20, 70), w: rng.range(120, 260) });
  }
  return {
    planet,
    rover: { x: 0, y: 40, vx: 0, vy: 0, angle: 0, grounded: true },
    nodes,
    rocks,
    hills,
    collected: 0,
    groundY: 150,
  };
}

export function dockAtStation(world) {
  const near = nearestTarget(world, 320);
  if (!near || near.target.kind !== 'station') {
    setMessage(world, 'No station in range — fly to Halcyon Gate to dock.');
    return false;
  }
  // Sell samples first, then refuel and repair as far as credits allow.
  let sold = 0;
  for (const key of Object.keys(world.samples)) {
    if (world.samples[key] > 0) {
      sold += world.samples[key] * MISSION.sampleValue;
      world.samples[key] = 0;
    }
  }
  if (sold > 0) {
    world.credits += sold;
    logAdd(world, `Sold samples at Halcyon Gate (+${sold} cr).`, 'credit');
  }
  const fuelNeed = 100 - world.fuel;
  const fuelBuy = Math.min(fuelNeed, Math.floor(world.credits / MISSION.refuelCostPerUnit));
  if (fuelBuy > 0) {
    world.fuel += fuelBuy;
    world.credits -= Math.round(fuelBuy * MISSION.refuelCostPerUnit);
    logAdd(world, `Refuelled ${fuelBuy} units at Halcyon Gate.`, 'info');
  }
  const hullNeed = 100 - world.hull;
  const hullBuy = Math.min(hullNeed, Math.floor(world.credits / MISSION.repairCostPerUnit));
  if (hullBuy > 0) {
    world.hull += hullBuy;
    world.credits -= Math.round(hullBuy * MISSION.repairCostPerUnit);
    logAdd(world, `Hull repaired ${hullBuy} points.`, 'info');
  }
  if (sold === 0 && fuelBuy === 0 && hullBuy === 0) {
    setMessage(world, 'Halcyon Gate: tanks full, hull sound, nothing to sell.');
  } else {
    setMessage(world, 'Docked at Halcyon Gate — fuel, repairs and sales complete.', 5);
  }
  checkWin(world);
  return true;
}

export function checkWin(world) {
  if (world.mode === 'won' || world.mode === 'lost') return false;
  const near = nearestTarget(world, 340);
  const atHome = near && near.target.kind === 'station';
  if (surveyCount(world) >= MISSION.surveyToWin
    && world.stats.samplesCollected >= MISSION.samplesToWin && atHome) {
    world.mode = 'won';
    world.endReason = 'Survey complete — all six targets charted and twelve samples home.';
    logAdd(world, 'MISSION COMPLETE: the Ilyra survey is filed. Kestrel Reach is mapped.', 'win');
    return true;
  }
  return false;
}

export function checkLose(world) {
  if (world.mode === 'won' || world.mode === 'lost') return false;
  if (world.hull <= 0) {
    world.mode = 'lost';
    world.endReason = 'Hull breached — the Kestrel is lost among the stars.';
    logAdd(world, 'Hull failure. Emergency beacon launched.', 'bad');
    return true;
  }
  if (world.fuel <= 0 && world.credits < MISSION.rescueCost) {
    world.mode = 'lost';
    world.endReason = 'Out of fuel and out of credits — no rescue can reach you.';
    logAdd(world, 'Fuel exhausted. No rescue possible.', 'bad');
    return true;
  }
  return false;
}

export function triggerEvent(world) {
  const rng = makeRng(hashString('event' + Math.floor(world.clock)) ^ SYSTEM.seed);
  const ev = EVENT_TEXTS[rng.int(0, EVENT_TEXTS.length - 1)];
  if (ev.id === 'flare') {
    world.hull = Math.max(0, world.hull - 6);
    logAdd(world, `${ev.title}: ${ev.text}`, 'bad');
  } else if (ev.id === 'shower') {
    logAdd(world, `${ev.title}: ${ev.text}`, 'warn');
    for (const a of world.asteroids) {
      a.vx += rng.range(-20, 20);
      a.vy += rng.range(-20, 20);
    }
  } else {
    logAdd(world, `${ev.title}: ${ev.text}`, 'info');
  }
  world.events.push(ev.id);
}

export function updateWorld(world, dt, input) {
  world.time += dt;
  world.clock += dt;
  if (world.messageTimer > 0) world.messageTimer -= dt;

  // Ambient events every ~45 seconds of flight.
  world.eventTimer -= dt;
  if (world.eventTimer <= 0) {
    world.eventTimer = 45;
    triggerEvent(world);
  }

  // Asteroids drift and wrap inside the belt ring.
  for (const a of world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.spin * dt;
    const d = Math.hypot(a.x - 2000, (a.y - 2000) / 0.9);
    if (d > 1750 || d < 1100) {
      a.vx = -a.vx;
      a.vy = -a.vy;
    }
  }

  // Star scoop: flying close to Ilyra slowly refills the tanks.
  const starD = Math.hypot(world.ship.x - SYSTEM.star.x, world.ship.y - SYSTEM.star.y);
  if (starD < SYSTEM.star.radius + 260) {
    world.fuel = Math.min(100, world.fuel + 2.5 * dt);
    if (Math.floor(world.time) % 5 === 0) setMessage(world, 'Solar scoop active — refuelling from Ilyra.', 2);
  }
  if (starD < SYSTEM.star.radius + 40) {
    world.hull = Math.max(0, world.hull - 8 * dt);
    setMessage(world, 'WARNING: too close to Ilyra — hull burning!', 2);
  }

  // Asteroid impacts.
  for (const a of world.asteroids) {
    const d = Math.hypot(a.x - world.ship.x, a.y - world.ship.y);
    if (d < a.radius + 14) {
      world.hull = Math.max(0, world.hull - 14);
      logAdd(world, `Asteroid strike! Hull ${Math.round(world.hull)}.`, 'bad');
      setMessage(world, 'Asteroid strike! Hull damaged.', 3);
      // Shove the ship clear so one rock cannot hit twice in a row.
      const push = 60;
      const nx = (world.ship.x - a.x) / (d || 1);
      const ny = (world.ship.y - a.y) / (d || 1);
      world.ship.x += nx * push;
      world.ship.y += ny * push;
      world.ship.vx += nx * 120;
      world.ship.vy += ny * 120;
      a.vx = -a.vx;
      a.vy = -a.vy;
      break;
    }
  }

  // Fuel burn while thrusting, plus a slow life-support trickle.
  if (world.ship.thrusting) {
    world.fuel = Math.max(0, world.fuel - MISSION.fuelPerThrust * 60 * dt);
  }
  world.fuel = Math.max(0, world.fuel - MISSION.fuelPerSecond * dt * 0.2);

  world.stats.distance += Math.hypot(world.ship.vx, world.ship.vy) * dt;
  checkLose(world);
}
