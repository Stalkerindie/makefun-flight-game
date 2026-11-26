// Skylark Run entry program (Node 22, standard library only).
// It stages the offline browser game beside this file into the output directory:
// game/ is copied as playable static files, screenshots/ is copied as the judge's
// real renders, and dossier.json is produced by the vendored make.fun library.
// The staging is intentionally boring and deterministic: stale staged game or
// screenshot folders are removed first, then the current entry files are copied.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const entryRoot = fileURLToPath(new URL('.', import.meta.url));
const outputRoot = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const stagedGame = join(outputRoot, 'game');
const stagedShots = join(outputRoot, 'screenshots');

mkdirSync(outputRoot, { recursive: true });
rmSync(stagedGame, { recursive: true, force: true });
rmSync(stagedShots, { recursive: true, force: true });

cpSync(join(entryRoot, 'game'), stagedGame, { recursive: true });
mkdirSync(stagedShots, { recursive: true });
if (existsSync(join(entryRoot, 'screenshots'))) {
  cpSync(join(entryRoot, 'screenshots'), stagedShots, { recursive: true });
}

const dossier = buildDossier(outputRoot, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});

writeFileSync(join(outputRoot, 'dossier.json'), dossier);
