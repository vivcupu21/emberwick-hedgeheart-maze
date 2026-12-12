// Emberwick entrypoint: hands the finished game to the grader.
// Copies game/ and screenshots/ from beside this file into the output
// directory and writes dossier.json with the kit library, so the dossier
// the judge reads is exactly the one the gate rebuilds.

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The gate's own caps; text_max_bytes is the one that shapes the bytes.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

for (const required of ["game/index.html", "screenshots"]) {
  if (!existsSync(join(here, required))) {
    throw new Error("main.ts: missing " + required + " beside the entrypoint");
  }
}

mkdirSync(out, { recursive: true });
cpSync(join(here, "game"), join(out, "game"), { recursive: true });
cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });
const dossier = buildDossier(out, caps);
writeFileSync(join(out, "dossier.json"), dossier);
console.log("emberwick: game + screenshots copied, dossier.json " + dossier.length + " bytes");
