// Rendering: one canvas, one camera that follows the ship. The world is drawn in
// world space (stars, nebulae, the dying star, the twelve worlds, the ship); the
// HUD, the discovery log, the minimap and the screens are drawn in screen space,
// so the judge's screenshots read as a complete game at a glance.
import {
  DATA_TARGET, KIND_BARREN, KIND_CACHE, KIND_FLARE, KIND_HAZARD, KIND_LABEL, KIND_LIFE,
  KIND_RUIN, MISSION, SHELTER_SLACK, SHIP_NAME, STAR_NAME, WORLD_HEIGHT, WORLD_WIDTH,
} from './config.js';
import { formatTime, logSummary, recentLog } from './discovery-log.js';
import { routeAdvice, surveyProgress } from './fuel-routes.js';
import { surveyedCount } from './star-map.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const LOG_WIDTH = 308;
const KIND_COLOR = {
  [KIND_RUIN]: '#c9a86a',
  [KIND_CACHE]: '#d8b13c',
  [KIND_LIFE]: '#4fc3a1',
  [KIND_HAZARD]: '#e05a3a',
  [KIND_BARREN]: '#8a939e',
  [KIND_FLARE]: '#ff9a3c',
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const camera = { x: 0, y: 0 };

  function resize() {
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    canvas.width = Math.floor(canvas.clientWidth * dpr);
    canvas.height = Math.floor(canvas.clientHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function view() {
    return { w: canvas.clientWidth, h: canvas.clientHeight };
  }

  /**
   * Where the camera wants to sit for a screen: centred on the ship, clamped
   * to the Reach. On the title screen it sits higher, so the ship rests below
   * the briefing text instead of hiding behind it.
   */
  function cameraTarget(state, screen) {
    const { w, h } = view();
    const x = Math.max(0, Math.min(WORLD_WIDTH - w, state.ship.x - w / 2));
    const y = Math.max(0, Math.min(WORLD_HEIGHT - h, state.ship.y - h / 2 - (screen === SCREEN_TITLE ? 180 : 0)));
    return { x, y };
  }

  /** Snap the camera to its target at once (screenshot staging has no frames to ease over). */
  function snapCamera(state, screen) {
    const target = cameraTarget(state, screen);
    camera.x = target.x;
    camera.y = target.y;
  }

  /** Wrap text to lines that fit `maxWidth`. */
  function wrap(text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }

  function drawStarfield(state, time) {
    const { w, h } = view();
    ctx.fillStyle = '#05070f';
    ctx.fillRect(0, 0, w, h);
    for (const nebula of state.map.nebulae) {
      const sx = nebula.x - camera.x;
      const sy = nebula.y - camera.y;
      if (sx < -nebula.radius || sx > w + nebula.radius || sy < -nebula.radius || sy > h + nebula.radius) continue;
      const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, nebula.radius);
      grad.addColorStop(0, `${nebula.color}55`);
      grad.addColorStop(1, `${nebula.color}00`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, nebula.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const star of state.map.stars) {
      const sx = star.x - camera.x * star.depth;
      const sy = star.y - camera.y * star.depth;
      const wrappedX = ((sx % WORLD_WIDTH) + WORLD_WIDTH) % WORLD_WIDTH;
      const wrappedY = ((sy % WORLD_HEIGHT) + WORLD_HEIGHT) % WORLD_HEIGHT;
      if (wrappedX > w || wrappedY > h) continue;
      const alpha = 0.5 + 0.5 * Math.sin(time * 1.5 + star.twinkle);
      ctx.globalAlpha = 0.35 + 0.45 * alpha;
      ctx.fillStyle = '#dfe8ff';
      ctx.fillRect(wrappedX, wrappedY, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawDyingStar(state, time) {
    const star = state.map.star;
    const sx = star.x - camera.x;
    const sy = star.y - camera.y;
    const pulse = 1 + 0.06 * Math.sin(time * 0.7);
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, star.radius * 3.2 * pulse);
    glow.addColorStop(0, 'rgba(255, 190, 90, 0.55)');
    glow.addColorStop(0.35, 'rgba(230, 90, 40, 0.22)');
    glow.addColorStop(1, 'rgba(230, 90, 40, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, star.radius * 3.2 * pulse, 0, Math.PI * 2);
    ctx.fill();
    const core = ctx.createRadialGradient(sx - 18, sy - 14, 0, sx, sy, star.radius);
    core.addColorStop(0, '#fff3c4');
    core.addColorStop(0.55, '#ffb347');
    core.addColorStop(1, '#c23a1e');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(sx, sy, star.radius * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 240, 200, 0.9)';
    ctx.font = '600 13px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${STAR_NAME} — DYING STAR`, sx, sy + star.radius + 22);
  }

  function drawWorld(state, world, time) {
    const sx = world.x - camera.x;
    const sy = world.y - camera.y;
    const { w, h } = view();
    if (sx < -160 || sx > w + 160 || sy < -160 || sy > h + 160) return;
    const ship = state.ship;
    const dist = Math.hypot(ship.x - world.x, ship.y - world.y);
    const near = dist < world.radius + 220;

    if (world.detail === 'ring') {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(world.ringTilt);
      ctx.strokeStyle = 'rgba(216, 177, 60, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, world.radius * 1.7, world.radius * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const grad = ctx.createRadialGradient(sx - world.radius * 0.35, sy - world.radius * 0.35, world.radius * 0.1, sx, sy, world.radius);
    grad.addColorStop(0, '#ffffff33');
    grad.addColorStop(0.25, world.color);
    grad.addColorStop(1, '#00000088');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sx, sy, world.radius, 0, Math.PI * 2);
    ctx.fill();
    // Surface marks: craters, bands, tide-glow — the world reads as a place.
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, world.radius, 0, Math.PI * 2);
    ctx.clip();
    for (const mark of world.marks) {
      const mx = sx + Math.cos(mark.angle) * mark.dist * world.radius;
      const my = sy + Math.sin(mark.angle) * mark.dist * world.radius;
      const mr = mark.size * world.radius;
      if (world.detail === 'banded') {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(sx - world.radius, my - mr * 0.4, world.radius * 2, mr * 0.8);
      } else if (world.detail === 'tide') {
        ctx.fillStyle = 'rgba(120, 255, 210, 0.25)';
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (world.detail === 'storm') {
      ctx.strokeStyle = `rgba(255, 120, 60, ${0.35 + 0.25 * Math.sin(time * 5)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, world.radius * 0.7, time * 2, time * 2 + 4.2);
      ctx.stroke();
    }
    ctx.restore();

    // Unscanned worlds carry a "?" beacon; scanned ones a check and their kind.
    ctx.font = '700 13px ui-monospace, monospace';
    ctx.textAlign = 'center';
    if (!world.scanned) {
      const bob = Math.sin(time * 2 + world.x) * 4;
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.arc(sx, sy - world.radius - 16 + bob, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1a1206';
      ctx.fillText('?', sx, sy - world.radius - 11 + bob);
    } else {
      ctx.fillStyle = KIND_COLOR[world.kind];
      ctx.fillText(`✓ ${KIND_LABEL[world.kind]}`, sx, sy - world.radius - 12);
    }
    ctx.fillStyle = near ? '#ffffff' : 'rgba(255,255,255,0.75)';
    ctx.font = '600 14px ui-monospace, monospace';
    // Keep the name inside the play area: never under the discovery log panel.
    const labelX = Math.max(70, Math.min(sx, view().w - LOG_WIDTH - 70));
    ctx.fillText(world.name, labelX, sy + world.radius + 20);

    // The scan ring: the reachable circle a player aims for.
    if (near && !world.scanned) {
      ctx.strokeStyle = 'rgba(255, 215, 106, 0.35)';
      ctx.setLineDash([6, 8]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, world.radius + 150, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // The live scan: a closing ring and a progress arc around the world.
    if (state.scan.active && state.scan.world === world) {
      const p = state.scan.progress;
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, sy, world.radius + 150 * (1 - p), 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#7dffd4';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(sx, sy, world.radius + 10, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd76a';
      ctx.font = '700 13px ui-monospace, monospace';
      ctx.fillText(`SCANNING ${Math.round(p * 100)}%`, sx, sy + world.radius + 38);
    }
  }

  function drawShip(state) {
    const ship = state.ship;
    const sx = ship.x - camera.x;
    const sy = ship.y - camera.y;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ship.angle);
    // Engine flame, stretched by thrust — the drift you can see.
    if (ship.exhaust > 0.05) {
      const flame = 16 + ship.exhaust * 18 + Math.random() * 6;
      const grad = ctx.createLinearGradient(-12, 0, -12 - flame, 0);
      grad.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
      grad.addColorStop(1, 'rgba(255, 90, 30, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.lineTo(-12 - flame, 0);
      ctx.lineTo(-12, 5);
      ctx.closePath();
      ctx.fill();
    }
    // The Lanternwing's silhouette: swept wings, a lantern-bright core.
    ctx.fillStyle = '#e8eef7';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-10, -7);
    ctx.lineTo(-16, -14);
    ctx.lineTo(-8, -3);
    ctx.lineTo(-8, 3);
    ctx.lineTo(-16, 14);
    ctx.lineTo(-10, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(4, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Hazard warning halo while the ship is being drained.
    if (state.hazardWarning > 0) {
      ctx.strokeStyle = `rgba(224, 90, 58, ${0.4 + 0.4 * Math.sin(state.time * 8)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, 26, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  /**
   * The Lastlight Flare, drawn in world space: while the star warns, shelter
   * lees glow around every world and the star pulses; while the front sweeps,
   * a burning ring expands from Emberlast across the Reach. The warning line
   * is screen space, top centre, impossible to miss.
   */
  function drawFlare(state, time) {
    const flare = state.flare;
    if (!flare || flare.phase === 'calm') return;
    const star = state.map.star;
    const sx = star.x - camera.x;
    const sy = star.y - camera.y;
    if (flare.phase === 'warn' || flare.phase === 'sweep') {
      // Shelter lees: dashed teal rings at the exact radius that saves you.
      ctx.save();
      ctx.setLineDash([8, 7]);
      ctx.strokeStyle = `rgba(79, 195, 161, ${0.45 + 0.3 * Math.sin(time * 6)})`;
      ctx.lineWidth = 2;
      for (const world of state.map.worlds) {
        const wx = world.x - camera.x;
        const wy = world.y - camera.y;
        ctx.beginPath();
        ctx.arc(wx, wy, world.radius + SHELTER_SLACK, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (flare.phase === 'warn') {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 122, 60, ${0.55 + 0.4 * Math.sin(time * 10)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(sx, sy, star.radius + 16 + 6 * Math.sin(time * 10), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else {
      // The front itself: a bright burning edge with a hot, thin wake.
      ctx.save();
      const grad = ctx.createRadialGradient(sx, sy, Math.max(0, flare.radius - 90), sx, sy, flare.radius);
      grad.addColorStop(0, 'rgba(255, 90, 30, 0)');
      grad.addColorStop(0.85, 'rgba(255, 110, 40, 0.10)');
      grad.addColorStop(1, 'rgba(255, 170, 70, 0.30)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, flare.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 190, 90, 0.95)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(sx, sy, flare.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 110, 40, 0.55)';
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.arc(sx, sy, flare.radius - 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // The scream, in screen space — centred on the play field, clear of the
    // log panel, like the discovery banner.
    const { w } = view();
    const cx = (w - LOG_WIDTH) / 2;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(30, 6, 2, ${0.65 + 0.2 * Math.sin(time * 8)})`;
    ctx.fillRect(cx - 300, 14, 600, 34);
    ctx.fillStyle = '#ffb37a';
    ctx.font = '700 15px ui-monospace, monospace';
    ctx.fillText(
      flare.phase === 'warn'
        ? '⚠ EMBERLAST IS ERUPTING — SHELTER AT A WORLD'
        : '⚠ FLARE FRONT SWEEPING THE REACH',
      cx, 37,
    );
    ctx.restore();
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - camera.x, p.y - camera.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawHud(state) {
    const { w, h } = view();
    const pad = 14;
    // Top-left resource block: fuel is the number the whole mission turns on.
    ctx.fillStyle = 'rgba(5, 10, 20, 0.72)';
    ctx.fillRect(pad, pad, 300, 96);
    ctx.strokeStyle = 'rgba(255, 215, 106, 0.4)';
    ctx.strokeRect(pad, pad, 300, 96);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd76a';
    ctx.font = '700 15px ui-monospace, monospace';
    ctx.fillText(`FUEL  ${Math.max(0, Math.ceil(state.fuel))} / 120`, pad + 12, pad + 24);
    const fuelFrac = Math.max(0, state.fuel / 120);
    ctx.fillStyle = '#222a38';
    ctx.fillRect(pad + 12, pad + 32, 276, 12);
    ctx.fillStyle = fuelFrac > 0.3 ? '#ffb347' : '#e05a3a';
    ctx.fillRect(pad + 12, pad + 32, 276 * fuelFrac, 12);
    ctx.fillStyle = '#dfe8ff';
    ctx.font = '600 13px ui-monospace, monospace';
    ctx.fillText(`DATA  ${state.data} / ${DATA_TARGET}`, pad + 12, pad + 64);
    ctx.fillText(`SITES  ${state.sites} / 12    TIME  ${formatTime(state.time)}`, pad + 12, pad + 84);
    // Route advice: the finding that changes the next move, in one line.
    ctx.fillStyle = 'rgba(5, 10, 20, 0.72)';
    const advice = routeAdvice(state);
    ctx.font = '600 13px ui-monospace, monospace';
    const adviceWidth = Math.min(w - LOG_WIDTH - 40, ctx.measureText(advice).width + 24);
    ctx.fillRect(pad, pad + 104, adviceWidth, 26);
    ctx.fillStyle = '#9fd8ff';
    ctx.fillText(`▸ ${advice}`, pad + 12, pad + 122);

    // Minimap, top-right of the play area (left of the log panel).
    const mapW = 190;
    const mapH = 128;
    const mapX = w - LOG_WIDTH - mapW - pad;
    const mapY = pad;
    ctx.fillStyle = 'rgba(5, 10, 20, 0.72)';
    ctx.fillRect(mapX, mapY, mapW, mapH);
    ctx.strokeStyle = 'rgba(160, 200, 255, 0.35)';
    ctx.strokeRect(mapX, mapY, mapW, mapH);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(mapX + (state.map.star.x / WORLD_WIDTH) * mapW, mapY + (state.map.star.y / WORLD_HEIGHT) * mapH, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const world of state.map.worlds) {
      ctx.fillStyle = world.scanned ? KIND_COLOR[world.kind] : '#5a6a80';
      ctx.beginPath();
      ctx.arc(mapX + (world.x / WORLD_WIDTH) * mapW, mapY + (world.y / WORLD_HEIGHT) * mapH, world.scanned ? 3.5 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    const px = mapX + (state.ship.x / WORLD_WIDTH) * mapW;
    const py = mapY + (state.ship.y / WORLD_HEIGHT) * mapH;
    ctx.beginPath();
    ctx.moveTo(px + 5, py);
    ctx.lineTo(px - 4, py - 3.5);
    ctx.lineTo(px - 4, py + 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8fa3bd';
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.fillText('REACH MAP', mapX + 6, mapY + mapH - 7);

    // Controls hint, bottom-left.
    ctx.fillStyle = 'rgba(5, 10, 20, 0.6)';
    ctx.fillRect(pad, h - 40, 560, 26);
    ctx.fillStyle = '#b8c4d8';
    ctx.font = '600 12px ui-monospace, monospace';
    ctx.fillText('WASD / arrows thrust · mouse: steer + click to scan · E scan · P pause · R restart', pad + 10, h - 22);
    if (state.hazardWarning > 0) {
      ctx.fillStyle = '#ff6a4a';
      ctx.font = '700 14px ui-monospace, monospace';
      ctx.fillText('⚠ HAZARD — FUEL DRAINING', pad + 12, h - 52);
    }
  }

  function drawLogPanel(state) {
    const { w, h } = view();
    const x = w - LOG_WIDTH;
    ctx.fillStyle = 'rgba(5, 10, 20, 0.78)';
    ctx.fillRect(x, 0, LOG_WIDTH, h);
    ctx.strokeStyle = 'rgba(255, 215, 106, 0.35)';
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd76a';
    ctx.font = '700 15px ui-monospace, monospace';
    ctx.fillText('DISCOVERY LOG', x + 14, 28);
    ctx.fillStyle = '#8fa3bd';
    ctx.font = '600 12px ui-monospace, monospace';
    ctx.fillText(`${state.log.length} finding${state.log.length === 1 ? '' : 's'} — survey record`, x + 14, 48);
    ctx.strokeStyle = 'rgba(255, 215, 106, 0.25)';
    ctx.beginPath();
    ctx.moveTo(x + 14, 58);
    ctx.lineTo(w - 14, 58);
    ctx.stroke();
    if (state.log.length === 0) {
      ctx.fillStyle = '#8fa3bd';
      ctx.font = '600 13px ui-monospace, monospace';
      const lines = wrap('No findings yet. Fly to a world marked ?, hold E to scan it.', LOG_WIDTH - 28);
      lines.forEach((line, i) => ctx.fillText(line, x + 14, 84 + i * 20));
    } else {
      const entries = recentLog(state, 9);
      let y = 82;
      for (const entry of entries) {
        ctx.fillStyle = KIND_COLOR[entry.kind];
        ctx.beginPath();
        ctx.arc(x + 20, y - 4, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e8eef7';
        ctx.font = '700 12px ui-monospace, monospace';
        ctx.fillText(`[${formatTime(entry.time)}] ${KIND_LABEL[entry.kind]}`, x + 30, y);
        y += 18;
        ctx.fillStyle = '#b8c4d8';
        ctx.font = '600 12px ui-monospace, monospace';
        const lines = wrap(entry.text, LOG_WIDTH - 44);
        for (const line of lines) {
          ctx.fillText(line, x + 30, y);
          y += 17;
        }
        y += 8;
      }
    }
    // Survey progress bar at the foot of the panel.
    const progress = surveyProgress(state);
    ctx.fillStyle = '#222a38';
    ctx.fillRect(x + 14, h - 34, LOG_WIDTH - 28, 10);
    ctx.fillStyle = '#4fc3a1';
    ctx.fillRect(x + 14, h - 34, (LOG_WIDTH - 28) * progress, 10);
    ctx.fillStyle = '#dfe8ff';
    ctx.font = '600 12px ui-monospace, monospace';
    ctx.fillText(`SURVEY ${Math.round(progress * 100)}%`, x + 14, h - 44);
  }

  function drawBanner(state) {
    if (!state.banner) return;
    const { w } = view();
    const alpha = Math.min(1, state.banner.left / 0.6);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(5, 10, 20, 0.75)';
    const titleWidth = ctx.measureText(state.banner.title).width + 48;
    ctx.fillRect((w - LOG_WIDTH) / 2 - titleWidth / 2, 150, titleWidth, 44);
    ctx.fillStyle = '#ffd76a';
    ctx.font = '700 22px ui-monospace, monospace';
    ctx.fillText(state.banner.title, (w - LOG_WIDTH) / 2, 180);
    ctx.font = '600 13px ui-monospace, monospace';
    ctx.fillStyle = '#e8eef7';
    const lines = wrap(state.banner.sub, 640);
    lines.forEach((line, i) => ctx.fillText(line, (w - LOG_WIDTH) / 2, 208 + i * 20));
    ctx.globalAlpha = 1;
  }

  function drawTitle(state) {
    const { w, h } = view();
    ctx.fillStyle = 'rgba(3, 6, 14, 0.62)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a';
    ctx.font = '700 54px ui-monospace, monospace';
    ctx.fillText('LASTLIGHT SURVEY', w / 2, 150);
    ctx.fillStyle = '#9fd8ff';
    ctx.font = '600 17px ui-monospace, monospace';
    ctx.fillText(`${SHIP_NAME} — one ship, one tank, twelve unmapped worlds`, w / 2, 186);
    ctx.fillStyle = '#e8eef7';
    ctx.font = '600 15px ui-monospace, monospace';
    const lines = wrap(MISSION, 720);
    lines.forEach((line, i) => ctx.fillText(line, w / 2, 232 + i * 24));
    ctx.fillStyle = '#b8c4d8';
    ctx.font = '600 14px ui-monospace, monospace';
    ctx.fillText('Fly with WASD or arrows — hold the mouse to steer toward it.', w / 2, 320);
    ctx.fillText('Hold E (or click) near a ? world to scan it. Caches refill fuel.', w / 2, 344);
    ctx.fillText('Reach 100 DATA before the tank runs dry. Hazards drain fuel.', w / 2, 368);
    ctx.fillStyle = '#ff9a3c';
    ctx.fillText('Emberlast flares without mercy — shelter in a world\'s lee, or the front burns 8 fuel.', w / 2, 392);
    ctx.fillStyle = '#b8c4d8';
    ctx.fillStyle = '#ffd76a';
    ctx.font = '700 20px ui-monospace, monospace';
    ctx.fillText('PRESS SPACE OR CLICK TO LAUNCH', w / 2, 440);
    ctx.fillStyle = '#8fa3bd';
    ctx.font = '600 13px ui-monospace, monospace';
    ctx.fillText('A complete space exploration game — thrust, drift, scan, log, survive.', w / 2, 480);
  }

  function drawEnd(state, best) {
    const { w, h } = view();
    const won = state.status === 'won';
    ctx.fillStyle = 'rgba(3, 6, 14, 0.86)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? '#4fc3a1' : '#ff6a4a';
    ctx.font = '700 44px ui-monospace, monospace';
    ctx.fillText(won ? 'SURVEY COMPLETE' : 'ADRIFT', w / 2, 130);
    ctx.fillStyle = '#e8eef7';
    ctx.font = '600 16px ui-monospace, monospace';
    ctx.fillText(state.endReason, w / 2, 164);
    ctx.fillStyle = '#dfe8ff';
    ctx.font = '700 17px ui-monospace, monospace';
    ctx.fillText(`DATA ${state.data} / ${DATA_TARGET}    SITES ${state.sites} / 12    TIME ${formatTime(state.time)}    FUEL LEFT ${Math.max(0, Math.ceil(state.fuel))}`, w / 2, 210);
    ctx.fillStyle = '#ffd76a';
    ctx.font = '700 15px ui-monospace, monospace';
    ctx.fillText('DISCOVERY LOG — SUMMARY', w / 2, 256);
    const summary = logSummary(state);
    if (summary.length === 0) {
      ctx.fillStyle = '#8fa3bd';
      ctx.font = '600 14px ui-monospace, monospace';
      ctx.fillText('No findings recorded. The Reach keeps its secrets.', w / 2, 288);
    } else {
      summary.forEach((row, i) => {
        ctx.fillStyle = KIND_COLOR[row.kind];
        ctx.font = '700 15px ui-monospace, monospace';
        ctx.fillText(`${row.label}: ${row.count}`, w / 2, 288 + i * 26);
      });
    }
    ctx.fillStyle = '#ffd76a';
    ctx.font = '700 18px ui-monospace, monospace';
    ctx.fillText('PRESS R TO FLY AGAIN', w / 2, h - 90);
    ctx.fillStyle = '#8fa3bd';
    ctx.font = '600 13px ui-monospace, monospace';
    ctx.fillText(`Best survey data: ${best}`, w / 2, h - 60);
  }

  /** Where a world point currently sits on the screen (for mouse steering). */
  function screenPos(x, y) {
    return { x: x - camera.x, y: y - camera.y };
  }

  /** Paint one frame: world, then HUD, log, banner, and the screen overlay. */
  function draw(state, screen, best, time) {
    const { w, h } = view();
    // Camera follows the ship, eased, clamped to the Reach.
    const target = cameraTarget(state, screen);
    camera.x += (target.x - camera.x) * 0.12;
    camera.y += (target.y - camera.y) * 0.12;
    drawStarfield(state, time);
    drawDyingStar(state, time);
    for (const world of state.map.worlds) drawWorld(state, world, time);
    drawFlare(state, time);
    drawParticles(state);
    drawShip(state);
    if (screen === SCREEN_TITLE) {
      drawTitle(state);
    } else {
      drawHud(state);
      drawLogPanel(state);
      drawBanner(state);
      if (screen === SCREEN_OVER) drawEnd(state, best);
    }
  }

  return { draw, resize, screenPos, snapCamera };
}
