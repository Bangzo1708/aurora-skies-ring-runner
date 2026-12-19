// Aurora Skies — Ring Runner over the Ember Isles (make.fun hand-in program).
// Copies the static game and its screenshots into the output directory and
// writes the dossier the judge reads, using the kit's own dossier builder.
// Node 22, standard library only, no network, deterministic byte for byte.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync, chmodSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
} as const;

function emptyDirectoryContents(dir: string): void {
  // Clear what is inside the output directory, never the directory itself:
  // in the grader it is a mount point owned by somebody else.
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    return;
  }
  for (const entry of readdirSync(dir)) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function copyTreeInto(sourceDir: string, targetDir: string): void {
  cpSync(sourceDir, targetDir, { recursive: true, dereference: false });
}

function main(): void {
  const repoRoot = dirname(fileURLToPath(import.meta.url));
  const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
  const gameSource = join(repoRoot, 'game');
  const shotsSource = join(repoRoot, 'screenshots');
  for (const required of [gameSource, shotsSource, join(gameSource, 'index.html')]) {
    if (!existsSync(required)) {
      console.error('aurora-skies: missing ' + required + ' next to main.ts');
      process.exit(1);
    }
  }
  const shotCount = readdirSync(shotsSource).filter((name) => !name.startsWith('.')).length;
  if (shotCount < 3 || shotCount > 4) {
    console.error('aurora-skies: expected 3 or 4 screenshots, found ' + shotCount);
    process.exit(1);
  }
  emptyDirectoryContents(outputDir);
  copyTreeInto(gameSource, join(outputDir, 'game'));
  copyTreeInto(shotsSource, join(outputDir, 'screenshots'));
  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outputDir, CAPS);
  } catch (error) {
    console.error('aurora-skies: dossier build failed: ' + (error instanceof Error ? error.message : String(error)));
    process.exit(1);
  }
  const dossierPath = join(outputDir, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  chmodSync(dossierPath, 0o644);
  console.log('aurora-skies: wrote game/, screenshots/ and dossier.json (' + dossier.length + ' bytes) to ' + outputDir);
}

main();
