// The survey ship: thrust, turn, drift and brake. Fuel only burns while the
// engines are lit, so coasting is free and a route is a decision about thrust.
import { SHIP, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';

/** A fresh ship, parked at the survey's home anchorage, nose toward the Reach. */
export function createShip() {
  return {
    x: 1800,
    y: 1650,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // facing up-map, toward the star
    thrusting: false,
    braking: false,
    exhaust: 0, // 0..1 flame strength, eased for the renderer
  };
}

/**
 * Steer the ship for one step. `steer` is -1/0/1 (turn), `thrust` and `brake`
 * are booleans. Returns the fuel burned this step, so the caller owns the tank.
 */
export function steerShip(ship, steer, thrust, brake, dt) {
  ship.angle += steer * SHIP.turn * dt;
  ship.thrusting = thrust;
  ship.braking = brake;
  let burned = 0;
  if (thrust) {
    ship.vx += Math.cos(ship.angle) * SHIP.accel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.accel * dt;
    burned += 1.1 * dt;
  }
  if (brake) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const cut = Math.min(speed, SHIP.accel * 0.7 * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
      burned += 0.4 * dt;
    }
  }
  // Gentle drag keeps drift readable without ever stopping the ship dead.
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  // The Reach has an edge: bounce softly off it instead of leaving the map.
  if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_WIDTH - 40) { ship.x = WORLD_WIDTH - 40; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_HEIGHT - 40) { ship.y = WORLD_HEIGHT - 40; ship.vy = -Math.abs(ship.vy) * 0.5; }
  ship.exhaust += ((thrust ? 1 : 0) - ship.exhaust) * Math.min(1, dt * 10);
  return burned;
}

/** Current speed, for the HUD and the autopilot. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/** Angle from the ship to a point, for steering toward it. */
export function angleTo(ship, x, y) {
  return Math.atan2(y - ship.y, x - ship.x);
}

/** Smallest signed turn from the ship's nose to a target angle. */
export function angleDifference(from, to) {
  let diff = to - from;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}
