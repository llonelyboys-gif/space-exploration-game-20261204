// ship.js — the survey ship SV Kestrel: thrust, drift and autopilot.
// Physics are simple Newtonian: thrust accelerates, nothing stops the ship
// except counter-thrust or the brake, so a route is a real decision.
export function createShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose points up
    thrusting: false,
    autopilot: null, // { x, y, label } or null
  };
}

const TURN_RATE = 3.4; // radians per second
const THRUST = 240; // world units per second squared
const MAX_SPEED = 420;
const DRAG = 0.12; // faint drag so a dead ship eventually settles

export function updateShip(ship, input, dt, fuel) {
  ship.thrusting = false;
  let thrust = 0;

  if (ship.autopilot) {
    // Steer toward the waypoint; brake as it closes in so the ship arrives
    // and stops near the target instead of coasting past it.
    const dx = ship.autopilot.x - ship.x;
    const dy = ship.autopilot.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const speed = Math.hypot(ship.vx, ship.vy);
    // Stop only when close AND slow; otherwise brake from a full stopping
    // distance out so the ship arrives instead of coasting past the target.
    const stopDist = (speed * speed) / (2 * THRUST * 0.9) + 60;
    if (dist < 70 && speed < 80) {
      ship.autopilot = null;
    } else {
      const want = Math.atan2(dy, dx);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.angle += Math.max(-TURN_RATE * dt, Math.min(TURN_RATE * dt, diff));
      if (speed > 45 && dist < stopDist) {
        // Too fast to stop at the target: brake against the velocity.
        ship.vx -= (ship.vx / speed) * THRUST * 0.9 * dt;
        ship.vy -= (ship.vy / speed) * THRUST * 0.9 * dt;
        ship.thrusting = true;
      } else if (Math.abs(diff) < 0.5) {
        thrust = THRUST;
      }
    }
  } else {
    if (input.down('KeyA') || input.down('ArrowLeft')) ship.angle -= TURN_RATE * dt;
    if (input.down('KeyD') || input.down('ArrowRight')) ship.angle += TURN_RATE * dt;
    if (input.down('KeyW') || input.down('ArrowUp')) thrust = THRUST;
    if (input.down('KeyS') || input.down('ArrowDown')) {
      // Brake: thrust against the velocity vector.
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > 1) {
        ship.vx -= (ship.vx / speed) * THRUST * 0.9 * dt;
        ship.vy -= (ship.vy / speed) * THRUST * 0.9 * dt;
        ship.thrusting = true;
      }
    }
  }

  if (thrust > 0 && fuel > 0) {
    ship.vx += Math.cos(ship.angle) * thrust * dt;
    ship.vy += Math.sin(ship.angle) * thrust * dt;
    ship.thrusting = true;
  }

  // Gentle drag + speed cap, then integrate.
  ship.vx *= 1 - DRAG * dt;
  ship.vy *= 1 - DRAG * dt;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The system edge is a soft wall: bounce back with a warning.
  const margin = 120;
  const size = 4200;
  if (ship.x < margin) { ship.x = margin; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > size - margin) { ship.x = size - margin; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < margin) { ship.y = margin; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > size - margin) { ship.y = size - margin; ship.vy = -Math.abs(ship.vy) * 0.5; }

  return ship.thrusting;
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
