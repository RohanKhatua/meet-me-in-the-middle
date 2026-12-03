import { ROUTE_COLORS } from '@/lib/routeColors';

/**
 * Hero illustration: four people's routes converging on one interchange,
 * drawn like a transit map (horizontal, vertical and 45° segments only).
 * Coordinates are in a 560×440 viewBox; labels are HTML so they stay readable
 * when the diagram scales down on phones.
 */

const STATION = { x: 300, y: 230 };

const ROUTES = [
  {
    name: 'Asha',
    from: 'Andheri West',
    minutes: 24,
    origin: { x: 40, y: 80 },
    d: 'M40 80 H150 L288.7 218.7',
    label: { left: '6%', top: '6%', align: 'left' as const },
  },
  {
    name: 'Rahul',
    from: 'Thane',
    minutes: 27,
    origin: { x: 528, y: 150 },
    d: 'M528 150 V190 L488 230 H316',
    label: { right: '4%', top: '21%', align: 'right' as const },
  },
  {
    name: 'Meera',
    from: 'Colaba',
    minutes: 25,
    origin: { x: 60, y: 400 },
    d: 'M60 400 H170 L300 270 V246',
    label: { left: '6%', top: '78%', align: 'left' as const },
  },
  {
    name: 'Kabir',
    from: 'Vashi',
    minutes: 26,
    origin: { x: 530, y: 360 },
    d: 'M530 360 H430 L311.3 241.3',
    label: { right: '4%', top: '85%', align: 'right' as const },
  },
];

const longest = Math.max(...ROUTES.map((r) => r.minutes));

export function RouteDiagram() {
  return (
    <figure className="relative">
      <div className="relative aspect-[560/440] w-full">
        <svg
          viewBox="0 0 560 440"
          className="absolute inset-0 h-full w-full overflow-visible"
          role="img"
          aria-label={`Four friends travelling from Andheri West, Thane, Colaba and Vashi meet at Dadar. The longest trip is ${longest} minutes.`}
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
              <rect width="560" height="440" fill="url(#grid-fade)" />
            </mask>
          </defs>

          <rect width="560" height="440" fill="url(#street-grid)" mask="url(#grid-mask)" />

          {ROUTES.map((route, i) => (
            <path
              key={route.name}
              d={route.d}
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

          <circle
            cx={STATION.x}
            cy={STATION.y}
            r="17"
            fill="var(--surface)"
            stroke="var(--ink)"
            strokeWidth="6"
            className="route-station"
            style={{ '--delay': '1.45s' } as React.CSSProperties}
          />
        </svg>

        {ROUTES.map((route, i) => (
          <div
            key={route.name}
            aria-hidden
            className="route-fade absolute leading-tight"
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
              {route.from}, <span className="tabular">{route.minutes}</span> min
            </p>
          </div>
        ))}

        <div
          aria-hidden
          className="route-fade absolute leading-tight"
          // Anchored by its bottom edge so it grows upwards, clear of the red line below.
          style={{ left: '57.5%', bottom: '51%', '--delay': '1.7s' } as React.CSSProperties}
        >
          <p className="text-base sm:text-xl font-extrabold tracking-tight">Dadar</p>
          <p className="text-xs sm:text-sm text-ink-soft">
            Longest trip <span className="tabular">{longest}</span> min
          </p>
        </div>
      </div>
    </figure>
  );
}
