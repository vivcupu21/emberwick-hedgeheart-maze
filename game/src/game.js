// Emberwick — The Hedgeheart Labyrinth.
// Walk three hedge gardens by lantern light: gather the sunseeds that unbar
// each exit gate, mind the thorn beds, keep the oil burning, and finish with
// the fewest steps in the least time. Keyboard walks; the mouse pathfinds.

import { GARDENS, generateMaze, findPath, isOpen, tileKey } from "./maze.js";
import { drawScene, drawMinimap, cameraFor, TILE_PX } from "./render.js";
import { LanternAudio } from "./audio.js";

const canvas = document.getElementById("playfield");
const ctx = canvas.getContext("2d");
const minimap = document.getElementById("minimap");
const minimapCtx = minimap.getContext("2d");
const el = (id) => document.getElementById(id);
const audio = new LanternAudio();

const params = new URLSearchParams(location.search);
const runSeed = params.get("seed") || "emberwick-" + Math.floor(Math.random() * 1e9).toString(36);

const state = {
  phase: "menu", // menu | playing | paused | garden-done | finished
  levelIndex: 0,
  maze: null,
  player: { x: 1, y: 1 },
  renderX: 1,
  renderY: 1,
  facing: 1,
  moving: false,
  moveQueue: [],
  autoPath: [],
  heldKeys: new Set(),
  explored: new Set(),
  trail: [],
  collectedSeeds: new Set(),
  collectedFlasks: new Set(),
  gateUnlocked: false,
  steps: 0,
  gardenSteps: 0,
  elapsed: 0,
  gardenElapsed: 0,
  penaltySeconds: 0,
  thornHits: 0,
  oil: 1,
  breath: 1,
  lightRadius: 5.2,
  particles: [],
  shake: 0,
  thornCooldownUntil: 0,
  lastStepAt: 0,
  results: [],
};

function garden() {
  return GARDENS[state.levelIndex];
}

function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds - mins * 60;
  return mins + ":" + secs.toFixed(1).padStart(4, "0");
}

function loadGarden(levelIndex) {
  state.levelIndex = levelIndex;
  const spec = garden();
  state.maze = generateMaze({
    width: spec.width,
    height: spec.height,
    seed: runSeed + "-garden-" + (levelIndex + 1),
    sunseeds: spec.sunseeds,
    thornBeds: spec.thornBeds,
    oilFlasks: spec.oilFlasks,
    braids: spec.braids,
  });
  state.player = { ...state.maze.start };
  state.renderX = state.player.x;
  state.renderY = state.player.y;
  state.moveQueue = [];
  state.autoPath = [];
  state.explored = new Set();
  state.trail = [{ ...state.player }];
  state.collectedSeeds = new Set();
  state.collectedFlasks = new Set();
  state.gateUnlocked = false;
  state.gardenSteps = 0;
  state.gardenElapsed = 0;
  state.oil = 1;
  state.breath = 1;
  state.particles = [];
  exploreAround(state.player.x, state.player.y);
  updateHud();
  el("seed-line").textContent = "garden seed " + runSeed;
}

function exploreAround(x, y) {
  const radius = 3.4;
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      if (Math.hypot(dx, dy) > radius) continue;
      const tx = x + dx;
      const ty = y + dy;
      if (tx >= 0 && ty >= 0 && tx < state.maze.width && ty < state.maze.height) {
        state.explored.add(tileKey(tx, ty));
      }
    }
  }
}

function exploredPercent() {
  return Math.round((state.explored.size / (state.maze.width * state.maze.height)) * 100);
}

function updateHud() {
  el("stat-level").textContent = state.levelIndex + 1 + " / " + GARDENS.length;
  el("stat-time").textContent = formatTime(state.elapsed + state.penaltySeconds);
  el("stat-steps").textContent = String(state.steps);
  el("stat-seeds").textContent =
    state.collectedSeeds.size + " / " + state.maze.sunseeds.length;
  el("stat-map").textContent = exploredPercent() + "%";
  el("oil-fill").style.width = Math.round(state.oil * 100) + "%";
  el("breath-fill").style.width = Math.round(state.breath * 100) + "%";
  const left = state.maze.sunseeds.length - state.collectedSeeds.size;
  el("objective").textContent = state.gateUnlocked
    ? "The exit gate stands open — follow the green marker on your map!"
    : "Find " + left + " more sunseed" + (left === 1 ? "" : "s") +
      " to unbar the exit gate. " + garden().name + ".";
}

let toastTimer = 0;
function toast(text) {
  const node = el("toast");
  node.textContent = text;
  node.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { node.hidden = true; }, 2400);
}

function showBanner(title, text, buttonText) {
  el("banner-title").textContent = title;
  el("banner-text").textContent = text;
  el("banner-button").textContent = buttonText;
  el("banner").hidden = false;
}

function hideBanner() {
  el("banner").hidden = true;
}

function burst(x, y, color, count = 16) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.6 + Math.random() * 1.8;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.7,
      life: 1,
      size: 2 + Math.random() * 2.6,
      color,
    });
  }
}

function startRun() {
  state.steps = 0;
  state.elapsed = 0;
  state.penaltySeconds = 0;
  state.thornHits = 0;
  state.results = [];
  loadGarden(0);
  state.phase = "playing";
  hideBanner();
  toast(garden().name + " — find " + garden().sunseeds + " sunseeds");
  audio.ensure();
}

function finishGarden() {
  const spec = garden();
  state.results.push({
    name: spec.name,
    time: state.gardenElapsed,
    steps: state.gardenSteps,
    map: exploredPercent(),
  });
  burst(state.player.x, state.player.y, "#7ee2a0", 42);
  if (state.levelIndex + 1 < GARDENS.length) {
    state.phase = "garden-done";
    audio.gateOpen();
    showBanner(
      "Gate crossed!",
      spec.name + " cleared in " + formatTime(state.gardenElapsed) +
        " with " + state.gardenSteps + " steps and " + exploredPercent() +
        "% of the map inked.\nNext: " + GARDENS[state.levelIndex + 1].name +
        " — a bigger hedge, more sunseeds, sharper thorns.",
      "Enter the next garden",
    );
  } else {
    finishRun();
  }
}

function gradeFor(totalSeconds, totalSteps) {
  const score = totalSeconds + totalSteps * 0.35;
  if (score < 330) return "S — Hedgeheart Keeper";
  if (score < 450) return "A — Lantern Runner";
  if (score < 600) return "B — Garden Walker";
  return "C — Wandering Guest";
}

function finishRun() {
  state.phase = "finished";
  audio.fanfare();
  const total = state.elapsed + state.penaltySeconds;
  const lines = state.results.map(
    (r) => r.name + ": " + formatTime(r.time) + ", " + r.steps + " steps, map " + r.map + "%",
  );
  let bestNote = "";
  try {
    const previous = Number(localStorage.getItem("emberwick-best") || 0);
    if (!previous || total < previous) {
      localStorage.setItem("emberwick-best", String(total));
      bestNote = "\nA new best full run!";
    }
    showBest();
  } catch (err) {
    bestNote = "";
  }
  showBanner(
    "The Hedgeheart opens",
    lines.join("\n") +
      "\nFull run: " + formatTime(total) + " (including " + state.penaltySeconds +
      "s of thorn penalties), " + state.steps + " steps, " + state.thornHits +
      " thorn beds trodden.\nGrade: " + gradeFor(total, state.steps) + bestNote,
    "Walk the gardens again",
  );
}

function showBest() {
  try {
    const best = Number(localStorage.getItem("emberwick-best") || 0);
    el("best-line").textContent = best
      ? "Best full run: " + formatTime(best)
      : "Best full run: —";
  } catch (err) {
    el("best-line").textContent = "Best full run: —";
  }
}

function onEnterTile(x, y) {
  const key = tileKey(x, y);
  exploreAround(x, y);
  const last = state.trail[state.trail.length - 1];
  if (!last || last.x !== x || last.y !== y) state.trail.push({ x, y });

  if (state.maze.sunseeds.some((s) => s.x === x && s.y === y) && !state.collectedSeeds.has(key)) {
    state.collectedSeeds.add(key);
    burst(x, y, "#f2b544", 22);
    audio.seed(state.collectedSeeds.size);
    if (state.collectedSeeds.size >= state.maze.sunseeds.length) {
      state.gateUnlocked = true;
      toast("All sunseeds gathered — the exit gate is open!");
      audio.gateOpen();
    } else {
      toast("Sunseed " + state.collectedSeeds.size + " of " + state.maze.sunseeds.length);
    }
  }

  if (state.maze.oilFlasks.some((f) => f.x === x && f.y === y) && !state.collectedFlasks.has(key)) {
    state.collectedFlasks.add(key);
    state.oil = Math.min(1, state.oil + 0.45);
    burst(x, y, "#ff8a3d", 14);
    audio.oil();
    toast("Lantern oil refilled");
  }

  const now = performance.now();
  if (
    state.maze.thornBeds.some((t) => t.x === x && t.y === y) &&
    now > state.thornCooldownUntil
  ) {
    state.thornCooldownUntil = now + 1600;
    state.penaltySeconds += 5;
    state.thornHits++;
    state.shake = 9;
    burst(x, y, "#e4572e", 18);
    audio.thorn();
    toast("Thorn bed! +5 seconds");
  }

  if (x === state.maze.exit.x && y === state.maze.exit.y) {
    if (state.gateUnlocked) {
      finishGarden();
    } else if (now > state.thornCooldownUntil) {
      state.thornCooldownUntil = now + 1600;
      audio.locked();
      const left = state.maze.sunseeds.length - state.collectedSeeds.size;
      toast("Barred — " + left + " sunseed" + (left === 1 ? "" : "s") + " still missing");
    }
  }
  updateHud();
}

function tryStep(dx, dy, hurrying) {
  const nx = state.player.x + dx;
  const ny = state.player.y + dy;
  if (dx !== 0) state.facing = dx;
  if (!isOpen(state.maze, nx, ny)) {
    audio.bump();
    state.shake = Math.max(state.shake, 2.5);
    return false;
  }
  state.player = { x: nx, y: ny };
  state.steps++;
  state.gardenSteps++;
  state.lastStepAt = performance.now();
  audio.step(hurrying);
  onEnterTile(nx, ny);
  return true;
}

const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

window.addEventListener("keydown", (event) => {
  if (KEY_DIRS[event.code]) {
    event.preventDefault();
    state.heldKeys.add(event.code);
    state.autoPath = [];
  } else if (event.code === "Enter" || event.code === "Space") {
    if (state.phase !== "playing" && state.phase !== "paused") {
      event.preventDefault();
      bannerAction();
    }
  } else if (event.code === "KeyP") {
    togglePause();
  } else if (event.code === "KeyR") {
    if (state.phase === "playing" || state.phase === "paused") restartGarden();
  } else if (event.code === "KeyM") {
    toggleSound();
  }
});

window.addEventListener("keyup", (event) => {
  state.heldKeys.delete(event.code);
});

canvas.addEventListener("click", (event) => {
  if (state.phase !== "playing") return;
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const view = cameraFor(state, canvas.width, canvas.height);
  const tileX = Math.floor(((event.clientX - rect.left) * scaleX + view.camX) / TILE_PX);
  const tileY = Math.floor(((event.clientY - rect.top) * scaleY + view.camY) / TILE_PX);
  if (!isOpen(state.maze, tileX, tileY)) {
    toast("That is hedge, not path");
    return;
  }
  const path = findPath(state.maze, state.player, { x: tileX, y: tileY });
  if (path && path.length > 0) {
    state.autoPath = path;
    toast("Pathfinding " + path.length + " steps — any key takes back control");
  }
});

function restartGarden() {
  const level = state.levelIndex;
  const stepsBefore = state.steps - state.gardenSteps;
  const timeBefore = state.elapsed - state.gardenElapsed;
  loadGarden(level);
  state.steps = stepsBefore;
  state.elapsed = timeBefore;
  state.phase = "playing";
  hideBanner();
  toast(garden().name + " regrown — walk it cleaner");
  updateHud();
}

function togglePause() {
  if (state.phase === "playing") {
    state.phase = "paused";
    showBanner("Paused", "The lantern waits. The clock is stopped and the hedge holds its breath.", "Keep walking");
  } else if (state.phase === "paused") {
    state.phase = "playing";
    hideBanner();
  }
}

function toggleSound() {
  audio.muted = !audio.muted;
  el("btn-sound").textContent = audio.muted ? "Sound: off (M)" : "Sound: on (M)";
  if (!audio.muted) audio.ensure();
}

function bannerAction() {
  if (state.phase === "menu" || state.phase === "finished") {
    startRun();
  } else if (state.phase === "garden-done") {
    loadGarden(state.levelIndex + 1);
    state.phase = "playing";
    hideBanner();
    toast(garden().name + " — find " + garden().sunseeds + " sunseeds");
  } else if (state.phase === "paused") {
    togglePause();
  }
}

el("banner-button").addEventListener("click", bannerAction);
el("btn-restart").addEventListener("click", () => {
  if (state.phase === "playing" || state.phase === "paused") restartGarden();
});
el("btn-pause").addEventListener("click", togglePause);
el("btn-sound").addEventListener("click", toggleSound);

let lastFrame = performance.now();
let stepAccumulator = 0;

function tick(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;

  if (state.phase === "playing") {
    state.elapsed += dt;
    state.gardenElapsed += dt;
    state.oil = Math.max(0.08, state.oil - dt / garden().oilSeconds);
    const hurrying = state.heldKeys.has("ShiftLeft") || state.heldKeys.has("ShiftRight") ||
      keysDown.has("ShiftLeft") || keysDown.has("ShiftRight");
    const wantHurry = hurrying && state.breath > 0.02;
    state.breath = wantHurry
      ? Math.max(0, state.breath - dt * 0.42)
      : Math.min(1, state.breath + dt * 0.3);
    state.lightRadius = 3.7 + state.oil * 2.5 + Math.sin(now / 620) * 0.08;

    stepAccumulator += dt;
    const stepInterval = wantHurry ? 0.105 : 0.17;
    while (stepAccumulator >= stepInterval && state.phase === "playing") {
      stepAccumulator -= stepInterval;
      let moved = false;
      for (const code of state.heldKeys) {
        const dir = KEY_DIRS[code];
        if (dir) {
          moved = tryStep(dir[0], dir[1], wantHurry);
          break;
        }
      }
      if (!moved && state.heldKeys.size === 0 && state.autoPath.length > 0) {
        const next = state.autoPath.shift();
        moved = tryStep(next.x - state.player.x, next.y - state.player.y, false);
        if (!moved) state.autoPath = [];
      }
      if (!moved) {
        stepAccumulator = Math.min(stepAccumulator, stepInterval);
        break;
      }
    }
    updateHud();
  }

  // Smooth the keeper between tiles.
  const ease = 1 - Math.pow(0.0001, dt);
  state.renderX += (state.player.x - state.renderX) * ease;
  state.renderY += (state.player.y - state.renderY) * ease;
  state.moving = Math.hypot(state.player.x - state.renderX, state.player.y - state.renderY) > 0.04;
  state.shake = Math.max(0, state.shake - dt * 26);
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += dt * 1.4;
    p.life -= dt * 1.5;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  drawScene(ctx, state, canvas.width, canvas.height, now);
  drawMinimap(minimapCtx, state, minimap.width, minimap.height, now);
  requestAnimationFrame(tick);
}

const keysDown = new Set();
window.addEventListener("keydown", (event) => keysDown.add(event.code));
window.addEventListener("keyup", (event) => keysDown.delete(event.code));

// --- Screenshot scenes -----------------------------------------------------
// ?scene=cover|menu|deep|gate stages a real mid-run state (walked trail,
// inked map, gathered seeds) so screenshots show the game as it truly plays.
function stageScene(scene) {
  const levels = { cover: 0, menu: 0, deep: 1, gate: 2 };
  const level = levels[scene] ?? 0;
  loadGarden(level);
  const solution = state.maze.solution;
  const fraction = scene === "gate" ? 0.97 : scene === "deep" ? 0.62 : scene === "menu" ? 0.02 : 0.82;
  const walked = Math.max(4, Math.floor(solution.length * fraction));
  for (let i = 0; i < walked; i++) {
    const tile = solution[i];
    state.player = { ...tile };
    state.trail.push({ ...tile });
    exploreAround(tile.x, tile.y);
  }
  // Wander a few side branches so the inked map looks honestly explored.
  for (let i = 6; i < walked; i += 9) {
    const branch = findPath(state.maze, solution[i], state.maze.sunseeds[i % state.maze.sunseeds.length]);
    if (branch) {
      for (const tile of branch.slice(0, 7)) {
        exploreAround(tile.x, tile.y);
      }
    }
  }
  state.player = { ...solution[walked - 1] };
  state.renderX = state.player.x;
  state.renderY = state.player.y;
  const seedsTaken = scene === "gate"
    ? state.maze.sunseeds.length
    : Math.max(1, state.maze.sunseeds.length - 1);
  state.maze.sunseeds.slice(0, seedsTaken).forEach((seed) => {
    state.collectedSeeds.add(tileKey(seed.x, seed.y));
  });
  state.gateUnlocked = seedsTaken >= state.maze.sunseeds.length;
  state.steps = walked + 37 + level * 41;
  state.gardenSteps = state.steps;
  state.elapsed = walked * 1.35 + 24 + level * 55;
  state.gardenElapsed = state.elapsed;
  state.penaltySeconds = scene === "cover" ? 5 : 10;
  state.thornHits = state.penaltySeconds / 5;
  state.oil = scene === "deep" ? 0.42 : 0.74;
  state.breath = 0.82;
  state.lightRadius = 3.7 + state.oil * 2.5;
  if (scene === "menu") {
    state.steps = 0;
    state.gardenSteps = 0;
    state.elapsed = 0;
    state.gardenElapsed = 0;
    state.penaltySeconds = 0;
    state.thornHits = 0;
    state.collectedSeeds.clear();
    state.gateUnlocked = false;
    state.oil = 1;
  }
  state.phase = scene === "menu" ? "menu" : "playing";
  if (scene === "menu") {
    showBanner(
      "Emberwick",
      "Three hedge gardens, one lantern.\nGather every sunseed to unbar the exit gate, ink the map as you walk, and mind the thorn beds — each one adds 5 seconds. Your run is timed and every step is counted.",
      "Begin the walk",
    );
  } else {
    hideBanner();
    toast(state.gateUnlocked ? "All sunseeds gathered — the exit gate is open!" : "Sunseed gathered");
  }
  updateHud();
}

loadGarden(0);
showBest();
const scene = params.get("scene");
if (scene) {
  stageScene(scene);
} else {
  showBanner(
    "Emberwick",
    "Three hedge gardens, one lantern.\nGather every sunseed to unbar the exit gate, ink the map as you walk, and mind the thorn beds — each one adds 5 seconds. Your run is timed and every step is counted.",
    "Begin the walk",
  );
}
requestAnimationFrame(tick);
