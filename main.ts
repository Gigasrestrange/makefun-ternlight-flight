// Ternlight's hand-in program (Node 22, standard library only).
// It copies the game (game/) and its screenshots (screenshots/) from this repository to the
// output directory and writes dossier.json there with the kit's own library, so the dossier is
// exactly what the gate rebuilds. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repository = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps, as RULES.txt gives them.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Copy one of the repository's directories into the output, replacing what a previous run left. */
function handIn(name: string): void {
  const from = join(repository, name), to = join(output, name);
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

mkdirSync(output, { recursive: true });
handIn('game');
handIn('screenshots');
// Only pictures belong beside the game: drop any dot-file a desktop left behind.
for (const name of readdirSync(join(output, 'screenshots'))) {
  if (name.startsWith('.')) rmSync(join(output, 'screenshots', name), { force: true });
}
writeFileSync(join(output, 'dossier.json'), buildDossier(output, CAPS));
