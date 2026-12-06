// Screenshot scenes: each one plays the real rules forward from a fresh world
// for a fixed number of steps, steered by a simple autopilot, so the frame is
// what a short game really looks like and the same seed always gives the same
// frame. ?shot=start|herald|flare|play|discovery|end (with &seed=N) stages
// that scene — herald is the cover: the flare front mid-sweep, banner up.
import { FLARE_DRAIN, SCAN_RANGE, STAR, STEP } from './config.js';
import { createGameState, EVENT_DISCOVERY, EVENT_LOST, EVENT_WON, updateGame } from './game-state.js';
import { shelterAt } from './flare.js';
import { nearestUnscanned } from './star-map.js';
import { angleDifference, angleTo, shipSpeed } from './ship-controls.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { distance } from './star-map.js';

const START_SECONDS = 6;
const PLAY_LIMIT_SECONDS = 90;
const DISCOVERY_LIMIT_SECONDS = 120;
const END_LIMIT_SECONDS = 600;
const SAMPLE = STEP;

/**
 * Steer the ship toward a world: turn to face it, thrust when lined up, brake
 * when close and fast — and hold station at the scan ring once in range, so
 * the ship stays visible beside the world instead of flying onto it mid-scan.
 */
export function autopilotInput(state, target, scan) {
  const ship = state.ship;
  const want = angleTo(ship, target.x, target.y);
  const diff = angleDifference(ship.angle, want);
  const dist = distance(ship.x, ship.y, target.x, target.y);
  const speed = shipSpeed(ship);
  const steer = diff > 0.12 ? 1 : diff < -0.12 ? -1 : 0;
  // Scanning holds the wide ring; anything else (a survey approach, a run
  // for shelter) closes tighter, well inside a world's lee.
  const inScanRange = dist < target.radius + SCAN_RANGE;
  const inHold = scan ? inScanRange : dist < target.radius + 60;
  let thrust = Math.abs(diff) < 0.5 && speed < 220 && !inHold;
  let brake = false;
  if (inHold) {
    thrust = false; // hold station while the scan runs, or while the flare passes
    brake = speed > 60;
  } else if (dist < 260 && speed > 110) {
    thrust = false;
    brake = true;
  }
  if (dist < 60 && speed > 40) brake = true;
  return { steer, thrust, brake, scan };
}

/** The nearest world of any kind, scanned or not — a lee to run for. */
function nearestWorld(state) {
  const ship = state.ship;
  let best = null;
  let bestDist = Infinity;
  for (const world of state.map.worlds) {
    const d = distance(ship.x, ship.y, world.x, world.y);
    if (d < bestDist) {
      bestDist = d;
      best = world;
    }
  }
  return best;
}

/** The autopilot's current target: a cache first when the tank is thin. */
function pickTarget(state) {
  const ship = state.ship;
  // When Emberlast screams, the survey waits: run for the nearest world's
  // lee and hold there until the front has passed, like a player would.
  if (state.flare.phase !== 'calm' && !shelterAt(state)) {
    const lee = nearestWorld(state);
    if (lee) return lee;
  }
  if (state.fuel < 35) {
    let cache = null;
    let bestDist = Infinity;
    for (const world of state.map.worlds) {
      if (world.kind !== 'cache' || world.scanned) continue;
      const d = distance(ship.x, ship.y, world.x, world.y);
      if (d < bestDist) {
        bestDist = d;
        cache = world;
      }
    }
    if (cache) return cache;
  }
  return nearestUnscanned(state.map, ship.x, ship.y);
}

function stepGame(state, input) {
  return updateGame(state, input, SAMPLE);
}

/**
 * Play the survey forward until the flare front is mid-sweep and closing on
 * the ship: the autopilot's flare rule does the running for shelter, and we
 * stop with the front near enough to share the frame with the ship — a
 * burning wall bearing down on the world the ship shelters behind. Shared by
 * the flare scene and the herald (cover) scene, which stage the same moment.
 */
function runToFront(state) {
  for (let t = 0; t < 60; t += SAMPLE) {
    if (state.status !== 'play') break;
    const target = pickTarget(state);
    if (!target) break;
    const dist = distance(state.ship.x, state.ship.y, target.x, target.y);
    const inRange = dist < target.radius + SCAN_RANGE && !target.scanned;
    stepGame(state, autopilotInput(state, target, inRange));
    const shipDist = distance(state.ship.x, state.ship.y, STAR.x, STAR.y);
    if (state.flare.phase === 'sweep' && state.flare.radius >= shipDist - 320) break;
  }
}

/**
 * Set `state` to the named scene and return the screen to draw over it and the
 * best score to show. Scenes: start (title), play (mid-flight, scan running),
 * discovery (a big life-sign find, banner fresh), end (mission complete).
 */
export function stageShot(name, state) {
  const fresh = createGameState(state.seed);
  Object.assign(state, fresh);

  if (name !== 'play' && name !== 'discovery' && name !== 'end' && name !== 'flare' && name !== 'herald') {
    for (let t = 0; t < START_SECONDS; t += SAMPLE) {
      stepGame(state, { steer: 0, thrust: false, brake: false, scan: false });
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }

  state.status = 'play';
  if (name === 'flare') {
    // Freeze mid-sweep: the burning front is well across the Reach, the ship
    // sheltered in a world's lee, the shelter rings lit.
    runToFront(state);
    return { screen: SCREEN_PLAY, best: state.data };
  }

  if (name === 'herald') {
    // The cover frame: the same mid-sweep moment as the flare scene, with
    // the game's own banner laid over it to name the mechanic — the front on
    // the horizon, the warning strip lit, the shelter ring around the world
    // the ship hides behind. The first thing a judge sees is the signature.
    runToFront(state);
    state.banner = {
      title: 'THE LASTLIGHT FLARE',
      sub: `Emberlast erupts every half-minute. Caught in open space the front burns ${FLARE_DRAIN} fuel off the hull — shelter in a world's lee.`,
      left: 2.6,
    };
    return { screen: SCREEN_PLAY, best: state.data };
  }

  if (name === 'discovery') {
    const veyl = state.map.worlds.find((world) => world.name === 'Veyl');
    for (let t = 0; t < DISCOVERY_LIMIT_SECONDS; t += SAMPLE) {
      const target = veyl.scanned ? null : veyl;
      if (!target) break;
      const dist = distance(state.ship.x, state.ship.y, target.x, target.y);
      const inRange = dist < target.radius + SCAN_RANGE;
      const events = stepGame(state, autopilotInput(state, target, inRange));
      if (events & EVENT_DISCOVERY) break; // freeze on the discovery banner
      if (events & (EVENT_WON | EVENT_LOST)) break;
    }
    return { screen: SCREEN_PLAY, best: state.data };
  }

  if (name === 'end') {
    for (let t = 0; t < END_LIMIT_SECONDS; t += SAMPLE) {
      if (state.status !== 'play') break;
      const target = pickTarget(state);
      if (!target) break;
      const dist = distance(state.ship.x, state.ship.y, target.x, target.y);
      const inRange = dist < target.radius + SCAN_RANGE && !target.scanned;
      stepGame(state, autopilotInput(state, target, inRange));
    }
    return { screen: state.status === 'won' ? SCREEN_OVER : SCREEN_PLAY, best: state.data };
  }

  // play: survey two worlds, then freeze mid-scan on a third — ring, HUD, log.
  let scanned = 0;
  for (let t = 0; t < PLAY_LIMIT_SECONDS; t += SAMPLE) {
    if (state.status !== 'play') break;
    const target = pickTarget(state);
    if (!target) break;
    const dist = distance(state.ship.x, state.ship.y, target.x, target.y);
    const inRange = dist < target.radius + SCAN_RANGE && !target.scanned;
    const events = stepGame(state, autopilotInput(state, target, inRange));
    if (events & EVENT_DISCOVERY) scanned += 1;
    if (scanned >= 2 && state.scan.active && state.scan.progress > 0.35) break;
  }
  return { screen: SCREEN_PLAY, best: state.data };
}
