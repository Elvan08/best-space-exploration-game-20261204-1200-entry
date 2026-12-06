// The Lastlight Flare: Emberlast's eruptions, as a small state machine the
// game loop advances. Calm → warn (the star screams, the player runs for a
// world) → sweep (the plasma front expands from the star and resolves the
// ship exactly once, when it reaches the ship's distance) → calm again.
// Timing is a pure function of mission time — no randomness — so a seed's
// mission always flares on the same seconds.
import {
  FLARE_DRAIN, FLARE_FIRST_AT, FLARE_MAX_RADIUS, FLARE_PERIOD, FLARE_SPEED,
  FLARE_WARN_SECONDS, SHELTER_SLACK, STAR,
} from './config.js';
import { distance } from './star-map.js';

export const EVENT_FLARE_HIT = 1;
export const EVENT_FLARE_SHELTERED = 2;
export const EVENT_FLARE_WARN = 4;

/** A fresh flare cycle: calm, first eruption already scheduled. */
export function createFlare() {
  return {
    phase: 'calm', // calm | warn | sweep
    nextAt: FLARE_FIRST_AT,
    warnLeft: 0,
    radius: 0,
    resolved: false, // the front has already judged this ship on this sweep
    shelterWorld: null, // the world whose lee saved the ship, when sheltered
  };
}

/** The world sheltering the ship right now, or null in open space. */
export function shelterAt(state) {
  const ship = state.ship;
  for (const world of state.map.worlds) {
    if (distance(ship.x, ship.y, world.x, world.y) < world.radius + SHELTER_SLACK) return world;
  }
  return null;
}

/**
 * Advance the flare one step. Returns an event mask: EVENT_FLARE_WARN on the
 * single step where calm turns to warn (the moment the klaxon sounds),
 * EVENT_FLARE_HIT when the front catches the ship in open space (fuel
 * already burned), or EVENT_FLARE_SHELTERED when it passes over a sheltered
 * ship.
 */
export function updateFlare(state, dt) {
  const flare = state.flare;
  let events = 0;
  if (flare.phase === 'calm') {
    if (state.time >= flare.nextAt) {
      flare.phase = 'warn';
      flare.warnLeft = FLARE_WARN_SECONDS;
      events |= EVENT_FLARE_WARN; // the scream starts this step — sound it
    }
    return events;
  }
  if (flare.phase === 'warn') {
    flare.warnLeft -= dt;
    if (flare.warnLeft <= 0) {
      flare.phase = 'sweep';
      flare.radius = STAR.radius;
      flare.resolved = false;
      flare.shelterWorld = null;
    }
    return events;
  }
  // sweep: the front expands until it has judged the ship and left the Reach.
  flare.radius += FLARE_SPEED * dt;
  if (!flare.resolved) {
    const shipDist = distance(state.ship.x, state.ship.y, STAR.x, STAR.y);
    if (flare.radius >= shipDist) {
      flare.resolved = true;
      const shelter = shelterAt(state);
      if (shelter) {
        flare.shelterWorld = shelter;
        events |= EVENT_FLARE_SHELTERED;
      } else {
        state.fuel = Math.max(0, state.fuel - FLARE_DRAIN);
        state.hazardWarning = 1.5;
        events |= EVENT_FLARE_HIT;
      }
    }
  }
  if (flare.radius > FLARE_MAX_RADIUS) {
    flare.phase = 'calm';
    flare.nextAt = state.time + FLARE_PERIOD;
    flare.radius = 0;
  }
  return events;
}
