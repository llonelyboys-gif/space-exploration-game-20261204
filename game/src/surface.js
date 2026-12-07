// surface.js — the rover: drive across a landed planet, collect its samples.
// The rover is a small physics body on a side view: throttle, brake, a little
// hop over rocks, and a sample node that pops when the rover rolls over it.
import { MISSION } from './data.js';

export function updateSurface(world, input, dt) {
  const s = world.surface;
  if (!s) return;
  const rover = s.rover;
  const accel = 420;
  const maxSpeed = 260;

  if (input.down('KeyA') || input.down('ArrowLeft')) rover.vx -= accel * dt;
  if (input.down('KeyD') || input.down('ArrowRight')) rover.vx += accel * dt;
  if (input.down('KeyS') || input.down('ArrowDown')) rover.vx *= 1 - 6 * dt;
  if ((input.down('KeyW') || input.down('ArrowUp') || input.down('Space')) && rover.grounded) {
    rover.vy = -260;
    rover.grounded = false;
  }

  rover.vx *= 1 - 0.6 * dt;
  if (rover.vx > maxSpeed) rover.vx = maxSpeed;
  if (rover.vx < -maxSpeed) rover.vx = -maxSpeed;
  rover.x += rover.vx * dt;
  rover.y += rover.vy * dt;
  rover.vy += 520 * dt; // planet gravity pulls the rover back down
  rover.angle = rover.vx * 0.0012;

  // Ground is a flat strip; rocks are bumps the rover hops over.
  const ground = s.groundY;
  if (rover.y >= ground) {
    rover.y = ground;
    rover.vy = 0;
    rover.grounded = true;
  }
  // World edges: the survey zone is fenced by a beacon line.
  if (rover.x < -580) { rover.x = -580; rover.vx = Math.abs(rover.vx) * 0.4; }
  if (rover.x > 580) { rover.x = 580; rover.vx = -Math.abs(rover.vx) * 0.4; }

  // Rock bumps slow the rover; sample nodes are collected on contact.
  for (const rock of s.rocks) {
    const dx = rock.x - rover.x;
    const dy = ground - rover.y;
    if (Math.abs(dx) < rock.r + 12 && dy < rock.r + 8 && rover.grounded) {
      rover.vx *= 0.92;
    }
  }
  for (const node of s.nodes) {
    if (node.taken) continue;
    const dx = node.x - rover.x;
    const dy = node.y - rover.y;
    if (Math.hypot(dx, dy) < 42) {
      node.taken = true;
      s.collected += 1;
      world.stats.samplesCollected += 1;
      world.samples[s.planet.resource] = (world.samples[s.planet.resource] || 0) + 1;
      return { picked: s.planet.resource };
    }
  }
  return null;
}

export function liftOff(world) {
  if (!world.surface) return false;
  const planet = world.landedPlanet;
  const got = world.surface.collected;
  world.surface = null;
  world.landedPlanet = null;
  world.mode = 'space';
  // Park the ship just above the planet so the player sees where they were.
  world.ship.x = planet.x;
  world.ship.y = planet.y - planet.radius - 130;
  world.ship.vx = 0;
  world.ship.vy = 0;
  world.ship.angle = -Math.PI / 2;
  return { planet, got };
}
