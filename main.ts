// ToppleLab — hand-in program for make.fun (best-physics-sandbox-game).
//
// The repository holds the game under game/ and its screenshots under
// screenshots/. This program copies both into the output directory the
// harness gives it, then writes /output/dossier.json with the vendored
// make.fun library: buildDossier reads the copied game/ and screenshots/
// out of the output directory itself and returns the dossier text.
// Leave vendor/makefun-game.ts untouched: the gate re-derives the dossier
// with the same library and compares the two byte for byte.
//
// Node 22, standard library only, no network. The output is deterministic:
// same repository in, same bytes out, every run.
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The scorer's own caps: text_max_bytes shapes the dossier's bytes; the
// rest refuse an entry the scorer would refuse (too many or too large
// screenshots, too many game files or bytes, too long a path).
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const gameDir = join(repoRoot, "game");
const shotsDir = join(repoRoot, "screenshots");
if (!existsSync(join(gameDir, "index.html"))) {
  throw new Error("game/index.html is missing from the repository");
}
if (!existsSync(shotsDir)) {
  throw new Error("screenshots/ is missing from the repository");
}

mkdirSync(outDir, { recursive: true });
cpSync(gameDir, join(outDir, "game"), { recursive: true });
cpSync(shotsDir, join(outDir, "screenshots"), { recursive: true });

try {
  writeFileSync(join(outDir, "dossier.json"), buildDossier(outDir, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
console.log(`handed in ToppleLab to ${outDir}`);
