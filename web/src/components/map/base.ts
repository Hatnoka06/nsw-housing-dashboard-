// Shared MapLibre setup. Only map pages and cards import this, so it loads on demand.
import { AttributionControl, Map as MapLibre, NavigationControl, setWorkerUrl, type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { TILE_ORIGIN } from '../../lib/constants';

setWorkerUrl(workerUrl);

/** A light, low contrast basemap from OpenFreeMap (free, no key). */
const BASEMAP_URL = `${TILE_ORIGIN}/styles/positron`;
const ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> · © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>';

const BLANK: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#e8eef6' } }],
};

export const NSW_BOUNDS: [[number, number], [number, number]] = [
  [140.9, -37.6],
  [153.7, -28.1],
];

async function loadStyle(): Promise<{ style: StyleSpecification; basemap: boolean }> {
  try {
    const response = await fetch(BASEMAP_URL, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return { style: (await response.json()) as StyleSpecification, basemap: true };
  } catch (e) {
    console.warn('Basemap unavailable', e);
    return { style: BLANK, basemap: false };
  }
}

export type Icon = 'ring' | 'hatch' | 'station' | 'hospital' | 'school' | 'home';

/** The basemap ships its own "hospital" and "school" images, so ours are prefixed. */
export const iconName = (icon: Icon): string => `nsw-${icon}`;

/** Small marker pictures drawn on a canvas, so the map needs no sprite or font files. */
function draw(icon: Icon): ImageData {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  c.lineWidth = 3;
  c.strokeStyle = '#ffffff';
  const circle = (r: number) => {
    c.beginPath();
    c.arc(16, 16, r, 0, Math.PI * 2);
  };
  if (icon === 'hatch') {
    // Value hotspot: a hatched survey ring (ink), read together with its legend entry.
    c.save();
    c.beginPath();
    c.arc(16, 16, 15, 0, Math.PI * 2);
    c.arc(16, 16, 9, 0, Math.PI * 2, true);
    c.clip('evenodd');
    c.strokeStyle = '#12211f';
    c.lineWidth = 1.5;
    for (let x = -32; x < 64; x += 4) {
      c.beginPath();
      c.moveTo(x, 32);
      c.lineTo(x + 32, 0);
      c.stroke();
    }
    c.restore();
    c.strokeStyle = '#12211f';
    c.lineWidth = 1.5;
    circle(15);
    c.stroke();
  } else if (icon === 'ring') {
    c.strokeStyle = '#12211f';
    c.setLineDash([5, 4]);
    circle(13);
    c.stroke();
  } else if (icon === 'station') {
    // Amenities are ink, told apart by shape (circle, square, triangle), never by hue (D21).
    c.fillStyle = '#12211f';
    circle(11);
    c.fill();
    c.stroke();
    c.fillStyle = '#ffffff';
    circle(4);
    c.fill();
  } else if (icon === 'hospital') {
    c.fillStyle = '#12211f';
    c.fillRect(5, 5, 22, 22);
    c.strokeRect(5, 5, 22, 22);
    c.fillStyle = '#ffffff';
    c.fillRect(14, 9, 4, 14);
    c.fillRect(9, 14, 14, 4);
  } else if (icon === 'school') {
    c.fillStyle = '#12211f';
    c.beginPath();
    c.moveTo(16, 4);
    c.lineTo(29, 27);
    c.lineTo(3, 27);
    c.closePath();
    c.fill();
    c.stroke();
  } else {
    // The suburb itself is the current suburb: the one loud mark.
    c.fillStyle = '#e8501a';
    circle(12);
    c.fill();
    c.stroke();
  }
  return c.getImageData(0, 0, size, size);
}

export interface BaseMap {
  map: MapLibre;
  basemap: boolean;
}

/** Creates a map and resolves once its style is ready for layers. */
export async function createMap(
  container: HTMLElement,
  options: { interactive?: boolean; center?: [number, number]; zoom?: number; compactAttribution?: boolean },
  cancelled: () => boolean,
): Promise<BaseMap | null> {
  const { style, basemap } = await loadStyle();
  // Let the page respond between loading the library and building the map.
  await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
  if (cancelled()) return null;
  // Throws where WebGL is unavailable; callers show the table instead.
  const map = new MapLibre({
    container,
    style,
    attributionControl: false,
    pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
    fadeDuration: 0,
    // The style comes from a fixed source, so skip checking it on the main thread.
    validateStyle: false,
    dragRotate: false,
    pitchWithRotate: false,
    interactive: options.interactive ?? true,
    ...(options.center ? { center: options.center, zoom: options.zoom ?? 11 } : { bounds: NSW_BOUNDS, fitBoundsOptions: { padding: 16 } }),
  });
  if (options.interactive !== false) map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(new AttributionControl({ compact: options.compactAttribution ?? false, customAttribution: basemap ? ATTRIBUTION : undefined }));
  await new Promise<void>((resolve) => map.once('load', () => resolve()));
  if (cancelled()) {
    map.remove();
    return null;
  }
  for (const icon of ['ring', 'hatch', 'station', 'hospital', 'school', 'home'] as const) {
    map.addImage(iconName(icon), draw(icon), { pixelRatio: 2 });
  }
  return { map, basemap };
}
