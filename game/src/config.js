// LASTLIGHT SURVEY — tuning and world data. One survey ship, one fuel tank, twelve
// unmapped worlds on the edge of a dying star system. All names are original.
export const STEP = 1 / 60;
export const WORLD_WIDTH = 3600;
export const WORLD_HEIGHT = 2400;
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

// The dying star Emberlast sits at the heart of the map; everything orbits its last light.
export const STAR = { x: 1800, y: 1200, radius: 150 };

// Fuel is the mission clock: thrust burns it, scans cost a little, hazards eat it,
// and only the rare caches put any back. Start generous enough that a careful
// route finishes; wasteful flying strands you.
export const FUEL_START = 100;
export const FUEL_MAX = 120;
export const THRUST_BURN = 1.1; // fuel per second at full thrust
export const BRAKE_BURN = 0.4; // fuel per second of retro burn
export const SCAN_FUEL_COST = 2;
export const SCAN_SECONDS = 1.2;
export const SCAN_RANGE = 150; // extra reach beyond a world's surface
export const HAZARD_DRAIN = 3; // fuel per second inside a hazard's reach
export const HAZARD_RANGE = 90;

// The Lastlight Flare: Emberlast is dying violently. Every so often the star
// erupts — a few seconds of warning, then a plasma front sweeps outward across
// the whole Reach. Caught in open space when the front passes, the ship burns
// FLARE_DRAIN fuel off its hull. Sheltered in a world's lee (within its radius
// + SHELTER_SLACK) the front passes harmless. The flare is the mission's
// second clock: roam while it is calm, be somewhere solid when it screams.
export const FLARE_FIRST_AT = 22; // seconds into the mission, the first eruption
export const FLARE_PERIOD = 30; // seconds of calm between eruptions
export const FLARE_WARN_SECONDS = 3.5; // the star screams before it strikes
export const FLARE_SPEED = 560; // the front's outward speed, px per second
export const FLARE_MAX_RADIUS = 2500; // past the farthest corner, the front dies
export const FLARE_DRAIN = 8; // fuel burned when the front catches the ship
export const SHELTER_SLACK = 80; // lee room beyond a world's surface

// Data is the score: reach the target and the survey is complete.
export const DATA_TARGET = 100;
export const CACHE_FUEL = 22;

// Ship flight model: visible thrust and drift, so a route is a decision.
export const SHIP = {
  accel: 320,
  turn: 3.4, // radians per second
  maxSpeed: 270,
  drag: 0.12, // gentle space drag per second, keeps drift readable
  radius: 14,
};

// What a scan can find. Ruins and life signs pay data; caches pay fuel;
// hazards pay data but punish careless flying; barrens pay a little of each story.
export const KIND_RUIN = 'ruin';
export const KIND_CACHE = 'cache';
export const KIND_LIFE = 'life';
export const KIND_HAZARD = 'hazard';
export const KIND_BARREN = 'barren';
export const KIND_FLARE = 'flare';

export const KIND_DATA = {
  [KIND_RUIN]: 12,
  [KIND_CACHE]: 6,
  [KIND_LIFE]: 20,
  [KIND_HAZARD]: 10,
  [KIND_BARREN]: 5,
};

export const KIND_LABEL = {
  [KIND_RUIN]: 'RUIN',
  [KIND_CACHE]: 'FUEL CACHE',
  [KIND_LIFE]: 'LIFE SIGN',
  [KIND_HAZARD]: 'HAZARD',
  [KIND_BARREN]: 'BARREN',
  [KIND_FLARE]: 'FLARE',
};

// The twelve worlds of the Emberlast Reach, laid out so the far shore (Nyme) is
// only reachable on a route that passes a cache. Positions are the map's truth;
// the renderer only draws them.
export const WORLD_DEFS = [
  { name: 'Vesska', kind: KIND_RUIN, x: 1150, y: 700, radius: 46, color: '#c98a4b', detail: 'banded', find: 'Vesska: a drowned archive-city, its domes still lit from inside.' },
  { name: 'Kharun Deep', kind: KIND_HAZARD, x: 2350, y: 620, radius: 40, color: '#b8452f', detail: 'storm', find: 'Kharun Deep: a radiation storm chews the hull — data, at a price.' },
  { name: 'Ilyss', kind: KIND_LIFE, x: 800, y: 1450, radius: 52, color: '#3fae8a', detail: 'tide', find: 'Ilyss: a bioluminescent tide answers the scan with its own light.' },
  { name: 'Morvane', kind: KIND_RUIN, x: 2650, y: 1500, radius: 44, color: '#8a7fb8', detail: 'crater', find: 'Morvane: monoliths in a perfect circle, older than the star’s dimming.' },
  { name: 'Ostral Reach', kind: KIND_CACHE, x: 1500, y: 350, radius: 38, color: '#d8b13c', detail: 'ring', find: 'Ostral Reach: a depot barge, tanks still full — +22 fuel.' },
  { name: 'Pellinor', kind: KIND_BARREN, x: 3000, y: 1050, radius: 36, color: '#7d838e', detail: 'crater', find: 'Pellinor: wind-scoured rock. Nothing lives here. It still counts.' },
  { name: 'Sable Drift', kind: KIND_CACHE, x: 620, y: 950, radius: 34, color: '#d8b13c', detail: 'ring', find: 'Sable Drift: a frozen fuel tender, adrift since the evacuation.' },
  { name: 'Veyl', kind: KIND_LIFE, x: 3100, y: 1850, radius: 58, color: '#4fc3a1', detail: 'tide', find: 'Veyl: spore-clouds drift in formation — the survey’s great find.' },
  { name: 'Tarnis', kind: KIND_HAZARD, x: 1050, y: 1950, radius: 42, color: '#c25a3a', detail: 'storm', find: 'Tarnis: a shard field, sharp as broken glass, humming with charge.' },
  { name: 'Corvessa', kind: KIND_RUIN, x: 2050, y: 2050, radius: 48, color: '#a86a9e', detail: 'banded', find: 'Corvessa: a crashed seed-ship, its garden decks overgrown and warm.' },
  { name: 'Halcyon Shelf', kind: KIND_BARREN, x: 3300, y: 450, radius: 40, color: '#6d7f8c', detail: 'crater', find: 'Halcyon Shelf: salt flats under a thin sky. Quiet. Mapped anyway.' },
  { name: 'Nyme', kind: KIND_CACHE, x: 3350, y: 1750, radius: 36, color: '#d8b13c', detail: 'ring', find: 'Nyme, the far shore: the last depot. The route home starts here.' },
];

export const SHIP_NAME = 'SSV Lanternwing';
export const STAR_NAME = 'Emberlast';
export const MISSION =
  'The star Emberlast is dying — and it flares. Map all twelve worlds of the Reach before the tank runs dry, and shelter at a world when the front comes.';
