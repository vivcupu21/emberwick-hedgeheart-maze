// Hedgeheart maze generation: a carved hedge with loops braided in, an exit
// gate at the far end, sunseeds worth detouring for, thorn beds that punish
// careless shortcuts and oil flasks that keep the lantern alive.

import { makeRng, shuffle } from "./rng.js";

export const TILE = {
  HEDGE: 1,
  PATH: 0,
};

const DIRS = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

export function tileKey(x, y) {
  return x + "," + y;
}

export function inBounds(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.width && y < maze.height;
}

export function isOpen(maze, x, y) {
  return inBounds(maze, x, y) && maze.grid[y][x] === TILE.PATH;
}

function carvePassages(rng, grid, width, height) {
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = TILE.PATH;
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = [];
    for (const dir of DIRS) {
      const nx = cell.x + dir.x * 2;
      const ny = cell.y + dir.y * 2;
      if (nx > 0 && ny > 0 && nx < width - 1 && ny < height - 1 && grid[ny][nx] === TILE.HEDGE) {
        options.push({ dir, nx, ny });
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const choice = options[Math.floor(rng() * options.length)];
    grid[cell.y + choice.dir.y][cell.x + choice.dir.x] = TILE.PATH;
    grid[choice.ny][choice.nx] = TILE.PATH;
    stack.push({ x: choice.nx, y: choice.ny });
  }
}

function braidLoops(rng, grid, width, height, braidCount) {
  // Knock through some dead-end walls so the hedge has loops: a wrong turn
  // becomes a detour with a price, not a dead stop.
  let opened = 0;
  let guard = 0;
  while (opened < braidCount && guard < braidCount * 40) {
    guard++;
    const x = 1 + Math.floor(rng() * (width - 2));
    const y = 1 + Math.floor(rng() * (height - 2));
    if (grid[y][x] !== TILE.HEDGE) continue;
    const horizontal = grid[y][x - 1] === TILE.PATH && grid[y][x + 1] === TILE.PATH &&
      grid[y - 1][x] === TILE.HEDGE && grid[y + 1][x] === TILE.HEDGE;
    const vertical = grid[y - 1][x] === TILE.PATH && grid[y + 1][x] === TILE.PATH &&
      grid[y][x - 1] === TILE.HEDGE && grid[y][x + 1] === TILE.HEDGE;
    if (horizontal || vertical) {
      grid[y][x] = TILE.PATH;
      opened++;
    }
  }
}

export function distancesFrom(maze, start) {
  const dist = new Map();
  const queue = [start];
  dist.set(tileKey(start.x, start.y), 0);
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    const d = dist.get(tileKey(cell.x, cell.y));
    for (const dir of DIRS) {
      const nx = cell.x + dir.x;
      const ny = cell.y + dir.y;
      if (isOpen(maze, nx, ny) && !dist.has(tileKey(nx, ny))) {
        dist.set(tileKey(nx, ny), d + 1);
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return dist;
}

export function findPath(maze, from, to) {
  if (!isOpen(maze, to.x, to.y)) return null;
  const cameFrom = new Map();
  const queue = [from];
  cameFrom.set(tileKey(from.x, from.y), null);
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    if (cell.x === to.x && cell.y === to.y) break;
    for (const dir of DIRS) {
      const nx = cell.x + dir.x;
      const ny = cell.y + dir.y;
      const key = tileKey(nx, ny);
      if (isOpen(maze, nx, ny) && !cameFrom.has(key)) {
        cameFrom.set(key, cell);
        queue.push({ x: nx, y: ny });
      }
    }
  }
  if (!cameFrom.has(tileKey(to.x, to.y))) return null;
  const path = [];
  let cursor = { x: to.x, y: to.y };
  while (cursor && !(cursor.x === from.x && cursor.y === from.y)) {
    path.push(cursor);
    cursor = cameFrom.get(tileKey(cursor.x, cursor.y));
  }
  path.reverse();
  return path;
}

function openTiles(maze) {
  const tiles = [];
  for (let y = 0; y < maze.height; y++) {
    for (let x = 0; x < maze.width; x++) {
      if (maze.grid[y][x] === TILE.PATH) tiles.push({ x, y });
    }
  }
  return tiles;
}

function deadEnds(maze) {
  return openTiles(maze).filter((tile) => {
    let neighbours = 0;
    for (const dir of DIRS) {
      if (isOpen(maze, tile.x + dir.x, tile.y + dir.y)) neighbours++;
    }
    return neighbours === 1;
  });
}

function spreadPicks(rng, candidates, count, taken, minGap) {
  const picks = [];
  for (const tile of shuffle(rng, candidates)) {
    if (picks.length >= count) break;
    const key = tileKey(tile.x, tile.y);
    if (taken.has(key)) continue;
    const tooClose = picks.some(
      (p) => Math.abs(p.x - tile.x) + Math.abs(p.y - tile.y) < minGap,
    );
    if (tooClose) continue;
    picks.push(tile);
    taken.add(key);
  }
  return picks;
}

export function generateMaze({ width, height, seed, sunseeds, thornBeds, oilFlasks, braids }) {
  const rng = makeRng(seed);
  const grid = Array.from({ length: height }, () => Array(width).fill(TILE.HEDGE));
  carvePassages(rng, grid, width, height);
  braidLoops(rng, grid, width, height, braids);

  const maze = { width, height, grid, seed };
  const start = { x: 1, y: 1 };
  const dist = distancesFrom(maze, start);

  // The exit gate stands on the reachable tile farthest from the entrance.
  let exit = start;
  let exitDist = -1;
  for (const tile of openTiles(maze)) {
    const d = dist.get(tileKey(tile.x, tile.y)) ?? -1;
    if (d > exitDist) {
      exitDist = d;
      exit = tile;
    }
  }

  const taken = new Set([tileKey(start.x, start.y), tileKey(exit.x, exit.y)]);
  const farTiles = openTiles(maze).filter(
    (tile) => (dist.get(tileKey(tile.x, tile.y)) ?? 0) >= Math.floor(exitDist * 0.35),
  );
  const ends = deadEnds(maze).filter(
    (tile) => (dist.get(tileKey(tile.x, tile.y)) ?? 0) >= 6,
  );

  // Sunseeds hide preferentially in dead ends: worth finding, costly to fetch.
  let seeds = spreadPicks(rng, ends, sunseeds, taken, 5);
  if (seeds.length < sunseeds) {
    seeds = seeds.concat(spreadPicks(rng, farTiles, sunseeds - seeds.length, taken, 4));
  }
  const flasks = spreadPicks(rng, farTiles, oilFlasks, taken, 6);
  const thorns = spreadPicks(
    rng,
    farTiles.filter((tile) => !ends.some((e) => e.x === tile.x && e.y === tile.y)),
    thornBeds,
    taken,
    4,
  );

  maze.start = start;
  maze.exit = exit;
  maze.exitDistance = exitDist;
  maze.sunseeds = seeds;
  maze.oilFlasks = flasks;
  maze.thornBeds = thorns;
  maze.solution = findPath(maze, start, exit) || [];
  return maze;
}

export const GARDENS = [
  {
    name: "Garden I — The Outer Hedge",
    width: 25,
    height: 17,
    sunseeds: 3,
    thornBeds: 5,
    oilFlasks: 3,
    braids: 7,
    oilSeconds: 150,
  },
  {
    name: "Garden II — The Thorn Hollow",
    width: 31,
    height: 21,
    sunseeds: 4,
    thornBeds: 9,
    oilFlasks: 4,
    braids: 10,
    oilSeconds: 170,
  },
  {
    name: "Garden III — The Hedgeheart",
    width: 37,
    height: 25,
    sunseeds: 5,
    thornBeds: 14,
    oilFlasks: 5,
    braids: 14,
    oilSeconds: 190,
  },
];
