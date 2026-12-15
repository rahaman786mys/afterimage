import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Download,
  FileText,
  FlaskConical,
  Gauge,
  GitCompareArrows,
  Pause,
  Play,
  RotateCcw,
  ScanLine,
  Upload,
} from 'lucide-react';
import { computeMetrics, formatNs, formatPercent } from '../analysis/metrics';
import { buildMarkdownReport, downloadFile } from '../analysis/report';
import type { Trace } from '../analysis/types';
import { Logo, Metric, Provenance, StatusPill } from '../components/ui';
import { EvidenceReport } from '../studio/Evidence';
import { ExperimentLab } from '../studio/ExperimentLab';
import { EventTable } from '../studio/EventTable';
import { JobInspector } from '../studio/JobInspector';
import { FIXTURE_PAIRS, loadPair, readableError, type FixturePair } from '../services/traces';
import kernelEvidence from '../data/kernel-evidence.json';
import { StrokePair } from '../visualization/StrokePair';
import { Timeline } from '../visualization/Timeline';
import { TOUR_STEPS, Tour } from './Tour';

type View = 'overview' | 'experiment' | 'explorer' | 'comparison' | 'evidence';

const NAV: Array<{ id: View; label: string; icon: typeof Gauge }> = [
  { id: 'overview', label: 'Overview', icon: Gauge },
  { id: 'experiment', label: 'Experiment', icon: FlaskConical },
  { id: 'explorer', label: 'Trace Explorer', icon: ScanLine },
  { id: 'comparison', label: 'Comparison', icon: GitCompareArrows },
  { id: 'evidence', label: 'Evidence', icon: FileText },
];

function parseStudioState(): { view: View; pairId: string | null; job: number | null; tour: boolean } {
  const query = window.location.hash.split('?')[1] ?? '';
  const params = new URLSearchParams(query);
  const view = params.get('view');
  const allowed: View[] = ['overview', 'experiment', 'explorer', 'comparison', 'evidence'];
  const selected = params.get('job');
  return {
    view: allowed.includes(view as View) ? (view as View) : selected ? 'explorer' : 'overview',
    pairId: params.get('pair'),
    job: selected !== null && Number.isSafeInteger(Number(selected)) ? Number(selected) : 160,
    tour: params.get('tour') === '1',
  };
}

function isStudioHash(hash: string): boolean {
  return /^#\/?studio(\?|$)/.test(hash);
}

function importedPair(sync: Trace, queued: Trace): FixturePair {
  return {
    id: sync.run.pair_id,
    label: 'Imported pair',
    description: 'Locally imported NDJSON traces. Provenance is preserved from the run headers.',
    syncFile: sync.fileName ?? 'sync.ndjson',
    queuedFile: queued.fileName ?? 'queued.ndjson',
    scale: `${sync.run.config.jobs} jobs · ${(sync.run.config.period_ns / 1e6).toFixed(0)} ms period`,
  };
}

function failureJobs(trace: Trace): number[] {
  return trace.jobs
    .filter((job) => job.status === 'late' || job.status === 'skipped' || job.status === 'error')
    .map((job) => job.job_id);
}

export function Studio() {
  const initial = useMemo(parseStudioState, []);
  const initialPair = FIXTURE_PAIRS.find((item) => item.id === initial.pairId) ?? (FIXTURE_PAIRS[0] as FixturePair);
  const [view, setView] = useState<View>(initial.view);
  const [pair, setPair] = useState<FixturePair>(initialPair);
  const [sync, setSync] = useState<Trace | null>(null);
  const [queued, setQueued] = useState<Trace | null>(null);
  const [selectedJob, setSelectedJob] = useState<number | null>(initial.job);
  const [tourStep, setTourStep] = useState<number | null>(initial.tour ? 0 : null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [cursor, setCursor] = useState(400);
  const timer = useRef<number | null>(null);
  const importedRef = useRef(false);

  useEffect(() => {
    if (!sync) return;
    if (!isStudioHash(window.location.hash)) return;
    const params = new URLSearchParams();
    params.set('pair', pair.id);
    params.set('view', view);
    if (selectedJob !== null) params.set('job', String(selectedJob));
    if (tourStep !== null) params.set('tour', '1');
    window.history.replaceState(null, '', `#/studio?${params.toString()}`);
  }, [pair.id, selectedJob, sync, tourStep, view]);

  useEffect(() => {
    const onHashChange = () => {
      if (!isStudioHash(window.location.hash)) return;
      const next = parseStudioState();
      setView(next.view);
      setSelectedJob(next.job);
      setTourStep(next.tour ? 0 : null);
      if (next.pairId && next.pairId !== pair.id) {
        const fixture = FIXTURE_PAIRS.find((item) => item.id === next.pairId);
        if (fixture) {
          importedRef.current = false;
          setPair(fixture);
        }
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [pair.id]);

  useEffect(() => {
    if (importedRef.current) {
      importedRef.current = false;
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    loadPair(pair)
      .then((loaded) => {
        if (cancelled) return;
        setSync(loaded.sync);
        setQueued(loaded.queued);
        setCursor(loaded.sync.jobs.length);
        setSelectedJob((current) => {
          if (current !== null && loaded.sync.jobs.some((job) => job.job_id === current)) return current;
          const firstFailure = loaded.sync.jobs.find(
            (job) => job.status === 'late' || job.status === 'skipped' || job.status === 'error',
          );
          return firstFailure?.job_id ?? loaded.sync.jobs[0]?.job_id ?? null;
        });
        setLoading(false);
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        setError(readableError(reason));
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pair]);

  useEffect(() => {
    if (!playing || !sync) return;
    timer.current = window.setInterval(() => {
      setCursor((current) => {
        const next = Math.min(sync.jobs.length, current + 2 * speed);
        if (next >= sync.jobs.length) setPlaying(false);
        return next;
      });
    }, 80);
    return () => {
      if (timer.current !== null) window.clearInterval(timer.current);
    };
  }, [playing, speed, sync]);

  const a = useMemo(() => (sync ? computeMetrics(sync) : null), [sync]);
  const b = useMemo(() => (queued ? computeMetrics(queued) : null), [queued]);

  const selectJob = (job: number) => {
    setSelectedJob(job);
    setCursor((current) => Math.max(current, job + 1));
  };

  const goTour = (step: number) => {
    const next = TOUR_STEPS[step];
    if (!next) return;
    setTourStep(step);
    setView(next.view);
    if (next.job !== null) selectJob(next.job);
  };

  const replay = () => {
    setCursor(0);
    setPlaying(true);
  };

  const moveFailure = (direction: 1 | -1) => {
    if (!sync) return;
    const failures = failureJobs(sync);
    if (!failures.length) return;
    const current = selectedJob ?? failures[0]!;
    const index = failures.indexOf(current);
    const next = index === -1
      ? failures[0]!
      : failures[(index + direction + failures.length) % failures.length]!;
    selectJob(next);
  };

  const exportReport = () => {
    if (!sync || !queued) return;
    const markdown = buildMarkdownReport(
      pair,
      sync,
      queued,
      selectedJob !== null ? sync.jobs[selectedJob] : undefined,
      selectedJob !== null ? queued.jobs[selectedJob] : undefined,
    );
    downloadFile(`afterimage-${pair.id}-evidence.md`, markdown, 'text/markdown');
  };

  const onImported = (nextSync: Trace, nextQueued: Trace) => {
    const nextPair = importedPair(nextSync, nextQueued);
    importedRef.current = true;
    setPair(nextPair);
    setSync(nextSync);
    setQueued(nextQueued);
    setCursor(nextSync.jobs.length);
    setSelectedJob(160);
    setView('explorer');
  };

  const run = sync?.run;

  return (
    <div className="studio">
      <a className="skip-link" href="#studio-main">Skip to workspace</a>
      <aside className="studio-nav">
        <a href="#/" className="studio-nav__brand"><Logo compact /></a>
        <nav aria-label="Studio navigation">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={view === item.id ? 'is-active' : ''}
                onClick={() => setView(item.id)}
              >
                <Icon size={16} />
                <span>{item.label}</span>
              </button>
            );
          })}
          <a href="#/docs"><BookOpen size={16} /><span>Documentation</span></a>
        </nav>
        <div className="studio-nav__foot">
          <span className="eyebrow">Source</span>
          {run && <Provenance source={run.source} compact />}
          <span className="studio-nav__version">v1.0.0 · schema 1</span>
        </div>
      </aside>

      <div className="studio-shell">
        <header className="studio-topbar">
          <div className="studio-topbar__left">
            <span className="eyebrow">Experiment</span>
            <select
              aria-label="Select experiment"
              value={pair.id}
              onChange={(event) => {
                const next = FIXTURE_PAIRS.find((item) => item.id === event.target.value);
                if (next) {
                  importedRef.current = false;
                  setPair(next);
                }
              }}
            >
              {FIXTURE_PAIRS.map((item) => (
                <option key={item.id} value={item.id}>{item.id} — {item.label}</option>
              ))}
              {!FIXTURE_PAIRS.some((item) => item.id === pair.id) && <option value={pair.id}>{pair.id} — imported</option>}
            </select>
            {run && <Provenance source={run.source} />}
          </div>

          <div className="studio-topbar__right">
            <div className="replay" role="group" aria-label="Replay controls">
              <button
                type="button"
                className="icon-button"
                onClick={() => {
                  if (!playing && sync && cursor >= sync.jobs.length) setCursor(0);
                  setPlaying(!playing);
                }}
                aria-label={playing ? 'Pause replay' : 'Play replay'}
              >
                {playing ? <Pause size={15} /> : <Play size={15} />}
              </button>
              <button type="button" className="icon-button" onClick={replay} aria-label="Reset and replay">
                <RotateCcw size={15} />
              </button>
              {[1, 2, 4].map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`replay__speed ${speed === value ? 'is-active' : ''}`}
                  onClick={() => setSpeed(value)}
                >
                  {value}×
                </button>
              ))}
              <span className="mono replay__progress">{Math.round((cursor / (sync?.jobs.length ?? 1)) * 100)}%</span>
            </div>
            <button type="button" className="button button--quiet" onClick={() => setView('experiment')}>
              <Upload size={14} /> Import
            </button>
            <button type="button" className="button button--primary" onClick={exportReport}>
              <Download size={14} /> Export
            </button>
          </div>
        </header>

        <main className="studio-main" id="studio-main">
          {error && <div className="banner banner--error">{error}</div>}
          {loading && !sync && <div className="studio-loading">Loading experiment…</div>}

          {sync && queued && a && b && (
            <>
              {view === 'overview' && (
                <Overview
                  pair={pair}
                  sync={sync}
                  queued={queued}
                  selectedJob={selectedJob}
                  cursor={cursor}
                  onSelect={selectJob}
                  onExplore={() => setView('explorer')}
                />
              )}

              {view === 'experiment' && (
                <ExperimentLab
                  pair={pair}
                  config={sync.run.config}
                  onLoadPair={(next) => setPair(next)}
                  onImported={onImported}
                />
              )}

              {view === 'explorer' && (
                <div className="view view--explorer">
                  <ViewHead
                    eyebrow={`Trace Explorer / ${pair.id}`}
                    title="Every gap has a record."
                    body="Click a segment, scrub the timeline, and inspect the paired job. The drawing and the table are two views of one trace."
                  />
                  <StrokePair
                    sync={sync}
                    queued={queued}
                    selectedJob={selectedJob}
                    onSelect={selectJob}
                    cursor={cursor}
                  />
                  <Timeline sync={sync} queued={queued} selectedJob={selectedJob} onSelect={selectJob} />
                  <div className="explorer-grid">
                    <JobInspector sync={sync} queued={queued} selectedJob={selectedJob} onSelect={selectJob} />
                    <div className="explorer-grid__main">
                      <div className="failure-nav">
                        <button type="button" className="button button--quiet" onClick={() => moveFailure(-1)}>Previous failure</button>
                        <button type="button" className="button button--quiet" onClick={() => moveFailure(1)}>Next failure</button>
                        <span className="mono">{failureJobs(sync).length} failure/skip records</span>
                      </div>
                      <div className="explorer-facts">
                        <div><span className="eyebrow">Sync worst slack</span><strong className="text-bad">{formatNs(a.worstSlack)}</strong></div>
                        <div><span className="eyebrow">Queued preview drops</span><strong className="text-warn">{b.previewDrops}</strong></div>
                        <div><span className="eyebrow">Queue ceiling</span><strong>{b.maxQueueDepth}</strong></div>
                        <div><span className="eyebrow">Experiment</span><strong>{a.experimentStatus}</strong></div>
                      </div>
                    </div>
                  </div>
                  <EventTable sync={sync} queued={queued} selectedJob={selectedJob} onSelect={selectJob} />
                </div>
              )}

              {view === 'comparison' && (
                <Comparison pair={pair} sync={sync} a={a} b={b} />
              )}

              {view === 'evidence' && (
                <EvidenceReport
                  pair={pair}
                  sync={sync}
                  queued={queued}
                  selectedJob={selectedJob}
                />
              )}
            </>
          )}
        </main>
      </div>
      {tourStep !== null && (
        <Tour step={tourStep} onStep={goTour} onClose={() => setTourStep(null)} />
      )}
    </div>
  );
}

function ViewHead({ eyebrow, title, body }: { eyebrow: string; title: string; body: string }) {
  return (
    <header className="view-head">
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      <p>{body}</p>
    </header>
  );
}

function Overview({
  pair,
  sync,
  queued,
  selectedJob,
  cursor,
  onSelect,
  onExplore,
}: {
  pair: FixturePair;
  sync: Trace;
  queued: Trace;
  selectedJob: number | null;
  cursor: number;
  onSelect: (job: number) => void;
  onExplore: () => void;
}) {
  const a = computeMetrics(sync);
  const b = computeMetrics(queued);
  const failure = sync.jobs.find((job) => job.status === 'late');
  const service = failure
    ? sync.services.find((record) => record.job_id === failure.job_id)
    : undefined;

  return (
    <div className="view view--overview">
      <header className="view-head view-head--overview">
        <div>
          <span className="eyebrow">Experiment 01 / {pair.id}</span>
          <h1>A stall becomes a gap.</h1>
          <p>{pair.description} {pair.scale}.</p>
        </div>
        <button type="button" className="button button--primary" onClick={onExplore}>
          Open trace <ArrowRight size={15} />
        </button>
      </header>

      <div className="metric-row">
        <Metric label="Scheduled jobs" value={a.scheduled} detail="absolute releases" />
        <Metric label="Sync late" value={a.late} detail={`${formatPercent(a.executedLatenessRate)} executed lateness`} tone="bad" />
        <Metric label="Sync skipped" value={a.skipped} detail="overrun policy" tone="warn" />
        <Metric label="Queued late" value={b.late} detail={`${b.previewDrops} previews dropped`} tone="good" />
        <Metric label="Queue ceiling" value={b.maxQueueDepth} detail={`capacity ${sync.run.config.queue_capacity}`} />
      </div>

      <StrokePair
        sync={sync}
        queued={queued}
        selectedJob={selectedJob}
        onSelect={onSelect}
        cursor={cursor}
      />

      <div className="overview-grid">
        <section className="callout panel">
          <span className="eyebrow">Selected incident</span>
          <h2>{failure ? `JOB ${String(failure.job_id).padStart(3, '0')}` : 'No deadline miss'}</h2>
          {failure ? (
            <>
              <p className="callout__lead">
                The synchronous worker finished <strong>{formatNs(failure.response_ns)}</strong> after release,
                with a deadline of <strong>{formatNs(sync.run.config.deadline_ns)}</strong>.
              </p>
              <dl className="callout__facts">
                <div><dt>Worst slack</dt><dd className="text-bad">{formatNs(failure.slack_ns)}</dd></div>
                <div><dt>Controlled stall</dt><dd>{service?.delay_start_ns ? formatNs(service.delay_end_ns - service.delay_start_ns) : 'not reached'}</dd></div>
                <div><dt>Queued outcome</dt><dd><StatusPill status={queued.jobs[failure.job_id]?.status ?? 'unknown'} /></dd></div>
                <div><dt>Preview</dt><dd>{queued.jobs[failure.job_id]?.queue_status ?? '—'}</dd></div>
              </dl>
              <button type="button" className="button button--ghost" onClick={() => { onSelect(failure.job_id); onExplore(); }}>
                Investigate this job <ArrowRight size={14} />
              </button>
            </>
          ) : (
            <p className="callout__lead">This pair produced no late job. The stroke is complete; the comparison still reports the queue trade-off.</p>
          )}
        </section>

        <section className="panel overview-notes">
          <span className="eyebrow">What the evidence says</span>
          <ol>
            <li>
              <span>01</span>
              <p>The synchronous worker missed {a.late} deadline and skipped {a.skipped} scheduled releases while the preview request was outstanding.</p>
            </li>
            <li>
              <span>02</span>
              <p>The queued worker kept every deadline in this run, at the cost of {b.previewDrops} dropped previews and a queue depth of {b.maxQueueDepth}.</p>
            </li>
            <li>
              <span>03</span>
              {sync.run.source === 'SYNTHETIC' ? (
                <p>Both results are from a synthetic portable simulation. QNX evidence requires the native path and a target run.</p>
              ) : (
                <p>Both results are native {sync.run.source} execution records on {sync.run.target}. QNX hardware timing is not claimed.</p>
              )}
            </li>
          </ol>
          <div className="overview-notes__foot">
            <Provenance source={sync.run.source} compact />
            <span className="mono">{sync.lineCount + queued.lineCount} records imported</span>
          </div>
        </section>
      </div>
    </div>
  );
}

function Comparison({
  pair,
  sync,
  a,
  b,
}: {
  pair: FixturePair;
  sync: Trace;
  a: ReturnType<typeof computeMetrics>;
  b: ReturnType<typeof computeMetrics>;
}) {
  const pct = (v: number | null) => formatPercent(v);
  const num = (v: number | null) => (v === null ? '—' : String(v));
  const ms = (v: number | null) => (v === null ? '—' : formatNs(v));
  const hasCapturedKernel = sync.run.source === 'QNX_QEMU' && sync.hash === kernelEvidence.syncSha256;
  const rows: Array<{ label: string; a: number | null; b: number | null; format: (v: number | null) => string }> = [
    { label: 'Late jobs', a: a.late, b: b.late, format: num },
    { label: 'Skipped releases', a: a.skipped, b: b.skipped, format: num },
    { label: 'Executed lateness', a: a.executedLatenessRate, b: b.executedLatenessRate, format: pct },
    { label: 'Scheduled affected', a: a.scheduledAffectedRate, b: b.scheduledAffectedRate, format: pct },
    { label: 'Preview drop rate', a: a.previewDropRate, b: b.previewDropRate, format: pct },
    { label: 'Median response', a: a.response.median, b: b.response.median, format: ms },
    { label: 'P95 response', a: a.response.p95, b: b.response.p95, format: ms },
    { label: 'P99 response', a: a.response.p99, b: b.response.p99, format: ms },
    { label: 'Worst slack', a: a.worstSlack, b: b.worstSlack, format: ms },
    { label: 'Preview drops', a: a.previewDrops, b: b.previewDrops, format: num },
    { label: 'Max queue depth', a: a.maxQueueDepth, b: b.maxQueueDepth, format: num },
    { label: 'Worst preview age', a: a.previewAge.max, b: b.previewAge.max, format: ms },
    { label: 'Timeouts', a: a.timeouts, b: b.timeouts, format: num },
  ];
  const maxResponse = Math.max(a.response.p95, b.response.p95, 1);
  const maxDrops = Math.max(a.previewDrops, b.previewDrops, 1);

  return (
    <div className="view view--comparison">
      <ViewHead
        eyebrow={`Comparison / ${pair.id}`}
        title="The trade-off, measured."
        body="Read this as a workload-specific result. The queued architecture is not declared a universal winner; it moved the cost from worker deadlines to preview freshness and drops."
      />

      <div className="comparison-grid">
        <section className="panel comparison-table">
          <header className="panel__head"><h2>Measured comparison</h2><span className="mono">same workload</span></header>
          <table>
            <thead><tr><th>Metric</th><th>Synchronous</th><th>Queued</th></tr></thead>
            <tbody>
              {rows.map((row) => {
                const isCountFailure = row.label === 'Late jobs' || row.label === 'Skipped releases' || row.label === 'Timeouts';
                const isRateFailure = row.label === 'Executed lateness' || row.label === 'Scheduled affected';
                const isDrop = row.label === 'Preview drops' || row.label === 'Preview drop rate';
                const isSlack = row.label === 'Worst slack';
                const negative = (value: number | null) => value !== null && value < 0;
                const positive = (value: number | null) => value !== null && value > 0;
                const toneA = isSlack ? (negative(row.a) ? 'text-bad' : '') : isDrop ? (positive(row.a) ? 'text-warn' : '') : isRateFailure ? (positive(row.a) ? 'text-bad' : '') : isCountFailure && positive(row.a) ? 'text-bad' : '';
                const toneB = isSlack ? (negative(row.b) ? 'text-bad' : '') : isDrop ? (positive(row.b) ? 'text-warn' : '') : isRateFailure ? (positive(row.b) ? 'text-bad' : positive(row.a) ? 'text-good' : '') : isCountFailure ? (positive(row.b) ? 'text-bad' : positive(row.a) ? 'text-good' : '') : '';
                return (
                  <tr key={row.label}>
                    <th>{row.label}</th>
                    <td className={`mono ${toneA}`}>{row.format(row.a)}</td>
                    <td className={`mono ${toneB}`}>{row.format(row.b)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <section className="panel comparison-bars">
          <header className="panel__head"><h2>Response and freshness</h2><span className="mono">p95 / drops</span></header>
          <div className="bar-group">
            <span className="eyebrow">P95 response</span>
            <div className="bar-row"><span>Sync</span><div className="bar"><i className="bar--bad" style={{ width: `${(a.response.p95 / maxResponse) * 100}%` }} /></div><b>{formatNs(a.response.p95)}</b></div>
            <div className="bar-row"><span>Queued</span><div className="bar"><i className="bar--ok" style={{ width: `${(b.response.p95 / maxResponse) * 100}%` }} /></div><b>{formatNs(b.response.p95)}</b></div>
          </div>
          <div className="bar-group">
            <span className="eyebrow">Preview drops</span>
            <div className="bar-row"><span>Sync</span><div className="bar"><i className="bar--bad" style={{ width: `${(a.previewDrops / maxDrops) * 100}%` }} /></div><b>{a.previewDrops}</b></div>
            <div className="bar-row"><span>Queued</span><div className="bar"><i className="bar--warn" style={{ width: `${(b.previewDrops / maxDrops) * 100}%` }} /></div><b>{b.previewDrops}</b></div>
          </div>
          <p className="comparison-bars__note">
            The queued worker response is bounded by work plus enqueue, not by the service stall. The trade-off is
            visible in the drops; the stalled request itself has a long preview age in both architectures.
          </p>
        </section>

        <section className="panel tradeoff-cards">
          <div className={`tradeoff-card ${a.late >= b.late ? 'tradeoff-card--good' : 'tradeoff-card--warn'}`}>
            <span className="eyebrow">Deadline effect</span>
            <strong>
              {a.late - b.late > 0
                ? `${a.late - b.late} fewer late job${a.late - b.late === 1 ? '' : 's'}`
                : a.late - b.late === 0
                  ? 'No deadline change'
                  : `${Math.abs(a.late - b.late)} more late job${Math.abs(a.late - b.late) === 1 ? '' : 's'}`}
            </strong>
            <p>{a.late === b.late ? 'Both runs produced the same deadline outcome in this workload.' : b.late < a.late ? 'In this workload, the worker no longer waited for the optional preview.' : 'The queued run did not protect the worker for this configuration.'}</p>
          </div>
          <div className="tradeoff-card tradeoff-card--warn">
            <span className="eyebrow">Preview cost</span>
            <strong>{b.previewDrops === 0 ? 'No previews dropped' : `${b.previewDrops} preview${b.previewDrops === 1 ? '' : 's'} dropped`}</strong>
            <p>{b.previewDrops === 0 ? `Queue capacity ${sync.run.config.queue_capacity} was not exhausted in this run.` : `Queue capacity ${sync.run.config.queue_capacity} was exhausted while the sender was blocked.`}</p>
          </div>
          <div className="tradeoff-card">
            <span className="eyebrow">What remains unknown</span>
            <strong>{hasCapturedKernel ? 'Kernel scheduling (captured)' : 'Kernel scheduling'}</strong>
            <p>
              {hasCapturedKernel
                ? `The captured trace holds ${kernelEvidence.counts.thread} thread and ${kernelEvidence.counts.comm} IPC events; ${kernelEvidence.correlation.paired} requests paired with a median residual of ${formatNs(kernelEvidence.correlation.residual_ns.median)}.`
                : sync.run.source === 'QNX_QEMU'
                  ? pair.id === 'qnxqemu02'
                    ? 'This QNX workload was captured as NDJSON only; no kernel trace is attached. Use qnxqemu01 for the kernel-state workload.'
                    : 'This QNX trace has no matching captured kernel state. Load the bundled qnxqemu01 capture or import the exact captured sync trace.'
                  : 'Synthetic records do not contain verified QNX thread states. Run the native path to capture them.'}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

