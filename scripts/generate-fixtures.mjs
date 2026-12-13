import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = resolve(import.meta.dirname, '..');
const exe = resolve(root, 'native', 'build', process.platform === 'win32' ? 'afterimage-run.exe' : 'afterimage-run');
if (!existsSync(exe)) {
  console.error('Build the native engine first: npm run native:build');
  process.exit(2);
}

const outDir = resolve(root, 'fixtures', 'synthetic');
const publicDir = resolve(root, 'web', 'public', 'fixtures');
mkdirSync(outDir, { recursive: true });
mkdirSync(publicDir, { recursive: true });

const runs = [
  ['sync.ndjson', ['--mode', 'sync', '--pair-id', 'demo01', '--stall-ms', '80']],
  ['queued.ndjson', ['--mode', 'queued', '--pair-id', 'demo01', '--stall-ms', '80']],
  ['control-sync.ndjson', ['--mode', 'sync', '--pair-id', 'control01', '--stall-ms', '0']],
  ['control-queued.ndjson', ['--mode', 'queued', '--pair-id', 'control01', '--stall-ms', '0']],
  ['timeout-sync.ndjson', ['--mode', 'sync', '--pair-id', 'timeout01', '--stall-ms', '300']],
  ['timeout-queued.ndjson', ['--mode', 'queued', '--pair-id', 'timeout01', '--stall-ms', '300']],
  ['pressure-sync.ndjson', ['--mode', 'sync', '--pair-id', 'pressure01', '--stall-ms', '80']],
  ['pressure-queued.ndjson', ['--mode', 'queued', '--pair-id', 'pressure01', '--stall-ms', '80', '--queue-capacity', '2']],
];

for (const [name, args] of runs) {
  const out = resolve(outDir, name);
  const result = spawnSync(exe, [...args, '--out', out], { encoding: 'utf8' });
  if (result.status !== 0 && result.status !== 1) {
    console.error(result.stderr || result.stdout);
    process.exit(result.status ?? 1);
  }
  copyFileSync(out, resolve(publicDir, name));
  console.log(`generated ${name}`);
}
