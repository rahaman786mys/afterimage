import { useMemo, useState } from 'react';
import { Clipboard, Download, Play } from 'lucide-react';
import type { Trace } from '../analysis/types';
import { evaluatePolicy, formatPolicyReport, parsePolicy, type PolicyReport, type TimingPolicy } from '../analysis/policy';
import { downloadFile } from '../analysis/report';
import { StatusPill } from '../components/ui';

interface Props {
  sync: Trace;
  queued: Trace;
}

const DEFAULTS = {
  maxLateJobs: '0',
  maxSkippedReleases: '0',
  maxPreviewDrops: '5',
  maxPreviewAgeMs: '100',
  minSlackMs: '1',
  maxTimeouts: '0',
  requireCompleteTrace: true,
  requireSource: 'SYNTHETIC' as 'SYNTHETIC' | 'QNX',
};

export function PolicyBuilder({ sync, queued }: Props) {
  const [form, setForm] = useState(DEFAULTS);
  const [result, setResult] = useState<{ sync: PolicyReport; queued: PolicyReport } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const policy = useMemo<TimingPolicy>(() => ({
    maxLateJobs: Number(form.maxLateJobs),
    maxSkippedReleases: Number(form.maxSkippedReleases),
    maxPreviewDrops: Number(form.maxPreviewDrops),
    maxPreviewAgeMs: Number(form.maxPreviewAgeMs),
    minSlackMs: Number(form.minSlackMs),
    maxTimeouts: Number(form.maxTimeouts),
    requireCompleteTrace: form.requireCompleteTrace,
    requireSource: form.requireSource,
  }), [form]);

  const run = () => {
    try {
      const parsed = parsePolicy(policy);
      setResult({ sync: evaluatePolicy(sync, parsed), queued: evaluatePolicy(queued, parsed) });
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      setResult(null);
    }
  };

  const copyCommand = () => {
    navigator.clipboard.writeText(`npm run verify:trace -- --input trace.ndjson --policy policies/realtime.json`);
  };

  return (
    <section className="report-section policy-builder">
      <h3>05 / Timing requirements</h3>
      <p>Evaluate the same trace against explicit thresholds. A missing measurement is never a pass.</p>
      <div className="policy-builder__grid">
        <label><span>Max late jobs</span><input type="number" min="0" value={form.maxLateJobs} onChange={(e) => setForm({ ...form, maxLateJobs: e.target.value })} /></label>
        <label><span>Max skipped</span><input type="number" min="0" value={form.maxSkippedReleases} onChange={(e) => setForm({ ...form, maxSkippedReleases: e.target.value })} /></label>
        <label><span>Max preview drops</span><input type="number" min="0" value={form.maxPreviewDrops} onChange={(e) => setForm({ ...form, maxPreviewDrops: e.target.value })} /></label>
        <label><span>Max preview age (ms)</span><input type="number" min="0" value={form.maxPreviewAgeMs} onChange={(e) => setForm({ ...form, maxPreviewAgeMs: e.target.value })} /></label>
        <label><span>Min slack (ms)</span><input type="number" value={form.minSlackMs} onChange={(e) => setForm({ ...form, minSlackMs: e.target.value })} /></label>
        <label><span>Max timeouts</span><input type="number" min="0" value={form.maxTimeouts} onChange={(e) => setForm({ ...form, maxTimeouts: e.target.value })} /></label>
        <label><span>Required source</span><select value={form.requireSource} onChange={(e) => setForm({ ...form, requireSource: e.target.value as 'SYNTHETIC' | 'QNX' })}><option value="SYNTHETIC">SYNTHETIC</option><option value="QNX">QNX</option></select></label>
        <label className="policy-builder__check"><input type="checkbox" checked={form.requireCompleteTrace} onChange={(e) => setForm({ ...form, requireCompleteTrace: e.target.checked })} /><span>Require complete trace</span></label>
      </div>
      {error && <p className="form-error">{error}</p>}
      <div className="policy-builder__actions">
        <button type="button" className="button button--primary" onClick={run}><Play size={14} /> Evaluate requirements</button>
        <button type="button" className="button button--quiet" onClick={() => downloadFile('afterimage-policy.json', JSON.stringify(policy, null, 2), 'application/json')}><Download size={14} /> Download policy</button>
        <button type="button" className="button button--quiet" onClick={copyCommand}><Clipboard size={14} /> Copy CLI command</button>
      </div>

      {result && (
        <div className="policy-builder__results">
          {(['sync', 'queued'] as const).map((mode) => {
            const report = result[mode];
            return (
              <article key={mode} className="policy-result">
                <header><span className="eyebrow">{mode === 'sync' ? 'Synchronous' : 'Bounded decoupling'}</span><StatusPill status={report.result} /></header>
                <table>
                  <tbody>
                    {report.checks.map((check) => (
                      <tr key={check.id}><th>{check.label}</th><td>{check.observed}</td><td>{check.status}</td><td>{check.limit}</td></tr>
                    ))}
                  </tbody>
                </table>
                <div className="policy-result__actions">
                  <button type="button" className="button button--quiet" onClick={() => downloadFile(`afterimage-policy-${mode}.json`, JSON.stringify(report, null, 2), 'application/json')}>JSON</button>
                  <button type="button" className="button button--quiet" onClick={() => downloadFile(`afterimage-policy-${mode}.md`, formatPolicyReport(report), 'text/markdown')}>Markdown</button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
