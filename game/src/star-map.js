// The star map: the dying star, the twelve worlds, the starfield and the nebulae.
// Built once per seed; the renderer only reads what this builds.
import { STAR, WORLD_DEFS, WORLD_HEIGHT, WORLD_WIDTH, KIND_DATA } from './config.js';
import { range } from './random.js';

/** Build the whole map from a seeded random: stars, nebulae, worlds. */
export function buildStarMap(random) {
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = 90 - layer * 20;
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: random() * WORLD_WIDTH,
        y: random() * WORLD_HEIGHT,
        size: layer === 0 ? range(random, 0.6, 1.4) : range(random, 1.2, 2.4),
        depth: 0.25 + layer * 0.3, // parallax factor: far stars barely move
        twinkle: range(random, 0, Math.PI * 2),
      });
    }
  }
  const nebulae = [];
  const nebulaColors = ['#3a2a5e', '#173a4d', '#4d2a1a', '#2a3a1a'];
  for (let i = 0; i < 7; i += 1) {
    nebulae.push({
      x: random() * WORLD_WIDTH,
      y: random() * WORLD_HEIGHT,
      radius: range(random, 320, 620),
      color: nebulaColors[i % nebulaColors.length],
    });
  }
  const worlds = WORLD_DEFS.map((def) => ({
    ...def,
    scanned: false,
    data: KIND_DATA[def.kind],
    // Seeded surface marks so each world reads as a place, not a flat disc.
    marks: Array.from({ length: 7 }, () => ({
      angle: random() * Math.PI * 2,
      dist: range(random, 0.15, 0.8),
      size: range(random, 0.08, 0.22),
    })),
    ringTilt: def.detail === 'ring' ? range(random, -0.4, 0.4) : 0,
  }));
  return { stars, nebulae, worlds, star: { ...STAR } };
}

/** Distance between two points. */
export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/** The nearest world the ship has not scanned yet, or null when all are mapped. */
export function nearestUnscanned(map, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const world of map.worlds) {
    if (world.scanned) continue;
    const d = distance(x, y, world.x, world.y);
    if (d < bestDist) {
      bestDist = d;
      best = world;
    }
  }
  return best;
}

/** The nearest world of any kind within `reach` of a point, or null. */
export function worldWithin(map, x, y, reach) {
  for (const world of map.worlds) {
    if (distance(x, y, world.x, world.y) <= world.radius + reach) return world;
  }
  return null;
}

/** How many worlds are already surveyed. */
export function surveyedCount(map) {
  return map.worlds.reduce((count, world) => count + (world.scanned ? 1 : 0), 0);
}
