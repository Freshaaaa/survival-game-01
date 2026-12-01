// Glimmer Reef — deterministic screenshot scenes. One job: compose the four
// shots the judge sees, from ?shot=1..4. Each preset arranges the same world
// the player gets — same island, same rules — at a chosen moment, then the
// simulation freezes so the frame is exactly the composed scene.

import { CONFIG, clamp } from './config.js';

function centreCameraOnPlayer(state) {
  const p = state.player;
  state.cam.x = clamp(p.x - CONFIG.VIEW_W / 2, 0, CONFIG.WORLD_W - CONFIG.VIEW_W);
  state.cam.y = clamp(p.y - CONFIG.VIEW_H / 2, 0, CONFIG.WORLD_H - CONFIG.VIEW_H);
}

function setTime(state, dayT) {
  state.dayT = dayT;
  state.time = dayT * CONFIG.DAY_LENGTH;
  state.day = 1;
}

function clearScene(state) {
  state.wisps = [];
  state.particles = [];
  state.floats = [];
  state.world.rain.active = false;
  state.world.fogT = 0;
  state.craft.open = false;
  state.craft.placing = null;
  state.craft.placingName = null;
}

export function applyShot(state, n) {
  state.mode = 'playing';
  state.shotMode = true;
  const w = state.world;
  const cx = w.cx;
  const cy = w.cy;
  const p = state.player;
  clearScene(state);

  if (n === 1) {
    // Cover, day: Wren by her shelter and a campfire ring built but not
    // burning — a flame in broad daylight made no sense, and the ring
    // still shows the campfire as a built structure. Stores gathered,
    // a wisp lurking at the treeline.
    setTime(state, 0.3);
    p.x = cx + 30;
    p.y = cy + 70;
    state.inv = { wood: 14, stone: 9, fiber: 7, berries: 5 };
    w.structures.push({ kind: 'campfire', x: cx + 95, y: cy + 95, lit: false });
    w.structures.push({ kind: 'shelter', x: cx - 120, y: cy + 110, lit: false });
    state.wisps.push({
      x: cx + 330, y: cy - 190, hp: 2, r: 13, speed: 100,
      hitCd: 0, spikeCd: 0, wob: 1.2, flash: 0, dead: false,
    });
    w.resources.push({ kind: 'berries', x: cx - 60, y: cy - 60, amount: 4, max: 4, seed: 1.1, regrow: 0 });
    w.resources.push({ kind: 'wood', x: cx + 180, y: cy + 30, amount: 3, max: 3, seed: 2.2, regrow: 0 });
    state.toast = { text: 'The reef provides — build the Signal Pyre.', t: 99 };
  } else if (n === 2) {
    // Night: the campfire's glow, the unlit pyre, wisps closing in.
    setTime(state, 0.78);
    p.x = cx + 30;
    p.y = cy + 70;
    state.inv = { wood: 8, stone: 5, fiber: 9, berries: 2 };
    w.structures.push({ kind: 'campfire', x: cx + 95, y: cy + 95, lit: true });
    w.structures.push({ kind: 'shelter', x: cx - 120, y: cy + 110, lit: false });
    w.structures.push({ kind: 'pyre', x: cx - 170, y: cy - 50, lit: false });
    const angles = [0.4, 1.5, 2.6, 3.8, 5.1];
    const dists = [210, 270, 240, 320, 190];
    for (let i = 0; i < 5; i++) {
      state.wisps.push({
        x: p.x + Math.cos(angles[i]) * dists[i],
        y: p.y + Math.sin(angles[i]) * dists[i],
        hp: 2, r: 13, speed: 100,
        hitCd: 0, spikeCd: 0, wob: i * 1.3, flash: 0, dead: false,
      });
    }
    w.fogT = 0.3;
    state.toast = { text: 'Night falls — stay in the light.', t: 99 };
  } else if (n === 3) {
    // Gathering, dusk: mid-gather on driftwood at the south-east shore,
    // warm golden-hour light — a different hour and a different shore from
    // the bright day cover, so this shot reads as its own moment.
    setTime(state, 0.6);
    p.x = cx + 250;
    p.y = cy + 280;
    state.inv = { wood: 6, stone: 4, fiber: 2, berries: 3 };
    const drift = { kind: 'wood', x: cx + 262, y: cy + 272, amount: 3, max: 3, seed: 2.9, regrow: 0 };
    w.resources.push(drift);
    w.resources.push({ kind: 'fiber', x: cx + 180, y: cy + 320, amount: 3, max: 3, seed: 1.4, regrow: 0 });
    p.gatherTarget = drift;
    p.gatherT = 0.42;
    state.toast = { text: 'Hold E to gather.', t: 99 };
  } else if (n === 4) {
    // Building, dawn: placing the shelter beside the campfire at the
    // north-west treeline, cool dim morning light — a different hour and a
    // different corner from the cover and the dusk gather. The campfire ring
    // stays unlit (same daylight rule as the cover).
    setTime(state, 0.02);
    p.x = cx - 200;
    p.y = cy - 250;
    state.inv = { wood: 10, stone: 6, fiber: 6, berries: 4 };
    w.structures.push({ kind: 'campfire', x: cx - 135, y: cy - 225, lit: false });
    centreCameraOnPlayer(state);
    state.craft.placing = 'shelter';
    state.craft.placingName = 'Shelter';
    const ghostX = p.x + 170;
    const ghostY = p.y + 60;
    state.shotMouse = { x: ghostX - state.cam.x, y: ghostY - state.cam.y };
    state.toast = { text: 'Click to place the Shelter.', t: 99 };
    return;
  }

  centreCameraOnPlayer(state);
}
