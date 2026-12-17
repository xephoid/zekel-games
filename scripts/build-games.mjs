// Compile every game: `tsc -b` with each folder under packages/ that has a
// tsconfig.json. The folders are named here, not with `packages/*`, because
// Windows' command prompt hands the `*` to tsc as it is and the build fails.
// Anything after the script's name goes to tsc, e.g. `--force`.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
const games = readdirSync(join(root, 'packages'))
  .filter((name) => existsSync(join(root, 'packages', name, 'tsconfig.json')))
  .sort()
  .map((name) => `packages/${name}`);
const run = spawnSync(process.execPath, [tsc, '-b', ...games, ...process.argv.slice(2)], {
  cwd: root,
  stdio: 'inherit',
});
if (run.error) throw run.error;
process.exit(run.status ?? 1);
