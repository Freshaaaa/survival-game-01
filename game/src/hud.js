// Glimmer Reef — the HUD, in the same art as the world. One job: everything
// the player reads. Health and hunger bars, the day dial, inventory, the
// craft hotbar, the craft menu, prompts, and the title, game-over and win
// screens. Layout is computed once in hudLayout and shared by drawing and
// clicking, so a button is always where it looks.

import { CONFIG, clamp } from './config.js';
import { RECIPES, RECIPE_ORDER, canAfford, costText } from './craft.js';
import { daylight } from './world.js';

const FONT = '"Trebuchet MS", Verdana, sans-serif';
const PARCHMENT = '#f4ead2';
const MUTED = '#b9c8bd';
const GOLD = '#ffcf6e';
const KIND_NAME = { wood: 'Driftwood', stone: 'Stone', berries: 'Berries', fiber: 'Fiber' };

export function hudLayout() {
  const W = CONFIG.VIEW_W;
  const H = CONFIG.VIEW_H;
  const invW = 64;
  const invGap = 8;
  const invX = W / 2 - (invW * 4 + invGap * 3) / 2;
  const invY = H - 78;
  const invSlots = ['wood', 'stone', 'fiber', 'berries'].map((kind, i) => ({
    kind,
    x: invX + i * (invW + invGap),
    y: invY,
    w: invW,
    h: invW,
  }));
  const cbW = 122;
  const cbH = 36;
  const cbGap = 6;
  const craftButtons = RECIPE_ORDER.map((key, i) => ({
    key,
    x: W - 14 - cbW * 2 - cbGap + (i % 2) * (cbW + cbGap),
    y: H - 78 - cbH * 2 - cbGap + Math.floor(i / 2) * (cbH + cbGap),
    w: cbW,
    h: cbH,
  }));
  const menuPanel = { x: W / 2 - 230, y: 118, w: 460, h: 380 };
  const menuRows = RECIPE_ORDER.map((key, i) => ({
    key,
    x: menuPanel.x + 16,
    y: menuPanel.y + 52 + i * 78,
    w: menuPanel.w - 32,
    h: 70,
  }));
  return { invSlots, craftButtons, menuPanel, menuRows };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = 'rgba(8, 20, 28, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 207, 110, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color) {
  rr(ctx, x, y, w, h, 7);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fill();
  if (frac > 0) {
    rr(ctx, x + 1.5, y + 1.5, Math.max(8, (w - 3) * clamp(frac, 0, 1)), h - 3, 5);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(244,234,210,0.5)';
  ctx.lineWidth = 1;
  rr(ctx, x, y, w, h, 7);
  ctx.stroke();
}

function drawHeart(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s, y - s * 0.5, x - s * 0.4, y - s, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.4, y - s, x + s, y - s * 0.5, x, y + s * 0.35);
  ctx.fill();
}

// Small canvas pictogram for a resource kind, centred on (x, y).
export function drawResourceIcon(ctx, kind, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (kind === 'wood') {
    ctx.strokeStyle = '#a8845a';
    ctx.lineCap = 'round';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-10, 3);
    ctx.lineTo(9, -3);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-8, -5);
    ctx.lineTo(10, 4);
    ctx.stroke();
  } else if (kind === 'stone') {
    ctx.fillStyle = '#9aa5ad';
    ctx.beginPath();
    ctx.moveTo(-9, 5);
    ctx.lineTo(-5, -6);
    ctx.lineTo(3, -8);
    ctx.lineTo(9, 1);
    ctx.lineTo(5, 6);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'fiber') {
    ctx.strokeStyle = '#c9d64f';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 3.5, 5);
      ctx.quadraticCurveTo(i * 5, -4, i * 6.5, -9 - Math.abs(i));
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#2f6b34';
    ctx.beginPath();
    ctx.arc(-3, 2, 5, 0, Math.PI * 2);
    ctx.arc(4, -1, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b04a6e';
    ctx.beginPath();
    ctx.arc(-4, 0, 2.4, 0, Math.PI * 2);
    ctx.arc(4, -3, 2.4, 0, Math.PI * 2);
    ctx.arc(1, 4, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRecipeIcon(ctx, key, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (key === 'campfire') {
    ctx.fillStyle = '#ff7a2f';
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.quadraticCurveTo(7, -2, 4, 4);
    ctx.quadraticCurveTo(0, 7, -4, 4);
    ctx.quadraticCurveTo(-7, -2, 0, -12);
    ctx.fill();
    ctx.fillStyle = '#ffcf6e';
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.quadraticCurveTo(3, 0, 0, 4);
    ctx.quadraticCurveTo(-3, 0, 0, -5);
    ctx.fill();
  } else if (key === 'shelter') {
    ctx.fillStyle = '#7a5a38';
    ctx.beginPath();
    ctx.moveTo(-13, 8);
    ctx.lineTo(0, -11);
    ctx.lineTo(13, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4c8a4f';
    ctx.beginPath();
    ctx.moveTo(-13, 8);
    ctx.lineTo(0, -11);
    ctx.lineTo(4, 8);
    ctx.closePath();
    ctx.fill();
  } else if (key === 'spikes') {
    ctx.fillStyle = '#d8c9a3';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 8 - 3.5, 8);
      ctx.lineTo(i * 8, -10 - Math.abs(i) * 2);
      ctx.lineTo(i * 8 + 3.5, 8);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = '#8a6b3f';
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-11, 8 - i * 6);
      ctx.lineTo(11, 8 - i * 6);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function currentPrompt(state) {
  if (state.craft.placing) return `Click to place the ${state.craft.placingName} — right-click / Esc to cancel`;
  const p = state.player;
  const pyre = state.world.structures.find((s) => s.kind === 'pyre' && !s.lit);
  if (pyre && Math.hypot(p.x - pyre.x, p.y - pyre.y) < 90) return 'Press E to light the Signal Pyre!';
  if (p.gatherTarget) return `Hold E to gather ${KIND_NAME[p.gatherTarget.kind]}`;
  if (state.inv.berries > 0 && p.hunger < 55) return 'Press Q to eat berries';
  if (!state.world.structures.some((s) => s.kind === 'campfire')) return 'Gather wood and stone — press B to craft';
  if (!pyre) return 'Build the Signal Pyre — press B to craft (12 wood · 6 fiber)';
  return 'Light the pyre to win — it waits on the island';
}

function drawPlayingHud(state, ctx) {
  const W = CONFIG.VIEW_W;
  const H = CONFIG.VIEW_H;
  const L = hudLayout();
  const p = state.player;
  const light = daylight(state.dayT);
  const pyre = state.world.structures.find((s) => s.kind === 'pyre');
  const score = state.day - 1 + (pyre && pyre.lit ? 10 : 0);

  // Top-left: day dial, health, hunger.
  panel(ctx, 14, 12, 252, 88);
  ctx.fillStyle = PARCHMENT;
  ctx.font = `700 21px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`DAY ${state.day}`, 28, 40);
  ctx.fillStyle = MUTED;
  ctx.font = `13px ${FONT}`;
  ctx.fillText(light.phase.toUpperCase(), 28, 60);
  // The dial: a sun or moon travelling an arc across the day.
  const dx = 232;
  const dy = 40;
  ctx.strokeStyle = 'rgba(244,234,210,0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(dx, dy + 8, 15, Math.PI, 0);
  ctx.stroke();
  const ma = Math.PI * (1 - state.dayT);
  const mx = dx + Math.cos(ma) * 15;
  const my = dy + 8 - Math.sin(ma) * 15;
  ctx.fillStyle = light.darkness > 0.5 ? '#e8ecf4' : GOLD;
  ctx.beginPath();
  ctx.arc(mx, my, 6, 0, Math.PI * 2);
  ctx.fill();
  // Health.
  drawHeart(ctx, 30, 76, 7, '#e5484d');
  bar(ctx, 44, 68, 206, 14, p.hp / 100, '#e5484d');
  ctx.fillStyle = PARCHMENT;
  ctx.font = `700 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.ceil(p.hp)}`, 147, 79);
  // Hunger.
  drawResourceIcon(ctx, 'berries', 30, 93, 0.8);
  bar(ctx, 44, 86, 206, 12, p.hunger / 100, '#e8912d');
  ctx.fillStyle = PARCHMENT;
  ctx.font = `700 11px ${FONT}`;
  ctx.fillText(`${Math.ceil(p.hunger)}`, 147, 95);

  // Top-right: the goal and the score.
  panel(ctx, W - 314, 12, 300, 66);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = `700 15px ${FONT}`;
  let goal1;
  let goal2;
  if (!pyre) {
    goal1 = 'Goal: build the Signal Pyre';
    goal2 = '12 wood · 6 fiber — press B to craft';
  } else if (!pyre.lit) {
    goal1 = 'Goal: light the Signal Pyre';
    goal2 = 'Stand beside it and press E';
  } else {
    goal1 = 'The pyre blazes!';
    goal2 = 'A ship is coming.';
  }
  ctx.fillText(goal1, W - 300, 36);
  ctx.fillStyle = MUTED;
  ctx.font = `13px ${FONT}`;
  ctx.fillText(goal2, W - 300, 56);
  ctx.fillStyle = PARCHMENT;
  ctx.font = `700 14px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(`SCORE ${score}`, W - 28, 36);
  ctx.textAlign = 'left';

  // Toast.
  if (state.toast) {
    ctx.font = `700 15px ${FONT}`;
    const tw = ctx.measureText(state.toast.text).width;
    const tx = W / 2 - tw / 2 - 14;
    panel(ctx, tx, 96, tw + 28, 32);
    ctx.fillStyle = PARCHMENT;
    ctx.textAlign = 'center';
    ctx.fillText(state.toast.text, W / 2, 117);
    ctx.textAlign = 'left';
  }

  // Context prompt above the inventory.
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(244,234,210,0.95)';
  ctx.fillText(currentPrompt(state), W / 2, H - 96);
  ctx.textAlign = 'left';

  // Inventory: four slots, berries clickable to eat.
  for (const slot of L.invSlots) {
    panel(ctx, slot.x, slot.y, slot.w, slot.h);
    drawResourceIcon(ctx, slot.kind, slot.x + 32, slot.y + 26, 1.15);
    ctx.fillStyle = PARCHMENT;
    ctx.font = `700 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${state.inv[slot.kind]}`, slot.x + 32, slot.y + 56);
    ctx.textAlign = 'left';
  }

  // Craft hotbar, bottom-right. Dim when unaffordable.
  for (const b of L.craftButtons) {
    const r = RECIPES[b.key];
    const ok = canAfford(state.inv, b.key);
    ctx.globalAlpha = ok ? 1 : 0.55;
    panel(ctx, b.x, b.y, b.w, b.h);
    ctx.fillStyle = ok ? GOLD : MUTED;
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${r.hotkey} · ${r.name}`, b.x + 8, b.y + 15);
    ctx.fillStyle = MUTED;
    ctx.font = `11px ${FONT}`;
    ctx.fillText(costText(b.key), b.x + 8, b.y + 29);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  // Controls hint, bottom-left.
  ctx.fillStyle = 'rgba(185,200,189,0.85)';
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`WASD move · E gather · B craft · Q eat · Click swing${state.muted ? ' · Sound off (M)' : ''}`, 14, H - 16);

  // Craft menu.
  if (state.craft.open) {
    const mp = L.menuPanel;
    ctx.fillStyle = 'rgba(4,10,14,0.55)';
    ctx.fillRect(0, 0, W, H);
    panel(ctx, mp.x, mp.y, mp.w, mp.h);
    ctx.fillStyle = GOLD;
    ctx.font = `700 20px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('CRAFT', mp.x + 16, mp.y + 32);
    ctx.fillStyle = MUTED;
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('B to close', mp.x + mp.w - 16, mp.y + 30);
    ctx.textAlign = 'left';
    for (const row of L.menuRows) {
      const r = RECIPES[row.key];
      const ok = canAfford(state.inv, row.key);
      ctx.globalAlpha = ok ? 1 : 0.6;
      rr(ctx, row.x, row.y, row.w, row.h, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,207,110,0.25)';
      ctx.lineWidth = 1;
      ctx.stroke();
      drawRecipeIcon(ctx, row.key, row.x + 26, row.y + 36);
      ctx.fillStyle = ok ? PARCHMENT : MUTED;
      ctx.font = `700 15px ${FONT}`;
      ctx.fillText(`${r.hotkey} · ${r.name}`, row.x + 52, row.y + 26);
      ctx.fillStyle = ok ? GOLD : MUTED;
      ctx.font = `12px ${FONT}`;
      ctx.textAlign = 'right';
      ctx.fillText(costText(row.key), row.x + row.w - 12, row.y + 26);
      ctx.textAlign = 'left';
      ctx.fillStyle = MUTED;
      ctx.font = `12px ${FONT}`;
      ctx.fillText(r.desc, row.x + 52, row.y + 48);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = MUTED;
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Click a recipe, then click the island to place it.', mp.x + mp.w / 2, mp.y + mp.h - 12);
    ctx.textAlign = 'left';
  }
}

function drawTitle(state, ctx) {
  const W = CONFIG.VIEW_W;
  const H = CONFIG.VIEW_H;
  ctx.fillStyle = 'rgba(6, 16, 22, 0.78)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = `700 64px ${FONT}`;
  ctx.fillText('GLIMMER REEF', W / 2, 168);
  ctx.fillStyle = PARCHMENT;
  ctx.font = `20px ${FONT}`;
  ctx.fillText('A lantern-keeper’s survival', W / 2, 202);
  ctx.fillStyle = MUTED;
  ctx.font = `15px ${FONT}`;
  ctx.fillText('Wren kept the reef light for ten years. Then the storm took the tower,', W / 2, 246);
  ctx.fillText('the boat, and the way home — and left her one lantern.', W / 2, 268);
  ctx.fillStyle = PARCHMENT;
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText('Gather. Build. Survive the night. Light the Signal Pyre and go home.', W / 2, 312);
  const controls = [
    'WASD / Arrows — Move',
    'E (hold) — Gather driftwood, stone, berries, fiber',
    'Click — Swing the lantern at murk wisps',
    'B — Crafting menu    ·    1–4 — Build campfire / shelter / spikes / pyre',
    'Q — Eat berries    ·    M — Sound on / off',
  ];
  ctx.font = `14px ${FONT}`;
  ctx.fillStyle = MUTED;
  controls.forEach((line, i) => ctx.fillText(line, W / 2, 356 + i * 26));
  ctx.fillStyle = `rgba(255, 207, 110, ${0.6 + 0.4 * Math.sin(state.animT * 3)})`;
  ctx.font = `700 19px ${FONT}`;
  ctx.fillText('PRESS ENTER OR CLICK TO BEGIN', W / 2, 540);
  ctx.textAlign = 'left';
}

function drawEnd(state, ctx, win) {
  const W = CONFIG.VIEW_W;
  const H = CONFIG.VIEW_H;
  ctx.fillStyle = win ? 'rgba(10, 22, 10, 0.82)' : 'rgba(22, 8, 10, 0.82)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = win ? GOLD : '#ff8f8f';
  ctx.font = `700 48px ${FONT}`;
  ctx.fillText(win ? 'THE PYRE BLAZES' : 'THE LIGHT GOES OUT', W / 2, 260);
  ctx.fillStyle = PARCHMENT;
  ctx.font = `19px ${FONT}`;
  ctx.fillText(
    win ? 'A ship turns toward the light. Wren is going home.' : 'The murk takes the lantern. The reef keeps its keeper.',
    W / 2,
    306,
  );
  ctx.fillStyle = MUTED;
  ctx.font = `16px ${FONT}`;
  const days = state.day - 1;
  ctx.fillText(
    `Days survived: ${days}  ·  Wisps banished: ${state.stats.wispsBanished}  ·  Gathered: ${state.stats.gathered}  ·  Built: ${state.stats.built}`,
    W / 2,
    352,
  );
  ctx.fillStyle = `rgba(255, 207, 110, ${0.6 + 0.4 * Math.sin(state.animT * 3)})`;
  ctx.font = `700 18px ${FONT}`;
  ctx.fillText('PRESS R OR CLICK TO TRY AGAIN', W / 2, 420);
  ctx.textAlign = 'left';
}

export function drawHUD(state, ctx) {
  if (state.mode === 'title') {
    drawTitle(state, ctx);
    return;
  }
  if (state.mode === 'gameover') {
    drawEnd(state, ctx, false);
    return;
  }
  if (state.mode === 'win') {
    drawEnd(state, ctx, true);
    return;
  }
  drawPlayingHud(state, ctx);
}

// A click in canvas coordinates. Returns what the click meant, or null when
// the game should treat it as a world click (lantern swing / placement).
export function hudClick(state, x, y) {
  const L = hudLayout();
  const inside = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  if (state.craft.open) {
    for (const row of L.menuRows) {
      if (inside(row)) return { action: 'place', key: row.key };
    }
    if (inside(L.menuPanel)) return { action: 'none' };
    return { action: 'close-menu' };
  }
  for (const b of L.craftButtons) {
    if (inside(b)) return { action: 'place', key: b.key };
  }
  const berry = L.invSlots.find((s) => s.kind === 'berries');
  if (berry && inside(berry)) return { action: 'eat' };
  return null;
}
