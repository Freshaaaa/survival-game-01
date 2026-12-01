// Glimmer Reef — Wren, the lantern-keeper. One job: the player. Movement and
// collision, gathering, eating, the lantern swing, and the slow drains of
// hunger and health that make the island a survival game.

import { CONFIG, clamp, dist } from './config.js';
import { pointInPolygon } from './world.js';
import { nearCampfire, nearShelter } from './craft.js';
import { burst, floatText, say } from './render.js';
import { lanternHit } from './creatures.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    dir: 1,
    moving: false,
    walkT: 0,
    hp: 100,
    hunger: 100,
    invuln: 0,
    swingT: 0,
    swingAngle: 0,
    gatherT: 0,
    gatherTarget: null,
  };
}

const YIELD = { wood: 2, stone: 2, berries: 3, fiber: 2 };
const NAME = { wood: 'Driftwood', stone: 'Stone', berries: 'Berries', fiber: 'Fiber' };

export function nearestResource(state) {
  let best = null;
  let bestD = CONFIG.GATHER_RANGE;
  for (const n of state.world.resources) {
    if (n.amount <= 0) continue;
    const d = dist(state.player.x, state.player.y, n.x, n.y);
    if (d < bestD) {
      best = n;
      bestD = d;
    }
  }
  return best;
}

function pushOut(p, o) {
  const d = dist(p.x, p.y, o.x, o.y);
  const min = o.r + CONFIG.PLAYER_R;
  if (d < min && d > 0.01) {
    const push = (min - d) / d;
    p.x += (p.x - o.x) * push;
    p.y += (p.y - o.y) * push;
  }
}

export function updatePlayer(state, input, dt) {
  const p = state.player;
  const w = state.world;

  // Movement: slide along the shore, never into the water, pushed out of
  // trees and boulders.
  const a = input.axis();
  p.moving = a.x !== 0 || a.y !== 0;
  if (p.moving) {
    p.walkT += dt;
    if (a.x !== 0) p.dir = Math.sign(a.x);
    const sp = CONFIG.PLAYER_SPEED;
    const nx = p.x + a.x * sp * dt;
    const ny = p.y + a.y * sp * dt;
    if (pointInPolygon(nx, p.y, w.edge)) p.x = nx;
    if (pointInPolygon(p.x, ny, w.edge)) p.y = ny;
    p.x = clamp(p.x, 30, CONFIG.WORLD_W - 30);
    p.y = clamp(p.y, 30, CONFIG.WORLD_H - 30);
    for (const o of w.trees) pushOut(p, o);
    for (const o of w.rocks) pushOut(p, o);
  }

  // Gathering: hold E beside a resource and the ring fills.
  // While E is held the target locks, so the ring never jumps to a nearer
  // node of another kind mid-gather — not even after a yield, when the
  // ring resets and a fresh nearest-pick would otherwise switch the node.
  // It only re-targets when the node is done, out of reach, or E is let go.
  let target = p.gatherTarget;
  const locked = target && target.amount > 0
    && dist(p.x, p.y, target.x, target.y) <= CONFIG.GATHER_RANGE
    && input.down('KeyE');
  if (!locked) target = nearestResource(state);
  p.gatherTarget = target;
  if (target && input.down('KeyE')) {
    p.gatherT += dt;
    if (p.gatherT >= CONFIG.GATHER_TIME) {
      p.gatherT = 0;
      const kind = target.kind;
      state.inv[kind] += YIELD[kind];
      target.amount -= 1;
      if (target.amount <= 0) target.regrow = 45;
      state.stats.gathered += YIELD[kind];
      burst(state, target.x, target.y - 10, '#ffe9a8', 10, 60);
      floatText(state, target.x, target.y - 26, `+${YIELD[kind]} ${NAME[kind]}`, '#ffe9a8');
      state.audio.gather();
    }
  } else {
    p.gatherT = 0;
  }

  // Hunger drains; a campfire's warmth slows it. Starving hurts.
  // A shelter mends wounds while Wren rests beside it.
  const warm = nearCampfire(state, 260);
  p.hunger -= CONFIG.HUNGER_DRAIN * dt * (warm ? 0.6 : 1);
  if (p.hunger <= 0) {
    p.hunger = 0;
    p.hp -= CONFIG.STARVE_DAMAGE * dt;
  }
  if (nearShelter(state, CONFIG.SHELTER_HEAL_R) && p.hp > 0) {
    p.hp = Math.min(100, p.hp + CONFIG.SHELTER_HEAL * dt);
  }
  if (p.invuln > 0) p.invuln -= dt;
  if (p.swingT > 0) p.swingT -= dt;
}

export function tryEatBerry(state) {
  const p = state.player;
  if (state.inv.berries <= 0) {
    say(state, 'No berries — gather a berry bush first.');
    state.audio.error();
    return;
  }
  if (p.hunger >= CONFIG.HUNGER_MAX) {
    say(state, 'Already full.');
    return;
  }
  state.inv.berries -= 1;
  p.hunger = Math.min(CONFIG.HUNGER_MAX, p.hunger + CONFIG.BERRY_FOOD);
  burst(state, p.x, p.y - 18, '#ff8fb0', 8, 50);
  floatText(state, p.x, p.y - 30, '+30 hunger', '#ff8fb0');
  state.audio.eat();
}

// A lantern swing toward a world-space angle: a short arc that banishes
// wisps it catches.
export function startSwing(state, angle) {
  const p = state.player;
  if (p.swingT > 0) return;
  p.swingT = 0.3;
  p.swingAngle = angle;
  state.audio.swing();
  lanternHit(state, angle);
}
