import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';

const root = resolve(import.meta.dirname, '..');
const synthetic = resolve(root, 'fixtures', 'synthetic');
const publicFixtures = resolve(root, 'web', 'public', 'fixtures');
const evidence = resolve(root, 'evidence', 'qnx');
const hash = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');

let failures = 0;
for (const name of readdirSync(synthetic).filter((file) => file.endsWith('.ndjson'))) {
  const source = join(synthetic, name);
  const copy = join(publicFixtures, name);
  if (!existsSync(copy)) {
    console.error(`missing web fixture: ${name}`);
    failures += 1;
  } else if (!readFileSync(source).equals(readFileSync(copy))) {
    console.error(`fixture drift: ${name}`);
    failures += 1;
  }
}

const checks = [
  ['qnx-qemu-sync.ndjson', join(evidence, 'qemu-sync-trace.ndjson')],
  ['qnx-qemu-queued.ndjson', join(evidence, 'qemu-queued.ndjson')],
  ['qnx-qemu-pressure-sync.ndjson', join(evidence, 'qnx-pressure-sync.ndjson')],
  ['qnx-qemu-pressure-queued.ndjson', join(evidence, 'qnx-pressure-queued.ndjson')],
];
for (const [fixture, source] of checks) {
  const copy = join(publicFixtures, fixture);
  if (!existsSync(copy) || hash(copy) !== hash(source)) {
    console.error(`QNX fixture drift: ${fixture}`);
    failures += 1;
  }
}

const kernel = JSON.parse(readFileSync(resolve(root, 'web', 'src', 'data', 'kernel-evidence.json'), 'utf8'));
const qnxSync = join(publicFixtures, 'qnx-qemu-sync.ndjson');
if (!kernel.syncSha256 || hash(qnxSync) !== kernel.syncSha256) {
  console.error('kernel evidence syncSha256 does not match the Studio QNX fixture');
  failures += 1;
}

if (failures > 0) {
  console.error(`${failures} fixture check(s) failed`);
  process.exit(1);
}
console.log('fixtures: synthetic copies and QNX evidence match');
