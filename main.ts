// Hands in "Turf Thunder": copies game/ and screenshots/ into the output directory and writes dossier.json.
// Run: MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts   (the grader uses /output)
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const sourceRoot = fileURLToPath(new URL('.', import.meta.url));
const outputRoot = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const limits: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function publish(folder: string): void {
  const from = join(sourceRoot, folder);
  const to = join(outputRoot, folder);
  if (!existsSync(from)) throw new Error(`missing folder: ${from}`);
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
}

try {
  mkdirSync(outputRoot, { recursive: true });
  publish('game');
  publish('screenshots');
  writeFileSync(join(outputRoot, 'dossier.json'), buildDossier(outputRoot, limits));
  console.log(`handed in to ${outputRoot}`);
} catch (error) {
  console.error(error instanceof DossierError ? `dossier refused: ${error.message}` : error);
  process.exitCode = 1;
}
