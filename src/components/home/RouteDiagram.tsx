'use client';

import { useEffect, useRef, useState } from 'react';
import { ROUTE_COLORS } from '@/lib/routeColors';

/**
 * Hero illustration: four friends across Bengaluru, their routes drawn like
 * a transit map (horizontal, vertical and 45° segments only) and converging
 * on one meeting point. The point can be dragged, or moved with the arrow
 * keys, to show how moving it changes everyone's trip.
 *
 * Coordinates are in a 560×440 viewBox on a schematic, not to-scale, map.
 * Trip time is the octilinear route length times a per-person speed, so
 * slower roads (Whitefield, Electronic City) cost more minutes per unit.
 */

interface Point {
  x: number;
  y: number;
}

const WIDTH = 560;
const HEIGHT = 440;
const EDGE = 24;

const ROUTES = [
  {
    name: 'Asha',
    from: 'Yelahanka',
    origin: { x: 250, y: 40 },
    minutesPerUnit: 0.23,
    label: { left: '48%', top: '2%', align: 'left' as const },
  },
  {
    name: 'Rahul',
    from: 'Whitefield',
    origin: { x: 528, y: 190 },
    minutesPerUnit: 0.25,
    label: { right: '2%', top: '31%', align: 'right' as const },
  },
  {
    name: 'Meera',
    from: 'Electronic City',
    origin: { x: 430, y: 408 },
    minutesPerUnit: 0.235,
    // Above the dot, so a westward run along the bottom passes under the text
    label: { right: '26%', top: '81%', align: 'right' as const },
  },
  {
    name: 'Kabir',
    from: 'Kengeri',
    origin: { x: 40, y: 330 },
    minutesPerUnit: 0.165,
    label: { left: '4%', top: '63%', align: 'left' as const },
  },
];

/** Neighbourhoods on the same schematic, used to name wherever the point is dropped. */
const AREAS: Array<[string, number, number]> = [
  ['MG Road', 328, 232],
  ['Shivajinagar', 305, 198],
  ['Indiranagar', 388, 224],
  ['Koramangala', 352, 290],
  ['HSR Layout', 385, 338],
  ['BTM Layout', 322, 334],
  ['Jayanagar', 285, 318],
  ['Basavanagudi', 262, 278],
  ['Banashankari', 238, 352],
  ['Bannerghatta Road', 305, 392],
  ['Vijayanagar', 175, 258],
  ['Rajajinagar', 208, 205],
  ['Malleshwaram', 250, 172],
  ['Yeshwanthpur', 222, 132],
  ['Hebbal', 292, 112],
  ['Jakkur', 268, 76],
  ['Hennur', 362, 132],
  ['KR Puram', 452, 162],
  ['Marathahalli', 455, 240],
  ['Bellandur', 438, 298],
  ['Yelahanka', 250, 40],
  ['Whitefield', 528, 190],
  ['Electronic City', 430, 408],
  ['Kengeri', 40, 330],
];

/** Length of the shortest path using only straight and 45° segments. */
function octilinearLength(a: Point, b: Point) {
  const dx = Math.abs(a.x - b.x);
  const dy = Math.abs(a.y - b.y);
  return Math.abs(dx - dy) + Math.min(dx, dy) * Math.SQRT2;
}

/** Straight run along the longer axis, then a 45° run into the meeting point. */
function routePath(from: Point, to: Point) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const diagonal = Math.min(Math.abs(dx), Math.abs(dy));
  const bend =
    Math.abs(dx) > Math.abs(dy)
      ? { x: to.x - Math.sign(dx) * diagonal, y: from.y }
      : { x: from.x, y: to.y - Math.sign(dy) * diagonal };
  return `M${from.x} ${from.y} L${bend.x} ${bend.y} L${to.x} ${to.y}`;
}

const tripMinutes = (point: Point) =>
  ROUTES.map((r) => Math.round(octilinearLength(r.origin, point) * r.minutesPerUnit));

function nearestArea(point: Point) {
  let best = AREAS[0];
  let bestDistance = Infinity;
  for (const area of AREAS) {
    const d = Math.hypot(area[1] - point.x, area[2] - point.y);
    if (d < bestDistance) {
      best = area;
      bestDistance = d;
    }
  }
  return best[0];
}

/** The point where the longest trip is shortest, found once by grid search. */
const FAIREST: Point = (() => {
  let best = { x: WIDTH / 2, y: HEIGHT / 2 };
  let bestLongest = Infinity;
  for (let x = EDGE; x <= WIDTH - EDGE; x += 2) {
    for (let y = EDGE; y <= HEIGHT - EDGE; y += 2) {
      const longest = Math.max(
        ...ROUTES.map((r) => octilinearLength(r.origin, { x, y }) * r.minutesPerUnit)
      );
      if (longest < bestLongest) {
        bestLongest = longest;
        best = { x, y };
      }
    }
  }
  return best;
})();

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const clampPoint = (p: Point): Point => ({
  x: clamp(p.x, EDGE, WIDTH - EDGE),
  y: clamp(p.y, EDGE, HEIGHT - EDGE),
});

const pct = (value: number, total: number) => `${(value / total) * 100}%`;

type Placement = 'right' | 'left' | 'above' | 'below';
const PLACEMENTS: Placement[] = ['right', 'left', 'above', 'below'];
/** Distance from the meeting point's centre to its label, in viewBox units */
const LABEL_GAP = 34;

const describe = (point: Point) => {
  const minutes = tripMinutes(point);
  return `Meeting near ${nearestArea(point)}. Longest trip ${Math.max(...minutes)} minutes.`;
};

export function RouteDiagram() {
  const svgRef = useRef<SVGSVGElement>(null);
  const handleRef = useRef<SVGGElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const stationLabelRef = useRef<HTMLDivElement>(null);
  const personLabelRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [point, setPoint] = useState<Point>(FAIREST);
  // Routes always arrive on a diagonal, so the space level with the point is usually clear
  const [placement, setPlacement] = useState<Placement>('right');
  const [dragging, setDragging] = useState(false);
  // Read by pointer handlers, which can run before a re-render picks up `dragging`
  const draggingRef = useRef(false);
  const pointRef = useRef<Point>(FAIREST);
  const [announcement, setAnnouncement] = useState('');

  const minutes = tripMinutes(point);
  const longest = Math.max(...minutes);
  const area = nearestArea(point);
  const atFairest = point.x === FAIREST.x && point.y === FAIREST.y;

  /** Pointer position in viewBox units. */
  const toViewBox = (clientX: number, clientY: number): Point | null => {
    const matrix = svgRef.current?.getScreenCTM();
    if (!matrix) return null;
    const p = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
    return clampPoint({ x: Math.round(p.x), y: Math.round(p.y) });
  };

  /**
   * Side of the meeting point to put its label on: the first of right, left,
   * above and below that stays inside the diagram and clear of everyone's
   * labels. Measured from the DOM because labels are proportionally much
   * larger on a phone than on a laptop.
   */
  const choosePlacement = (next: Point): Placement => {
    const frame = frameRef.current?.getBoundingClientRect();
    const label = stationLabelRef.current;
    if (!frame || !label) return 'right';

    const scale = frame.width / WIDTH;
    const cx = frame.left + next.x * scale;
    const cy = frame.top + next.y * scale;
    const w = label.offsetWidth;
    const h = label.offsetHeight;
    const gap = LABEL_GAP * scale;
    const boxes: Record<Placement, { l: number; t: number }> = {
      right: { l: cx + gap, t: cy - h / 2 },
      left: { l: cx - gap - w, t: cy - h / 2 },
      above: { l: cx - w / 2, t: cy - gap - h },
      below: { l: cx - w / 2, t: cy + gap },
    };
    const others = personLabelRefs.current.flatMap((el) => (el ? [el.getBoundingClientRect()] : []));

    const overlap = (a: { l: number; t: number }, b: DOMRect) =>
      Math.max(0, Math.min(a.l + w, b.right + 4) - Math.max(a.l, b.left - 4)) *
      Math.max(0, Math.min(a.t + h, b.bottom + 4) - Math.max(a.t, b.top - 4));
    const outside = (a: { l: number; t: number }) =>
      Math.max(0, frame.left - a.l) + Math.max(0, a.l + w - frame.right) +
      Math.max(0, frame.top - a.t) + Math.max(0, a.t + h - frame.bottom);

    let best: Placement = 'right';
    let bestScore = Infinity;
    for (const placement of PLACEMENTS) {
      const box = boxes[placement];
      const score = others.reduce((sum, r) => sum + overlap(box, r), 0) + outside(box) * h * 4;
      if (score < bestScore) {
        best = placement;
        bestScore = score;
      }
    }
    return best;
  };

  const moveTo = (next: Point, announce: boolean) => {
    pointRef.current = next;
    setPoint(next);
    setPlacement(choosePlacement(next));
    if (announce) setAnnouncement(describe(next));
  };

  // Mobile browsers don't reliably honour `touch-action` on SVG elements, so a
  // touch on the point would start scrolling the page and cancel the drag.
  // Cancelling the touch itself (which needs a non-passive native listener)
  // keeps the gesture ours; touches anywhere else still scroll as usual.
  useEffect(() => {
    const handle = handleRef.current;
    if (!handle) return;
    const stop = (e: TouchEvent) => e.preventDefault();
    handle.addEventListener('touchstart', stop, { passive: false });
    handle.addEventListener('touchmove', stop, { passive: false });
    return () => {
      handle.removeEventListener('touchstart', stop);
      handle.removeEventListener('touchmove', stop);
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<SVGGElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!draggingRef.current) return;
    const next = toViewBox(e.clientX, e.clientY);
    if (next) moveTo(next, false);
  };

  const endDrag = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setDragging(false);
    setAnnouncement(describe(pointRef.current));
  };

  const handleKeyDown = (e: React.KeyboardEvent<SVGGElement>) => {
    const step = e.shiftKey ? 32 : 8;
    const moves: Record<string, Point> = {
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
      ArrowUp: { x: 0, y: -step },
      ArrowDown: { x: 0, y: step },
    };
    if (e.key === 'Home') {
      e.preventDefault();
      moveTo(FAIREST, true);
    } else if (moves[e.key]) {
      e.preventDefault();
      const from = pointRef.current;
      moveTo(clampPoint({ x: from.x + moves[e.key].x, y: from.y + moves[e.key].y }), true);
    }
  };

  const placementStyles: Record<Placement, React.CSSProperties> = {
    right: { left: pct(point.x + LABEL_GAP, WIDTH), top: pct(point.y, HEIGHT), transform: 'translateY(-50%)' },
    left: {
      right: pct(WIDTH - point.x + LABEL_GAP, WIDTH),
      top: pct(point.y, HEIGHT),
      transform: 'translateY(-50%)',
      textAlign: 'right',
    },
    above: {
      left: pct(point.x, WIDTH),
      bottom: pct(HEIGHT - point.y + LABEL_GAP, HEIGHT),
      transform: 'translateX(-50%)',
      textAlign: 'center',
    },
    below: {
      left: pct(point.x, WIDTH),
      top: pct(point.y + LABEL_GAP, HEIGHT),
      transform: 'translateX(-50%)',
      textAlign: 'center',
    },
  };
  const stationLabelStyle = { ...placementStyles[placement], '--delay': '1.7s' } as React.CSSProperties;

  return (
    <figure className="relative">
      <div ref={frameRef} className="relative aspect-[560/440] w-full select-none [-webkit-touch-callout:none]">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="absolute inset-0 h-full w-full overflow-visible"
          role="group"
          aria-label="Map of four friends travelling across Bengaluru to one meeting point"
        >
          <defs>
            <pattern id="street-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M40 0H0V40" fill="none" stroke="var(--rule-soft)" strokeWidth="1" />
            </pattern>
            <radialGradient id="grid-fade">
              <stop offset="0.55" stopColor="#fff" />
              <stop offset="1" stopColor="#000" />
            </radialGradient>
            <mask id="grid-mask">
              <rect width={WIDTH} height={HEIGHT} fill="url(#grid-fade)" />
            </mask>
          </defs>

          <rect width={WIDTH} height={HEIGHT} fill="url(#street-grid)" mask="url(#grid-mask)" />

          {ROUTES.map((route, i) => (
            <path
              key={route.name}
              d={routePath(route.origin, point)}
              pathLength={1}
              fill="none"
              stroke={ROUTE_COLORS[i]}
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="route-line"
              style={{ '--delay': `${i * 0.15}s` } as React.CSSProperties}
            />
          ))}

          {ROUTES.map((route, i) => (
            <circle
              key={route.name}
              cx={route.origin.x}
              cy={route.origin.y}
              r="8"
              fill={ROUTE_COLORS[i]}
              stroke="var(--paper)"
              strokeWidth="3"
            />
          ))}

          {/* Where the fairest point is, once the meeting point has been moved off it */}
          {!atFairest && (
            <circle
              cx={FAIREST.x}
              cy={FAIREST.y}
              r="15"
              fill="none"
              stroke="var(--ink-soft)"
              strokeWidth="2"
              strokeDasharray="4 4"
              aria-hidden
            />
          )}

          <g
            role="button"
            aria-roledescription="draggable meeting point"
            aria-label={`Meeting point near ${area}`}
            aria-describedby="route-diagram-help"
            tabIndex={0}
            ref={handleRef}
            className={`station-handle ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
            style={{ touchAction: 'none' }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onLostPointerCapture={endDrag}
            onKeyDown={handleKeyDown}
          >
            {/* Larger invisible target so the point is easy to grab on a phone */}
            <circle cx={point.x} cy={point.y} r="44" fill="transparent" />
            <circle
              cx={point.x}
              cy={point.y}
              r="27"
              fill="none"
              stroke="var(--focus)"
              strokeWidth="3"
              className="station-focus"
            />
            <circle
              cx={point.x}
              cy={point.y}
              r={dragging ? 19 : 17}
              fill="var(--surface)"
              stroke="var(--ink)"
              strokeWidth="6"
              className="route-station"
              style={{ '--delay': '1.45s' } as React.CSSProperties}
            />
          </g>
        </svg>

        {ROUTES.map((route, i) => (
          <div
            key={route.name}
            ref={(el) => {
              personLabelRefs.current[i] = el;
            }}
            aria-hidden
            className="route-fade halo pointer-events-none absolute leading-tight"
            style={{
              left: route.label.left,
              right: route.label.right,
              top: route.label.top,
              textAlign: route.label.align,
              '--delay': `${0.9 + i * 0.15}s`,
            } as React.CSSProperties}
          >
            <p className="text-[0.8125rem] sm:text-[0.9375rem] font-bold">{route.name}</p>
            <p className="text-xs sm:text-sm text-ink-soft">
              {route.from},{' '}
              <span className={`tabular ${minutes[i] === longest ? 'font-bold text-ink' : ''}`}>
                {minutes[i]} min
              </span>
            </p>
          </div>
        ))}

        <div
          ref={stationLabelRef}
          aria-hidden
          className="route-fade halo pointer-events-none absolute leading-tight"
          style={stationLabelStyle}
        >
          <p className="whitespace-nowrap text-base sm:text-xl font-extrabold tracking-tight">{area}</p>
          <p className="whitespace-nowrap text-xs sm:text-sm text-ink-soft">
            Longest trip <span className="tabular">{longest}</span> min
          </p>
        </div>

        {/* In the diagram's empty corner, so showing it doesn't shift the page */}
        {!atFairest && (
          <button
            type="button"
            onClick={() => moveTo(FAIREST, true)}
            className="btn btn-quiet btn-sm absolute bottom-0 left-0 bg-paper"
          >
            {/* Phones only have room for a short label in this corner */}
            <span className="sm:hidden">Reset</span>
            <span className="hidden sm:inline">Back to the fairest point</span>
          </button>
        )}
      </div>

      <figcaption id="route-diagram-help" className="mt-3 text-[0.9375rem] text-ink-soft">
        Drag the meeting point, or use the arrow keys, to see how each trip changes.
      </figcaption>

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </figure>
  );
}
