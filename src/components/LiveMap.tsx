import {useEffect, useRef, useState} from 'react';
import L from 'leaflet';
import type {RiderCoords} from '../types';

// Realistic urban loop around Indiranagar, Bengaluru (100ft Rd -> CMH Rd -> 12th Main)
export const ROUTE_POINTS: [number, number][] = [
  [12.9716, 77.6412],
  [12.9742, 77.6412],
  [12.9768, 77.6411],
  [12.9786, 77.6406],
  [12.9792, 77.6382],
  [12.9791, 77.6352],
  [12.9785, 77.6326],
  [12.9756, 77.6326],
  [12.9728, 77.6327],
  [12.9712, 77.6334],
  [12.9708, 77.6368],
  [12.9716, 77.6412],
];

interface LiveMapProps {
  coords: RiderCoords;
  speed: number;
  wrongSide: boolean;
  weaving: boolean;
  hardBraking: boolean;
  helmetOn: boolean;
}

export function LiveMap({
  coords,
  speed,
  wrongSide,
  weaving,
  hardBraking,
  helmetOn,
}: LiveMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const polylineRef = useRef<L.Polyline | null>(null);
  const [tileErrors, setTileErrors] = useState(0);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [coords.lat, coords.lng],
      zoom: 16,
      zoomControl: true,
      attributionControl: true,
    });

    const tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    });

    tileLayer.on('tileerror', () => {
      setTileErrors((count) => count + 1);
    });

    tileLayer.addTo(map);

    const routeLine = L.polyline(ROUTE_POINTS, {
      color: '#10b981',
      weight: 4,
      opacity: 0.72,
      lineJoin: 'round',
    }).addTo(map);

    const icon = createRiderIcon('#10b981', 0, false);
    const marker = L.marker([coords.lat, coords.lng], {icon}).addTo(map);

    mapRef.current = map;
    polylineRef.current = routeLine;
    markerRef.current = marker;

    // Ensure proper layout after container mounts
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      polylineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update rider position, color, and heading smoothly
  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    const polyline = polylineRef.current;
    if (!map || !marker || !polyline) return;

    const speedCap = helmetOn ? 60 : 30;
    const accent = wrongSide
      ? '#ef4444'
      : hardBraking || weaving || speed > speedCap
        ? '#f59e0b'
        : '#10b981';

    polyline.setStyle({
      color: wrongSide ? '#ef4444' : helmetOn ? '#10b981' : '#f59e0b',
      dashArray: wrongSide ? '8 8' : undefined,
      opacity: wrongSide ? 0.92 : 0.72,
    });

    marker.setLatLng([coords.lat, coords.lng]);
    marker.setIcon(createRiderIcon(accent, coords.heading, wrongSide));

    // Gently pan to keep marker centered without fighting manual zoom
    if (!map.getBounds().pad(-0.25).contains([coords.lat, coords.lng])) {
      map.panTo([coords.lat, coords.lng], {animate: true, duration: 0.45});
    }
  }, [coords, speed, wrongSide, weaving, hardBraking, helmetOn]);

  const speedCap = helmetOn ? 60 : 30;

  return (
    <div className="relative rounded-2xl overflow-hidden border border-slate-800 bg-[#0f1722] h-[340px] sm:h-[400px] lg:h-[430px] w-full">
      <div ref={containerRef} className="w-full h-full z-0" />

      {/* Subtle backup SVG hint if tiles fail to load offline */}
      {tileErrors >= 6 && (
        <div className="pointer-events-none absolute top-3 right-3 z-[400] bg-[#0B1117]/90 border border-slate-700/80 rounded-lg px-2.5 py-1 text-[11px] text-slate-300">
          Offline road grid fallback active
        </div>
      )}

      {/* Wrong-Side instant visual overlay border */}
      {wrongSide && (
        <div className="pointer-events-none absolute inset-0 z-[410] border-4 border-red-500/90 rounded-2xl flex items-start justify-center pt-4">
          <div className="bg-red-600 text-white px-4 py-2 rounded-lg text-sm font-semibold shadow-lg">
            Wrong-side riding alert — slow down and rejoin left lane
          </div>
        </div>
      )}

      {/* Bottom map legend & live coordinate readout (clean dark scrim) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[400] bg-gradient-to-t from-[#0B1117]/95 via-[#0B1117]/65 to-transparent px-4 pb-3 pt-10 flex flex-wrap items-end justify-between gap-2">
        <div className="flex items-center gap-3 text-xs text-slate-300">
          <span className="font-medium text-slate-100">Indiranagar Loop</span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className="font-mono tabular-nums text-slate-300">
            {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
          </span>
        </div>

        <div className="flex items-baseline gap-1.5">
          <span
            className={`text-2xl font-mono font-semibold tabular-nums leading-none ${
              wrongSide || (!helmetOn && speed > speedCap)
                ? 'text-red-400'
                : speed > speedCap
                  ? 'text-amber-300'
                  : 'text-emerald-300'
            }`}
          >
            {Math.round(speed)}
          </span>
          <span className="text-xs text-slate-400 font-mono">
            / {speedCap} km/h
          </span>
        </div>
      </div>
    </div>
  );
}

function createRiderIcon(color: string, heading: number, wrongSide: boolean): L.DivIcon {
  const pulse = wrongSide
    ? `<span style="position:absolute;inset:-6px;border-radius:999px;background:${color};opacity:0.35;animation:ping 1.2s cubic-bezier(0,0,0.2,1) infinite;"></span>`
    : '';
  return L.divIcon({
    className: '',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `
      <div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
        ${pulse}
        <div style="width:26px;height:26px;border-radius:999px;background:#0b1117;border:2.5px solid ${color};display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,0.6);transform:rotate(${heading}deg);">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="${color}">
            <path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z"/>
          </svg>
        </div>
      </div>
    `,
  });
}
