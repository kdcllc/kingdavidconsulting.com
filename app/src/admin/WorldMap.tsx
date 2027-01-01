import { useEffect, useRef, useState } from 'react';
import type { MouseEvent, SVGProps } from 'react';
import { parseCityKey } from './analyticsContract';
import type { CountRow } from './analyticsContract';
import { COUNTRIES, MAP_HEIGHT, MAP_WIDTH, project } from './worldMap.data';

interface WorldMapProps {
  countries: CountRow[];
  cities: CountRow[];
  countryName: (code: string) => string;
  label: string;
}

/**
 * Country shading is logarithmic, so one busy country does not flatten the rest: a country with `v`
 * views gets step ceil(SHADES * ln(1 + v) / ln(1 + max)), 1 to SHADES. No views means the neutral fill.
 */
const SHADES = 5;
const shadeFor = (views: number, max: number): number => Math.max(1, Math.ceil((SHADES * Math.log1p(views)) / Math.log1p(max)));

/** Bubble area follows views (sqrt radius), kept between 3 and 18 viewBox units. */
const MIN_RADIUS = 3;
const MAX_RADIUS = 18;
const radiusFor = (views: number, max: number): number => Math.max(MIN_RADIUS, MAX_RADIUS * Math.sqrt(views / max));

const viewsText = (n: number): string => `${n.toLocaleString('en-US')} ${n === 1 ? 'view' : 'views'}`;

/** Middle of a path's bounding box; the generated paths hold only absolute "x,y" pairs. */
const pathCentre = (d: string): [number, number] => {
  const pairs = [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)];
  const middle = (values: number[]) => (Math.min(...values) + Math.max(...values)) / 2;
  return [middle(pairs.map((p) => Number(p[1]))), middle(pairs.map((p) => Number(p[2])))];
};

interface Tip {
  text: string;
  x: number;
  y: number;
}

const WorldMap = ({ countries, cities, countryName, label }: WorldMapProps) => {
  // Hover and focus are tracked apart, so ending one never drops the other's tooltip.
  const [hoverTip, setHoverTip] = useState<Tip | null>(null);
  const [focusTip, setFocusTip] = useState<Tip | null>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const tip = hoverTip ?? focusTip;

  useEffect(() => {
    if (tip === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setHoverTip(null);
      setFocusTip(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tip]);

  const byCountry = new Map(countries.filter((c) => c.views > 0).map((c) => [c.key, c.views]));
  const maxCountry = Math.max(1, ...byCountry.values());

  const bubbles = cities.flatMap((row) => {
    const geo = parseCityKey(row.key);
    if (!geo || geo.lat === null || geo.lon === null || row.views <= 0) return [];
    const [x, y] = project(geo.lat, geo.lon);
    const place = [geo.city, geo.region, countryName(geo.country)].filter(Boolean).join(', ');
    return [{ key: row.key, x, y, views: row.views, text: `${place} — ${viewsText(row.views)}` }];
  });
  const maxCity = Math.max(1, ...bubbles.map((b) => b.views));

  /**
   * Makes a shape focusable and shows its tooltip on hover or focus. With `followPointer` the hover
   * tooltip sits at the pointer, so it can be reached even where the shape's middle is off the shape.
   */
  const interactive = <E extends SVGElement>(text: string, at: () => [number, number], followPointer = false): SVGProps<E> => {
    const tipAt = ([x, y]: [number, number]): Tip => ({ text, x, y });
    const pointer = (e: MouseEvent<E>): [number, number] => {
      const box = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
      if (!followPointer || !box?.width || !box.height) return at();
      return [((e.clientX - box.left) / box.width) * MAP_WIDTH, ((e.clientY - box.top) / box.height) * MAP_HEIGHT];
    };
    return {
      tabIndex: 0,
      role: 'img',
      'aria-label': text,
      onMouseEnter: (e) => setHoverTip(tipAt(pointer(e))),
      // Moving onto the tooltip itself keeps it open (WCAG 1.4.13).
      onMouseLeave: (e) => {
        if (!(e.relatedTarget instanceof Node && tipRef.current?.contains(e.relatedTarget))) setHoverTip(null);
      },
      // The latest interaction wins: focus replaces a resting pointer's tooltip.
      onFocus: () => {
        setHoverTip(null);
        setFocusTip(tipAt(at()));
      },
      onBlur: () => setFocusTip(null),
    };
  };

  return (
    <figure className="admin-analytics__figure">
      <div className="admin-map">
        <svg className="admin-map__svg" viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} role="group" aria-label={label}>
          {COUNTRIES.map((country) => {
            const views = byCountry.get(country.id);
            if (views === undefined) return <path key={country.id} d={country.d} className="admin-map__country" aria-hidden="true" />;
            const text = `${countryName(country.id)} — ${viewsText(views)}`;
            return (
              <path
                key={country.id}
                d={country.d}
                className={`admin-map__country admin-map__shade-${shadeFor(views, maxCountry)}`}
                {...interactive<SVGPathElement>(text, () => pathCentre(country.d), true)}
              />
            );
          })}
          {bubbles.map((b) => (
            <circle
              key={b.key}
              cx={b.x}
              cy={b.y}
              r={radiusFor(b.views, maxCity)}
              className="admin-map__bubble"
              {...interactive<SVGCircleElement>(b.text, () => [b.x, b.y])}
            />
          ))}
        </svg>
        {tip ? (
          <div
            ref={tipRef}
            onMouseLeave={() => setHoverTip(null)}
            role="tooltip"
            className="admin-map__tooltip"
            style={{
              left: `${(tip.x / MAP_WIDTH) * 100}%`,
              top: `${(tip.y / MAP_HEIGHT) * 100}%`,
              // Shifting by the same share as `left` keeps the box inside the map at both edges.
              transform: `translate(-${(tip.x / MAP_WIDTH) * 100}%, calc(-100% - 8px))`,
            }}
          >
            {tip.text}
          </div>
        ) : null}
      </div>
      <figcaption className="admin-hint admin-legend">
        <span>
          <span className="admin-legend__swatch admin-map__shade-0" aria-hidden="true" /> No views
        </span>
        <span>
          Fewer
          <span className="admin-sr-only"> to </span>
          {Array.from({ length: SHADES }, (_, i) => (
            <span
              key={i}
              className={`admin-legend__swatch admin-map__shade-${i + 1}${i === SHADES - 1 ? ' admin-legend__swatch--last' : ''}`}
              aria-hidden="true"
            />
          ))}
          More views per country (log scale)
        </span>
        <span>
          <span className="admin-legend__swatch admin-legend__swatch--bubble" aria-hidden="true" /> City: bubble area grows with views
        </span>
      </figcaption>
    </figure>
  );
};

export default WorldMap;
