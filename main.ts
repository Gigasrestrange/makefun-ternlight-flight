// Ternlight's hand-in program (Node 22, standard library only).
// It copies the game (game/) and its screenshots (screenshots/) from this repository to the
// output directory and writes dossier.json there with the kit's own library, so the dossier is
// exactly what the gate rebuilds. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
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
const shots = join(output, 'screenshots');
for (const name of readdirSync(shots)) {
  if (name.startsWith('.')) rmSync(join(shots, name), { force: true });
}

// Refuse to hand in what the gate would refuse, and say why: three or four pictures, each a
// plainly named JPEG or PNG within the size cap, and a game with its index page.
const pictures = readdirSync(shots).sort();
if (pictures.length < 3 || pictures.length > CAPS.screenshots.max) {
  throw new Error(`screenshots/ must hold 3 or 4 pictures, found ${pictures.length}`);
}
for (const name of pictures) {
  if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name) || !/\.(jpe?g|png)$/i.test(name)) throw new Error(`screenshots/${name}: not a plainly named JPEG or PNG`);
  if (statSync(join(shots, name)).size > CAPS.screenshots.max_bytes) throw new Error(`screenshots/${name}: over ${CAPS.screenshots.max_bytes} bytes`);
}
if (!existsSync(join(output, 'game', 'index.html'))) throw new Error('game/index.html is missing');

writeFileSync(join(output, 'dossier.json'), buildDossier(output, CAPS));
