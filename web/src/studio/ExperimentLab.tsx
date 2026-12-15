import { useEffect, useMemo, useState } from 'react';
import { Activity, Copy, RotateCcw, Upload } from 'lucide-react';
import type { RunConfig, Trace } from '../analysis/types';
import { CopyButton } from '../components/ui';
import { computeMetrics, formatNs, formatPercent } from '../analysis/metrics';
import { downloadFile } from '../analysis/report';
import { simulatePair, traceToNdjson } from '../analysis/simulation';
import { StrokePair } from '../visualization/StrokePair';
import { FIXTURE_PAIRS, assertPair, loadTraceText, readableError, type FixturePair } from '../services/traces';

interface Props {
  pair: FixturePair;
  config: RunConfig;
  onLoadPair: (pair: FixturePair) => void;
  onImported: (sync: Trace, queued: Trace) => void;
}

interface FormState {
  periodUs: number;
  deadlineUs: number;
  jobs: number;
  stallJob: number;
  stallMs: number;
  timeoutMs: number;
  queueCapacity: number;
  workUs: number;
  serviceUs: number;
  handoffUs: number;
}

const PRESETS = [
  {
    id: 'control',
    name: 'No-delay control',
    detail: 'The same workload without a stall.',
    values: { stallMs: 0, stallJob: 160, queueCapacity: 4 },
    fixture: 'control01',
  },
  {
    id: 'stall',
    name: '80 ms service stall',
    detail: 'The signature incident at request 160.',
    values: { stallMs: 80, stallJob: 160, queueCapacity: 4 },
    fixture: 'demo01',
  },
  {
    id: 'timeout',
    name: 'IPC timeout path',
    detail: 'The stall exceeds the 250 ms MsgSend timeout.',
    values: { stallMs: 300, stallJob: 160, queueCapacity: 4 },
    fixture: 'timeout01',
  },
  {
    id: 'pressure',
    name: 'Queue pressure',
    detail: 'Capacity 2 under the same 80 ms stall.',
    values: { stallMs: 80, stallJob: 160, queueCapacity: 2 },
    fixture: 'pressure01',
  },
];

function fromConfig(config: RunConfig): FormState {
  return {
    periodUs: config.period_ns / 1000,
    deadlineUs: config.deadline_ns / 1000,
    jobs: config.jobs,
    stallJob: config.stall_job,
    stallMs: config.stall_ns / 1e6,
    timeoutMs: config.timeout_ns / 1e6,
    queueCapacity: config.queue_capacity,
    workUs: config.work_ns / 1000,
    serviceUs: config.service_ns / 1000,
    handoffUs: config.handoff_ns / 1000,
  };
}

function command(form: FormState, mode: 'sync' | 'queued', pairId: string, out: string): string {
  return [
    './afterimage-run',
    `  --mode ${mode}`,
    `  --pair-id ${pairId || 'lab01'}`,
    `  --period-us ${form.periodUs}`,
    `  --deadline-us ${form.deadlineUs}`,
    `  --jobs ${form.jobs}`,
    `  --stall-job ${form.stallJob}`,
    `  --stall-ms ${form.stallMs}`,
    `  --timeout-ms ${form.timeoutMs}`,
    `  --queue-capacity ${form.queueCapacity}`,
    `  --work-us ${form.workUs}`,
    `  --service-us ${form.serviceUs}`,
    `  --handoff-us ${form.handoffUs}`,
    `  --out ${out}`,
  ].join(' \\\n');
}

function validate(form: FormState): string | null {
  const integers: Array<[string, number, number]> = [
    ['Period', form.periodUs, 1],
    ['Deadline', form.deadlineUs, 1],
    ['Jobs', form.jobs, 1],
    ['Stall job', form.stallJob, 0],
    ['Stall', form.stallMs, 0],
    ['Timeout', form.timeoutMs, 1],
    ['Queue capacity', form.queueCapacity, 1],
    ['Work', form.workUs, 1],
    ['Service', form.serviceUs, 1],
    ['Handoff', form.handoffUs, 0],
  ];
  for (const [label, value, min] of integers) {
    if (!Number.isSafeInteger(value) || value < min) return `${label} must be an integer ≥ ${min}.`;
  }
  if (form.deadlineUs > form.periodUs) return 'Deadline must be no greater than the period.';
  if (form.jobs > 200000) return 'Jobs must be between 1 and 200,000.';
  if (form.stallMs > 3_600_000) return 'Stall must be between 0 and 3,600,000 ms.';
  if (form.stallMs > 0 && form.stallJob >= form.jobs) return 'Stall job must be inside the scheduled range.';
  if (form.timeoutMs < form.deadlineUs / 1000) return 'Timeout must be at least the deadline.';
  if (form.queueCapacity > 1_000_000) return 'Queue capacity must be between 1 and 1,000,000.';
  if (form.workUs >= form.periodUs) return 'Work must be shorter than the period.';
  if (form.serviceUs >= form.periodUs) return 'Service must be shorter than the period.';
  if (form.handoffUs >= form.periodUs) return 'Handoff must be shorter than the period.';
  return null;
}

export function ExperimentLab({ pair, config, onLoadPair, onImported }: Props) {
  const [form, setForm] = useState<FormState>(() => fromConfig(config));
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [syncFile, setSyncFile] = useState<File | null>(null);
  const [queuedFile, setQueuedFile] = useState<File | null>(null);
  const [simulation, setSimulation] = useState<ReturnType<typeof simulatePair> | null>(null);
  const [simSelected, setSimSelected] = useState<number | null>(null);

  useEffect(() => {
    setForm(fromConfig(config));
  }, [config]);

  const validation = validate(form);
  const simulationMetrics = useMemo(() => (simulation ? { sync: computeMetrics(simulation.sync), queued: computeMetrics(simulation.queued) } : null), [simulation]);
  const syncCommand = useMemo(() => command(form, 'sync', 'lab01', 'sync.ndjson'), [form]);
  const queuedCommand = useMemo(() => command(form, 'queued', 'lab01', 'queued.ndjson'), [form]);

  const applyPreset = (preset: (typeof PRESETS)[number]) => {
    setForm((current) => ({ ...current, ...preset.values }));
    setError(null);
    setMessage(`Preset loaded: ${preset.name}. Generate a command or load the matching synthetic fixture.`);
  };

  const runSimulation = () => {
    setError(null);
    setMessage(null);
    if (validation) {
      setError(validation);
      return;
    }
    if (form.jobs > 20000) {
      setError('The interactive browser lab is capped at 20,000 jobs for responsiveness. Use the generated command for larger native experiments.');
      return;
    }
    try {
      const result = simulatePair({
        ...form,
        pairId: 'lab01',
        seed: 1,
      });
      setSimulation(result);
      const syncFailure = result.sync.jobs.find((job) => job.status === 'late' || job.status === 'skipped');
      const queuedDrop = result.queued.jobs.find((job) => job.queue_status === 'dropped');
      setSimSelected(syncFailure?.job_id ?? queuedDrop?.job_id ?? result.sync.jobs[0]?.job_id ?? null);
      setMessage('Interactive simulation complete. All results are SYNTHETIC and use the same model as the portable engine.');
    } catch (reason) {
      setError(readableError(reason));
    }
  };

  const firstIncident = () => {
    if (!simulation) return;
    const syncFailure = simulation.sync.jobs.find((job) => job.status === 'late' || job.status === 'skipped');
    const queuedDrop = simulation.queued.jobs.find((job) => job.queue_status === 'dropped');
    setSimSelected(syncFailure?.job_id ?? queuedDrop?.job_id ?? simulation.sync.jobs[0]?.job_id ?? null);
  };

  const importFiles = async () => {
    setError(null);
    setMessage(null);
    if (!syncFile || !queuedFile) {
      setError('Select both NDJSON files: one synchronous run and one queued run.');
      return;
    }
    if (syncFile.size > 128 * 1024 * 1024 || queuedFile.size > 128 * 1024 * 1024) {
      setError('Each trace file must be under 128 MB. Use the CLI for larger captures.');
      return;
    }
    setBusy(true);
    try {
      const [syncText, queuedText] = await Promise.all([syncFile.text(), queuedFile.text()]);
      const [sync, queued] = await Promise.all([
        loadTraceText(syncText, syncFile.name),
        loadTraceText(queuedText, queuedFile.name),
      ]);
      assertPair(sync, queued);
      onImported(sync, queued);
      const warnings = [...sync.warnings, ...queued.warnings];
      setMessage(
        `Imported ${syncFile.name} and ${queuedFile.name}. Provenance preserved.${
          warnings.length ? ` Warnings: ${warnings.join(' ')}` : ''
        }`,
      );
    } catch (reason) {
      setError(readableError(reason));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="view view--experiment">
      <header className="view-head">
        <span className="eyebrow">Experiment Lab / {pair.id}</span>
        <h1>Change the condition, not the conclusion.</h1>
        <p>
          Configure an experiment, generate the exact native command, or import a captured pair. The browser cannot
          execute QNX directly; use the generated command on QNX/QEMU or import a captured `QNX_QEMU` pair. Synthetic
          and QNX provenance stay labelled.
        </p>
      </header>

      <div className="lab-grid">
        <section className="panel lab-form">
          <header className="panel__head"><h2>Configuration</h2><span className="mono">afterimage-run</span></header>

          <div className="form-grid">
            <label><span>Period (us)</span><input type="number" min="1" value={form.periodUs} onChange={(e) => setForm({ ...form, periodUs: Number(e.target.value) })} /></label>
            <label><span>Deadline (us)</span><input type="number" min="1" value={form.deadlineUs} onChange={(e) => setForm({ ...form, deadlineUs: Number(e.target.value) })} /></label>
            <label><span>Scheduled jobs</span><input type="number" min="1" value={form.jobs} onChange={(e) => setForm({ ...form, jobs: Number(e.target.value) })} /></label>
            <label><span>Stall trigger job</span><input type="number" min="0" value={form.stallJob} onChange={(e) => setForm({ ...form, stallJob: Number(e.target.value) })} /></label>
            <label><span>Stall duration (ms)</span><input type="number" min="0" value={form.stallMs} onChange={(e) => setForm({ ...form, stallMs: Number(e.target.value) })} /></label>
            <label><span>IPC timeout (ms)</span><input type="number" min="1" value={form.timeoutMs} onChange={(e) => setForm({ ...form, timeoutMs: Number(e.target.value) })} /></label>
            <label><span>Queue capacity</span><input type="number" min="1" value={form.queueCapacity} onChange={(e) => setForm({ ...form, queueCapacity: Number(e.target.value) })} /></label>
            <label><span>Worker work (us)</span><input type="number" min="1" value={form.workUs} onChange={(e) => setForm({ ...form, workUs: Number(e.target.value) })} /></label>
            <label><span>Service work (us)</span><input type="number" min="1" value={form.serviceUs} onChange={(e) => setForm({ ...form, serviceUs: Number(e.target.value) })} /></label>
            <label><span>Handoff cost (us)</span><input type="number" min="0" value={form.handoffUs} onChange={(e) => setForm({ ...form, handoffUs: Number(e.target.value) })} /></label>
          </div>

          {validation && <p className="form-error">{validation}</p>}

          <div className="lab-form__actions">
            <button
              type="button"
              className="button button--primary"
              disabled={Boolean(validation)}
              onClick={async () => {
                setError(null);
                await navigator.clipboard.writeText(`${syncCommand}\n\n${queuedCommand}`);
                setMessage('Both commands copied. Run them on this host or on QNX 8.0.');
              }}
            >
              <Copy size={14} /> Copy both commands
            </button>
          </div>
          {message && <p className="form-message">{message}</p>}
          {error && <p className="form-error">{error}</p>}
        </section>

        <section className="panel lab-commands">
          <header className="panel__head"><h2>Commands</h2><span className="mono">copy exactly</span></header>
          <div className="command-block">
            <div className="command-block__head"><span>sync</span><CopyButton text={syncCommand} /></div>
            <pre><code>{syncCommand}</code></pre>
          </div>
          <div className="command-block">
            <div className="command-block__head"><span>queued</span><CopyButton text={queuedCommand} /></div>
            <pre><code>{queuedCommand}</code></pre>
          </div>
          <p className="lab-commands__note">
            {validation ? 'Fix the configuration before using these commands.' : 'Both commands use the same workload and seed. Import the resulting NDJSON pair in the panel below.'}
          </p>
        </section>
      </div>

      <section className="panel lab-simulation">
        <header className="panel__head">
          <div>
            <span className="eyebrow">Interactive Failure Lab</span>
            <h2>Change the condition. See the consequence.</h2>
          </div>
          <span className="provenance provenance--synthetic"><span className="provenance__dot" />SYNTHETIC MODEL</span>
        </header>
        <p className="lab-simulation__intro">
          This browser model follows the same deterministic semantics as the portable C engine and is verified against its fixtures.
          The cap is 20,000 jobs; use the generated command for larger native experiments.
        </p>
        <div className="lab-simulation__actions">
          <button type="button" className="button button--primary" onClick={runSimulation} disabled={Boolean(validation)}>
            <Activity size={14} /> Run simulation
          </button>
          <button type="button" className="button button--quiet" onClick={() => { setSimulation(null); setSimSelected(null); setForm(fromConfig(config)); }}>
            <RotateCcw size={14} /> Reset
          </button>
          {simulation && (
            <>
              <button type="button" className="button button--quiet" onClick={firstIncident}>Inspect first incident</button>
              <button type="button" className="button button--quiet" onClick={() => onImported(simulation.sync, simulation.queued)}>Open in Studio</button>
            </>
          )}
        </div>
        {validation && <p className="form-error">{validation}</p>}
        {simulation && simulationMetrics && (
          <div className="lab-simulation__result">
            <div className="lab-sim-banner">SYNTHETIC — INTERACTIVE SIMULATION · NOT QNX EVIDENCE</div>
            <StrokePair
              sync={simulation.sync}
              queued={simulation.queued}
              selectedJob={simSelected}
              onSelect={setSimSelected}
              compact
            />
            <div className="lab-sim-metrics">
              <div><span>Sync late</span><strong className="text-bad">{simulationMetrics.sync.late}</strong></div>
              <div><span>Sync skipped</span><strong>{simulationMetrics.sync.skipped}</strong></div>
              <div><span>Queued drops</span><strong className="text-warn">{simulationMetrics.queued.previewDrops}</strong></div>
              <div><span>Worst slack</span><strong className={simulationMetrics.sync.worstSlack < 0 ? 'text-bad' : ''}>{formatNs(simulationMetrics.sync.worstSlack)}</strong></div>
              <div><span>Sync median</span><strong>{formatNs(simulationMetrics.sync.response.median)}</strong></div>
              <div><span>Queued median</span><strong>{formatNs(simulationMetrics.queued.response.median)}</strong></div>
              <div><span>Sync lateness</span><strong>{formatPercent(simulationMetrics.sync.executedLatenessRate)}</strong></div>
              <div><span>Preview drop rate</span><strong>{formatPercent(simulationMetrics.queued.previewDropRate)}</strong></div>
            </div>
            <div className="lab-simulation__actions">
              <button type="button" className="button button--quiet" onClick={() => downloadFile('lab-sync.ndjson', traceToNdjson(simulation.sync), 'application/x-ndjson')}>Export sync</button>
              <button type="button" className="button button--quiet" onClick={() => downloadFile('lab-queued.ndjson', traceToNdjson(simulation.queued), 'application/x-ndjson')}>Export queued</button>
            </div>
          </div>
        )}
      </section>

      <section className="panel lab-presets">
        <header className="panel__head"><h2>Presets</h2><span className="mono">curated conditions</span></header>
        <div className="preset-grid">
          {PRESETS.map((preset) => (
            <article key={preset.id} className="preset">
              <span className="eyebrow">{preset.id}</span>
              <h3>{preset.name}</h3>
              <p>{preset.detail}</p>
              <div className="preset__actions">
                <button type="button" className="button button--quiet" onClick={() => applyPreset(preset)}>Use values</button>
                <button type="button" className="button button--ghost" onClick={() => {
                  const found = FIXTURE_PAIRS.find((candidate) => candidate.id === preset.fixture);
                  if (found) onLoadPair(found);
                  setMessage(`Loaded synthetic pair ${preset.fixture}. This is not a QNX run.`);
                }}>Load fixture</button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="panel lab-import">
        <header className="panel__head"><h2>Import a captured pair</h2><span className="mono">NDJSON · local only</span></header>
        <p>
          Import one synchronous and one queued trace with the same pair id. Provenance is preserved from the run
          headers; the Studio never upgrades synthetic data to QNX.
        </p>
        <div className="import-grid">
          <label className="file-drop">
            <Upload size={18} />
            <span>{syncFile?.name ?? 'Synchronous NDJSON'}</span>
            <input type="file" accept=".ndjson,.jsonl,.txt" onChange={(e) => setSyncFile(e.target.files?.[0] ?? null)} />
          </label>
          <label className="file-drop">
            <Upload size={18} />
            <span>{queuedFile?.name ?? 'Queued NDJSON'}</span>
            <input type="file" accept=".ndjson,.jsonl,.txt" onChange={(e) => setQueuedFile(e.target.files?.[0] ?? null)} />
          </label>
          <button type="button" className="button button--primary" onClick={importFiles} disabled={busy}>
            {busy ? 'Importing…' : 'Import pair'}
          </button>
        </div>
        <p className="lab-import__note">
          The parser rejects unknown schemas, duplicate jobs, out-of-range timestamps, and mismatched pairs. Each file is
          limited to 128 MB for browser responsiveness; the CLI can verify larger traces. No file is uploaded.
        </p>
      </section>
    </div>
  );
}



