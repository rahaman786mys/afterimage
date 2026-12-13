import { useEffect } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';

export type TourView = 'overview' | 'experiment' | 'explorer' | 'comparison' | 'evidence';

export interface TourStep {
  view: TourView;
  job: number | null;
  eyebrow: string;
  title: string;
  body: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    view: 'overview',
    job: null,
    eyebrow: '01 / Normal operation',
    title: 'Every segment is a scheduled job.',
    body: 'The worker releases every 10 ms. The drawing is sampled into 400 equal segments; a healthy run draws a continuous stroke.',
  },
  {
    view: 'explorer',
    job: 160,
    eyebrow: '02 / The controlled stall',
    title: 'One request stalls for 80 ms.',
    body: 'The preview service is slow at request 160. The synchronous worker blocks, so its deadline passes and eight later releases never start.',
  },
  {
    view: 'explorer',
    job: 160,
    eyebrow: '03 / The evidence',
    title: 'A gap is a record, not a decoration.',
    body: 'Selecting the gap opens the paired job: 83.02 ms response, −75.02 ms slack, the IPC window and the service delay.',
  },
  {
    view: 'comparison',
    job: 160,
    eyebrow: '04 / The alternative',
    title: 'Decoupling moves the cost.',
    body: 'The queued run keeps every worker deadline, but drops four previews and reaches queue depth four. That is the measured trade-off.',
  },
  {
    view: 'experiment',
    job: 160,
    eyebrow: '05 / Reproduce',
    title: 'One command, one schema, one seed.',
    body: 'Change the workload or copy the exact native command. Import the resulting pair and the same evidence returns.',
  },
  {
    view: 'evidence',
    job: 160,
    eyebrow: '06 / Verify',
    title: 'Checks and provenance close the loop.',
    body: 'Deadline arithmetic, queue bounds, drop consistency and provenance are checked explicitly. Synthetic data is never promoted to QNX.',
  },
];

export function Tour({
  step,
  onStep,
  onClose,
}: {
  step: number;
  onStep: (step: number) => void;
  onClose: () => void;
}) {
  const current = TOUR_STEPS[step] ?? TOUR_STEPS[0]!;
  const last = step >= TOUR_STEPS.length - 1;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowRight' && !last) onStep(step + 1);
      if (event.key === 'ArrowLeft' && step > 0) onStep(step - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [last, onClose, onStep, step]);

  return (
    <aside className="tour" role="dialog" aria-label="AFTERIMAGE guided tour" aria-live="polite">
      <div className="tour__head">
        <span className="eyebrow">{current.eyebrow}</span>
        <button type="button" className="icon-button" onClick={onClose} aria-label="Close tour"><X size={15} /></button>
      </div>
      <h2>{current.title}</h2>
      <p>{current.body}</p>
      <div className="tour__progress" aria-hidden="true">
        {TOUR_STEPS.map((_, index) => <i key={index} className={index <= step ? 'is-active' : ''} />)}
      </div>
      <div className="tour__actions">
        <button type="button" className="button button--quiet" onClick={onClose}>Skip tour</button>
        <div>
          <button type="button" className="button button--quiet" disabled={step === 0} onClick={() => onStep(step - 1)}><ArrowLeft size={14} /> Back</button>
          {last ? (
            <button type="button" className="button button--primary" onClick={onClose}>Open full Studio</button>
          ) : (
            <button type="button" className="button button--primary" onClick={() => onStep(step + 1)}>Next <ArrowRight size={14} /></button>
          )}
        </div>
      </div>
    </aside>
  );
}
