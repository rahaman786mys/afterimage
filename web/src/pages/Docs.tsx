import { ArrowLeft, BookOpen, ExternalLink } from 'lucide-react';
import { Logo } from '../components/ui';
import { REPO_URL, REPORT_URL } from '../services/traces';

type DocSection = 'overview' | 'codelab' | 'qnx' | 'method';

const NAV: Array<{ id: DocSection; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'codelab', label: 'Codelab' },
  { id: 'qnx', label: 'QNX integration' },
  { id: 'method', label: 'Method & limits' },
];

export function Docs({ section }: { section: DocSection }) {
  return (
    <div className="docs-page">
      <header className="docs-topbar">
        <a href="#/" className="docs-topbar__brand"><Logo /></a>
        <a href="#/studio" className="button button--quiet"><ArrowLeft size={14} /> Studio</a>
      </header>
      <div className="docs-shell">
        <aside className="docs-nav">
          <span className="eyebrow">Documentation</span>
          <nav aria-label="Documentation sections">
            {NAV.map((item) => (
              <a key={item.id} href={`#/docs/${item.id}`} className={section === item.id ? 'is-active' : ''}>
                {item.label}
              </a>
            ))}
          </nav>
          <a className="docs-nav__repo" href={REPO_URL} target="_blank" rel="noreferrer">
            GitHub <ExternalLink size={13} />
          </a>
          <a className="docs-nav__repo" href={REPORT_URL} target="_blank" rel="noreferrer">
            Engineering report <ExternalLink size={13} />
          </a>
        </aside>

        <main className="docs-content">
          {section === 'overview' && <OverviewDoc />}
          {section === 'codelab' && <CodelabDoc />}
          {section === 'qnx' && <QnxDoc />}
          {section === 'method' && <MethodDoc />}
        </main>
      </div>
    </div>
  );
}

function OverviewDoc() {
  return (
    <article>
      <span className="eyebrow">AFTERIMAGE / docs</span>
      <h1>An observatory for real-time timing decisions.</h1>
      <p className="doc-lede">
        AFTERIMAGE runs a controlled paired experiment between a synchronous optional dependency and a bounded
        decoupled handoff. It records per-job timing and preview outcomes, then renders missed deadlines as missing
        strokes in a continuous drawing.
      </p>

      <h2>What is in the repository</h2>
      <ul>
        <li><code>native/</code> — C11 engine: portable deterministic simulator and the QNX 8.0 thread/IPC path.</li>
        <li><code>web/</code> — React + TypeScript Studio and website.</li>
        <li><code>schema/</code> — the versioned NDJSON contract.</li>
        <li><code>fixtures/synthetic/</code> — labelled example traces.</li>
        <li><code>docs/</code> — architecture, research, limitations, benchmark guide.</li>
      </ul>

      <h2>Run the Studio</h2>
      <pre><code>{`npm install
npm run dev
# open http://localhost:5173`}</code></pre>

      <h2>Run the native engine</h2>
      <pre><code>{`cmake -S native -B native/build -G Ninja
cmake --build native/build

./native/build/afterimage-run \\
  --mode sync --pair-id demo01 \\
  --stall-ms 80 --out sync.ndjson`}</code></pre>

      <p>
        The portable backend is a deterministic <strong>synthetic</strong> simulator. It is not QNX evidence. On QNX
        8.0, the same command line uses the native backend and records real <code>MsgSend</code> behaviour.
      </p>
    </article>
  );
}

function CodelabDoc() {
  return (
    <article>
      <span className="eyebrow">Codelab / 45–60 minutes</span>
      <h1>Move a blocking preview off a QNX periodic worker</h1>
      <p className="doc-lede">
        Build the baseline, introduce a controlled service stall, measure the deadline failure, then implement a
        bounded queue and compare the trade-off. The examples match this repository.
      </p>

      <div className="doc-callout">
        <BookOpen size={17} />
        <p>
          <strong>Learning objectives.</strong> Explain synchronous IPC blocking states, measure a deadline with
          monotonic time, implement absolute periodic releases, recognize an overrun policy, and evaluate a bounded
          decoupled handoff without hiding queue drops.
        </p>
      </div>

      <h2>1. Prerequisites</h2>
      <ul>
        <li>QNX SDP 8.0 and a target (hardware or QEMU) for the native run.</li>
        <li>Node.js 20+ for the Studio; CMake + a C11 compiler for the portable host build.</li>
        <li>No QNX SDK is required to run the labelled synthetic examples.</li>
      </ul>

      <h2>2. The baseline</h2>
      <p>
        The worker releases every 10 ms with an 8 ms relative deadline. It performs 2 ms of useful work, then calls the
        preview service with <code>MsgSend</code>. A normal reply takes 1 ms. The worst case before the stall is 3 ms,
        so the baseline should meet every deadline.
      </p>
      <pre><code>{`./afterimage-run --mode sync --pair-id baseline \\
  --period-us 10000 --deadline-us 8000 --jobs 400 \\
  --stall-ms 0 --out baseline.ndjson`}</code></pre>

      <h2>3. Introduce the controlled stall</h2>
      <p>
        Request 160 triggers an 80 ms delay inside the preview service. The worker is blocked in <code>SEND</code> or
        <code>REPLY</code> for the duration. Absolute releases continue; the worker cannot start them. AFTERIMAGE
        records the late job and the skipped releases separately.
      </p>
      <pre><code>{`./afterimage-run --mode sync --pair-id incident \\
  --stall-job 160 --stall-ms 80 --out sync.ndjson`}</code></pre>

      <h2>4. Read the evidence</h2>
      <p>
        Import <code>sync.ndjson</code> into Studio. Select job 160. The inspector shows response, slack, the IPC
        window, and the service delay record. The stroke omits that segment and marks the deadline.
      </p>

      <h2>5. Implement bounded decoupling</h2>
      <p>
        The queued worker performs the same work and pushes a request into a fixed-capacity SPSC ring. A sender thread
        pops and calls <code>MsgSend</code>. The worker never waits for the reply. Capacity is part of the experiment;
        a full queue drops the preview, which is recorded.
      </p>
      <pre><code>{`./afterimage-run --mode queued --pair-id incident \\
  --stall-job 160 --stall-ms 80 --queue-capacity 4 \\
  --out queued.ndjson`}</code></pre>

      <h2>6. Compare honestly</h2>
      <p>
        Run both traces in Studio. The queued run protects the worker deadline in this workload, but it drops
        previews. The right question is not “which architecture wins?” but “which requirement am I willing to move?”
      </p>

      <h2>Exercises</h2>
      <ol>
        <li>Set queue capacity to 2 and explain the change in drops.</li>
        <li>Set the stall to 300 ms with a 250 ms timeout and inspect the synchronous error path.</li>
        <li>Change the deadline to 5 ms and find the first workload where the queued worker still misses.</li>
        <li>Write a property that fails when a preview age exceeds a chosen bound.</li>
      </ol>

      <h2>Knowledge check</h2>
      <ul>
        <li>Why is a skipped release not the same as a late job?</li>
        <li>Why must the timeout cover both <code>SEND</code> and <code>REPLY</code>?</li>
        <li>What does the queue depth tell you that the worker response does not?</li>
      </ul>
    </article>
  );
}

function QnxDoc() {
  return (
    <article>
      <span className="eyebrow">QNX 8.0 integration</span>
      <h1>Build the native experiment on QNX.</h1>
      <p className="doc-lede">
        The native path uses documented QNX message passing and a kernel timeout covering both blocking states. It was
        cross-compiled with QNX SDP 8.0.6 and executed on QNX 8.0 x86_64 under QEMU. Raw QNX_QEMU evidence is in
        <code>evidence/qnx/</code>; QNX hardware is not claimed.
      </p>

      <h2>Evidence map</h2>
      <ul>
        <li><code>native/qnx/qnx_engine.c</code> — <code>ChannelCreate</code>, <code>ConnectAttach</code>, <code>MsgReceive</code>, <code>MsgReply</code>, <code>MsgSend</code>, <code>TimerTimeout</code>, <code>SchedGet</code>.</li>
        <li><code>native/src/spsc.c</code> — bounded SPSC queue with acquire/release ordering.</li>
        <li><code>native/src/portable.c</code> — labelled synthetic backend, same NDJSON contract.</li>
        <li><code>schema/afterimage-trace.schema.json</code> — versioned trace contract.</li>
      </ul>

      <h2>Build</h2>
      <pre><code>{`# on a QNX 8.0 host with the SDP environment sourced
qcc -Vgcc_ntox86_64 -D_QNX_SOURCE -std=c11 -O2 \\
  -I native/include \\
  native/src/main.c native/src/config.c native/src/portable.c \\
  native/src/telemetry.c native/src/spsc.c native/qnx/qnx_engine.c \\
  -o afterimage-run`}</code></pre>
      <p>
        The CMake project also builds the portable host binary. On QNX, the <code>QNX</code> CMake condition selects
        the native engine and links the QNX libc.
      </p>

      <h2>Run on target</h2>
      <pre><code>{`./afterimage-run --mode sync --backend qnx --target qemu --pair-id qnx01 \\
  --period-us 10000 --deadline-us 8000 --jobs 400 \\
  --stall-job 160 --stall-ms 80 --out sync.ndjson

./afterimage-run --mode queued --backend qnx --target qemu --pair-id qnx01 \\
  --stall-job 160 --stall-ms 80 --queue-capacity 4 --out queued.ndjson`}</code></pre>

      <h2>Timeout semantics</h2>
      <p>
        The engine calls <code>TimerTimeout(CLOCK_MONOTONIC, _NTO_TIMEOUT_SEND | _NTO_TIMEOUT_REPLY, NULL, &amp;timeout, NULL)</code>
        immediately before <code>MsgSend</code>. The QNX 8.0 C Library Reference documents that combination for
        <code>STATE_SEND</code> and <code>STATE_REPLY</code>; <code>NULL</code> notify means <code>SIGEV_UNBLOCK</code>
        and returns <code>ETIMEDOUT</code>. The channel is created with <code>ChannelCreate(0)</code>, so
        <code>_NTO_CHF_UNBLOCK</code> does not hand timeout ownership to the server.
      </p>

      <h2>Not claimed</h2>
      <ul>
        <li>QNX 8.0 was cross-compiled and executed under QEMU; hardware timing is not verified.</li>
        <li>No kernel scheduling state is invented for the portable trace.</li>
        <li>QEMU timing is not presented as hardware performance.</li>
      </ul>

      <p>
        <a className="inline-link" href="https://www.qnx.com/developers/docs/8.0/" target="_blank" rel="noreferrer">
          QNX 8.0 documentation <ExternalLink size={13} />
        </a>
      </p>
    </article>
  );
}

function MethodDoc() {
  return (
    <article>
      <span className="eyebrow">Method & limits</span>
      <h1>What the evidence can and cannot prove.</h1>
      <p className="doc-lede">
        AFTERIMAGE is an evidence viewer and a controlled experiment runner. It is not a schedulability proof,
        deterministic kernel replay, or a replacement for the QNX System Profiler.
      </p>

      <h2>Timing definitions</h2>
      <dl className="doc-defs">
        <div><dt>Response</dt><dd>finish − planned release</dd></div>
        <div><dt>Slack</dt><dd>planned release + deadline − finish</dd></div>
        <div><dt>Missed</dt><dd>slack &lt; 0; equality is on time</dd></div>
        <div><dt>Skipped</dt><dd>a release that arrived while the worker was still blocked or running; no catch-up</dd></div>
        <div><dt>Preview age</dt><dd>preview completion − planned release</dd></div>
        <div><dt>Failure rate</dt><dd>late / executed jobs; skipped and unknown excluded</dd></div>
        <div><dt>Percentiles</dt><dd>nearest rank: ceil(p × n), 1-based</dd></div>
      </dl>

      <h2>Provenance</h2>
      <p>
        The run header declares <code>SYNTHETIC</code>, <code>PORTABLE_HOST</code>, <code>QNX_QEMU</code> or
        <code>QNX_HARDWARE</code>. Every view shows it. The importer preserves the declared source and warns when a
        QNX source lacks a QNX version.
      </p>

      <h2>Deliberate limits</h2>
      <ul>
        <li>The portable backend is a deterministic model of the experiment, not the QNX kernel.</li>
        <li>The queued result is workload-specific; it is not a universal architecture recommendation.</li>
        <li>The native engine has been cross-compiled and executed under QNX 8.0 QEMU; hardware timing is not verified.</li>
        <li>No exact deterministic replay of the OS is attempted; only recorded traces and scenario reproduction.</li>
        <li>No cloud, account, or AI service is required. Analysis is local.</li>
      </ul>

      <h2>Security</h2>
      <p>
        Imports are size-limited, schema-validated, and rendered as text. CSV exports protect formula-leading cells.
        Nothing is uploaded.
      </p>
    </article>
  );
}

