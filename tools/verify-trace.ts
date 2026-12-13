import { readFileSync, writeFileSync } from 'node:fs';
import { parseTrace } from '../web/src/analysis/parse';
import { evaluatePolicy, formatPolicyReport, parsePolicy } from '../web/src/analysis/policy';
import type { PolicyReport } from '../web/src/analysis/policy';

interface Args {
  input?: string;
  policy?: string;
  format: 'text' | 'json' | 'markdown';
  output?: string;
  requireSource?: 'SYNTHETIC' | 'QNX';
}

function parseArgs(argv: string[]): Args {
  const args: Args = { format: 'text' };
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i];
    const value = argv[i + 1];
    if (key === '--input') {
      args.input = value;
      i += 1;
    } else if (key === '--policy') {
      args.policy = value;
      i += 1;
    } else if (key === '--format') {
      if (value !== 'text' && value !== 'json' && value !== 'markdown') throw new Error('--format must be text, json or markdown');
      args.format = value;
      i += 1;
    } else if (key === '--output') {
      args.output = value;
      i += 1;
    } else if (key === '--require-source') {
      if (value !== 'qnx' && value !== 'synthetic') throw new Error('--require-source must be qnx or synthetic');
      args.requireSource = value === 'qnx' ? 'QNX' : 'SYNTHETIC';
      i += 1;
    } else {
      throw new Error(`unknown argument: ${key}`);
    }
  }
  if (!args.input || !args.policy) throw new Error('usage: npm run verify:trace -- --input <trace.ndjson> --policy <policy.json>');
  return args;
}

function markdown(report: PolicyReport): string {
  const rows = report.checks
    .map((item) => `| ${item.status} | ${item.label} | ${item.observed} | ${item.limit} |`)
    .join('\n');
  return `# AFTERIMAGE timing regression\n\n| Result | ${report.result} |\n|---|---|\n| Source | ${report.source} |\n\n| Status | Check | Observed | Limit |\n|---|---|---:|---:|\n${rows}\n\n${report.result === 'PASS' ? 'All requested checks passed for this trace.' : 'This trace does not satisfy the selected policy. Inspect the failing check(s) above.'}\n`;
}

function firstIncident(report: PolicyReport): string {
  return `Scheduled ${report.metrics.scheduled}; executed ${report.metrics.executed}; late ${report.metrics.late}; skipped ${report.metrics.skipped}; preview drops ${report.metrics.previewDrops}; worst slack ${(report.metrics.worstSlack / 1e6).toFixed(2)} ms.`;
}

function main(): void {
  try {
    const args = parseArgs(process.argv.slice(2));
    const policyJson = JSON.parse(readFileSync(args.policy as string, 'utf8')) as unknown;
    const policy = parsePolicy(policyJson);
    if (args.requireSource) policy.requireSource = args.requireSource;
    const trace = parseTrace(readFileSync(args.input as string, 'utf8'), args.input?.split(/[\\/]/).pop() ?? null);
    const report = evaluatePolicy(trace, policy);

    const output =
      args.format === 'json'
        ? JSON.stringify({ ...report, summary: firstIncident(report) }, null, 2)
        : args.format === 'markdown'
          ? markdown(report)
          : `${formatPolicyReport(report)}\n\n${firstIncident(report)}`;

    if (args.output) writeFileSync(args.output, `${output}\n`, 'utf8');
    else process.stdout.write(`${output}\n`);

    if (report.result === 'FAIL') process.exit(1);
    if (report.result === 'INCONCLUSIVE') process.exit(2);
    process.exit(0);
  } catch (error) {
    process.stderr.write(`afterimage-verify: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(2);
  }
}

main();
