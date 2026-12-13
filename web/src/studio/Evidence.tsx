import { FileJson, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { computeMetrics, formatNs, formatPercent } from '../analysis/metrics';
import { runChecks } from '../analysis/checks';
import { PolicyBuilder } from './PolicyBuilder';
import { buildCsv, buildJsonEvidence, buildMarkdownReport, downloadFile } from '../analysis/report';
import type { Trace } from '../analysis/types';
import { Provenance, StatusPill } from '../components/ui';
import type { FixturePair } from '../services/traces';

interface Props {
  pair: FixturePair;
  sync: Trace;
  queued: Trace;
  selectedJob: number | null;
}

export function EvidenceReport({ pair, sync, queued, selectedJob }: Props) {
  const a = computeMetrics(sync);
  const b = computeMetrics(queued);
  const checks = runChecks(sync, queued);
  const syncJob = selectedJob !== null ? sync.jobs[selectedJob] : undefined;
  const queuedJob = selectedJob !== null ? queued.jobs[selectedJob] : undefined;
  const markdown = buildMarkdownReport(pair, sync, queued, syncJob, queuedJob);

  return (
    <div className="view view--evidence">
      <header className="view-head no-print">
        <span className="eyebrow">Evidence / {pair.id}</span>
        <h1>A report a reviewer can check.</h1>
        <p>
          The report keeps the method, the measurements, the trade-off and the limitations in one place. Synthetic data
          remains visibly synthetic.
        </p>
        <div className="evidence-actions">
          <button type="button" className="button button--quiet" onClick={() => downloadFile(`afterimage-${pair.id}-evidence.json`, buildJsonEvidence(pair, sync, queued), 'application/json')}>
            <FileJson size={14} /> JSON
          </button>
          <button type="button" className="button button--quiet" onClick={() => downloadFile(`afterimage-${pair.id}-jobs.csv`, buildCsv(sync), 'text/csv')}>
            <FileSpreadsheet size={14} /> CSV
          </button>
          <button type="button" className="button button--quiet" onClick={() => downloadFile(`afterimage-${pair.id}-evidence.md`, markdown, 'text/markdown')}>
            <FileText size={14} /> Markdown
          </button>
          <button type="button" className="button button--primary" onClick={() => window.print()}>
            <Printer size={14} /> Print / PDF
          </button>
        </div>
      </header>

      <article className="evidence-report panel">
        <header className="evidence-report__head">
          <div>
            <span className="eyebrow">AFTERIMAGE engineering evidence</span>
            <h2>{pair.label}</h2>
            <p>{pair.description}</p>
          </div>
          <div className="evidence-report__meta">
            <Provenance source={sync.run.source} />
            <span className="mono">PAIR {pair.id}</span>
            <span className="mono">{new Date().toISOString().slice(0, 10)}</span>
          </div>
        </header>

        <section className="report-section">
          <h3>01 / Provenance and environment</h3>
          <dl className="report-grid">
            <div><dt>Source</dt><dd>{sync.run.source} / {queued.run.source}</dd></div>
            <div><dt>Environment</dt><dd>{sync.run.environment}</dd></div>
            <div><dt>QNX version</dt><dd>{sync.run.qnx_version ?? 'not recorded'}</dd></div>
            <div><dt>Target</dt><dd>{sync.run.target} ({sync.run.target_source})</dd></div>
            <div><dt>Toolchain</dt><dd>{sync.run.toolchain}</dd></div>
            <div><dt>Platform</dt><dd>{sync.run.platform}</dd></div>
            <div><dt>Clock</dt><dd>{sync.run.clock}</dd></div>
            <div><dt>Seed</dt><dd>{sync.run.seed}</dd></div>
            <div><dt>Scheduling observed</dt><dd>{sync.run.scheduling.observed} ({sync.run.scheduling.priority})</dd></div>
          </dl>
          {sync.run.source === 'SYNTHETIC' && (
            <p className="report-warning">
              This is a synthetic portable-simulator trace. It is useful for product demonstration and analysis
              testing, but it is not evidence that the software ran on QNX.
            </p>
          )}
        </section>

        <section className="report-section">
          <h3>02 / Method</h3>
          <p>
            Both runs use the same periodic workload, relative deadline, service-delay trigger and seed. The synchronous
            run performs <code>MsgSend</code> and waits for the preview reply. The queued run performs a bounded
            handoff; a separate sender thread performs the IPC. Releases are absolute. A release that arrives while the
            worker is still blocked is recorded as <code>skipped</code>, not caught up. Deadline equality is on time.
          </p>
          <div className="report-config">
            <span>period <b>{formatNs(sync.run.config.period_ns)}</b></span>
            <span>deadline <b>{formatNs(sync.run.config.deadline_ns)}</b></span>
            <span>jobs <b>{sync.run.config.jobs}</b></span>
            <span>stall <b>{formatNs(sync.run.config.stall_ns)}</b></span>
            <span>timeout <b>{formatNs(sync.run.config.timeout_ns)}</b></span>
            <span>queue <b>{sync.run.config.queue_capacity}</b></span>
          </div>
        </section>

        <section className="report-section">
          <h3>03 / Results</h3>
          <table className="report-table">
            <thead><tr><th>Metric</th><th>Synchronous</th><th>Queued</th></tr></thead>
            <tbody>
              <tr><th>Late jobs</th><td>{a.late}</td><td>{b.late}</td></tr>
              <tr><th>Skipped releases</th><td>{a.skipped}</td><td>{b.skipped}</td></tr>
              <tr><th>Executed jobs</th><td>{a.executed}</td><td>{b.executed}</td></tr>
              <tr><th>Executed lateness</th><td>{formatPercent(a.executedLatenessRate)}</td><td>{formatPercent(b.executedLatenessRate)}</td></tr>
              <tr><th>Scheduled affected</th><td>{formatPercent(a.scheduledAffectedRate)}</td><td>{formatPercent(b.scheduledAffectedRate)}</td></tr>
              <tr><th>Preview drop rate</th><td>{formatPercent(a.previewDropRate)}</td><td>{formatPercent(b.previewDropRate)}</td></tr>
              <tr><th>Median response</th><td>{formatNs(a.response.median)}</td><td>{formatNs(b.response.median)}</td></tr>
              <tr><th>P95 response</th><td>{formatNs(a.response.p95)}</td><td>{formatNs(b.response.p95)}</td></tr>
              <tr><th>P99 response</th><td>{formatNs(a.response.p99)}</td><td>{formatNs(b.response.p99)}</td></tr>
              <tr><th>Worst slack</th><td>{formatNs(a.worstSlack)}</td><td>{formatNs(b.worstSlack)}</td></tr>
              <tr><th>Timeouts</th><td>{a.timeouts}</td><td>{b.timeouts}</td></tr>
              <tr><th>Preview drops</th><td>{a.previewDrops}</td><td>{b.previewDrops}</td></tr>
              <tr><th>Max queue depth</th><td>{a.maxQueueDepth}</td><td>{b.maxQueueDepth}</td></tr>
              <tr><th>Worst preview age</th><td>{formatNs(a.previewAge.max)}</td><td>{formatNs(b.previewAge.max)}</td></tr>
            </tbody>
          </table>
        </section>

        <section className="report-section">
          <h3>04 / Independent trace checks</h3>
          <table className="report-table checks-table">
            <thead><tr><th>Check</th><th>Status</th><th>Detail</th><th>Evidence</th></tr></thead>
            <tbody>
              {checks.map((check) => (
                <tr key={check.id}>
                  <th>{check.label}</th>
                  <td><StatusPill status={check.status} /></td>
                  <td className="checks-table__detail">{check.detail}</td>
                  <td className="mono">{check.evidence.length > 0 ? check.evidence.map((id) => `job ${id}`).join(', ') : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="report-footnote">These checks validate the trace, not the system. A PASS is not a proof of schedulability; INCONCLUSIVE means the evidence is insufficient.</p>
        </section>

        <PolicyBuilder sync={sync} queued={queued} />

        <section className="report-section">
          <h3>06 / Selected job</h3>
          {syncJob && queuedJob ? (
            <div className="report-job">
              <div>
                <span className="eyebrow">Synchronous</span>
                <StatusPill status={syncJob.status} />
                <p>Release {formatNs(syncJob.planned_release_ns)} · finish {formatNs(syncJob.finish_ns)} · response {formatNs(syncJob.response_ns)} · slack {formatNs(syncJob.slack_ns)}</p>
              </div>
              <div>
                <span className="eyebrow">Queued</span>
                <StatusPill status={queuedJob.status} />
                <p>Release {formatNs(queuedJob.planned_release_ns)} · finish {formatNs(queuedJob.finish_ns)} · queue {queuedJob.queue_status} · preview age {formatNs(queuedJob.preview_age_ns)}</p>
              </div>
            </div>
          ) : (
            <p>No job selected.</p>
          )}
        </section>

        <section className="report-section">
          <h3>07 / Interpretation and limits</h3>
          <p>
            <strong>Observed.</strong> The synchronous run records {a.late} late job(s) and {a.skipped} skipped
            release(s); the queued run records {b.late} late job(s) and {b.previewDrops} preview drop(s).
          </p>
          <p>
            <strong>Calculated.</strong> Synchronous executed-job lateness is{' '}
            {formatPercent(a.executedLatenessRate)} ({a.late} late / {a.executed} executed); skipped releases affect{' '}
            {formatPercent(a.scheduledAffectedRate)} of scheduled releases ({a.late + a.skipped} affected / {a.scheduled}).
            Queued executed-job lateness is {formatPercent(b.executedLatenessRate)}; its preview drop rate is{' '}
            {formatPercent(b.previewDropRate)} ({b.previewDrops} drops / {b.previewRequests} preview requests). These
            denominators describe different populations and are not interchangeable.
          </p>
          <p>
            <strong>Possible interpretation.</strong> Bounded decoupling can protect a periodic worker from an optional
            service stall, but the queue and drop policy become part of the real-time design. This experiment does not
            establish universal superiority or kernel causation.
          </p>
          <ul className="report-limits">
            <li>Synthetic data is not QNX evidence.</li>
            <li>No verified kernel scheduling states are present in a synthetic trace.</li>
            <li>Queue capacity, drop policy and service behaviour change the result.</li>
            <li>A single workload cannot prove one architecture correct for another system.</li>
          </ul>
        </section>

        <section className="report-section">
          <h3>08 / Reproduction</h3>
          <pre className="report-code">{`./afterimage-run --mode sync   --pair-id ${pair.id} --stall-ms 80 --out sync.ndjson
./afterimage-run --mode queued --pair-id ${pair.id} --stall-ms 80 --out queued.ndjson`}</pre>
          <p className="report-footnote">
            Import the two NDJSON files into Studio to reproduce this report. On QNX, build the native engine with qcc
            and run the same command on the target. Verify the captured provenance before treating it as QNX evidence.
          </p>
        </section>
      </article>
    </div>
  );
}
