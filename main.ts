// LASTLIGHT SURVEY — a best-space-exploration-game entry (Node 22, standard
// library only). The game is this directory's game/ folder: plain static files a
// desktop browser loads offline (game/index.html and its ES modules, no library
// and no network request). This program hands it in: it copies game/ and
// screenshots/ from beside this file to /output and writes /output/dossier.json,
// the summary the judge reads, with the vendored make.fun library.
//
// The survey itself: one ship (SSV Lanternwing), one fuel tank, twelve unmapped
// worlds on the edge of the dying star Emberlast. Fly top-down with thrust and
// drift, scan worlds to reveal ruins, fuel caches, life signs and hazards, and
// read the discovery log to choose the next route — reach 100 DATA before the
// tank runs dry. And Emberlast flares: every half-minute a plasma front sweeps
// the Reach, burning fuel off any ship caught in open space, so a route is
// also a chain of worlds to shelter behind. Put 3 or 4 PNG or JPEG screenshots
// in screenshots/ (the first by name is the cover) and run it.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The output is deterministic: no timestamps, no random values and no absolute
// paths are written anywhere, so two runs write the same bytes.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readFileSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// ---- LASTLIGHT pre-flight: fail fast with a plain message when the entry is
// laid out wrong, before any copying. This is the entry's own check, not the
// kit's: it names the missing piece instead of letting buildDossier guess. ----
function checkEntryLayout(root: string): { shots: string[] } {
  const index = join(root, 'game', 'index.html');
  if (!existsSync(index)) {
    throw new Error('lastlight: game/index.html is missing — the page a browser opens');
  }
  const shotsDir = join(root, 'screenshots');
  if (!existsSync(shotsDir)) {
    throw new Error('lastlight: screenshots/ is missing — it holds the game\'s own renders');
  }
  const shots = readdirSync(shotsDir)
    .filter((name) => !name.startsWith('.'))
    .sort();
  if (shots.length < 3 || shots.length > 4) {
    throw new Error(`lastlight: screenshots/ holds ${shots.length} images, need 3 or 4`);
  }
  return { shots };
}

// ---- LASTLIGHT flare check: the Lastlight Flare is the game's signature
// mechanic (game/src/flare.js, wired into the loop by game-state.js). Fail
// fast if a copy of the entry ever loses it, instead of handing in the
// plainer game the flare replaced. The whole chain is checked — the module,
// the loop that advances it, the renderer that draws the front, the
// screenshot staging that shows it, and the warning's sound chain (the
// warn event flare.js raises, game-state.js surfaces, and main.js plays
// through audio-synth.js) — because a break in any one of them hands in a
// game whose signature moment silently never happens, or never sounds. ----
function checkFlareWiring(root: string): void {
  const src = (name: string) => join(root, 'game', 'src', name);
  if (!existsSync(src('flare.js'))) {
    throw new Error('lastlight: game/src/flare.js is missing — the Lastlight Flare mechanic');
  }
  const loop = readFileSync(src('game-state.js'), 'utf8');
  if (!loop.includes("from './flare.js'") || !loop.includes('updateFlare(')) {
    throw new Error('lastlight: game/src/game-state.js does not advance the flare — the mechanic is unwired');
  }
  // The klaxon hangs on one event: flare.js raises EVENT_FLARE_WARN on the
  // calm→warn step and game-state.js surfaces it to the loop. Lose either
  // half and the warning still flashes on screen but never makes a sound.
  const flare = readFileSync(src('flare.js'), 'utf8');
  if (!flare.includes('EVENT_FLARE_WARN')) {
    throw new Error('lastlight: game/src/flare.js never raises the warning event — the klaxon is unwired');
  }
  if (!loop.includes('EVENT_FLARE_WARN')) {
    throw new Error('lastlight: game/src/game-state.js does not surface the flare warning — the klaxon is unwired');
  }
  const render = readFileSync(src('render.js'), 'utf8');
  if (!render.includes('drawFlare(')) {
    throw new Error('lastlight: game/src/render.js never draws the flare — the front would be invisible');
  }
  const shots = readFileSync(src('shots.js'), 'utf8');
  if (!shots.includes("name === 'flare'")) {
    throw new Error('lastlight: game/src/shots.js has no flare scene — the screenshots cannot show the mechanic');
  }
  // The warning's voices are part of the same chain: the klaxon and the
  // strike sting live in audio-synth.js, and the loop in main.js plays them.
  // A copy that lost either would hand in a flare that screams in silence.
  const audio = readFileSync(src('audio-synth.js'), 'utf8');
  if (!audio.includes('playFlareWarning(') || !audio.includes('playFlareStrike(')) {
    throw new Error('lastlight: game/src/audio-synth.js has no flare voices — the warning would be silent');
  }
  const main = readFileSync(src('main.js'), 'utf8');
  if (!main.includes('playFlareWarning()') || !main.includes('playFlareStrike()')) {
    throw new Error('lastlight: game/src/main.js never plays the flare voices — the warning would be silent');
  }
}

checkFlareWiring(here);

const layout = checkEntryLayout(here);

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the bytes; the others refuse an entry the
// scorer would refuse (more than 4 screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB of game
// files, in all, or a path under game/ over 1000 bytes: game/ counts beside /output's own 1000-entry cap, its
// screenshots/ and dossier.json).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(
    join(out, 'dossier.json'),
    buildDossier(out, caps),
  );
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print every one, each path with the cap it is over, and exit 1. The
  // grader keeps a run's output from you, so a local run (above) is where you read this before you submit.
  console.error(refusalReport(out, 'game', caps, err));
  process.exitCode = 1;
}

// One deterministic summary line: the entry name, the screenshots handed in, and
// the dossier size — nothing time-varying, so two runs print the same line.
if (process.exitCode !== 1) {
  const dossierBytes = lstatSync(join(out, 'dossier.json')).size;
  console.log(`lastlight-survey: ${layout.shots.length} screenshots (${layout.shots.join(', ')}), dossier ${dossierBytes} bytes`);
}

// ---- dossier refusals: this block is the same in every make.fun game and app kit's main.ts ----

/**
 * Every refusal buildDossier would make of `dir` under `caps`, one line each, where buildDossier itself stops at the
 * first: a cap (`dossier cap:`) with the path over it and what was measured, a count or bytes, or another rule a file
 * breaks (`dossier:`). `root` is the directory the kit hands in, game or app. It reads only directory listings and
 * each screenshot's first 8 bytes.
 */
function dossierRefusals(dir: string, root: 'game' | 'app', caps: DossierCaps): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const cap = (k: 'max_files' | 'max_bytes' | 'path_max_bytes'): number | undefined => (caps as unknown as Record<string, number | undefined>)[`${root}_${k}`];
  const isDirectory = (path: string): boolean => {
    try {
      return lstatSync(path).isDirectory();
    } catch {
      return false;
    }
  };
  const listing = (path: string, shown: string) => {
    try {
      return readdirSync(path, { withFileTypes: true });
    } catch {
      found.push(`dossier: ${shown} cannot be read`);
      return [];
    }
  };

  // The tree, walked as buildDossier walks it: every file, directory and link is an entry, and the files' sizes are summed.
  const treeDir = join(dir, root);
  const maxEntries = cap('max_files') ?? Infinity;
  const maxTreeBytes = cap('max_bytes') ?? Infinity;
  const maxPathBytes = cap('path_max_bytes') ?? GAME_PATH_MAX_BYTES;
  if (!isDirectory(treeDir)) found.push(`dossier: ${root}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`);
  else {
    const files: { path: string; bytes: number }[] = [];
    const directories: string[] = [];
    const longPaths: string[] = [];
    // The entries in each directory at the tree's root, at any depth: where a count over the cap comes from.
    const under = new Map<string, number>();
    let entries = 0;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      for (const e of listing(rel === '' ? treeDir : join(treeDir, rel), rel === '' ? `${root}/` : `${root}/${rel}/`)) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        const pathBytes = Buffer.byteLength(path);
        if (pathBytes > maxPathBytes) longPaths.push(`dossier cap: ${root}/${path} is a path of ${n(pathBytes)} bytes (max ${n(maxPathBytes)})`);
        entries++;
        const top = path.split('/')[0]!;
        const st = lstatSync(join(treeDir, path));
        if (st.isDirectory()) {
          directories.push(path);
          stack.push(path);
        } else if (st.isFile()) files.push({ path, bytes: st.size });
        else found.push(`dossier: ${root}/${path} is a symbolic link or special file (${root}/ holds plain files and directories only)`);
        if (rel !== '') under.set(top, (under.get(top) ?? 0) + 1);
      }
    }
    found.push(...longPaths.slice(0, 5));
    if (longPaths.length > 5) found.push(`dossier cap: ... and ${n(longPaths.length - 5)} more paths under ${root}/ over ${n(maxPathBytes)} bytes`);
    if (entries > maxEntries) {
      const most = [...under].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([top, count]) => `${root}/${top}/ (${n(count)})`);
      found.push(`dossier cap: ${root}/ has ${n(entries)} files and directories (max ${n(maxEntries)})${most.length > 0 ? `; the most in ${most.join(', ')}` : ''}`);
    }
    const total = files.reduce((sum, f) => sum + f.bytes, 0);
    if (total > maxTreeBytes) {
      const largest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((f) => `${root}/${f.path} (${n(f.bytes)} bytes)`);
      found.push(`dossier cap: ${root}/'s files come to ${n(total)} bytes (max ${n(maxTreeBytes)}); the largest: ${largest.join(', ')}`);
    }
    const index = files.find((f) => f.path === 'index.html');
    if (directories.includes('index.html')) found.push(`dossier: ${root}/index.html is a directory, not the page`);
    else if (index === undefined) found.push(`dossier: ${root}/index.html is missing (the page a browser opens, at ${root}/'s root)`);
    else if (index.bytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: ${root}/index.html is ${n(index.bytes)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);
  }

  // screenshots/: its plain files whose names do not start with '.', in name order, as buildDossier reads them.
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDirectory(shotsDir)) found.push('dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  else {
    const shots = listing(shotsDir, 'screenshots/')
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(maxShots)}): ${shots.join(', ')}`);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      const bytes = lstatSync(path).size;
      if (bytes > maxShotBytes) found.push(`dossier cap: screenshots/${name} is ${n(bytes)} bytes (max ${n(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
      }
    }
  }
  return found;
}

/** What main.ts prints on stderr when buildDossier refuses: every refusal dossierRefusals finds, then buildDossier's own words. */
function refusalReport(dir: string, root: 'game' | 'app', caps: DossierCaps, err: Error): string {
  let found: string[] = [];
  try {
    found = dossierRefusals(dir, root, caps);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
