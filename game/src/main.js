// Glimmer Reef — entry point. One job: own the loop and the mode machine,
// and hand each frame to update, render and HUD. The world, the player, the
// wisps and the crafting each live in their own module; this file only
// wires them together and routes input to the right place.

import { CONFIG, clamp, dist, angleTo } from './config.js';
import { makeRng } from './random.js';
import { createInput } from './input.js';
import { createWorld, updateWorld } from './world.js';
import { createPlayer, updatePlayer, tryEatBerry, startSwing } from './player.js';
import { updateWisps } from './creatures.js';
import { RECIPES, RECIPE_ORDER, canAfford, costText, startPlacing, placeStructure, cancelPlacing } from './craft.js';
import { createAudio } from './audio.js';
import { render, say, burst } from './render.js';
import { drawHUD, hudClick } from './hud.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();
const params = new URLSearchParams(window.location.search);
const shotNo = params.get('shot') ? Number(params.get('shot')) : 0;

function createGame() {
  const rng = makeRng(CONFIG.SEED);
  const world = createWorld(rng);
  const state = {
    mode: 'title',
    time: CONFIG.DAY_LENGTH * 0.25,
    day: 1,
    dayT: 0.25,
    animT: 0,
    cam: { x: 0, y: 0 },
    rng,
    player: createPlayer(world.cx, world.cy),
    inv: { wood: 0, stone: 0, fiber: 0, berries: 0 },
    world,
    wisps: [],
    particles: [],
    floats: [],
    craft: { open: false, placing: null, placingName: null },
    toast: null,
    spawnT: 8,
    winT: 0,
    hurtFlash: 0,
    stats: { gathered: 0, built: 0, wispsBanished: 0 },
    audio,
    input,
    shotMode: false,
    shotMouse: null,
    muted: false,
  };
  state.cam.x = clamp(state.player.x - CONFIG.VIEW_W / 2, 0, CONFIG.WORLD_W - CONFIG.VIEW_W);
  state.cam.y = clamp(state.player.y - CONFIG.VIEW_H / 2, 0, CONFIG.WORLD_H - CONFIG.VIEW_H);
  return state;
}

let state = createGame();
// Debug handle for automated playtests: read-only observation + steering
// through real input events. The game never writes to it.
Object.defineProperty(window, '__game', { get: () => state });
if (shotNo >= 1 && shotNo <= 4) applyShot(state, shotNo);

function update(dt) {
  // R restarts from anywhere but the title (there is nothing to restart
  // yet): mid-game, win or game over, one press starts a fresh island.
  if (state.mode !== 'title' && input.pressed('KeyR')) {
    state = createGame();
    return;
  }
  if (state.mode === 'title') {
    if (input.pressed('Enter') || input.mouse.clicked) {
      audio.ensure();
      state.mode = 'playing';
      say(state, 'Gather wood, stone and fiber — then build.');
    }
    return;
  }
  if (state.mode === 'gameover' || state.mode === 'win') {
    if (input.mouse.clicked) state = createGame();
    return;
  }

  // Playing: the day turns only while the game is being played.
  state.time += dt;
  state.dayT = (state.time % CONFIG.DAY_LENGTH) / CONFIG.DAY_LENGTH;
  state.day = Math.floor(state.time / CONFIG.DAY_LENGTH) + 1;

  // Playing: keys first.
  if (input.pressed('KeyM')) {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
    say(state, state.muted ? 'Sound off.' : 'Sound on.');
  }
  if (input.pressed('KeyB') || input.pressed('Escape')) {
    if (state.craft.placing) cancelPlacing(state);
    else state.craft.open = !state.craft.open;
  }
  if (input.pressed('KeyQ')) tryEatBerry(state);
  for (const key of RECIPE_ORDER) {
    const r = RECIPES[key];
    if (input.pressed('Digit' + r.hotkey)) {
      if (canAfford(state.inv, key)) startPlacing(state, key);
      else {
        say(state, `Need ${costText(key)} for ${r.name}.`);
        audio.error();
      }
    }
  }

  // Lighting the pyre: stand beside it and press E.
  const pyre = state.world.structures.find((s) => s.kind === 'pyre' && !s.lit);
  if (pyre && input.pressed('KeyE') && dist(state.player.x, state.player.y, pyre.x, pyre.y) < 64) {
    pyre.lit = true;
    state.winT = 2.5;
    say(state, 'The pyre catches — a ship will see the light!');
    audio.craft();
  }

  // Mouse: HUD first, then placement, then the lantern swing.
  if (input.mouse.clicked) {
    const m = input.mouse;
    if (m.button === 2) {
      if (state.craft.placing) cancelPlacing(state);
    } else {
      const action = hudClick(state, m.x, m.y);
      if (action && action.action === 'eat') {
        tryEatBerry(state);
      } else if (action && action.action === 'place') {
        if (canAfford(state.inv, action.key)) startPlacing(state, action.key);
        else {
          say(state, `Need ${costText(action.key)} for ${RECIPES[action.key].name}.`);
          audio.error();
        }
      } else if (action && action.action === 'close-menu') {
        state.craft.open = false;
      } else if (!action) {
        if (state.craft.placing) {
          placeStructure(state, state.craft.placing, m.x + state.cam.x, m.y + state.cam.y);
        } else if (m.button === 0) {
          startSwing(state, angleTo(state.player.x, state.player.y, m.x + state.cam.x, m.y + state.cam.y));
        }
      }
    }
  }

  updatePlayer(state, input, dt);
  updateWisps(state, dt);
  updateWorld(state.world, state, dt);

  for (const pt of state.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 30 * dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const f of state.floats) {
    f.life -= dt;
    f.y -= 26 * dt;
  }
  state.floats = state.floats.filter((f) => f.life > 0);
  if (state.toast) {
    state.toast.t -= dt;
    if (state.toast.t <= 0) state.toast = null;
  }
  if (state.hurtFlash > 0) state.hurtFlash -= dt;

  // The lit pyre burns for a breath, then the rescue.
  if (state.winT > 0) {
    state.winT -= dt;
    const lit = state.world.structures.find((s) => s.kind === 'pyre' && s.lit);
    if (lit && Math.random() < 0.5) {
      burst(state, lit.x + (Math.random() - 0.5) * 20, lit.y - 24, '#ffcf6e', 1, 40);
    }
    if (state.winT <= 0) {
      state.mode = 'win';
      audio.win();
    }
  }

  // Death.
  if (state.player.hp <= 0) {
    state.player.hp = 0;
    state.mode = 'gameover';
    audio.lose();
  }

  // Camera follows Wren, eased.
  if (!state.shotMode) {
    const tx = clamp(state.player.x - CONFIG.VIEW_W / 2, 0, CONFIG.WORLD_W - CONFIG.VIEW_W);
    const ty = clamp(state.player.y - CONFIG.VIEW_H / 2, 0, CONFIG.WORLD_H - CONFIG.VIEW_H);
    state.cam.x += (tx - state.cam.x) * Math.min(1, 8 * dt);
    state.cam.y += (ty - state.cam.y) * Math.min(1, 8 * dt);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.animT += dt;
  if (!state.shotMode) update(dt);
  render(state, ctx);
  drawHUD(state, ctx);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
