// Glimmer Reef — crafting and building. One job: the four recipes, what they
// cost, and putting a structure on the island. The recipes are the game's
// choices: spend wood and stone on safety now, or save for the pyre.

import { nearestStructure, placementOk } from './world.js';
import { burst, floatText, say } from './render.js';

export const RECIPES = {
  campfire: {
    name: 'Campfire',
    hotkey: '1',
    costs: { wood: 5, stone: 3, fiber: 0, berries: 0 },
    desc: 'Warm light. Wisps slow down and turn away inside its glow.',
  },
  shelter: {
    name: 'Shelter',
    hotkey: '2',
    costs: { wood: 8, stone: 0, fiber: 4, berries: 0 },
    desc: 'A lean-to of fronds. Rest nearby to mend wounds.',
  },
  spikes: {
    name: 'Spike Trap',
    hotkey: '3',
    costs: { wood: 3, stone: 2, fiber: 0, berries: 0 },
    desc: 'Sharpened stakes. Wisps that touch them are hurt.',
  },
  pyre: {
    name: 'Signal Pyre',
    hotkey: '4',
    costs: { wood: 12, stone: 0, fiber: 6, berries: 0 },
    desc: 'The way home. Build it, then light it to win.',
  },
};

export const RECIPE_ORDER = ['campfire', 'shelter', 'spikes', 'pyre'];

export function costText(key) {
  const c = RECIPES[key].costs;
  const parts = [];
  if (c.wood) parts.push(`${c.wood} wood`);
  if (c.stone) parts.push(`${c.stone} stone`);
  if (c.fiber) parts.push(`${c.fiber} fiber`);
  if (c.berries) parts.push(`${c.berries} berries`);
  return parts.join(' · ');
}

export function canAfford(inv, key) {
  const c = RECIPES[key].costs;
  return inv.wood >= c.wood && inv.stone >= c.stone && inv.fiber >= c.fiber && inv.berries >= c.berries;
}

function payFor(inv, key) {
  const c = RECIPES[key].costs;
  inv.wood -= c.wood;
  inv.stone -= c.stone;
  inv.fiber -= c.fiber;
  inv.berries -= c.berries;
}

export function startPlacing(state, key) {
  state.craft.placing = key;
  state.craft.placingName = RECIPES[key].name;
  state.craft.open = false;
  say(state, `Placing ${RECIPES[key].name} — click a spot on land. Right-click to cancel.`);
}

export function cancelPlacing(state) {
  state.craft.placing = null;
  state.craft.placingName = null;
}

export function placeStructure(state, key, x, y) {
  if (!canAfford(state.inv, key)) {
    say(state, `Need ${costText(key)} for ${RECIPES[key].name}.`);
    state.audio.error();
    return false;
  }
  const problem = placementOk(state.world, x, y);
  if (problem) {
    say(state, problem);
    state.audio.error();
    return false;
  }
  payFor(state.inv, key);
  state.world.structures.push({ kind: key, x, y, lit: key === 'campfire' });
  state.stats.built += 1;
  state.craft.placing = null;
  state.craft.placingName = null;
  say(state, `${RECIPES[key].name} built!`);
  burst(state, x, y - 10, '#ffe9a8', 12, 70);
  floatText(state, x, y - 30, `${RECIPES[key].name} built`, '#ffe9a8');
  state.audio.craft();
  return true;
}

// Convenience for the player module: nearest campfire / shelter in range.
export function nearCampfire(state, range) {
  return nearestStructure(state.world, 'campfire', state.player.x, state.player.y, range);
}

export function nearShelter(state, range) {
  return nearestStructure(state.world, 'shelter', state.player.x, state.player.y, range);
}
