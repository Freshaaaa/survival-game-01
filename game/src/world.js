// Glimmer Reef — the island, its resources, its weather, and the light of
// the day. One job: the world itself. Generation is seeded, so the reef is
// the same on every load; runtime changes (clouds, rain, regrowth) live here.

import { CONFIG, smoothstep } from './config.js';

export function pointInPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Light of the moment: how dark the world is, how orange the dusk is,
// and what to call this part of the day. dayT runs 0..1 across one day.
export function daylight(dayT) {
  let darkness;
  let dusk = 0;
  let phase;
  if (dayT < 0.06) {
    darkness = 0.6 * (1 - smoothstep(0, 0.06, dayT));
    phase = 'Dawn';
  } else if (dayT < 0.55) {
    darkness = 0;
    phase = 'Day';
  } else if (dayT < 0.68) {
    darkness = smoothstep(0.55, 0.68, dayT) * 0.9;
    dusk = smoothstep(0.55, 0.6, dayT) * (1 - smoothstep(0.63, 0.68, dayT));
    phase = 'Dusk';
  } else if (dayT < 0.95) {
    darkness = 0.9 + 0.1 * smoothstep(0.68, 0.8, dayT);
    phase = 'Night';
  } else {
    darkness = 1 - 0.4 * smoothstep(0.95, 1, dayT);
    phase = 'Dawn';
  }
  return { darkness, dusk, phase };
}

function landPoint(world, rng, grassOnly, minCenterDist) {
  for (let tries = 0; tries < 60; tries++) {
    const a = rng.range(0, Math.PI * 2);
    const f = Math.sqrt(rng.next()) * 0.94;
    const x = world.cx + Math.cos(a) * 560 * f;
    const y = world.cy + Math.sin(a) * 560 * 0.86 * f;
    if (!pointInPolygon(x, y, world.edge)) continue;
    if (grassOnly && !pointInPolygon(x, y, world.inner)) continue;
    if (minCenterDist && Math.hypot(x - world.cx, y - world.cy) < minCenterDist) continue;
    return { x, y };
  }
  return { x: world.cx, y: world.cy };
}

export function spawnResource(world, rng, kind, at) {
  const grassOnly = kind === 'berries' || kind === 'fiber';
  const p = at || landPoint(world, rng, grassOnly, 90);
  const max = kind === 'berries' ? 4 : 3;
  const node = { kind, x: p.x, y: p.y, amount: max, max, seed: rng.range(0, Math.PI * 2), regrow: 0 };
  world.resources.push(node);
  return node;
}

// Nearest structure of a kind within range of a point, or null.
export function nearestStructure(world, kind, x, y, range) {
  let best = null;
  let bestD = range;
  for (const s of world.structures) {
    if (s.kind !== kind) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

// Is this a spot a structure may stand on? On land, clear of other builds.
export function placementOk(world, x, y) {
  if (!pointInPolygon(x, y, world.edge)) return 'Too close to the water.';
  for (const s of world.structures) {
    if (Math.hypot(s.x - x, s.y - y) < 54) return 'Too close to another structure.';
  }
  return null;
}

export function createWorld(rng) {
  const cx = CONFIG.WORLD_W / 2;
  const cy = CONFIG.WORLD_H / 2;
  const phases = [rng.range(0, Math.PI * 2), rng.range(0, Math.PI * 2), rng.range(0, Math.PI * 2)];
  const radiusAt = (a) =>
    540 + 70 * Math.sin(3 * a + phases[0]) + 46 * Math.sin(5 * a + phases[1]) + 30 * Math.sin(2 * a + phases[2]);

  const N = 64;
  const edge = [];
  const inner = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const r = radiusAt(a);
    edge.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.86 });
    const ri = r * 0.76;
    inner.push({ x: cx + Math.cos(a) * ri, y: cy + Math.sin(a) * ri * 0.86 });
  }

  const world = {
    cx,
    cy,
    edge,
    inner,
    trees: [],
    rocks: [],
    patches: [],
    decor: [],
    resources: [],
    structures: [],
    clouds: [],
    rain: { active: false, t: 0, nextIn: 45 },
    fogT: 0,
  };

  // Glowfrond trees on the grass, kept clear of the landing spot.
  for (let i = 0; i < 26; i++) {
    const p = landPoint(world, rng, true, 130);
    if (world.trees.some((t) => Math.hypot(t.x - p.x, t.y - p.y) < 55)) continue;
    world.trees.push({ x: p.x, y: p.y, r: 15, sway: rng.range(0, Math.PI * 2) });
  }
  // Boulders anywhere on land.
  for (let i = 0; i < 14; i++) {
    const p = landPoint(world, rng, false, 100);
    world.rocks.push({ x: p.x, y: p.y, r: rng.range(13, 21) });
  }
  // Darker grass patches, for a meadow that is not one flat colour.
  for (let i = 0; i < 12; i++) {
    const p = landPoint(world, rng, true, 60);
    world.patches.push({ x: p.x, y: p.y, rx: rng.range(50, 120), ry: rng.range(30, 70) });
  }
  // Small beach and meadow dressing: shells, pebbles, flowers, tufts.
  for (let i = 0; i < 130; i++) {
    const grass = rng.chance(0.5);
    const p = landPoint(world, rng, grass, 0);
    const kind = grass ? rng.pick(['flower', 'flower', 'tuft']) : rng.pick(['shell', 'pebble', 'pebble']);
    world.decor.push({ x: p.x, y: p.y, kind, seed: rng.range(0, Math.PI * 2) });
  }
  // First resources: driftwood and stone near the shore, berries and fiber inland.
  for (let i = 0; i < 7; i++) spawnResource(world, rng, 'wood');
  for (let i = 0; i < 7; i++) spawnResource(world, rng, 'stone');
  for (let i = 0; i < 6; i++) spawnResource(world, rng, 'berries');
  for (let i = 0; i < 8; i++) spawnResource(world, rng, 'fiber');
  // Drifting clouds.
  for (let i = 0; i < 7; i++) {
    world.clouds.push({
      x: rng.range(0, CONFIG.WORLD_W),
      y: rng.range(0, CONFIG.WORLD_H),
      s: rng.range(90, 200),
      speed: rng.range(6, 16),
    });
  }
  return world;
}

// Per-frame world life: clouds drift, rain comes and goes, fog follows the
// night, and gathered-out nodes regrow somewhere new on the island.
export function updateWorld(world, state, dt) {
  for (const c of world.clouds) {
    c.x += c.speed * dt;
    if (c.x - c.s > CONFIG.WORLD_W + 100) c.x = -c.s - 100;
  }
  const r = world.rain;
  if (r.active) {
    r.t -= dt;
    if (r.t <= 0) {
      r.active = false;
      r.nextIn = 35 + Math.random() * 35;
    }
  } else {
    r.nextIn -= dt;
    if (r.nextIn <= 0) {
      r.active = true;
      r.t = 8 + Math.random() * 7;
    }
  }
  const light = daylight(state.dayT);
  const fogTarget = light.darkness > 0.4 ? 0.45 : 0.06;
  world.fogT += (fogTarget - world.fogT) * Math.min(1, 0.3 * dt);
  for (const n of world.resources) {
    if (n.amount <= 0) {
      n.regrow -= dt;
      if (n.regrow <= 0) {
        const p = landPoint(world, state.rng, n.kind === 'berries' || n.kind === 'fiber', 90);
        n.x = p.x;
        n.y = p.y;
        n.amount = n.max;
      }
    }
  }
}
