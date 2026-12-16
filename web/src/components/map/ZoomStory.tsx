// MAP ZOOM STORY (Addendum 2 §4), after the Atlas on Insights: scroll drives a pan and zoom from
// NSW to the current suburb, one ink annotation per step. The map is still (not draggable), so
// page scroll keeps working on touch. "Skip to the charts" sits above it. Reduced motion: jumps.
import type { GeoJSONSource, Map as MapLibre } from 'maplibre-gl';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStepLine } from '../../hooks/useStepLine';
import { useMotionOK } from '../../lib/motion';
import { zoomSteps } from '../../lib/zoomStory';
import type { Meta, Suburb } from '../../types/data';
import { createMap } from './base';

const token = (name: string, fallback: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

export default function ZoomStory({ all, lit, meta, current }: { all: readonly Suburb[]; lit: ReadonlySet<string>; meta: Meta; current: Suburb | null }) {
  const steps = useMemo(() => zoomSteps(all, lit, meta, current), [all, lit, meta, current]);
  const [map, setMap] = useState<MapLibre | null>(null);
  const [failed, setFailed] = useState(false);
  const holder = useRef<HTMLDivElement>(null);
  const refs = useRef<(HTMLElement | null)[]>([]);
  const active = useStepLine(() => refs.current.slice(0, steps.length), steps);
  const motion = useMotionOK();

  // Build the map only when the chapter comes near, so Insights does not pay for MapLibre up front.
  const [near, setNear] = useState(false);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => e?.isIntersecting && setNear(true), { rootMargin: '600px 0px' });
    if (holder.current) io.observe(holder.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!near) return;
    let cancelled = false;
    let made: MapLibre | null = null;
    createMap(holder.current!, { interactive: false, compactAttribution: true }, () => cancelled).then(
      (base) => {
        if (!base) return;
        made = base.map;
        base.map.addSource('story', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        base.map.addLayer({
          id: 'story-dots',
          type: 'circle',
          source: 'story',
          paint: {
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 1.6, 10, 4, 13, 7],
            'circle-color': ['case', ['get', 'lit'], token('--ink-data', '#1f5e66'), 'rgba(0,0,0,0)'],
            'circle-stroke-color': token('--ink-data', '#1f5e66'),
            'circle-stroke-width': ['case', ['get', 'lit'], 0, 0.75],
            'circle-stroke-opacity': 0.45,
          },
        });
        base.map.addLayer({
          id: 'story-current',
          type: 'circle',
          source: 'story',
          filter: ['==', ['get', 'id'], ''],
          paint: { 'circle-radius': 9, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': token('--loud', '#e8501a'), 'circle-stroke-width': 3 },
        });
        setMap(base.map);
      },
      (e: unknown) => {
        console.warn(e);
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
      made?.remove();
      setMap(null);
    };
  }, [near]);

  useEffect(() => {
    if (!map) return;
    map.getSource<GeoJSONSource>('story')?.setData({
      type: 'FeatureCollection',
      features: all
        .filter((r) => r.lat !== null && r.lon !== null && r.centroid_rural !== true)
        .map((r) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [r.lon!, r.lat!] }, properties: { id: r.id, lit: lit.has(r.id) } })),
    });
    map.setFilter('story-current', ['==', ['get', 'id'], current?.id ?? '']);
  }, [map, all, lit, current]);

  useEffect(() => {
    const step = steps[Math.min(active, steps.length - 1)];
    if (!map || !step) return;
    map.fitBounds(step.bounds, { padding: 24, duration: motion ? 1200 : 0, maxZoom: 13 });
  }, [map, steps, active, motion]);

  const step = steps[Math.min(active, steps.length - 1)];
  return (
    <section className="chapter zoom-story" aria-labelledby="zoom-title">
      <div className="atlas-story-head">
        <p className="sheet-mark">The map, closer</p>
        <h2 id="zoom-title" className="chapter-h">
          From the whole state to one suburb
        </h2>
        <a href="#analysis" className="link tap mt-2 inline-block">
          Skip to the charts
        </a>
      </div>
      <div className="atlas-story-grid">
        <div className="atlas-sticky">
          <div className="relative">
            <div
              ref={holder}
              data-testid="zoom-map"
              data-step={step?.key}
              role="img"
              aria-label={step ? `${step.title}. ${step.note}` : 'Map of NSW'}
              className="zoom-map w-full overflow-hidden rounded-sm border border-line"
            />
            {step && !failed && (
              <p className="zoom-note" aria-hidden="true">
                {step.note}
              </p>
            )}
            {failed && <p className="absolute inset-0 grid place-items-center p-4 text-center text-sm">This browser cannot draw the map.</p>}
          </div>
        </div>
        <ol className="atlas-steps">
          {steps.map((s, i) => (
            <li
              key={s.key}
              data-i={i}
              ref={(n) => {
                refs.current[i] = n;
              }}
              className={`atlas-step ${active === i ? 'is-active' : ''}`}
            >
              <p className="mono-label">
                {i + 1} / {steps.length}
              </p>
              <h3 className="atlas-step-title">{s.title}</h3>
              <p className="mt-2">{s.note}</p>
            </li>
          ))}
          {!current && (
            <li className="atlas-step">
              <p className="mt-2 text-muted">Choose a suburb (search, the Finder or the Atlas) and the story zooms on to its council area and the suburb itself.</p>
            </li>
          )}
        </ol>
      </div>
    </section>
  );
}
