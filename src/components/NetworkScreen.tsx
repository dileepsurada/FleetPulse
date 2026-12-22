import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Pause, Play } from 'lucide-react';
import { BUS_ROUTES, BUS_STOPS, getRoutesForStop, STOP_MAP, TIME_WINDOWS } from '../data/networkData';
import { ComparisonResult, ScenarioConfig, TimeWindowId } from '../types/transit';

interface NetworkScreenProps {
  scenario: ScenarioConfig;
  comparison: ComparisonResult;
  onToggleRouteDisabled: (routeId: string) => void;
}

function interpolatePolyline(coords: Array<[number, number]>, p: number): [number, number] {
  if (coords.length === 0) return [45.52, -122.67];
  if (coords.length === 1) return coords[0];
  const segLengths: number[] = [];
  let total = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const dy = coords[i + 1][0] - coords[i][0];
    const dx = coords[i + 1][1] - coords[i][1];
    const len = Math.sqrt(dx * dx + dy * dy);
    segLengths.push(len);
    total += len;
  }
  if (total === 0) return coords[0];
  const target = Math.max(0, Math.min(1, p)) * total;
  let accum = 0;
  for (let i = 0; i < segLengths.length; i++) {
    if (accum + segLengths[i] >= target || i === segLengths.length - 1) {
      const t = segLengths[i] > 0 ? (target - accum) / segLengths[i] : 0;
      return [
        coords[i][0] + (coords[i + 1][0] - coords[i][0]) * t,
        coords[i][1] + (coords[i + 1][1] - coords[i][1]) * t,
      ];
    }
    accum += segLengths[i];
  }
  return coords[coords.length - 1];
}

export const NetworkScreen: React.FC<NetworkScreenProps> = ({
  scenario,
  comparison,
  onToggleRouteDisabled,
}) => {
  const [selectedWindow, setSelectedWindow] = useState<TimeWindowId>('morning');
  const [selectedRouteId, setSelectedRouteId] = useState<string>('R1');
  const [planMode, setPlanMode] = useState<'baseline' | 'optimized'>('optimized');
  const [isPlaying, setIsPlaying] = useState(true);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const networkLayerRef = useRef<L.LayerGroup | null>(null);
  const busLayerRef = useRef<L.LayerGroup | null>(null);
  const busMarkersRef = useRef<Array<{ marker: L.Marker; coords: Array<[number, number]>; phase: number; speedFactor: number }>>([]);
  const simTimeRef = useRef<number>(0);

  const allocByRoute = useMemo(() => {
    const map = new Map<string, { base: (typeof comparison.baseline.allocations)[0]; opt: (typeof comparison.optimized.allocations)[0] }>();
    BUS_ROUTES.forEach((r) => {
      const base = comparison.baseline.allocations.find(
        (a) => a.routeId === r.id && a.timeWindow === selectedWindow
      )!;
      const opt = comparison.optimized.allocations.find(
        (a) => a.routeId === r.id && a.timeWindow === selectedWindow
      )!;
      map.set(r.id, { base, opt });
    });
    return map;
  }, [comparison, selectedWindow]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, { center: [45.5205, -122.662], zoom: 13 });
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
      maxZoom: 18,
    }).addTo(map);
    networkLayerRef.current = L.layerGroup().addTo(map);
    busLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    const timer = window.setTimeout(() => map.invalidateSize(), 120);
    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      networkLayerRef.current = null;
      busLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const netGroup = networkLayerRef.current;
    const busGroup = busLayerRef.current;
    if (!netGroup || !busGroup) return;
    netGroup.clearLayers();
    busGroup.clearLayers();
    busMarkersRef.current = [];

    BUS_ROUTES.forEach((route) => {
      const coords: Array<[number, number]> = route.stopIds
        .map((id) => STOP_MAP[id])
        .filter(Boolean)
        .map((s) => [s.lat, s.lng]);

      const entry = allocByRoute.get(route.id);
      const active = planMode === 'optimized' ? entry?.opt : entry?.base;
      const isDisabled = scenario.disabledRouteIds.includes(route.id);
      const isSelected = selectedRouteId === route.id;

      const strokeColor = isDisabled
        ? '#94A3B8'
        : active && active.riskLevel === 'Overcrowded'
          ? '#DC2626'
          : active && active.riskLevel === 'Elevated'
            ? '#D97706'
            : '#16A34A';

      const line = L.polyline(coords, {
        color: strokeColor,
        weight: isSelected ? 6 : 4,
        opacity: isSelected ? 0.95 : 0.65,
        dashArray: isDisabled ? '7 7' : undefined,
        lineCap: 'round',
        lineJoin: 'round',
      });
      line.on('click', () => setSelectedRouteId(route.id));
      line.bindTooltip(`${route.code}: ${route.name}${isDisabled ? ' (Closed)' : ` · ${active?.buses} buses`}`, { sticky: true });
      line.addTo(netGroup);

      if (!isDisabled && active && active.buses > 0) {
        for (let b = 0; b < active.buses; b++) {
          const phase = b / active.buses;
          const pingPong = phase * 2 <= 1 ? phase * 2 : 2 - phase * 2;
          const pos = interpolatePolyline(coords, pingPong);
          const icon = L.divIcon({
            className: '',
            html: `<div class="fp-bus-marker" style="background:${strokeColor}">${route.code}</div>`,
            iconSize: [24, 16],
            iconAnchor: [12, 8],
          });
          const marker = L.marker(pos, { icon, zIndexOffset: isSelected ? 400 : 100 });
          marker.bindTooltip(`${route.code} Bus #${b + 1} · ${active.loadFactorPct}% full`, { direction: 'top', offset: [0, -8] });
          marker.on('click', () => setSelectedRouteId(route.id));
          marker.addTo(busGroup);
          busMarkersRef.current.push({ marker, coords, phase, speedFactor: 55 / route.roundTripDurationMin });
        }
      }
    });

    BUS_STOPS.forEach((stop) => {
      const routesHere = getRoutesForStop(stop.id);
      const isShared = routesHere.length >= 2;
      if (isShared) {
        L.circleMarker([stop.lat, stop.lng], { radius: 8, color: '#0F172A', weight: 2, fillColor: '#FFFFFF', fillOpacity: 1 }).addTo(netGroup);
      }
      const marker = L.circleMarker([stop.lat, stop.lng], {
        radius: 4,
        color: '#0F172A',
        weight: 1.5,
        fillColor: isShared ? '#1D4ED8' : '#FFFFFF',
        fillOpacity: 1,
      });
      marker.bindPopup(
        `<div style="min-width:150px;">
          <div style="font-weight:600;color:#0F172A;font-size:13px;">${stop.name}</div>
          <div style="color:#64748B;font-size:11px;margin-top:2px;">Routes: <strong>${routesHere.map((r) => r.code).join(', ')}</strong></div>
        </div>`
      );
      marker.addTo(netGroup);
    });
  }, [allocByRoute, planMode, scenario.disabledRouteIds, selectedRouteId]);

  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let lastTs = performance.now();
    const tick = (ts: number) => {
      const dt = Math.min(0.1, (ts - lastTs) / 1000);
      lastTs = ts;
      simTimeRef.current += dt * 0.05;
      for (const item of busMarkersRef.current) {
        const cycle = (item.phase + simTimeRef.current * item.speedFactor) % 1;
        const p = cycle * 2 <= 1 ? cycle * 2 : 2 - cycle * 2;
        item.marker.setLatLng(interpolatePolyline(item.coords, p));
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  const selectedRoute = BUS_ROUTES.find((r) => r.id === selectedRouteId) ?? BUS_ROUTES[0];
  const entry = allocByRoute.get(selectedRoute.id);
  const activeAlloc = planMode === 'optimized' ? entry?.opt : entry?.base;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1 max-w-xl">
          <h2 className="font-display text-2xl font-semibold text-slate-900">Route map</h2>
          <p className="text-sm text-slate-600">
            See buses moving on all 5 routes. Switch between Current and Recommended to compare crowding.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-200/80 rounded-md">
            <button
              type="button"
              onClick={() => setPlanMode('baseline')}
              className={`px-3 py-1.5 text-xs font-semibold rounded ${
                planMode === 'baseline' ? 'bg-slate-900 text-white' : 'text-slate-700'
              }`}
            >
              Current
            </button>
            <button
              type="button"
              onClick={() => setPlanMode('optimized')}
              className={`px-3 py-1.5 text-xs font-semibold rounded ${
                planMode === 'optimized' ? 'bg-blue-600 text-white' : 'text-slate-700'
              }`}
            >
              Recommended
            </button>
          </div>
          <select
            value={selectedWindow}
            onChange={(e) => setSelectedWindow(e.target.value as TimeWindowId)}
            aria-label="Time period"
            className="text-xs border border-slate-300 rounded-md px-3 py-2 bg-white text-slate-700"
          >
            {TIME_WINDOWS.map((tw) => (
              <option key={tw.id} value={tw.id}>
                {tw.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
          <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded hover:bg-slate-100"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? 'Pause Buses' : 'Play Buses'}</span>
            </button>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5"><span className="w-3 h-1.5 rounded bg-[#16A34A]" /> Normal</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-3 h-1.5 rounded bg-[#D97706]" /> Busy</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-3 h-1.5 rounded bg-[#DC2626]" /> Overcrowded</span>
              <span className="inline-flex items-center gap-1.5"><span className="w-3 h-1.5 rounded bg-[#94A3B8]" /> Closed</span>
            </div>
          </div>

          <div ref={mapContainerRef} className="w-full h-[500px] z-10" />
        </div>

        <div className="xl:col-span-4 flex flex-col gap-4">
          <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-2.5">
            <h3 className="font-display text-sm font-semibold text-slate-900">Routes</h3>
            <div className="space-y-1.5">
              {BUS_ROUTES.map((r) => {
                const e = allocByRoute.get(r.id)!;
                const a = planMode === 'optimized' ? e.opt : e.base;
                const disabled = scenario.disabledRouteIds.includes(r.id);
                const status = disabled ? 'Closed' : a.riskLevel === 'Overcrowded' ? 'Crowded' : a.riskLevel === 'Elevated' ? 'Busy' : 'Normal';
                const cardStyle = disabled
                  ? 'bg-slate-50 border-slate-200'
                  : status === 'Crowded'
                    ? 'bg-red-50/70 border-red-200'
                    : status === 'Busy'
                      ? 'bg-amber-50/70 border-amber-200'
                      : 'bg-emerald-50/60 border-emerald-200';
                const selectedRing = selectedRoute.id === r.id ? 'ring-2 ring-blue-500' : '';
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedRouteId(r.id)}
                    className={`w-full py-2.5 px-3 rounded-lg border text-left flex items-center justify-between gap-2 transition-all ${cardStyle} ${selectedRing}`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: r.color }} />
                        <span>{r.code} · {r.name}</span>
                      </div>
                      <div className="text-xs text-slate-600 pl-4.5">{disabled ? 'Route closed' : `${a.buses} buses`}</div>
                    </div>
                    <span className={`text-xs font-semibold shrink-0 ${disabled ? 'text-slate-500' : status === 'Crowded' ? 'text-red-700' : status === 'Busy' ? 'text-amber-700' : 'text-emerald-700'}`}>
                      {status}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {activeAlloc && (
            <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  {selectedRoute.code} · {selectedRoute.name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{selectedRoute.corridor}</p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs border-y border-slate-100 py-3">
                <div>
                  <div className="text-slate-500">Distance</div>
                  <div className="font-mono font-medium text-slate-900 mt-0.5">{selectedRoute.distanceKm} km</div>
                </div>
                <div>
                  <div className="text-slate-500">Trip time</div>
                  <div className="font-mono font-medium text-slate-900 mt-0.5">{selectedRoute.travelDurationMin} min</div>
                </div>
                <div>
                  <div className="text-slate-500">Passengers</div>
                  <div className="font-mono font-medium text-slate-900 mt-0.5">
                    {activeAlloc.isDisabled ? '—' : activeAlloc.effectiveDemand.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Buses</div>
                  <div className="font-mono font-medium text-slate-900 mt-0.5">{activeAlloc.buses}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onToggleRouteDisabled(selectedRoute.id)}
                className={`w-full py-2 text-xs font-semibold rounded-md border ${
                  scenario.disabledRouteIds.includes(selectedRoute.id)
                    ? 'bg-emerald-700 text-white border-emerald-700 hover:bg-emerald-800'
                    : 'bg-white text-red-700 border-red-200 hover:bg-red-50'
                }`}
              >
                {scenario.disabledRouteIds.includes(selectedRoute.id)
                  ? `Reopen ${selectedRoute.code}`
                  : `Close ${selectedRoute.code}`}
              </button>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
