// Glimmer Reef — tuning and shared helpers. One job: the numbers and tiny math
// every other module agrees on, so a balance tweak lives in exactly one place.

export const CONFIG = {
  VIEW_W: 1280,
  VIEW_H: 720,
  WORLD_W: 1800,
  WORLD_H: 1300,
  DAY_LENGTH: 150, // seconds per full day/night cycle
  PLAYER_SPEED: 178,
  PLAYER_R: 14,
  GATHER_RANGE: 54,
  GATHER_TIME: 0.7,
  LANTERN_RANGE: 82,
  LANTERN_ARC: 2.0, // radians of the swing arc
  LANTERN_DAMAGE: 1,
  WISP_HP: 2,
  WISP_HIT_DAMAGE: 8,
  CAMPFIRE_LIGHT: 260,
  CAMPFIRE_REPEL: 235,
  SHELTER_HEAL_R: 150,
  SHELTER_HEAL: 1.6, // hp per second while resting near a shelter
  SPIKE_RANGE: 30,
  SPIKE_DAMAGE: 1,
  HUNGER_MAX: 100,
  HUNGER_DRAIN: 100 / 210, // about 3.5 minutes from full to empty
  BERRY_FOOD: 30,
  STARVE_DAMAGE: 2, // hp per second while starving
  SEED: 20261130,
};

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function dist(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

export function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}
