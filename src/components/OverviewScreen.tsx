import React, { useEffect, useMemo, useState } from 'react';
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
import { ArrowRight, MapPin, Pause, Play } from 'lucide-react';
import { BUS_ROUTES, ROUTE_MAP, TIME_WINDOWS } from '../data/networkData';
import {
  ComparisonResult,
  ForecastOutput,
  ScenarioConfig,
  ScreenId,
  TimeWindowId,
} from '../types/transit';

interface OverviewScreenProps {
  scenario: ScenarioConfig;
  forecast: ForecastOutput;
  comparison: ComparisonResult;
  onNavigate: (screen: ScreenId) => void;
}

export const OverviewScreen: React.FC<OverviewScreenProps> = ({
  scenario,
  forecast,
  comparison,
  onNavigate,
}) => {
  const [selectedWindow, setSelectedWindow] = useState<TimeWindowId>('morning');
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (!isPlaying) return;
    const ids: TimeWindowId[] = TIME_WINDOWS.map((w) => w.id);
    const timer = window.setInterval(() => {
      setSelectedWindow((prev) => ids[(ids.indexOf(prev) + 1) % ids.length]);
    }, 2400);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const activeRoutes = BUS_ROUTES.length - scenario.disabledRouteIds.length;
  const waitChange = Number((comparison.optimized.avgWaitMin - comparison.baseline.avgWaitMin).toFixed(1));
  const unmetChange = comparison.optimized.totalUnmet - comparison.baseline.totalUnmet;

  const chartData = useMemo(() => {
    return BUS_ROUTES.map((route) => {
      const base = comparison.baseline.allocations.find(
        (a) => a.routeId === route.id && a.timeWindow === selectedWindow
      );
      const opt = comparison.optimized.allocations.find(
        (a) => a.routeId === route.id && a.timeWindow === selectedWindow
      );
      return {
        route: route.code,
        Current: base?.buses ?? 0,
        Recommended: opt?.buses ?? 0,
      };
    });
  }, [comparison, selectedWindow]);

  const transfers = useMemo(() => {
    const donors: Array<{ id: string; left: number }> = [];
    const receivers: Array<{ id: string; need: number }> = [];
    for (const r of BUS_ROUTES) {
      const b = comparison.baseline.allocations.find((a) => a.routeId === r.id && a.timeWindow === selectedWindow);
      const o = comparison.optimized.allocations.find((a) => a.routeId === r.id && a.timeWindow === selectedWindow);
      if (!b || !o || o.isDisabled) continue;
      const diff = o.buses - b.buses;
      if (diff < 0) donors.push({ id: r.id, left: Math.abs(diff) });
      if (diff > 0) receivers.push({ id: r.id, need: diff });
    }
    const moves: Array<{ from: string; to: string; count: number }> = [];
    for (const rec of receivers) {
      let need = rec.need;
      for (const don of donors) {
        if (need <= 0 || don.left <= 0) continue;
        const n = Math.min(need, don.left);
        moves.push({ from: don.id, to: rec.id, count: n });
        don.left -= n;
        need -= n;
      }
    }
    return moves;
  }, [comparison, selectedWindow]);

  const routeRows = useMemo(() => {
    return BUS_ROUTES.map((route) => {
      const base = comparison.baseline.allocations.find(
        (a) => a.routeId === route.id && a.timeWindow === selectedWindow
      )!;
      const opt = comparison.optimized.allocations.find(
        (a) => a.routeId === route.id && a.timeWindow === selectedWindow
      )!;
      return { route, base, opt };
    });
  }, [comparison, selectedWindow]);

  const activeTimeLabel = TIME_WINDOWS.find((w) => w.id === selectedWindow)?.label ?? 'Morning';

  return (
    <div className="space-y-6">
      {/* Attractive Deep Midnight-to-Blue Hero Banner */}
      <section className="rounded-xl bg-gradient-to-br from-[#0B1224] via-[#13254D] to-[#0F4C5C] text-white p-6 sm:p-7 space-y-5 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-xl">
            <p className="text-xs font-semibold text-teal-300">Feel the Demand. Move the Fleet.</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Smart bus allocation overview
            </h2>
            <p className="text-sm text-blue-100/90">
              Showing predicted ridership for {forecast.targetDateLabel} ({forecast.targetIsWeekend ? 'Weekend' : 'Weekday'})
              and how moving buses reduces waiting time.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('network')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-md hover:bg-blue-500 transition-colors"
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>Open Route Map</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('simulator')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-white/10 border border-white/20 rounded-md hover:bg-white/20 transition-colors"
            >
              <span>Try Simulator</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Color-Coded Summary Tiles inside Hero */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 pt-4 border-t border-white/15">
          <div className="rounded-lg bg-white/10 backdrop-blur-sm border border-white/15 px-4 py-3.5">
            <div className="text-xs text-blue-200">Available buses</div>
            <div className="mt-1 font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-white">
              {scenario.fleetSize}
            </div>
            <div className="text-xs text-blue-100/80 mt-0.5">
              {activeRoutes} of {BUS_ROUTES.length} routes open
            </div>
          </div>

          <div className="rounded-lg bg-white/10 backdrop-blur-sm border border-white/15 px-4 py-3.5">
            <div className="text-xs text-teal-200">Predicted passengers</div>
            <div className="mt-1 font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-white">
              {comparison.optimized.totalDemand.toLocaleString()}
            </div>
            <div className="text-xs text-teal-100/80 mt-0.5">Across 4 time periods</div>
          </div>

          <div className="rounded-lg bg-emerald-500/20 backdrop-blur-sm border border-emerald-400/35 px-4 py-3.5">
            <div className="text-xs text-emerald-200">Average waiting time</div>
            <div className="mt-1 font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-white">
              {comparison.optimized.avgWaitMin}{' '}
              <span className="text-sm font-sans font-normal text-emerald-100">min</span>
            </div>
            <div className="text-xs text-emerald-200 mt-0.5 font-medium">
              {waitChange <= 0 ? `${waitChange} min faster` : `+${waitChange} min`} than current
            </div>
          </div>

          <div className={`rounded-lg backdrop-blur-sm border px-4 py-3.5 ${unmetChange <= 0 ? 'bg-emerald-500/20 border-emerald-400/35' : 'bg-red-500/25 border-red-400/40'}`}>
            <div className="text-xs text-slate-100">Unable to board</div>
            <div className="mt-1 font-mono tabular-nums text-2xl sm:text-3xl font-semibold text-white">
              {comparison.optimized.totalUnmet.toLocaleString()}
            </div>
            <div className={`text-xs mt-0.5 font-medium ${unmetChange <= 0 ? 'text-emerald-200' : 'text-red-200'}`}>
              {unmetChange <= 0 ? `${Math.abs(unmetChange)} fewer left behind` : `+${unmetChange} more`}
            </div>
          </div>
        </div>
      </section>

      {/* Time Period Selector */}
      <section className="bg-white border border-slate-200 rounded-lg px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setIsPlaying((p) => !p)}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md border transition-colors self-start sm:self-auto ${
            isPlaying
              ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
              : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
          }`}
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          <span>{isPlaying ? 'Pause Day' : 'Play Through Day'}</span>
        </button>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {TIME_WINDOWS.map((tw) => {
            const active = selectedWindow === tw.id;
            return (
              <button
                key={tw.id}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setSelectedWindow(tw.id);
                }}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  active ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tw.shortLabel}
              </button>
            );
          })}
        </div>
      </section>

      {/* Chart + Color-Coded Bus Move Suggestions */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">
                Current vs recommended buses · {activeTimeLabel}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Gray shows current fixed plan · Blue shows recommended plan
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('optimizer')}
              className="text-xs font-semibold text-blue-600 hover:underline whitespace-nowrap"
            >
              Adjust buses
            </button>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="route" tick={{ fill: '#334155', fontSize: 12, fontWeight: 500 }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #CBD5E1', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
                <Bar dataKey="Current" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={38} />
                <Bar dataKey="Recommended" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Suggested bus moves
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">Simple transfers for {activeTimeLabel}</p>
          </div>

          {transfers.length === 0 ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 py-10 px-4 text-center text-xs font-medium text-emerald-800">
              No bus moves needed during {activeTimeLabel}. All routes are balanced.
            </div>
          ) : (
            <div className="space-y-3">
              {transfers.map((tr, i) => {
                const fromR = ROUTE_MAP[tr.from];
                const toR = ROUTE_MAP[tr.to];
                return (
                  <div key={i} className="flex items-center justify-between gap-3 p-3.5 rounded-lg bg-blue-50/60 border border-blue-200/80">
                    <div className="min-w-0">
                      <div className="text-sm font-bold" style={{ color: fromR?.color }}>
                        {fromR?.code}
                      </div>
                      <div className="text-[11px] text-slate-600 truncate max-w-[100px]">{fromR?.name}</div>
                    </div>
                    <div className="flex-1 flex flex-col items-center">
                      <span className="text-xs font-semibold text-blue-700">
                        Move {tr.count} bus{tr.count > 1 ? 'es' : ''}
                      </span>
                      <div className="w-full flex items-center mt-0.5">
                        <div className="h-[2.5px] flex-1 bg-blue-600 rounded" />
                        <ArrowRight className="h-3.5 w-3.5 text-blue-700 -ml-1 shrink-0" />
                      </div>
                    </div>
                    <div className="min-w-0 text-right">
                      <div className="text-sm font-bold" style={{ color: toR?.color }}>
                        {toR?.code}
                      </div>
                      <div className="text-[11px] text-slate-600 truncate max-w-[100px]">{toR?.name}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Color-Coded 5-Route Summary Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Routes during {activeTimeLabel}
          </h3>
          <span className="text-xs text-slate-500">Green = Normal · Amber = Busy · Red = Crowded</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-6 text-left">Route</th>
                <th className="py-2.5 px-4 text-right">Passengers</th>
                <th className="py-2.5 px-4 text-right">Current</th>
                <th className="py-2.5 px-4 text-right">Recommended</th>
                <th className="py-2.5 px-6 text-left">How full?</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {routeRows.map(({ route, base, opt }) => {
                const isCrowd = !opt.isDisabled && opt.loadFactorPct >= 95;
                const isBusy = !opt.isDisabled && opt.loadFactorPct >= 80 && opt.loadFactorPct < 95;
                const status = opt.isDisabled ? 'Closed' : isCrowd ? 'Crowded' : isBusy ? 'Busy' : 'Normal';
                const rowBg = opt.isDisabled
                  ? 'bg-slate-50/50'
                  : isCrowd
                    ? 'bg-red-50/35 hover:bg-red-50/60'
                    : isBusy
                      ? 'bg-amber-50/30 hover:bg-amber-50/60'
                      : 'hover:bg-emerald-50/40';
                const barColor = opt.isDisabled ? 'bg-slate-300' : isCrowd ? 'bg-red-500' : isBusy ? 'bg-amber-500' : 'bg-emerald-500';
                const textColor = opt.isDisabled ? 'text-slate-500' : isCrowd ? 'text-red-700 font-semibold' : isBusy ? 'text-amber-700 font-semibold' : 'text-emerald-700 font-medium';
                return (
                  <tr
                    key={route.id}
                    onClick={() => onNavigate('network')}
                    className={`${rowBg} cursor-pointer transition-colors`}
                  >
                    <td className="py-3 px-6 font-medium text-slate-900">
                      <span className="inline-flex items-center gap-2.5">
                        <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: route.color }} />
                        <span>{route.code} · {route.name}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {opt.isDisabled ? '—' : opt.effectiveDemand.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">{base.buses}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-blue-700">
                      {opt.buses}
                    </td>
                    <td className="py-3 px-6 min-w-[200px]">
                      {opt.isDisabled ? (
                        <span className="text-xs text-slate-500">Closed</span>
                      ) : (
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-2.5 bg-slate-200/70 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                              style={{ width: `${Math.min(100, opt.loadFactorPct)}%` }}
                            />
                          </div>
                          <span className={`text-xs w-28 text-right ${textColor}`}>
                            {status} ({opt.loadFactorPct}%)
                          </span>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
