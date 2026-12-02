// Harbourlight Coast Loop — entry hand-in for make.fun best-racing-game-20261202-2000.
// Copies game/ and screenshots/ from beside this file into the output directory
// and writes /output/dossier.json with buildDossier from vendor/makefun-game.ts.
// Node 22 standard library only. Outside the grader, MAKEFUN_OUTPUT_DIR stands
// in for /output. The output directory itself is never removed — only its
// contents are cleared, because the grader mounts it.

import { buildDossier } from './vendor/makefun-game.ts';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ENTRY_CONFIG = {
  competition: 'best-racing-game-20261202-2000',
  gameDirName: 'game',
  shotsDirName: 'screenshots',
  dossierFileName: 'dossier.json',
  requiredGameEntry: 'index.html',
  minShots: 3,
  maxShots: 4,
  maxShotBytes: 262144,
  caps: {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  },
} as const;

type EntryPaths = {
  repoRoot: string;
  gameSource: string;
  shotsSource: string;
  outputDir: string;
};

function resolveEntryPaths(): EntryPaths {
  const repoRoot = dirname(fileURLToPath(import.meta.url));
  const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  return {
    repoRoot,
    gameSource: join(repoRoot, ENTRY_CONFIG.gameDirName),
    shotsSource: join(repoRoot, ENTRY_CONFIG.shotsDirName),
    outputDir: resolve(outputDir),
  };
}

// Check the entry's inputs before anything is copied: a missing game, a
// missing index, or the wrong number of screenshots is a hard failure here,
// not a silent partial hand-in.
function validateEntry(paths: EntryPaths): string[] {
  const problems: string[] = [];
  const indexPath = join(paths.gameSource, ENTRY_CONFIG.requiredGameEntry);
  if (!existsSync(paths.gameSource) || !statSync(paths.gameSource).isDirectory()) {
    problems.push(`game/ is missing at ${paths.gameSource}`);
  } else if (!existsSync(indexPath) || !statSync(indexPath).isFile()) {
    problems.push(`game/${ENTRY_CONFIG.requiredGameEntry} is missing`);
  }
  if (!existsSync(paths.shotsSource) || !statSync(paths.shotsSource).isDirectory()) {
    problems.push(`screenshots/ is missing at ${paths.shotsSource}`);
  } else {
    const shots = readdirSync(paths.shotsSource)
      .filter((name) => !name.startsWith('.'))
      .sort();
    if (shots.length < ENTRY_CONFIG.minShots || shots.length > ENTRY_CONFIG.maxShots) {
      problems.push(`screenshots/ holds ${shots.length} files, need ${ENTRY_CONFIG.minShots}-${ENTRY_CONFIG.maxShots}`);
    }
    for (const name of shots) {
      const file = join(paths.shotsSource, name);
      if (!statSync(file).isFile()) {
        problems.push(`screenshots/${name} is not a regular file`);
        continue;
      }
      const size = statSync(file).size;
      if (size > ENTRY_CONFIG.maxShotBytes) {
        problems.push(`screenshots/${name} is ${size} bytes, over the ${ENTRY_CONFIG.maxShotBytes} cap`);
      }
      if (!/\.(png|jpe?g)$/i.test(name)) {
        problems.push(`screenshots/${name} is not a PNG or JPEG`);
      }
    }
  }
  const vendorPath = join(paths.repoRoot, 'vendor', 'makefun-game.ts');
  if (!existsSync(vendorPath)) problems.push('vendor/makefun-game.ts is missing');
  return problems;
}

// Clear only the contents of a directory; the directory itself stays put.
function clearOutputContents(dir: string): void {
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

// Copy a tree in sorted order so the two grader runs write identical bytes.
function copyTreeSorted(source: string, destination: string): number {
  mkdirSync(destination, { recursive: true });
  let copied = 0;
  for (const name of readdirSync(source).sort()) {
    const from = join(source, name);
    const to = join(destination, name);
    if (statSync(from).isDirectory()) {
      copied += copyTreeSorted(from, to);
    } else if (statSync(from).isFile()) {
      copyFileSync(from, to);
      copied += 1;
    }
  }
  return copied;
}

function countFilesUnder(dir: string): number {
  let total = 0;
  for (const name of readdirSync(dir)) {
    const entry = join(dir, name);
    total += statSync(entry).isDirectory() ? countFilesUnder(entry) : 1;
  }
  return total;
}

function handInEntry(): void {
  // The grader runs this program twice; every write below must be deterministic.
  const paths = resolveEntryPaths();
  const problems = validateEntry(paths);
  if (problems.length > 0) {
    for (const problem of problems) console.error(`entry invalid: ${problem}`);
    process.exit(1);
  }
  clearOutputContents(paths.outputDir);
  const gameFiles = copyTreeSorted(paths.gameSource, join(paths.outputDir, ENTRY_CONFIG.gameDirName));
  const shotFiles = copyTreeSorted(paths.shotsSource, join(paths.outputDir, ENTRY_CONFIG.shotsDirName));
  const dossier = buildDossier(paths.outputDir, ENTRY_CONFIG.caps);
  const dossierPath = join(paths.outputDir, ENTRY_CONFIG.dossierFileName);
  writeFileSync(dossierPath, dossier);
  const gameBytes = readFileSync(join(paths.outputDir, ENTRY_CONFIG.gameDirName, ENTRY_CONFIG.requiredGameEntry)).length;
  console.log(
    `${ENTRY_CONFIG.competition}: handed in ${gameFiles} game files (${gameBytes} bytes of index.html), ` +
    `${shotFiles} screenshots, dossier ${dossier.length} bytes -> ${paths.outputDir}`,
  );
  void basename;
}

handInEntry();
