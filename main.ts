// main.ts — Kestrel Reach entry program (Node 22, standard library only).
//
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from the
// kit's vendor/makefun-game.ts, using the bounty's own caps. Run locally:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { buildDossier } from './vendor/makefun-game.ts';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function clearContents(dir: string): void {
  // Empty the directory without removing it: the grader mounts /output and
  // removing the mount point itself fails, so only its entries go.
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function copyTree(src: string, dest: string, label: string): void {
  if (!existsSync(src)) fail(`missing ${label} directory: ${src}`);
  if (!statSync(src).isDirectory()) fail(`${label} is not a directory: ${src}`);
  cpSync(src, dest, { recursive: true, dereference: false });
  const count = readdirSync(dest, { recursive: true }).length;
  console.log(`main.ts: copied ${label}/ (${count} entries)`);
}

function main(): void {
  const repoRoot = dirname(fileURLToPath(import.meta.url));
  const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
  const gameSrc = join(repoRoot, 'game');
  const shotsSrc = join(repoRoot, 'screenshots');

  if (!existsSync(gameSrc)) fail(`game/ not found in ${repoRoot}`);
  if (!existsSync(shotsSrc)) fail(`screenshots/ not found in ${repoRoot}`);
  if (!existsSync(join(gameSrc, 'index.html'))) fail('game/index.html not found');

  mkdirSync(outDir, { recursive: true });
  clearContents(outDir);

  copyTree(gameSrc, join(outDir, 'game'), 'game');
  copyTree(shotsSrc, join(outDir, 'screenshots'), 'screenshots');

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outDir, CAPS);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    fail(`buildDossier refused the entry: ${reason}`);
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`main.ts: wrote dossier.json (${dossier.length} bytes)`);
  console.log(`main.ts: entry ready in ${outDir}`);
}

main();
