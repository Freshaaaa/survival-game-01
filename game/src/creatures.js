// Glimmer Reef — the murk wisps. One job: the threat. They rise at night,
// hunt the lantern light, and are answered by firelight, the lantern swing
// and spike traps. Dawn dissolves whatever is left of them.

import { CONFIG, clamp, dist, angleTo, angleDiff } from './config.js';
import { daylight, pointInPolygon } from './world.js';
import { burst, floatText } from './render.js';

export function spawnWisp(state, x, y) {
  state.wisps.push({
    x,
    y,
    hp: CONFIG.WISP_HP,
    r: 13,
    speed: 92 + state.day * 5,
    hitCd: 0,
    spikeCd: 0,
    wob: Math.random() * Math.PI * 2,
    flash: 0,
    dead: false,
  });
}

function spawnPointNearShore(state) {
  const w = state.world;
  for (let tries = 0; tries < 8; tries++) {
    const a = Math.random() * Math.PI * 2;
    const r = 640 + Math.random() * 90;
    const x = w.cx + Math.cos(a) * r;
    const y = w.cy + Math.sin(a) * r * 0.86;
    if (!pointInPolygon(x, y, w.edge)) return { x, y };
  }
  return { x: w.cx + 640, y: w.cy };
}

export function damageWisp(state, w, dmg, fromX, fromY) {
  if (w.dead) return;
  w.hp -= dmg;
  w.flash = 0.18;
  const a = angleTo(fromX, fromY, w.x, w.y);
  w.x += Math.cos(a) * 16;
  w.y += Math.sin(a) * 16;
  if (w.hp <= 0) {
    w.dead = true;
    state.stats.wispsBanished += 1;
    burst(state, w.x, w.y, '#c9b8ff', 16, 90);
    floatText(state, w.x, w.y - 20, 'Banished!', '#d9ccff');
    state.audio.wispDie();
  }
}

// The lantern's arc: every wisp inside range and inside the swing is hit.
export function lanternHit(state, angle) {
  const p = state.player;
  for (const w of state.wisps) {
    if (w.dead) continue;
    if (dist(p.x, p.y, w.x, w.y) > CONFIG.LANTERN_RANGE) continue;
    const diff = Math.abs(angleDiff(angle, angleTo(p.x, p.y, w.x, w.y)));
    if (diff < CONFIG.LANTERN_ARC / 2) damageWisp(state, w, CONFIG.LANTERN_DAMAGE, p.x, p.y);
  }
}

export function updateWisps(state, dt) {
  const p = state.player;
  const light = daylight(state.dayT);

  // More wisps rise as the nights wear on.
  if (light.darkness > 0.5 && state.mode === 'playing') {
    state.spawnT -= dt;
    const cap = 2 + state.day;
    if (state.spawnT <= 0 && state.wisps.length < cap) {
      state.spawnT = 6;
      const at = spawnPointNearShore(state);
      spawnWisp(state, at.x, at.y);
    }
  }

  for (const w of state.wisps) {
    if (w.dead) continue;
    if (w.hitCd > 0) w.hitCd -= dt;
    if (w.spikeCd > 0) w.spikeCd -= dt;
    if (w.flash > 0) w.flash -= dt;

    const d = dist(w.x, w.y, p.x, p.y);
    let sp = Math.min(w.speed, 138);
    // Campfire light pushes back: slow inside the glow, shoved away from it.
    let rx = 0;
    let ry = 0;
    for (const s of state.world.structures) {
      if (s.kind !== 'campfire' || !s.lit) continue;
      const fd = dist(w.x, w.y, s.x, s.y);
      if (fd < CONFIG.CAMPFIRE_REPEL) {
        sp *= 0.45;
        const push = (CONFIG.CAMPFIRE_REPEL - fd) / CONFIG.CAMPFIRE_REPEL;
        rx += ((w.x - s.x) / (fd || 1)) * push;
        ry += ((w.y - s.y) / (fd || 1)) * push;
      }
    }
    const ang = angleTo(w.x, w.y, p.x, p.y);
    const wob = Math.sin(state.animT * 2.2 + w.wob) * 0.5;
    let mx = Math.cos(ang + wob * 0.3) * sp + rx * 90;
    let my = Math.sin(ang + wob * 0.3) * sp + ry * 90;
    const ml = Math.hypot(mx, my) || 1;
    const cap = sp * 1.4;
    if (ml > cap) {
      mx = (mx / ml) * cap;
      my = (my / ml) * cap;
    }
    w.x += mx * dt;
    w.y += my * dt;
    w.x = clamp(w.x, 20, CONFIG.WORLD_W - 20);
    w.y = clamp(w.y, 20, CONFIG.WORLD_H - 20);

    // The bite: a wisp that reaches Wren hurts her and bounces off.
    if (d < 30 && w.hitCd <= 0) {
      w.hitCd = 1.2;
      if (p.invuln <= 0) {
        p.hp -= CONFIG.WISP_HIT_DAMAGE;
        p.invuln = 0.9;
        const ka = angleTo(p.x, p.y, w.x, w.y);
        // Knockback, but never out of the water: stay on the island.
        const nkx = p.x - Math.cos(ka) * 22;
        const nky = p.y - Math.sin(ka) * 22;
        if (pointInPolygon(nkx, p.y, state.world.edge)) p.x = nkx;
        if (pointInPolygon(p.x, nky, state.world.edge)) p.y = nky;
        burst(state, p.x, p.y - 10, '#ff6b6b', 10, 70);
        state.audio.hit();
        state.hurtFlash = 0.35;
      }
      const ba = angleTo(p.x, p.y, w.x, w.y);
      w.x += Math.cos(ba) * 34;
      w.y += Math.sin(ba) * 34;
    }

    // Spike traps bite back.
    for (const s of state.world.structures) {
      if (s.kind !== 'spikes') continue;
      if (dist(w.x, w.y, s.x, s.y) < CONFIG.SPIKE_RANGE && w.spikeCd <= 0) {
        w.spikeCd = 0.8;
        damageWisp(state, w, CONFIG.SPIKE_DAMAGE, s.x, s.y);
      }
    }
  }

  // Dawn dissolves the night's wisps.
  if (light.darkness < 0.15) {
    for (const w of state.wisps) {
      if (!w.dead) {
        w.dead = true;
        burst(state, w.x, w.y, '#c9b8ff', 8, 40);
      }
    }
  }
  state.wisps = state.wisps.filter((w) => !w.dead);
}
