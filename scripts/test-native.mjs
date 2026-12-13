import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = resolve(import.meta.dirname, '..');
const exe = resolve(root, 'native', 'build', process.platform === 'win32' ? 'afterimage-tests.exe' : 'afterimage-tests');
if (!existsSync(exe)) {
  console.error('Native tests are not built. Run: npm run native:build');
  process.exit(2);
}
const result = spawnSync(exe, { stdio: 'inherit' });
process.exit(result.status ?? 1);
