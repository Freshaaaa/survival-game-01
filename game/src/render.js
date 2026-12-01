// Glimmer Reef — all canvas drawing. One job: turn the state into a picture.
// Water, island, resources, structures, Wren, wisps, weather, and the night
// lighting that makes the lantern and the campfire matter. It also owns the
// small visual effects (bursts, floating text, toasts) other modules ask for.

import { CONFIG, clamp } from './config.js';
import { daylight, pointInPolygon, placementOk } from './world.js';

let lightCanvas = null;

export function say(state, text) {
  state.toast = { text, t: 3.2 };
}

export function burst(state, x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = speed * (0.4 + Math.random() * 0.8);
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 20,
      life: 0.5 + Math.random() * 0.4,
      maxLife: 0.9,
      color,
      size: 2 + Math.random() * 3,
    });
  }
}

export function floatText(state, x, y, text, color) {
  state.floats.push({ x, y, text, color, life: 1.4 });
}

function poly(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
}

function drawFlame(ctx, x, y, scale, t) {
  const f = 1 + Math.sin(t * 9 + x) * 0.12 + Math.sin(t * 13) * 0.06;
  ctx.fillStyle = '#ff7a2f';
  ctx.beginPath();
  ctx.moveTo(x, y - 22 * scale * f);
  ctx.quadraticCurveTo(x + 10 * scale, y - 6 * scale, x + 4 * scale, y + 2);
  ctx.quadraticCurveTo(x, y + 6, x - 4 * scale, y + 2);
  ctx.quadraticCurveTo(x - 10 * scale, y - 6 * scale, x, y - 22 * scale * f);
  ctx.fill();
  ctx.fillStyle = '#ffcf6e';
  ctx.beginPath();
  ctx.moveTo(x, y - 12 * scale * f);
  ctx.quadraticCurveTo(x + 5 * scale, y - 2 * scale, x, y + 2);
  ctx.quadraticCurveTo(x - 5 * scale, y - 2 * scale, x, y - 12 * scale * f);
  ctx.fill();
}

function drawResource(ctx, n) {
  if (n.amount <= 0) return; // gathered out: regrowing, nothing to show
  const s = 0.75 + 0.25 * (n.amount / n.max);
  ctx.save();
  ctx.translate(n.x, n.y);
  ctx.scale(s, s);
  if (n.kind === 'wood') {
    ctx.strokeStyle = '#8a6b3f';
    ctx.lineCap = 'round';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-14, 4);
    ctx.lineTo(12, -4);
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-10, -6);
    ctx.lineTo(14, 6);
    ctx.stroke();
    ctx.fillStyle = '#a8845a';
    ctx.beginPath();
    ctx.arc(12, -4, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (n.kind === 'stone') {
    ctx.fillStyle = '#9aa5ad';
    ctx.beginPath();
    ctx.moveTo(-12, 6);
    ctx.lineTo(-6, -8);
    ctx.lineTo(4, -10);
    ctx.lineTo(12, 2);
    ctx.lineTo(6, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7c8891';
    ctx.beginPath();
    ctx.moveTo(-4, 8);
    ctx.lineTo(0, -2);
    ctx.lineTo(10, 6);
    ctx.closePath();
    ctx.fill();
  } else if (n.kind === 'berries') {
    ctx.fillStyle = '#2f6b34';
    ctx.beginPath();
    ctx.arc(-6, 0, 10, 0, Math.PI * 2);
    ctx.arc(6, -2, 9, 0, Math.PI * 2);
    ctx.arc(0, -8, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b04a6e';
    const dots = [[-8, -2], [2, -8], [8, 2], [-2, 4], [5, -12]];
    for (const d of dots) {
      ctx.beginPath();
      ctx.arc(d[0], d[1], 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = '#c9d64f';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 4, 6);
      ctx.quadraticCurveTo(i * 6, -6, i * 8, -12 - Math.abs(i));
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawTree(ctx, tr, t) {
  const sway = Math.sin(t * 1.1 + tr.sway) * 0.06;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(tr.x, tr.y + 10, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(tr.x, tr.y + 10);
  ctx.lineTo(tr.x, tr.y - 16);
  ctx.stroke();
  ctx.strokeStyle = '#3f9e6b';
  ctx.lineWidth = 5;
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.5 + sway;
    ctx.beginPath();
    ctx.moveTo(tr.x, tr.y - 16);
    ctx.quadraticCurveTo(
      tr.x + Math.cos(a) * 16,
      tr.y - 16 + Math.sin(a) * 16,
      tr.x + Math.cos(a) * 26,
      tr.y - 16 + Math.sin(a) * 26 + 8,
    );
    ctx.stroke();
  }
  ctx.fillStyle = '#9fe8c0';
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI / 2 + (i - 2.5) * 0.5 + sway;
    ctx.beginPath();
    ctx.arc(tr.x + Math.cos(a) * 26, tr.y - 16 + Math.sin(a) * 26 + 8, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStructure(ctx, s, t) {
  if (s.kind === 'campfire') {
    ctx.fillStyle = '#8b939b';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(s.x + Math.cos(a) * 13, s.y + Math.sin(a) * 13, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#7a5a38';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x - 8, s.y + 4);
    ctx.lineTo(s.x + 8, s.y - 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s.x - 8, s.y - 4);
    ctx.lineTo(s.x + 8, s.y + 4);
    ctx.stroke();
    // A campfire only burns while lit: in daylight a built-but-unlit ring
    // shows stone and logs, no flame. (The pyre below already gates its
    // flame on s.lit the same way.)
    if (s.lit) drawFlame(ctx, s.x, s.y - 4, 1, t);
  } else if (s.kind === 'shelter') {
    ctx.fillStyle = '#7a5a38';
    ctx.beginPath();
    ctx.moveTo(s.x - 26, s.y + 12);
    ctx.lineTo(s.x, s.y - 22);
    ctx.lineTo(s.x + 26, s.y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4c8a4f';
    ctx.beginPath();
    ctx.moveTo(s.x - 26, s.y + 12);
    ctx.lineTo(s.x, s.y - 22);
    ctx.lineTo(s.x + 8, s.y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 180, 90, 0.85)';
    ctx.beginPath();
    ctx.arc(s.x + 2, s.y + 6, 3 + Math.sin(t * 5) * 0.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (s.kind === 'spikes') {
    ctx.fillStyle = '#5d4a33';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 6, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d8c9a3';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(s.x + i * 10 - 4, s.y + 6);
      ctx.lineTo(s.x + i * 10, s.y - 16 - Math.abs(i) * 2);
      ctx.lineTo(s.x + i * 10 + 4, s.y + 6);
      ctx.closePath();
      ctx.fill();
    }
  } else if (s.kind === 'pyre') {
    ctx.strokeStyle = '#6b4a2f';
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(s.x - 16, s.y + 8 - i * 7);
      ctx.lineTo(s.x + 16, s.y + 8 - i * 7);
      ctx.stroke();
    }
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x - 12, s.y + 8);
    ctx.lineTo(s.x + 10, s.y - 20);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(s.x + 12, s.y + 8);
    ctx.lineTo(s.x - 10, s.y - 20);
    ctx.stroke();
    if (s.lit) drawFlame(ctx, s.x, s.y - 22, 1.8, t);
  }
}

function drawWisp(ctx, w, t) {
  const wob = Math.sin(t * 3 + w.wob) * 3;
  const y = w.y + wob;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(w.x, w.y + 12, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createRadialGradient(w.x, y, 2, w.x, y, 20);
  g.addColorStop(0, w.flash > 0 ? '#ffffff' : '#e6dcff');
  g.addColorStop(0.55, 'rgba(159, 135, 255, 0.85)');
  g.addColorStop(1, 'rgba(120, 90, 220, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(w.x, y - 14);
  ctx.bezierCurveTo(w.x + 11, y - 12, w.x + 12, y + 2, w.x + 5, y + 10);
  ctx.quadraticCurveTo(w.x, y + 16, w.x - 5, y + 10);
  ctx.bezierCurveTo(w.x - 12, y + 2, w.x - 11, y - 12, w.x, y - 14);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(w.x - 4, y - 4, 2.2, 0, Math.PI * 2);
  ctx.arc(w.x + 4, y - 4, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a1a5e';
  ctx.beginPath();
  ctx.arc(w.x - 4, y - 4, 1.1, 0, Math.PI * 2);
  ctx.arc(w.x + 4, y - 4, 1.1, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, state) {
  const p = state.player;
  const t = state.animT;
  const bob = p.moving ? Math.sin(p.walkT * 11) * 2 : Math.sin(t * 2) * 0.8;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 12, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  if (p.invuln > 0 && Math.floor(t * 12) % 2 === 0) ctx.globalAlpha = 0.45;
  // Cloak.
  ctx.fillStyle = '#1f7a6d';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 16 + bob * 0.3);
  ctx.quadraticCurveTo(p.x - 13, p.y + 2, p.x - 11, p.y + 12);
  ctx.lineTo(p.x + 11, p.y + 12);
  ctx.quadraticCurveTo(p.x + 13, p.y + 2, p.x, p.y - 16 + bob * 0.3);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#155e54';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 14 + bob * 0.3, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath();
  ctx.arc(p.x + p.dir * 2, p.y - 13 + bob * 0.3, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#20303a';
  ctx.fillRect(p.x + p.dir * 2 - 3, p.y - 14 + bob * 0.3, 1.6, 2.4);
  ctx.fillRect(p.x + p.dir * 2 + 1.5, p.y - 14 + bob * 0.3, 1.6, 2.4);
  // Lantern, held on the facing side.
  const lx = p.x + p.dir * 14;
  const ly = p.y + 2 + bob * 0.3;
  ctx.strokeStyle = '#8a6b3f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x + p.dir * 8, p.y + 2);
  ctx.lineTo(lx, ly);
  ctx.stroke();
  ctx.fillStyle = '#3a2c14';
  ctx.fillRect(lx - 3, ly - 5, 6, 9);
  ctx.fillStyle = '#ffcf6e';
  ctx.beginPath();
  ctx.arc(lx, ly - 1, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Lantern swing arc.
  if (p.swingT > 0) {
    const k = 1 - p.swingT / 0.3;
    ctx.strokeStyle = `rgba(255, 207, 110, ${0.8 * (1 - k)})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 46, p.swingAngle - 0.9 + k * 1.2, p.swingAngle + 0.3 + k * 1.2);
    ctx.stroke();
  }
  // Gathering progress ring over the resource.
  if (p.gatherTarget && p.gatherT > 0) {
    const g = p.gatherTarget;
    ctx.strokeStyle = 'rgba(255,233,168,0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(g.x, g.y - 14, 16, -Math.PI / 2, -Math.PI / 2 + (p.gatherT / CONFIG.GATHER_TIME) * Math.PI * 2);
    ctx.stroke();
  }
}

// Ghost preview while placing a structure, green where it may stand.
function drawGhost(ctx, state) {
  const placing = state.craft.placing;
  if (!placing) return;
  const mouse = state.shotMode && state.shotMouse ? state.shotMouse : state.input.mouse;
  const wx = mouse.x + state.cam.x;
  const wy = mouse.y + state.cam.y;
  const ok = placementOk(state.world, wx, wy) === null;
  ctx.save();
  ctx.globalAlpha = 0.55;
  drawStructure(ctx, { kind: placing, x: wx, y: wy, lit: placing === 'campfire' }, state.animT);
  ctx.restore();
  ctx.strokeStyle = ok ? 'rgba(120, 255, 150, 0.9)' : 'rgba(255, 90, 90, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(wx, wy, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = ok ? '#c8ffd2' : '#ffc8c8';
  ctx.font = '700 13px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Place ${state.craft.placingName}`, wx, wy - 40);
}

// Night lighting: a darkness sheet with holes punched for every light.
function applyLighting(ctx, state, light) {
  const darkness = light.darkness + (state.world.rain.active ? 0.06 : 0);
  if (darkness <= 0.02) return;
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = CONFIG.VIEW_W;
    lightCanvas.height = CONFIG.VIEW_H;
  }
  const lctx = lightCanvas.getContext('2d');
  lctx.clearRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(7, 14, 38, ${Math.min(0.86, darkness * 0.86)})`;
  lctx.fillRect(0, 0, CONFIG.VIEW_W, CONFIG.VIEW_H);
  lctx.globalCompositeOperation = 'destination-out';
  const holes = [];
  const p = state.player;
  holes.push([p.x, p.y, 150 + Math.sin(state.animT * 3) * 6, 0.95]);
  for (const s of state.world.structures) {
    if (s.kind === 'campfire' && s.lit) holes.push([s.x, s.y, CONFIG.CAMPFIRE_LIGHT, 0.95]);
    if (s.kind === 'pyre' && s.lit) holes.push([s.x, s.y, 320, 0.95]);
    if (s.kind === 'shelter') holes.push([s.x, s.y, 60, 0.5]);
  }
  for (const h of holes) {
    const sx = h[0] - state.cam.x;
    const sy = h[1] - state.cam.y;
    const g = lctx.createRadialGradient(sx, sy, 4, sx, sy, h[2]);
    g.addColorStop(0, `rgba(0,0,0,${h[3]})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(sx, sy, h[2], 0, Math.PI * 2);
    lctx.fill();
  }
  ctx.drawImage(lightCanvas, 0, 0);
}

export function render(state, ctx) {
  const W = CONFIG.VIEW_W;
  const H = CONFIG.VIEW_H;
  const cam = state.cam;
  const t = state.animT;
  const w = state.world;
  const light = daylight(state.dayT);

  // Water: deep teal by day, near-black by night.
  const water = light.darkness > 0.5 ? '#0a2e44' : '#0e4a5e';
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // Gentle swell rings around the island.
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 2;
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.ellipse(w.cx, w.cy, 640 + k * 28 + Math.sin(t * 0.7 + k) * 6, 552 + k * 24, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Sand, then grass.
  poly(ctx, w.edge);
  ctx.fillStyle = light.darkness > 0.5 ? '#8a7a52' : '#e8d5a3';
  ctx.fill();
  poly(ctx, w.inner);
  ctx.fillStyle = light.darkness > 0.5 ? '#2c5a33' : '#5da85f';
  ctx.fill();
  // Meadow patches.
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (const pa of w.patches) {
    ctx.beginPath();
    ctx.ellipse(pa.x, pa.y, pa.rx, pa.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Beach and meadow dressing.
  for (const d of w.decor) {
    if (d.kind === 'shell') {
      ctx.fillStyle = '#f4ead2';
      ctx.beginPath();
      ctx.arc(d.x, d.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'pebble') {
      ctx.fillStyle = '#b9c2c7';
      ctx.beginPath();
      ctx.arc(d.x, d.y, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'flower') {
      ctx.fillStyle = '#ff9ec4';
      ctx.beginPath();
      ctx.arc(d.x, d.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#7fb069';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(d.x - 3, d.y + 3);
      ctx.lineTo(d.x, d.y - 4);
      ctx.lineTo(d.x + 3, d.y + 3);
      ctx.stroke();
    }
  }

  for (const n of w.resources) drawResource(ctx, n);
  for (const s of w.structures) drawStructure(ctx, s, t);
  for (const tr of w.trees) drawTree(ctx, tr, t);
  // Boulders.
  for (const r of w.rocks) {
    ctx.fillStyle = '#8d979e';
    ctx.beginPath();
    ctx.moveTo(r.x - r.r, r.y + r.r * 0.5);
    ctx.lineTo(r.x - r.r * 0.4, r.y - r.r);
    ctx.lineTo(r.x + r.r * 0.7, r.y - r.r * 0.7);
    ctx.lineTo(r.x + r.r, r.y + r.r * 0.4);
    ctx.closePath();
    ctx.fill();
  }
  for (const wi of state.wisps) drawWisp(ctx, wi, t);
  drawPlayer(ctx, state);
  drawGhost(ctx, state);

  // Stars reflected on the water, fireflies over the grass — night only.
  if (light.darkness > 0.4) {
    for (let i = 0; i < 40; i++) {
      const sx = (i * 167.7) % CONFIG.WORLD_W;
      const sy = (i * 251.3) % CONFIG.WORLD_H;
      if (pointInPolygon(sx, sy, w.edge)) continue;
      ctx.fillStyle = `rgba(255,255,255,${0.25 + 0.35 * Math.abs(Math.sin(t * 1.5 + i))})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 22; i++) {
      const fx = (i * 197.3) % CONFIG.WORLD_W;
      const fy = (i * 131.7) % CONFIG.WORLD_H;
      if (!pointInPolygon(fx, fy, w.inner)) continue;
      ctx.fillStyle = `rgba(190, 255, 170, ${0.3 + 0.4 * Math.abs(Math.sin(t * 2 + i * 1.7))})`;
      ctx.beginPath();
      ctx.arc(fx + Math.sin(t + i) * 6, fy + Math.cos(t * 0.8 + i) * 6, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Particles and floating text.
  for (const pt of state.particles) {
    ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = '700 14px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floats) {
    ctx.globalAlpha = clamp(f.life / 1.4, 0, 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  // Cloud shadows drifting over the island.
  for (const c of w.clouds) {
    ctx.fillStyle = `rgba(255,255,255,${light.darkness > 0.5 ? 0.05 : 0.12})`;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, c.s, c.s * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(0,0,0,${light.darkness > 0.5 ? 0.05 : 0.08})`;
    ctx.beginPath();
    ctx.ellipse(c.x + 18, c.y + 26, c.s * 0.9, c.s * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Dusk warms the whole scene for a few seconds.
  if (light.dusk > 0) {
    ctx.fillStyle = `rgba(255, 110, 40, ${light.dusk * 0.1})`;
    ctx.fillRect(0, 0, W, H);
  }

  applyLighting(ctx, state, light);

  // Rain streaks and fog banks, over the light.
  if (w.rain.active) {
    ctx.strokeStyle = 'rgba(180, 200, 220, 0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 90; i++) {
      const sx = ((i * 137.5 + t * 420) % (W + 40)) - 20;
      const sy = ((i * 89.3 + t * 900) % (H + 40)) - 20;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 6, sy + 16);
      ctx.stroke();
    }
  }
  if (w.fogT > 0.03) {
    for (let i = 0; i < 8; i++) {
      const fx = ((i * 311 + t * 8) % (W + 400)) - 200;
      const fy = (i * 173) % H;
      const g = ctx.createRadialGradient(fx, fy, 10, fx, fy, 190);
      g.addColorStop(0, `rgba(220, 230, 240, ${w.fogT * 0.12})`);
      g.addColorStop(1, 'rgba(220, 230, 240, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fx, fy, 190, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Soft vignette, so the frame holds together.
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  // Hurt flash.
  if (state.hurtFlash > 0) {
    ctx.fillStyle = `rgba(255, 40, 40, ${clamp(state.hurtFlash, 0, 0.3)})`;
    ctx.fillRect(0, 0, W, H);
  }
}
