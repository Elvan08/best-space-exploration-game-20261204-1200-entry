// Fuel and routes: the numbers that make a route a decision. The map rewards
// going further — the far shore only pays off on a route that passes a cache —
// so this module also writes the one-line route advice the HUD shows.
import { CACHE_FUEL, DATA_TARGET, KIND_CACHE } from './config.js';
import { distance, nearestUnscanned } from './star-map.js';

/** Rough fuel for a leg: thrust time at cruise speed plus one scan. */
export function legFuelCost(fromX, fromY, toX, toY) {
  const leg = distance(fromX, fromY, toX, toY);
  return (leg / 260) * 0.55 + 2;
}

/** The nearest unmapped fuel cache, or null when none is left. */
export function nearestCache(map, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const world of map.worlds) {
    if (world.kind !== KIND_CACHE || world.scanned) continue;
    const d = distance(x, y, world.x, world.y);
    if (d < bestDist) {
      bestDist = d;
      best = world;
    }
  }
  return best;
}

/**
 * One line of route advice for the HUD: refuel first when the tank cannot reach
 * the next world and back past a cache, otherwise name the next survey target.
 * This is the finding that changes the next move, in plain text.
 */
export function routeAdvice(state) {
  const ship = state.ship;
  const target = nearestUnscanned(state.map, ship.x, ship.y);
  if (!target) return 'All twelve worlds mapped. Survey complete.';
  const cache = nearestCache(state.map, ship.x, ship.y);
  const toTarget = legFuelCost(ship.x, ship.y, target.x, target.y);
  if (cache && state.fuel < toTarget + 14 && cache !== target) {
    return `Low tank — route via ${cache.name} (+${CACHE_FUEL} fuel) before ${target.name}.`;
  }
  if (state.fuel < toTarget + 6) {
    return `Tank thin for ${target.name}. Coast, don't burn — or detour to a cache.`;
  }
  return `Next survey: ${target.name} — ${Math.round(distance(ship.x, ship.y, target.x, target.y))} km out.`;
}

/** How far the survey has come, 0..1, for progress bars. */
export function surveyProgress(state) {
  return Math.min(1, state.data / DATA_TARGET);
}
