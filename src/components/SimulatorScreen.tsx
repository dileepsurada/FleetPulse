import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RotateCcw } from 'lucide-react';
import { BUS_ROUTES, DEFAULT_ROUTE_MULTIPLIERS, DEFAULT_SCENARIO } from '../data/networkData';
import { ComparisonResult, ScenarioConfig, ScreenId } from '../types/transit';

interface SimulatorScreenProps {
  scenario: ScenarioConfig;
  onUpdateScenario: (next: ScenarioConfig) => void;
  comparison: ComparisonResult;
  savedScenarios: ScenarioConfig[];
  onSaveScenario: (cfg: ScenarioConfig) => void;
  onDeleteScenario: (name: string) => void;
  onNavigate: (screen: ScreenId) => void;
}

const PRESETS: Array<{ label: string; desc: string; patch: Partial<ScenarioConfig> }> = [
  {
    label: 'Rush Hour',
    desc: 'More riders in morning & evening',
    patch: { name: 'Rush Hour', fleetSize: 20, demandMultiplier: 1.0, routeDemandMultipliers: { ...DEFAULT_ROUTE_MULTIPLIERS }, peakSurgeMode: true, disabledRouteIds: [], busCapacity: 55, targetDayType: 'weekday' },
  },
  {
    label: 'Fewer Buses',
    desc: 'Only 16 buses available',
    patch: { name: 'Fewer Buses', fleetSize: 16, demandMultiplier: 1.0, routeDemandMultipliers: { ...DEFAULT_ROUTE_MULTIPLIERS }, peakSurgeMode: false, disabledRouteIds: [], busCapacity: 55, targetDayType: 'weekday' },
  },
  {
    label: 'Route R1 Closed',
    desc: 'Riders move to nearby routes',
    patch: { name: 'Route R1 Closed', fleetSize: 20, demandMultiplier: 1.0, routeDemandMultipliers: { ...DEFAULT_ROUTE_MULTIPLIERS }, peakSurgeMode: false, disabledRouteIds: ['R1'], busCapacity: 55, targetDayType: 'weekday' },
  },
];

export const SimulatorScreen: React.FC<SimulatorScreenProps> = ({
  scenario,
  onUpdateScenario,
  comparison,
  onNavigate,
}) => {
  const toggleRoute = (routeId: string) => {
    const exists = scenario.disabledRouteIds.includes(routeId);
    const next = exists
      ? scenario.disabledRouteIds.filter((id) => id !== routeId)
      : [...scenario.disabledRouteIds, routeId];
    onUpdateScenario({ ...scenario, name: 'Custom Scenario', disabledRouteIds: next });
  };

  const setRouteDemand = (routeId: string, val: number) => {
    onUpdateScenario({
      ...scenario,
      name: 'Custom Scenario',
      routeDemandMultipliers: { ...DEFAULT_ROUTE_MULTIPLIERS, ...scenario.routeDemandMultipliers, [routeId]: val },
    });
  };

  const chartData = useMemo(
    () => [
      { metric: 'Wait (min)', Current: comparison.baseline.avgWaitMin, Recommended: comparison.optimized.avgWaitMin },
      { metric: 'Bus Usage (%)', Current: comparison.baseline.capacityUtilizationPct, Recommended: comparison.optimized.capacityUtilizationPct },
    ],
    [comparison]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1 max-w-xl">
          <h2 className="font-display text-2xl font-semibold text-slate-900">What-if simulator</h2>
          <p className="text-sm text-slate-600">
            Change buses, demand, or close a route to instantly see the new bus plan.
          </p>
        </div>

        <div className="flex gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onUpdateScenario(DEFAULT_SCENARIO)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('network')}
            className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 rounded-md hover:bg-blue-700"
          >
            See on Map
          </button>
        </div>
      </div>

      {/* 3 Quick Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {PRESETS.map((p, idx) => {
          const style =
            idx === 0
              ? 'bg-amber-50/80 border-amber-200 hover:border-amber-400 text-amber-950'
              : idx === 1
                ? 'bg-blue-50/80 border-blue-200 hover:border-blue-400 text-blue-950'
                : 'bg-red-50/80 border-red-200 hover:border-red-400 text-red-950';
          return (
            <button
              key={p.label}
              type="button"
              onClick={() => onUpdateScenario({ ...scenario, ...p.patch })}
              className={`text-left border rounded-lg p-4 transition-colors ${style}`}
            >
              <div className="text-sm font-semibold">{p.label}</div>
              <div className="text-xs opacity-80 mt-0.5">{p.desc}</div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Controls */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-6">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex justify-between text-sm">
                <label htmlFor="fleet-s" className="font-medium text-slate-800">Total available buses</label>
                <span className="font-mono font-bold text-blue-700">{scenario.fleetSize}</span>
              </div>
              <input
                id="fleet-s"
                type="range"
                min={10}
                max={32}
                value={scenario.fleetSize}
                onChange={(e) => onUpdateScenario({ ...scenario, name: 'Custom', fleetSize: Number(e.target.value) })}
                className="w-full accent-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-sm">
                <label htmlFor="cap-s" className="font-medium text-slate-800">Seats per bus (capacity)</label>
                <span className="font-mono font-bold text-teal-700">{scenario.busCapacity}</span>
              </div>
              <input
                id="cap-s"
                type="range"
                min={30}
                max={90}
                step={5}
                value={scenario.busCapacity}
                onChange={(e) => onUpdateScenario({ ...scenario, name: 'Custom', busCapacity: Number(e.target.value) })}
                className="w-full accent-teal-600"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <h3 className="text-sm font-semibold text-slate-800">Change demand on a route</h3>
            {BUS_ROUTES.map((r) => {
              const mult = scenario.routeDemandMultipliers?.[r.id] ?? 1.0;
              const pct = Math.round(mult * 100);
              const pctColor = pct >= 120 ? 'text-red-700' : pct > 105 ? 'text-amber-700' : pct < 90 ? 'text-emerald-700' : 'text-slate-900';
              return (
                <div key={r.id} className="grid grid-cols-12 items-center gap-3 text-xs">
                  <div className="col-span-5 font-medium text-slate-800 truncate flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: r.color }} />
                    <span className="truncate">{r.code} · {r.name}</span>
                  </div>
                  <div className="col-span-5">
                    <input
                      type="range"
                      min={0.5}
                      max={1.8}
                      step={0.05}
                      value={mult}
                      onChange={(e) => setRouteDemand(r.id, Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </div>
                  <div className={`col-span-2 text-right font-mono font-bold ${pctColor}`}>{pct}%</div>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <h3 className="text-sm font-semibold text-slate-800">Close or open a route</h3>
            <div className="flex flex-wrap gap-2">
              {BUS_ROUTES.map((r) => {
                const off = scenario.disabledRouteIds.includes(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => toggleRoute(r.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                      off
                        ? 'bg-red-100 border-red-300 text-red-800'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                    }`}
                  >
                    {r.code}: {off ? 'Closed' : 'Open'}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Live Result Card */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">Live result</h3>
            <p className="text-xs text-slate-500 mt-0.5">Gray = Current · Blue = Recommended</p>
          </div>

          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="metric" tick={{ fill: '#334155', fontSize: 12 }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                <YAxis tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #CBD5E1', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Current" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={36} />
                <Bar dataKey="Recommended" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="divide-y divide-slate-100 text-xs pt-2">
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-600">Total passengers</span>
              <span className="font-mono font-semibold text-slate-900">{comparison.optimized.totalDemand.toLocaleString()}</span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-600">Waiting time</span>
              <span className="font-mono font-semibold">
                <span className="text-slate-400">{comparison.baseline.avgWaitMin}m → </span>
                <span className="text-emerald-700">{comparison.optimized.avgWaitMin}m</span>
              </span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-600">Unable to board</span>
              <span className="font-mono font-semibold">
                <span className="text-slate-400">{comparison.baseline.totalUnmet} → </span>
                <span className={comparison.optimized.totalUnmet <= comparison.baseline.totalUnmet ? 'text-emerald-700' : 'text-red-700'}>
                  {comparison.optimized.totalUnmet}
                </span>
              </span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-slate-600">Estimated cost</span>
              <span className="font-mono font-semibold text-slate-900">
                <span className="text-slate-400">${comparison.baseline.totalOperatingCost.toLocaleString()} → </span>
                <span>${comparison.optimized.totalOperatingCost.toLocaleString()}</span>
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
