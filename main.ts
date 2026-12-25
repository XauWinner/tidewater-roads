// Tidewater Roads entry program: hands the finished game to the grader.
// It copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json with the kit's own buildDossier, so
// the judge reads exactly the source and stills the maker shipped.
// Deterministic: same repository in, same bytes out, every run.

import { cpSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// The dossier caps this bounty grades against, from the kit.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

function copyEntryTree(name: string): void {
  const from = join(repoRoot, name);
  if (!existsSync(from)) {
    throw new Error(`entry is missing its ${name}/ directory`);
  }
  cpSync(from, join(outputDir, name), { recursive: true });
}

function handInTheGame(): void {
  mkdirSync(outputDir, { recursive: true });
  copyEntryTree("game");
  copyEntryTree("screenshots");
  const dossier = buildDossier(outputDir, DOSSIER_CAPS);
  writeFileSync(join(outputDir, "dossier.json"), dossier);
}

// A last harbour-master's check before the tide takes the entry: the game
// must open from game/index.html, the cover still must be present, and the
// dossier the judge reads must be the one just written. Anything missing
// fails loudly here rather than silently before the judge.
function verifyHandedInGame(): void {
  const required = [
    join(outputDir, "game", "index.html"),
    join(outputDir, "screenshots"),
    join(outputDir, "dossier.json"),
  ];
  for (const path of required) {
    if (!existsSync(path)) {
      throw new Error(`handed-in entry is missing ${path}`);
    }
  }
}

handInTheGame();
verifyHandedInGame();
