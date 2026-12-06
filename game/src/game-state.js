// Game state: the one object the loop, the renderer and the screenshots share.
// Screens: title → play → won / lost. The mission ends when the data target is
// reached, or when the tank runs dry and the Lanternwing goes adrift.
import { DATA_TARGET, FLARE_DRAIN, FUEL_START, KIND_FLARE, STEP } from './config.js';
import { createRandom } from './random.js';
import { buildStarMap } from './star-map.js';
import { createShip, steerShip } from './ship-controls.js';
import { applyDiscovery, createScan, EVENT_HAZARD, EVENT_SCANNED, updateScan } from './scan-discoveries.js';
import { createFlare, EVENT_FLARE_HIT, EVENT_FLARE_SHELTERED, EVENT_FLARE_WARN as FLARE_WARN, updateFlare } from './flare.js';
import { addLog } from './discovery-log.js';

export const EVENT_DISCOVERY = 1;
export const EVENT_HAZARD_HIT = 2;
export const EVENT_WON = 4;
export const EVENT_LOST = 8;
export const EVENT_FLARE = 16;
export const EVENT_FLARE_WARN = 32; // Emberlast started screaming — sound the klaxon
export const EVENT_FLARE_STRIKE = 64; // the front landed on the ship — sound the sting

/** A fresh mission from a seed. */
export function createGameState(seed) {
  const random = createRandom(seed);
  return {
    seed,
    time: 0,
    fuel: FUEL_START,
    data: 0,
    sites: 0,
    status: 'title', // title | play | won | lost
    ship: createShip(),
    map: buildStarMap(random),
    scan: createScan(),
    flare: createFlare(),
    log: [],
    particles: [],
    banner: null, // { title, sub, left } — the big discovery moment
    hazardWarning: 0,
    endReason: '',
    thrustSound: false,
  };
}

/** Restart the same seed's mission from the title screen. */
export function resetGame(state) {
  const fresh = createGameState(state.seed);
  Object.assign(state, fresh);
}

/** Spawn a burst of sparks at a point (discovery, thrust, hazard). */
export function spawnBurst(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const power = speed * (0.3 + Math.random() * 0.7);
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * power,
      vy: Math.sin(angle) * power,
      life: 0.6 + Math.random() * 0.6,
      maxLife: 1.2,
      color,
      size: 1 + Math.random() * 2,
    });
  }
}

/**
 * Advance the mission one fixed step. `input` carries steer/thrust/brake/scan
 * for this step. Returns an event mask for sounds and announcements.
 */
export function updateGame(state, input, dt = STEP) {
  let events = 0;
  if (state.status === 'title') {
    // Attract mode: the ship drifts gently so the title frame is alive.
    steerShip(state.ship, 0, false, false, dt);
    state.time += dt;
  }
  if (state.status !== 'play') {
    updateParticles(state, dt);
    if (state.banner) {
      state.banner.left -= dt;
      if (state.banner.left <= 0) state.banner = null;
    }
    if (state.hazardWarning > 0) state.hazardWarning -= dt;
    return events;
  }

  state.time += dt;
  const burned = steerShip(state.ship, input.steer, input.thrust, input.brake, dt);
  state.fuel = Math.max(0, state.fuel - burned);
  state.thrustSound = input.thrust && state.fuel > 0;

  // Thrust exhaust trails behind the ship while the engines are lit.
  if (input.thrust && state.fuel > 0 && Math.random() < 0.6) {
    const back = state.ship.angle + Math.PI;
    state.particles.push({
      x: state.ship.x + Math.cos(back) * 16,
      y: state.ship.y + Math.sin(back) * 16,
      vx: Math.cos(back) * 60 + (Math.random() - 0.5) * 30,
      vy: Math.sin(back) * 60 + (Math.random() - 0.5) * 30,
      life: 0.5,
      maxLife: 0.5,
      color: '#ffb347',
      size: 1.5 + Math.random() * 1.5,
    });
  }

  // The flare runs on its own clock, scanning or not: when the front reaches
  // the ship it is sheltered by a world's lee or it burns.
  const flareEvents = updateFlare(state, dt);
  if (flareEvents & FLARE_WARN) {
    events |= EVENT_FLARE_WARN;
  }
  if (flareEvents & EVENT_FLARE_HIT) {
    addLog(state, KIND_FLARE, `The flare front caught the Lanternwing in open space — ${FLARE_DRAIN} fuel burned off the hull.`);
    state.banner = {
      title: 'FLARE STRIKE — EMBERLAST LASHES OUT',
      sub: `Caught in open space: the front burned ${FLARE_DRAIN} fuel. When the star screams, shelter at a world.`,
      left: 2.6,
    };
    spawnBurst(state, state.ship.x, state.ship.y, '#ff7a3c', 30, 200);
    // The strike has its own sting now; the generic hazard pulse is only for
    // hazard zones, so the two dangers never sound alike.
    events |= EVENT_FLARE | EVENT_FLARE_STRIKE;
  }
  if (flareEvents & EVENT_FLARE_SHELTERED) {
    addLog(state, KIND_FLARE, `Sheltered in ${state.flare.shelterWorld.name}'s lee — the flare front passed harmless overhead.`);
    spawnBurst(state, state.ship.x, state.ship.y, '#4fc3a1', 12, 90);
    events |= EVENT_FLARE;
  }

  const scanEvents = updateScan(state, input.scan, dt);
  if (scanEvents & EVENT_HAZARD) events |= EVENT_HAZARD_HIT;
  if (scanEvents & EVENT_SCANNED) {
    const discovery = applyDiscovery(state);
    addLog(state, discovery.world.kind, discovery.world.find);
    state.banner = {
      title: `DISCOVERY — ${discovery.world.name.toUpperCase()}`,
      sub: discovery.world.find + (discovery.fuelGain > 0 ? ` Tank +${discovery.fuelGain}.` : ''),
      left: 2.6,
    };
    spawnBurst(state, discovery.world.x, discovery.world.y, '#ffd76a', 26, 160);
    events |= EVENT_DISCOVERY;
  }

  if (state.data >= DATA_TARGET) {
    state.status = 'won';
    state.banner = null; // the win screen speaks for itself, no stale banner
    state.endReason = 'Survey complete — the Reach is mapped.';
    events |= EVENT_WON;
  } else if (state.fuel <= 0) {
    state.status = 'lost';
    state.banner = null;
    state.endReason = 'Fuel exhausted — the Lanternwing drifts, adrift among the twelve.';
    events |= EVENT_LOST;
  }

  updateParticles(state, dt);
  if (state.banner) {
    state.banner.left -= dt;
    if (state.banner.left <= 0) state.banner = null;
  }
  if (state.hazardWarning > 0) state.hazardWarning -= dt;
  return events;
}

/** Move and age particles; dead ones leave the list. */
export function updateParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
}
