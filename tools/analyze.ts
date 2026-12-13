import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { computeMetrics, formatNs, formatPercent } from '../web/src/analysis/metrics';
import { parseTrace } from '../web/src/analysis/parse';

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('Usage: npm run analyze -- <sync.ndjson> [queued.ndjson]');
  process.exit(2);
}

const traces = args.map((path) => {
  const text = readFileSync(path, 'utf8');
  const trace = parseTrace(text, basename(path));
  return { path, trace, metrics: computeMetrics(trace) };
});

for (const { path, trace, metrics } of traces) {
  console.log(`\n${path}`);
  console.log(`  source      ${trace.run.source}  (${trace.run.environment})`);
  console.log(`  mode        ${trace.run.mode}`);
  console.log(`  scheduled   ${metrics.scheduled}`);
  console.log(`  measured    ${metrics.measured}`);
  console.log(`  late        ${metrics.late}`);
  console.log(`  skipped     ${metrics.skipped}`);
  console.log(`  failure     ${formatPercent(metrics.failureRate)}`);
  console.log(`  median      ${formatNs(metrics.response.median)}`);
  console.log(`  p95 / p99   ${formatNs(metrics.response.p95)} / ${formatNs(metrics.response.p99)}`);
  console.log(`  worst slack ${formatNs(metrics.worstSlack)}`);
  console.log(`  previews    ${metrics.previewDrops} dropped, max depth ${metrics.maxQueueDepth}`);
  if (metrics.experimentStatus === 'inconclusive') {
    console.log('  status      INCONCLUSIVE: the configured delay never reached the service');
  }
}

if (traces.length === 2) {
  const [a, b] = traces;
  console.log('\nDelta (queued - sync)');
  console.log(`  late        ${(b?.metrics.late ?? 0) - (a?.metrics.late ?? 0)}`);
  console.log(`  skipped     ${(b?.metrics.skipped ?? 0) - (a?.metrics.skipped ?? 0)}`);
  console.log(`  drops       ${(b?.metrics.previewDrops ?? 0) - (a?.metrics.previewDrops ?? 0)}`);
}
