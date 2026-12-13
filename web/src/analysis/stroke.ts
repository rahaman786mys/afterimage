export interface Point {
  x: number;
  y: number;
}

export interface Segment {
  index: number;
  start: Point;
  end: Point;
  mid: Point;
  angle: number;
}

const CONTROL_POINTS: Point[] = [
  { x: 58, y: 392 },
  { x: 142, y: 334 },
  { x: 224, y: 364 },
  { x: 300, y: 268 },
  { x: 368, y: 302 },
  { x: 438, y: 204 },
  { x: 512, y: 236 },
  { x: 584, y: 146 },
  { x: 662, y: 184 },
  { x: 744, y: 92 },
  { x: 836, y: 138 },
  { x: 944, y: 62 },
];

function catmullRom(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x:
      0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * t +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y:
      0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * t +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

function densePolyline(): Point[] {
  const points: Point[] = [];
  for (let index = 0; index < CONTROL_POINTS.length - 1; index += 1) {
    const p0 = CONTROL_POINTS[Math.max(0, index - 1)] as Point;
    const p1 = CONTROL_POINTS[index] as Point;
    const p2 = CONTROL_POINTS[index + 1] as Point;
    const p3 = CONTROL_POINTS[Math.min(CONTROL_POINTS.length - 1, index + 2)] as Point;
    for (let step = 0; step < 96; step += 1) {
      points.push(catmullRom(p0, p1, p2, p3, step / 96));
    }
  }
  points.push(CONTROL_POINTS[CONTROL_POINTS.length - 1] as Point);
  return points;
}

/** Resample the original continuous stroke into `count` equal arc-length pieces. */
export function sampleStroke(count = 400): Segment[] {
  const dense = densePolyline();
  const lengths: number[] = [0];
  for (let i = 1; i < dense.length; i += 1) {
    const a = dense[i - 1] as Point;
    const b = dense[i] as Point;
    lengths.push((lengths[i - 1] as number) + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const total = lengths[lengths.length - 1] as number;
  const points: Point[] = [];
  let cursor = 0;
  for (let i = 0; i <= count; i += 1) {
    const target = (total * i) / count;
    while (cursor < lengths.length - 2 && (lengths[cursor + 1] as number) < target) cursor += 1;
    const a = dense[cursor] as Point;
    const b = dense[cursor + 1] as Point;
    const l0 = lengths[cursor] as number;
    const l1 = lengths[cursor + 1] as number;
    const t = l1 === l0 ? 0 : (target - l0) / (l1 - l0);
    points.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  }

  const segments: Segment[] = [];
  for (let i = 0; i < count; i += 1) {
    const start = points[i] as Point;
    const end = points[i + 1] as Point;
    const angle = Math.atan2(end.y - start.y, end.x - start.x);
    segments.push({
      index: i,
      start,
      end,
      mid: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 },
      angle,
    });
  }
  return segments;
}

export function segmentPath(segment: Segment): string {
  return `M${segment.start.x.toFixed(2)} ${segment.start.y.toFixed(2)} L${segment.end.x.toFixed(2)} ${segment.end.y.toFixed(2)}`;
}
