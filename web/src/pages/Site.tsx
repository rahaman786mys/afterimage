import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Boxes, Braces, Clock3, Eye, FileCheck2, Github, Play, ShieldCheck, Terminal, TriangleAlert } from 'lucide-react';
import { computeMetrics, formatNs, formatPercent } from '../analysis/metrics';
import type { Trace } from '../analysis/types';
import { ArchitectureDiagram } from '../components/ArchitectureDiagram';
import { Logo, Metric, Provenance, SectionLabel } from '../components/ui';
import { loadDemoPair, REPO_URL, REPORT_URL } from '../services/traces';
import { StrokePair } from '../visualization/StrokePair';

export function Site() {
  const [sync, setSync] = useState<Trace | null>(null);
  const [queued, setQueued] = useState<Trace | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadDemoPair()
      .then((pair) => {
        if (cancelled) return;
        setSync(pair.sync);
        setQueued(pair.queued);
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : 'Could not load the bundled experiment.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const a = useMemo(() => (sync ? computeMetrics(sync) : null), [sync]);
  const b = useMemo(() => (queued ? computeMetrics(queued) : null), [queued]);

  return (
    <div className="site">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-nav">
        <div className="site-nav__inner">
          <a href="#/" className="site-nav__brand"><Logo /></a>
          <nav aria-label="Main navigation">
            <a href="#problem">Problem</a>
            <a href="#architecture">Architecture</a>
            <a href="#method">Method</a>
            <a href="#/docs">Docs</a>
            <a href="#/studio" className="site-nav__studio">Open Studio <ArrowRight size={14} /></a>
          </nav>
          <a className="site-nav__github" href={REPO_URL} target="_blank" rel="noreferrer" aria-label="GitHub repository">
            <Github size={17} />
          </a>
        </div>
      </header>

      <main id="main">
        <section className="hero">
          <div className="hero__grid">
            <div className="hero__copy">
              <div className="hero__meta">
                <span className="eyebrow">AFTERIMAGE / QNX 8.0</span>
                <span className="hero__meta-line" aria-hidden="true" />
                <Provenance source="SYNTHETIC" compact />
              </div>
              <h1>
                See the deadline
                <br />
                you <em>missed.</em>
              </h1>
              <p className="hero__lede">
                Explore how software architecture changes real-time behavior on QNX 8.0.
                One controlled service stall. Two synchronized executions. Every gap is a measured job.
              </p>
              <div className="hero__actions">
                <a className="button button--primary" href="#/studio">
                  <Play size={15} /> Explore a trace
                </a>
                <a className="button button--ghost" href="#/docs/qnx">
                  Run on QNX <ArrowRight size={15} />
                </a>
                <a className="button button--ghost" href="#/studio?tour=1">
                  Take the 60-second tour
                </a>
              </div>
              <a className="hero__demo" href="./afterimage-demo.mp4" target="_blank" rel="noreferrer">
                <Play size={11} /> Watch the 2:45 product demo
              </a>
              <p className="hero__note">
                The bundled demo is a <strong>synthetic portable-simulator</strong> trace. A separate QNX 8.0 QEMU pair is selectable in the Studio as <code>qnxqemu01</code>.
                The native QNX engine and build instructions are in the repository.
              </p>
            </div>

            <div className="hero__trace">
              {error && (
                <div className="banner banner--error">
                  <TriangleAlert size={16} /> {error}
                </div>
              )}
              {!sync || !queued ? (
                <div className="hero__loading" aria-label="Loading experiment">
                  <span /><span /><span />
                </div>
              ) : (
                <StrokePair
                  sync={sync}
                  queued={queued}
                  selectedJob={160}
                  onSelect={(job) => {
                    window.location.hash = `#/studio?job=${job}`;
                  }}
                  compact
                />
              )}
              {a && b && (
                <div className="hero__chips">
                  <span className="chip chip--bad">{a.late} missed deadline</span>
                  <span className="chip chip--warn">{a.skipped} skipped releases</span>
                  <span className="chip chip--good">{b.previewDrops} preview drops · {b.late} late</span>
                </div>
              )}
            </div>
          </div>

          <div className="hero__strip" aria-label="Experiment summary">
            <Metric label="Workload" value="400 jobs" detail="10 ms period · 8 ms deadline" />
            <Metric label="Controlled stall" value="80 ms" detail="triggered at request 160" />
            <Metric label="Synchronous" value={a ? `${a.late} late` : '—'} detail={a ? `${formatPercent(a.executedLatenessRate)} executed lateness` : ''} tone="bad" />
            <Metric label="Queued" value={b ? `${b.late} late` : '—'} detail={b ? `${b.previewDrops} preview drops · depth ${b.maxQueueDepth}` : ''} tone="warn" />
            <Metric label="Provenance" value="Synthetic" detail="portable simulator" />
          </div>
        </section>

        <section className="section section--problem" id="problem">
          <SectionLabel index="01">The problem</SectionLabel>
          <div className="section__intro">
            <h2>A missed deadline is rarely a missing line of code.</h2>
            <p>
              It is a shape in time: a worker blocked on an optional preview, a release that never started,
              a queue that absorbed the delay but discarded the result.
            </p>
          </div>
          <div className="problem-grid">
            <article className="problem-card">
              <Clock3 size={20} />
              <h3>The wait is invisible</h3>
              <p>
                <code>MsgSend</code> blocks in <code>SEND</code> or <code>REPLY</code>. When an optional service stalls,
                the worker looks idle in a log and late at the deadline.
              </p>
            </article>
            <article className="problem-card">
              <TriangleAlert size={20} />
              <h3>The timeline lies by omission</h3>
              <p>
                A skipped release is not a slow job. It is a scheduled job that never ran. Conflating the two hides the
                overrun policy and the real failure rate.
              </p>
            </article>
            <article className="problem-card">
              <Boxes size={20} />
              <h3>“Decouple it” is not free</h3>
              <p>
                A bounded queue can protect the worker, but it can also drop previews, increase preview age, and move
                the failure to a different requirement.
              </p>
            </article>
          </div>
        </section>

        <section className="section section--architecture" id="architecture">
          <SectionLabel index="02">The experiment</SectionLabel>
          <div className="section__intro section__intro--split">
            <h2>Two architectures. One controlled stall.</h2>
            <p>
              Same workload, deadline, stall trigger and seed. The only intended difference is where the worker waits —
              or whether it waits at all.
            </p>
          </div>
          <div className="arch-grid">
            <div className="arch-panel">
              <div className="arch-panel__head">
                <span className="badge badge--coral">A</span>
                <div>
                  <h3>Synchronous dependency</h3>
                  <p>Worker → MsgSend → preview service</p>
                </div>
              </div>
              <ArchitectureDiagram mode="sync" />
              <div className="arch-panel__result">
                <Metric label="Result" value={a ? `${a.late} late` : '—'} detail={a ? `${a.skipped} skipped · worst slack ${formatNs(a.worstSlack)}` : ''} tone="bad" />
              </div>
            </div>
            <div className="arch-panel">
              <div className="arch-panel__head">
                <span className="badge badge--cyan">B</span>
                <div>
                  <h3>Bounded decoupling</h3>
                  <p>Worker → queue → sender → MsgSend</p>
                </div>
              </div>
              <ArchitectureDiagram mode="queued" />
              <div className="arch-panel__result">
                <Metric label="Result" value={b ? `${b.late} late` : '—'} detail={b ? `${b.previewDrops} dropped · max depth ${b.maxQueueDepth}` : ''} tone="warn" />
              </div>
            </div>
          </div>
          <div className="tradeoff">
            <div>
              <span className="eyebrow">The trade-off is the product</span>
              <p>
                The queued run protects the worker deadline in this workload, but it drops previews and makes some
                previews older. AFTERIMAGE does not declare a universal winner; it makes the cost visible.
              </p>
            </div>
            <div className="tradeoff__stats">
              <div><span>Sync response p95</span><strong>{a ? formatNs(a.response.p95) : '—'}</strong></div>
              <div><span>Queued response p95</span><strong>{b ? formatNs(b.response.p95) : '—'}</strong></div>
              <div><span>Queued preview drops</span><strong>{b ? b.previewDrops : '—'}</strong></div>
            </div>
          </div>
        </section>

        <section className="section section--method" id="method">
          <SectionLabel index="03">The evidence</SectionLabel>
          <div className="section__intro">
            <h2>See the evidence, not a screenshot.</h2>
            <p>
              AFTERIMAGE keeps the chain from visual gap to job record to IPC observation to queue outcome.
              Every number in the interface is computed from the trace.
            </p>
          </div>
          <div className="feature-grid">
            <div className="feature feature--wide">
              <Eye size={20} />
              <h3>A drawing made of jobs</h3>
              <p>
                One continuous original stroke is sampled into 400 equal segments. A late job removes its segment and
                leaves a coral deadline marker; a skipped release gets a separate amber pattern. Missing telemetry is
                neutral — never re-labelled as failure.
              </p>
            </div>
            <div className="feature">
              <Braces size={20} />
              <h3>Clickable source</h3>
              <p>Select any gap to synchronize both experiments, the timeline, the inspector and the raw record.</p>
            </div>
            <div className="feature">
              <ShieldCheck size={20} />
              <h3>Provenance first</h3>
              <p>Synthetic and QNX data are different categories. The interface never upgrades one to the other.</p>
            </div>
            <div className="feature">
              <Terminal size={20} />
              <h3>Reproducible by command</h3>
              <p>One CLI, one schema, one seed. Import the resulting NDJSON and inspect the same evidence locally.</p>
            </div>
            <div className="feature">
              <FileCheck2 size={20} />
              <h3>Reports for review</h3>
              <p>JSON, protected CSV, print-ready evidence with methodology, trade-offs and limitations.</p>
            </div>
          </div>

          <div className="evidence-strip">
            <div className="evidence-strip__copy">
              <span className="eyebrow">What the bundled demo proves</span>
              <p>
                A controlled stall produces a visible synchronous miss and eight skipped releases. The decoupled worker
                keeps every deadline, but four previews are dropped. Those are measured facts from the bundled synthetic
                fixture — not a QNX performance claim.
              </p>
            </div>
            <div className="evidence-strip__numbers">
              <div><span>Sync late</span><strong className="text-bad">{a ? a.late : '—'}</strong></div>
              <div><span>Sync skipped</span><strong>{a ? a.skipped : '—'}</strong></div>
              <div><span>Queued drops</span><strong className="text-warn">{b ? b.previewDrops : '—'}</strong></div>
              <div><span>Queue depth</span><strong>{b ? b.maxQueueDepth : '—'}</strong></div>
            </div>
          </div>
        </section>

        <section className="section section--start" id="start">
          <div className="start-grid">
            <div>
              <SectionLabel index="04">Start locally</SectionLabel>
              <h2>Run the same experiment in your terminal.</h2>
              <p>
                The portable simulator produces deterministic NDJSON on Linux, macOS or Windows. The QNX path uses the
                same schema and command line, but runs the real <code>MsgSend</code> experiment on target.
              </p>
              <div className="start__actions">
                <a className="button button--primary" href="#/studio">Open Studio <ArrowRight size={15} /></a>
                <a className="button button--ghost" href="#/docs/codelab"><BookOpen size={15} /> Read the codelab</a>
              </div>
            </div>
            <div className="terminal-card">
              <div className="terminal-card__head"><span>terminal</span><span className="mono">afterimage / quickstart</span></div>
              <pre><code>{`git clone ${REPO_URL}
cd afterimage
cmake -S native -B native/build -G Ninja
cmake --build native/build

./native/build/afterimage-run \\
  --mode sync --pair-id demo01 \\
  --stall-ms 80 --out sync.ndjson

./native/build/afterimage-run \\
  --mode queued --pair-id demo01 \\
  --stall-ms 80 --out queued.ndjson`}</code></pre>
              <p className="terminal-card__note">On QNX: <code>qcc -Vgcc_ntox86_64</code> and run the same command on target.</p>
            </div>
          </div>
        </section>

        <section className="section section--docs">
          <SectionLabel index="05">Learn</SectionLabel>
          <div className="docs-grid">
            <a className="doc-card" href="#/docs/codelab">
              <BookOpen size={20} />
              <h3>Move a Blocking Preview Off a QNX Periodic Worker</h3>
              <p>A complete codelab: baseline, controlled delay, measurement, bounded decoupling, comparison.</p>
              <span>Open codelab <ArrowRight size={14} /></span>
            </a>
            <a className="doc-card" href="#/docs/qnx">
              <Terminal size={20} />
              <h3>QNX integration</h3>
              <p>Build with QNX SDP 8.0, run on target or QEMU, and import the resulting trace.</p>
              <span>Read the QNX notes <ArrowRight size={14} /></span>
            </a>
            <a className="doc-card" href="#/docs/method">
              <ShieldCheck size={20} />
              <h3>Method and limitations</h3>
              <p>What the trace measures, what it cannot prove, and how provenance is enforced.</p>
              <span>Read the method <ArrowRight size={14} /></span>
            </a>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="site-footer__inner">
          <div>
            <Logo />
            <p>Make invisible real-time failures visible.</p>
          </div>
          <div className="site-footer__links">
            <a href="#/studio">Studio</a>
            <a href="#/docs">Documentation</a>
            <a href="./afterimage-demo.mp4" target="_blank" rel="noreferrer">Demo video</a>
            <a href={REPORT_URL} target="_blank" rel="noreferrer">Engineering report</a>
            <a href={REPO_URL} target="_blank" rel="noreferrer">GitHub</a>
            <a href="https://qnx.devpost.com/" target="_blank" rel="noreferrer">QNX Hackathon</a>
          </div>
        </div>
        <div className="site-footer__legal">
          <span>Apache-2.0 · AFTERIMAGE 2026</span>
          <span>QNX is a trademark of BlackBerry Limited. This project is not affiliated with or endorsed by BlackBerry.</span>
        </div>
      </footer>
    </div>
  );
}
