// Scanning: hold the scan key (or click) near a world and the ring closes in.
// A finished scan reveals what the world holds, pays its data, and — for a cache —
// refills the tank. Hazards punish lingering: their reach drains fuel.
import {
  CACHE_FUEL, FUEL_MAX, HAZARD_DRAIN, HAZARD_RANGE, KIND_CACHE, KIND_HAZARD,
  SCAN_FUEL_COST, SCAN_RANGE, SCAN_SECONDS,
} from './config.js';
import { distance, worldWithin } from './star-map.js';

export const EVENT_SCANNED = 1;
export const EVENT_HAZARD = 2;

/** A fresh scan state: nothing being scanned. */
export function createScan() {
  return { world: null, progress: 0, active: false };
}

/**
 * Advance the scan for one step. `wantScan` is true while the player holds the
 * scan control. Returns an event mask; when EVENT_SCANNED is set, the scan that
 * just finished is in `scan.world` and the caller applies its discovery.
 */
export function updateScan(state, wantScan, dt) {
  const scan = state.scan;
  const ship = state.ship;
  let events = 0;
  // Hazards drain fuel while the ship lingers inside their reach, scanned or not.
  for (const world of state.map.worlds) {
    if (world.kind !== KIND_HAZARD) continue;
    if (distance(ship.x, ship.y, world.x, world.y) < world.radius + HAZARD_RANGE) {
      state.fuel = Math.max(0, state.fuel - HAZARD_DRAIN * dt);
      state.hazardWarning = 1.5; // seconds the warning stays lit
      events |= EVENT_HAZARD;
    }
  }
  const near = worldWithin(state.map, ship.x, ship.y, SCAN_RANGE);
  if (wantScan && near && !near.scanned) {
    if (scan.world !== near) {
      scan.world = near;
      scan.progress = 0;
    }
    scan.active = true;
    scan.progress += dt / SCAN_SECONDS;
    if (scan.progress >= 1) {
      scan.progress = 1;
      scan.active = false;
      events |= EVENT_SCANNED;
    }
  } else {
    scan.active = false;
    if (!near || near.scanned) {
      scan.world = null;
      scan.progress = 0;
    }
  }
  return events;
}

/**
 * Apply a finished scan: mark the world surveyed, pay its data, refill from a
 * cache, charge the scan's fuel. Returns the discovery record for the log.
 */
export function applyDiscovery(state) {
  const world = state.scan.world;
  world.scanned = true;
  state.data += world.data;
  state.sites += 1;
  let fuelGain = 0;
  if (world.kind === KIND_CACHE) {
    fuelGain = Math.min(CACHE_FUEL, FUEL_MAX - state.fuel);
    state.fuel = Math.min(FUEL_MAX, state.fuel + CACHE_FUEL);
  }
  state.fuel = Math.max(0, state.fuel - SCAN_FUEL_COST);
  state.scan.world = null;
  state.scan.progress = 0;
  return { world, fuelGain };
}
