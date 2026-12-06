// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and game over.
//
// ?seed=N fixes the star map. ?shot=start|herald|flare|play|discovery|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createGameState, EVENT_DISCOVERY, EVENT_FLARE_STRIKE, EVENT_FLARE_WARN, EVENT_HAZARD_HIT, EVENT_LOST, EVENT_WON, resetGame, updateGame } from './game-state.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio-synth.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createGameState(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();
let best = 0;

/** The ship's screen position, so the mouse steers toward the real ship. */
function shipScreen() {
  return renderer.screenPos(state.ship.x, state.ship.y);
}

function runShot(name) {
  const scene = stageShot(name, state);
  if (scene.screen === SCREEN_OVER) best = Math.max(best, scene.best);
  // Settle the camera on the staged frame at once: the staging ran in one
  // synchronous burst, so the eased camera would otherwise lag behind the ship.
  renderer.snapCamera(state, scene.screen);
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen, best, state.time);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let lastScanTick = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.ensure();
    audio.playClick();
    resetGame(state);
    state.status = 'play';
    screen = SCREEN_PLAY;
    accumulator = 0;
    announce(`Survey started. ${state.fuel} fuel. Reach 100 data before the tank runs dry.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (state.data > best) best = state.data;
    if (state.status === 'won') {
      audio.playWin();
      announce(`Survey complete. ${state.data} data, ${state.sites} of 12 sites.`);
    } else {
      audio.playLose();
      announce(`Adrift. ${state.data} data, ${state.sites} of 12 sites mapped.`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_RESTART && (screen === SCREEN_OVER || screen === SCREEN_PLAY)) {
      startGame();
      return;
    }
    // Clicks only launch from the title / end screens; on the play screen the
    // click belongs to the scan control, which step() reads below.
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM || input.scan()) startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = 'paused';
      audio.setThrust(false);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === 'paused') {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      updateGame(state, { steer: 0, thrust: false, brake: false, scan: false });
      return;
    }
    const pos = shipScreen();
    const frameInput = {
      steer: input.steer(state.ship, pos.x, pos.y),
      thrust: input.thrust() && state.fuel > 0,
      brake: input.brake(),
      scan: input.scan(),
    };
    const events = updateGame(state, frameInput);
    audio.setThrust(state.thrustSound);
    if (state.scan.active && state.time - lastScanTick > 0.3) {
      lastScanTick = state.time;
      audio.playScanTick(state.scan.progress);
    }
    if (events & EVENT_DISCOVERY) {
      audio.playDiscovery();
      announce(`Discovery: ${state.log[state.log.length - 1]?.text ?? ''}`);
    }
    if (events & EVENT_FLARE_WARN) {
      audio.playFlareWarning();
      announce('Emberlast is erupting — shelter at a world before the front lands.');
    }
    if (events & EVENT_FLARE_STRIKE) audio.playFlareStrike();
    if (events & EVENT_HAZARD_HIT) audio.playHazard();
    if (events & EVENT_WON) endGame();
    else if (events & EVENT_LOST) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(state, screen === 'paused' ? SCREEN_PLAY : screen, best, performance.now() / 1000);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = 'paused';
      audio.setThrust(false);
      announce('Paused.');
    }
  });

  announce('Lastlight Survey. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
