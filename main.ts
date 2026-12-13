// Tidebreak Tactics — packaging entry point.
//
// Copies the playable game (game/) and its four screenshots (screenshots/)
// into the output directory and writes dossier.json there using the kit's
// buildDossier helper. The output directory is $MAKEFUN_OUTPUT_DIR when set
// (local checks), otherwise /output (the grader). Node 22 standard library
// only; nothing to install. The game itself is a dependency-free canvas
// tactics game under game/ — see README.md for how to play it.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Competition caps for this bounty: dossier text, screenshot count/size,
// and the overall game tree budget.
const CAPS = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function requireDir(name: string): string {
  const dir = join(repoRoot, name);
  if (!existsSync(dir)) {
    throw new Error(`missing ${name}/ next to main.ts — run from the repository root`);
  }
  return dir;
}

// Fail early with a readable message if the screenshots drift out of spec,
// instead of leaving the dossier builder to reject the whole package.
function checkScreenshots(shotsDir: string): void {
  const images = readdirSync(shotsDir)
    .filter((name) => !name.startsWith('.') && /\.(jpe?g|png)$/i.test(name))
    .sort();
  if (images.length < 3 || images.length > CAPS.screenshots.max) {
    throw new Error(
      `screenshots/ must hold 3–${CAPS.screenshots.max} images, found ${images.length}: ${images.join(', ') || '(none)'}`,
    );
  }
  for (const name of images) {
    const { size } = statSync(join(shotsDir, name));
    if (size > CAPS.screenshots.max_bytes) {
      throw new Error(
        `screenshots/${name} is ${size} bytes, over the ${CAPS.screenshots.max_bytes}-byte cap — recompress it`,
      );
    }
  }
}

function packageGame(): void {
  const gameDir = requireDir('game');
  const shotsDir = requireDir('screenshots');
  checkScreenshots(shotsDir);
  mkdirSync(outputDir, { recursive: true });
  cpSync(gameDir, join(outputDir, 'game'), { recursive: true });
  cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });
  const dossier = buildDossier(outputDir, CAPS);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`tidebreak-tactics: wrote game/, screenshots/ and dossier.json (${dossier.length} bytes) to ${outputDir}`);
}

try {
  packageGame();
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier check failed (${err.limit ?? 'unknown limit'}): ${err.message}`);
  } else {
    console.error(`packaging failed: ${err instanceof Error ? err.message : String(err)}`);
  }
  process.exit(1);
}
