// Canvas rendering: the hedge garden by lantern light, and the map that
// fills in as the keeper walks. Everything is drawn, nothing is loaded.

import { TILE, tileKey } from "./maze.js";
import { makeRng } from "./rng.js";

export const TILE_PX = 46;

const PALETTE = {
  soil: "#2e2a1c",
  soilDark: "#262216",
  pathEdge: "#3a3524",
  hedgeTop: "#2f6b35",
  hedgeMid: "#24542b",
  hedgeDeep: "#173a1e",
  hedgeDark: "#0e2413",
  gold: "#f2b544",
  ember: "#ff8a3d",
  cream: "#f3e9d2",
  gate: "#7ee2a0",
  thorn: "#e4572e",
};

function tileHash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function drawSoil(ctx, maze, view) {
  for (let y = view.y0; y <= view.y1; y++) {
    for (let x = view.x0; x <= view.x1; x++) {
      if (x < 0 || y < 0 || x >= maze.width || y >= maze.height) continue;
      const px = x * TILE_PX - view.camX;
      const py = y * TILE_PX - view.camY;
      ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.soil : PALETTE.soilDark;
      ctx.fillRect(px, py, TILE_PX, TILE_PX);
      // Scattered pebbles and fallen leaves, fixed per tile.
      const rng = makeRng(tileHash(x, y, 7) * 1e9);
      for (let i = 0; i < 3; i++) {
        const lx = px + 6 + rng() * (TILE_PX - 12);
        const ly = py + 6 + rng() * (TILE_PX - 12);
        ctx.fillStyle = rng() > 0.5 ? "rgba(214,178,106,0.20)" : "rgba(120,160,90,0.18)";
        ctx.beginPath();
        ctx.ellipse(lx, ly, 3.2, 1.8, rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawHedgeTile(ctx, maze, x, y, px, py) {
  const open = (dx, dy) =>
    x + dx >= 0 && y + dy >= 0 && x + dx < maze.width && y + dy < maze.height &&
    maze.grid[y + dy][x + dx] === TILE.PATH;
  const lift = 9;
  // Deep body, then a lit canopy offset upward for a raised-hedge feel.
  ctx.fillStyle = PALETTE.hedgeDark;
  ctx.fillRect(px, py, TILE_PX, TILE_PX);
  ctx.fillStyle = PALETTE.hedgeDeep;
  ctx.fillRect(px, py + TILE_PX - 12, TILE_PX, 12);
  const top = open(0, -1) ? py + 3 : py - lift;
  ctx.fillStyle = PALETTE.hedgeMid;
  ctx.beginPath();
  ctx.roundRect(px - 1, top, TILE_PX + 2, TILE_PX - (top - py) - 4, 10);
  ctx.fill();
  ctx.fillStyle = PALETTE.hedgeTop;
  ctx.beginPath();
  ctx.roundRect(px + 3, top + 2, TILE_PX - 6, TILE_PX - (top - py) - 14, 9);
  ctx.fill();
  // Leaf speckle and the odd ember berry.
  const rng = makeRng(tileHash(x, y, 13) * 1e9);
  for (let i = 0; i < 9; i++) {
    const lx = px + 5 + rng() * (TILE_PX - 10);
    const ly = top + 5 + rng() * (TILE_PX - 20);
    ctx.fillStyle = rng() > 0.82 ? "rgba(255,138,61,0.85)" : "rgba(140,210,130,0.35)";
    ctx.beginPath();
    ctx.arc(lx, ly, rng() > 0.82 ? 2.1 : 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  if (open(0, 1)) {
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(px, py + TILE_PX - 5, TILE_PX, 5);
  }
}

function drawExitGate(ctx, maze, view, unlocked, now) {
  const px = maze.exit.x * TILE_PX - view.camX;
  const py = maze.exit.y * TILE_PX - view.camY;
  const cx = px + TILE_PX / 2;
  const pulse = 0.5 + 0.5 * Math.sin(now / 380);
  const glow = ctx.createRadialGradient(cx, py + TILE_PX / 2, 4, cx, py + TILE_PX / 2, TILE_PX * 1.5);
  glow.addColorStop(0, unlocked ? "rgba(126,226,160,0.55)" : "rgba(242,181,68,0.30)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(px - TILE_PX, py - TILE_PX, TILE_PX * 3, TILE_PX * 3);
  // Stone arch with two posts and a lintel.
  ctx.fillStyle = "#8d8574";
  ctx.fillRect(px + 4, py + 8, 8, TILE_PX - 8);
  ctx.fillRect(px + TILE_PX - 12, py + 8, 8, TILE_PX - 8);
  ctx.fillStyle = "#a79d86";
  ctx.beginPath();
  ctx.roundRect(px + 1, py + 1, TILE_PX - 2, 11, 5);
  ctx.fill();
  ctx.fillStyle = unlocked ? "rgba(126,226,160,0.85)" : "rgba(60,48,30,0.92)";
  ctx.fillRect(px + 12, py + 12, TILE_PX - 24, TILE_PX - 12);
  if (!unlocked) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const bx = px + 17 + i * 7;
      ctx.beginPath();
      ctx.moveTo(bx, py + 13);
      ctx.lineTo(bx, py + TILE_PX - 2);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = `rgba(255,255,240,${0.35 + pulse * 0.4})`;
    ctx.beginPath();
    ctx.arc(cx, py + TILE_PX / 2 + 4, 6 + pulse * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Floating marker so the way out reads at a glance.
  ctx.fillStyle = unlocked ? PALETTE.gate : PALETTE.gold;
  ctx.beginPath();
  const my = py - 6 - pulse * 4;
  ctx.moveTo(cx, my + 9);
  ctx.lineTo(cx - 6, my);
  ctx.lineTo(cx + 6, my);
  ctx.closePath();
  ctx.fill();
  ctx.font = "bold 10px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("EXIT", cx, my - 4);
}

function drawSunseed(ctx, x, y, view, now, index) {
  const cx = x * TILE_PX - view.camX + TILE_PX / 2;
  const cy = y * TILE_PX - view.camY + TILE_PX / 2 + Math.sin(now / 420 + index * 1.7) * 3;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 26);
  glow.addColorStop(0, "rgba(242,181,68,0.65)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 26, cy - 26, 52, 52);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(now / 1600 + index);
  ctx.fillStyle = PALETTE.gold;
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(3, -6);
    ctx.lineTo(-3, -6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = "#ffe9a8";
  ctx.beginPath();
  ctx.arc(cx, cy, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#b97a1e";
  ctx.beginPath();
  ctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawOilFlask(ctx, x, y, view, now) {
  const cx = x * TILE_PX - view.camX + TILE_PX / 2;
  const cy = y * TILE_PX - view.camY + TILE_PX / 2 + Math.sin(now / 500 + x) * 2;
  ctx.fillStyle = "rgba(255,138,61,0.30)";
  ctx.beginPath();
  ctx.arc(cx, cy, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#7a4a1e";
  ctx.beginPath();
  ctx.roundRect(cx - 6, cy - 4, 12, 15, 5);
  ctx.fill();
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath();
  ctx.roundRect(cx - 4, cy + 1, 8, 8, 3);
  ctx.fill();
  ctx.fillStyle = "#d9c9a3";
  ctx.fillRect(cx - 2.5, cy - 9, 5, 6);
}

function drawThornBed(ctx, x, y, view) {
  const px = x * TILE_PX - view.camX;
  const py = y * TILE_PX - view.camY;
  ctx.fillStyle = "rgba(70,26,16,0.55)";
  ctx.beginPath();
  ctx.roundRect(px + 3, py + 8, TILE_PX - 6, TILE_PX - 14, 9);
  ctx.fill();
  const rng = makeRng(tileHash(x, y, 29) * 1e9);
  ctx.strokeStyle = PALETTE.thorn;
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  for (let i = 0; i < 7; i++) {
    const bx = px + 8 + rng() * (TILE_PX - 16);
    const by = py + TILE_PX - 10;
    const lean = (rng() - 0.5) * 14;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(bx + lean / 2, by - 13, bx + lean, by - 22 - rng() * 8);
    ctx.stroke();
  }
}

function drawKeeper(ctx, state, view, now) {
  const px = state.renderX * TILE_PX - view.camX + TILE_PX / 2;
  const py = state.renderY * TILE_PX - view.camY + TILE_PX / 2;
  const bob = state.moving ? Math.sin(now / 90) * 2 : Math.sin(now / 700) * 0.8;
  // Lantern light pool.
  const radius = state.lightRadius * TILE_PX;
  const glow = ctx.createRadialGradient(px, py, 8, px, py, radius);
  glow.addColorStop(0, "rgba(255,214,130,0.34)");
  glow.addColorStop(0.55, "rgba(255,170,80,0.13)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(px - radius, py - radius, radius * 2, radius * 2);
  // Shadow, cloak, hood, face, lantern arm.
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(px, py + 16, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  const sway = state.facing * 2;
  ctx.fillStyle = "#31572c";
  ctx.beginPath();
  ctx.moveTo(px - 11, py + 16);
  ctx.quadraticCurveTo(px - 13, py - 8 + bob, px, py - 13 + bob);
  ctx.quadraticCurveTo(px + 13, py - 8 + bob, px + 11, py + 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#3f7038";
  ctx.beginPath();
  ctx.arc(px + sway, py - 12 + bob, 10, Math.PI, 0);
  ctx.quadraticCurveTo(px + 10 + sway, py - 2 + bob, px + sway, py - 1 + bob);
  ctx.quadraticCurveTo(px - 10 + sway, py - 2 + bob, px - 10 + sway, py - 12 + bob);
  ctx.fill();
  ctx.fillStyle = "#f0c8a0";
  ctx.beginPath();
  ctx.arc(px + sway, py - 8 + bob, 6.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2a1c10";
  ctx.beginPath();
  ctx.arc(px + sway - 2.4 + state.facing * 1.6, py - 8 + bob, 1.1, 0, Math.PI * 2);
  ctx.arc(px + sway + 2.4 + state.facing * 1.6, py - 8 + bob, 1.1, 0, Math.PI * 2);
  ctx.fill();
  const lx = px + 15 * (state.facing >= 0 ? 1 : -1);
  const ly = py + 4 + bob + Math.sin(now / 300) * 1.6;
  ctx.strokeStyle = "#2a1c10";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px + 8 * state.facing, py - 2 + bob);
  ctx.lineTo(lx, ly - 7);
  ctx.stroke();
  ctx.fillStyle = "#3a2a16";
  ctx.beginPath();
  ctx.roundRect(lx - 5, ly - 7, 10, 14, 3);
  ctx.fill();
  const flame = 0.75 + 0.25 * Math.sin(now / 130);
  ctx.fillStyle = `rgba(255,${Math.round(190 * flame)},90,0.95)`;
  ctx.beginPath();
  ctx.ellipse(lx, ly + 1, 3.2, 4.6 * flame, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, particles, view) {
  for (const p of particles) {
    const px = p.x * TILE_PX - view.camX + TILE_PX / 2;
    const py = p.y * TILE_PX - view.camY + TILE_PX / 2;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(px, py, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawDarkness(ctx, state, view, width, height) {
  const px = state.renderX * TILE_PX - view.camX + TILE_PX / 2;
  const py = state.renderY * TILE_PX - view.camY + TILE_PX / 2;
  const radius = state.lightRadius * TILE_PX;
  const shade = ctx.createRadialGradient(px, py, radius * 0.45, px, py, radius * 1.25);
  shade.addColorStop(0, "rgba(4,8,6,0)");
  shade.addColorStop(0.72, "rgba(4,8,6,0.26)");
  shade.addColorStop(1, "rgba(3,6,5,0.70)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
  // Fireflies drifting at the edge of the light.
  const rng = makeRng(Math.floor(performance.now() / 2400));
  ctx.fillStyle = "rgba(255,233,168,0.8)";
  for (let i = 0; i < 14; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = radius * (0.55 + rng() * 0.75);
    const fx = px + Math.cos(angle) * dist;
    const fy = py + Math.sin(angle) * dist * 0.8;
    if (fx > 0 && fy > 0 && fx < width && fy < height) {
      ctx.beginPath();
      ctx.arc(fx, fy, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function cameraFor(state, width, height) {
  const maze = state.maze;
  const worldW = maze.width * TILE_PX;
  const worldH = maze.height * TILE_PX;
  const targetX = (state.renderX + 0.5) * TILE_PX - width / 2;
  const targetY = (state.renderY + 0.5) * TILE_PX - height / 2;
  const camX = worldW <= width ? (worldW - width) / 2 : Math.min(Math.max(targetX, 0), worldW - width);
  const camY = worldH <= height ? (worldH - height) / 2 : Math.min(Math.max(targetY, 0), worldH - height);
  return {
    camX,
    camY,
    x0: Math.max(0, Math.floor(camX / TILE_PX) - 1),
    y0: Math.max(0, Math.floor(camY / TILE_PX) - 1),
    x1: Math.min(maze.width - 1, Math.ceil((camX + width) / TILE_PX) + 1),
    y1: Math.min(maze.height - 1, Math.ceil((camY + height) / TILE_PX) + 1),
  };
}

export function drawScene(ctx, state, width, height, now) {
  const maze = state.maze;
  const view = cameraFor(state, width, height);
  if (state.shake > 0) {
    view.camX += (Math.random() - 0.5) * state.shake;
    view.camY += (Math.random() - 0.5) * state.shake;
  }
  ctx.fillStyle = "#0a120b";
  ctx.fillRect(0, 0, width, height);
  drawSoil(ctx, maze, view);
  for (const thorn of maze.thornBeds) {
    if (state.explored.has(tileKey(thorn.x, thorn.y))) drawThornBed(ctx, thorn.x, thorn.y, view);
  }
  drawExitGate(ctx, maze, view, state.gateUnlocked, now);
  maze.sunseeds.forEach((seed, i) => {
    if (!state.collectedSeeds.has(tileKey(seed.x, seed.y))) drawSunseed(ctx, seed.x, seed.y, view, now, i);
  });
  for (const flask of maze.oilFlasks) {
    if (!state.collectedFlasks.has(tileKey(flask.x, flask.y))) drawOilFlask(ctx, flask.x, flask.y, view, now);
  }
  // Hedges drawn row by row so southern rows overlap northern ones.
  for (let y = view.y0; y <= view.y1; y++) {
    for (let x = view.x0; x <= view.x1; x++) {
      if (maze.grid[y][x] === TILE.HEDGE) {
        drawHedgeTile(ctx, maze, x, y, x * TILE_PX - view.camX, y * TILE_PX - view.camY);
      }
    }
    if (Math.round(state.renderY) === y) drawKeeper(ctx, state, view, now);
  }
  if (Math.round(state.renderY) < view.y0 || Math.round(state.renderY) > view.y1) {
    drawKeeper(ctx, state, view, now);
  }
  drawParticles(ctx, state.particles, view);
  if (state.phase === "playing" || state.phase === "paused") {
    drawDarkness(ctx, state, view, width, height);
  }
  return view;
}

export function drawMinimap(ctx, state, width, height, now) {
  const maze = state.maze;
  ctx.fillStyle = "#0a100b";
  ctx.fillRect(0, 0, width, height);
  const cell = Math.min(width / maze.width, height / maze.height);
  const ox = (width - cell * maze.width) / 2;
  const oy = (height - cell * maze.height) / 2;
  for (let y = 0; y < maze.height; y++) {
    for (let x = 0; x < maze.width; x++) {
      if (!state.explored.has(tileKey(x, y))) continue;
      ctx.fillStyle = maze.grid[y][x] === TILE.HEDGE ? "#2c5a31" : "#d8c493";
      ctx.fillRect(ox + x * cell, oy + y * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  const mark = (tile, color, r) => {
    if (!state.explored.has(tileKey(tile.x, tile.y))) return;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (tile.x + 0.5) * cell, oy + (tile.y + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const thorn of maze.thornBeds) mark(thorn, PALETTE.thorn, Math.max(2, cell * 0.32));
  for (const flask of maze.oilFlasks) {
    if (!state.collectedFlasks.has(tileKey(flask.x, flask.y))) mark(flask, PALETTE.ember, Math.max(2, cell * 0.3));
  }
  for (const seed of maze.sunseeds) {
    if (!state.collectedSeeds.has(tileKey(seed.x, seed.y))) mark(seed, PALETTE.gold, Math.max(2.4, cell * 0.38));
  }
  // The exit is always marked: the way out is worth finding, the route is not given.
  const ex = ox + (maze.exit.x + 0.5) * cell;
  const ey = oy + (maze.exit.y + 0.5) * cell;
  const pulse = 0.5 + 0.5 * Math.sin(now / 380);
  ctx.strokeStyle = state.gateUnlocked ? PALETTE.gate : PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ex, ey, cell * (0.75 + pulse * 0.3), 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = state.gateUnlocked ? PALETTE.gate : PALETTE.gold;
  ctx.beginPath();
  ctx.arc(ex, ey, Math.max(2.6, cell * 0.4), 0, Math.PI * 2);
  ctx.fill();
  // Trail of where the keeper has walked.
  ctx.strokeStyle = "rgba(255,138,61,0.55)";
  ctx.lineWidth = Math.max(1.4, cell * 0.22);
  ctx.beginPath();
  state.trail.forEach((tile, i) => {
    const tx = ox + (tile.x + 0.5) * cell;
    const ty = oy + (tile.y + 0.5) * cell;
    if (i === 0) ctx.moveTo(tx, ty);
    else ctx.lineTo(tx, ty);
  });
  ctx.stroke();
  const px = ox + (state.renderX + 0.5) * cell;
  const py = oy + (state.renderY + 0.5) * cell;
  ctx.fillStyle = "#ffe9a8";
  ctx.strokeStyle = "#7a3c14";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(3, cell * 0.46), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}
