export function ArchitectureDiagram({ mode }: { mode: 'sync' | 'queued' }) {
  if (mode === 'sync') {
    return (
      <svg viewBox="0 0 520 190" className="arch-diagram" role="img" aria-label="Synchronous architecture: the worker calls the preview service and blocks until reply.">
        <defs>
          <marker id="arch-arrow-sync" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
            <path d="M0,0 L0,6 L7,3 Z" fill="var(--cyan)" />
          </marker>
          <marker id="arch-arrow-sync-2" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
            <path d="M0,0 L0,6 L7,3 Z" fill="var(--muted)" />
          </marker>
        </defs>
        <rect x="18" y="62" width="150" height="76" rx="4" className="arch-node" />
        <text x="93" y="91" textAnchor="middle" className="arch-title">periodic worker</text>
        <text x="93" y="110" textAnchor="middle" className="arch-sub">p30 · 10 ms</text>
        <text x="93" y="126" textAnchor="middle" className="arch-sub">deadline 8 ms</text>

        <rect x="352" y="62" width="150" height="76" rx="4" className="arch-node arch-node--service" />
        <text x="427" y="91" textAnchor="middle" className="arch-title">preview service</text>
        <text x="427" y="110" textAnchor="middle" className="arch-sub">controlled stall</text>
        <text x="427" y="126" textAnchor="middle" className="arch-sub">80 ms at request 160</text>

        <line x1="168" y1="85" x2="352" y2="85" stroke="var(--cyan)" strokeWidth="1.6" markerEnd="url(#arch-arrow-sync)" />
        <line x1="352" y1="116" x2="168" y2="116" stroke="var(--muted)" strokeWidth="1.3" strokeDasharray="4 4" markerEnd="url(#arch-arrow-sync-2)" />
        <text x="260" y="74" textAnchor="middle" className="arch-label arch-label--cyan">MsgSend · blocks in SEND / REPLY</text>
        <text x="260" y="139" textAnchor="middle" className="arch-label">MsgReply · worker resumes</text>
        <text x="260" y="170" textAnchor="middle" className="arch-caption">the worker cannot start the next release while blocked</text>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 520 190" className="arch-diagram" role="img" aria-label="Decoupled architecture: the worker performs a bounded handoff to a queue, and a sender thread performs the IPC.">
      <defs>
        <marker id="arch-arrow-queued" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
          <path d="M0,0 L0,6 L7,3 Z" fill="var(--cyan)" />
        </marker>
        <marker id="arch-arrow-queued-2" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
          <path d="M0,0 L0,6 L7,3 Z" fill="var(--amber)" />
        </marker>
      </defs>
      <rect x="12" y="62" width="130" height="76" rx="4" className="arch-node" />
      <text x="77" y="91" textAnchor="middle" className="arch-title">periodic worker</text>
      <text x="77" y="110" textAnchor="middle" className="arch-sub">p30 · 10 ms</text>
      <text x="77" y="126" textAnchor="middle" className="arch-sub">never waits on IPC</text>

      <rect x="188" y="68" width="92" height="64" rx="3" className="arch-node arch-node--queue" />
      <text x="234" y="91" textAnchor="middle" className="arch-title">queue</text>
      <text x="234" y="108" textAnchor="middle" className="arch-sub">bounded · cap 4</text>
      <text x="234" y="124" textAnchor="middle" className="arch-sub">drops measured</text>

      <rect x="316" y="62" width="76" height="76" rx="4" className="arch-node" />
      <text x="354" y="93" textAnchor="middle" className="arch-title">sender</text>
      <text x="354" y="112" textAnchor="middle" className="arch-sub">blocks here</text>

      <rect x="422" y="62" width="90" height="76" rx="4" className="arch-node arch-node--service" />
      <text x="467" y="91" textAnchor="middle" className="arch-title">service</text>
      <text x="467" y="110" textAnchor="middle" className="arch-sub">stall</text>
      <text x="467" y="126" textAnchor="middle" className="arch-sub">80 ms</text>

      <line x1="142" y1="92" x2="188" y2="92" stroke="var(--cyan)" strokeWidth="1.6" markerEnd="url(#arch-arrow-queued)" />
      <line x1="280" y1="92" x2="316" y2="92" stroke="var(--amber)" strokeWidth="1.4" markerEnd="url(#arch-arrow-queued-2)" />
      <line x1="392" y1="92" x2="422" y2="92" stroke="var(--cyan)" strokeWidth="1.6" markerEnd="url(#arch-arrow-queued)" />
      <text x="165" y="82" textAnchor="middle" className="arch-label">enqueue</text>
      <text x="298" y="82" textAnchor="middle" className="arch-label">dequeue</text>
      <text x="407" y="82" textAnchor="middle" className="arch-label">MsgSend</text>
      <text x="260" y="170" textAnchor="middle" className="arch-caption">the worker keeps its deadline; previews can drop or age</text>
    </svg>
  );
}
