// Ember Orbit — the hand-in program: it gathers game/ and screenshots/
// from this repository into the output directory and asks the kit's
// buildDossier to write /output/dossier.json from them.
// Runs on Node 22 with the standard library only; no network, no install.
// The output directory is $MAKEFUN_OUTPUT_DIR, falling back to /output.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

function freshDir(path: string): void {
  // Start from an empty folder so a stale file from an earlier run
  // can never ride along into the entry. Never remove the output
  // directory itself: on the grader it is a mount point owned by
  // root, so removing it fails with EACCES. Only clear the entries
  // inside it.
  mkdirSync(path, { recursive: true });
  for (const entry of readdirSync(path)) {
    rmSync(join(path, entry), { recursive: true, force: true });
  }
}

freshDir(outDir);

for (const name of ['game', 'screenshots']) {
  const source = join(repoRoot, name);
  if (!existsSync(source)) throw new Error(`main.ts: ${name}/ is missing from the repository`);
  cpSync(source, join(outDir, name), { recursive: true });
}

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`Ember Orbit handed in: ${outDir}/dossier.json (${dossier.length} bytes)`);
