import React, { useEffect, useMemo, useState } from 'react';
import { Minus, Plus, RotateCcw, Sparkles } from 'lucide-react';
import { BUS_ROUTES, TIME_WINDOWS } from '../data/networkData';
import { evaluateCustomWindowAllocation } from '../lib/optimizer';
import { ComparisonResult, ForecastOutput, ScenarioConfig, TimeWindowId } from '../types/transit';

interface OptimizerScreenProps {
  scenario: ScenarioConfig;
  forecast: ForecastOutput;
  comparison: ComparisonResult;
}

export const OptimizerScreen: React.FC<OptimizerScreenProps> = ({
  scenario,
  forecast,
  comparison,
}) => {
  const [selectedWindow, setSelectedWindow] = useState<TimeWindowId>('morning');
  const [busCounts, setBusCounts] = useState<Record<string, number>>({});
  const [mode, setMode] = useState<'optimized' | 'manual' | 'baseline'>('optimized');

  const optCounts = useMemo(() => {
    const out: Record<string, number> = {};
    BUS_ROUTES.forEach((r) => {
      out[r.id] = comparison.optimized.allocations.find(
        (a) => a.routeId === r.id && a.timeWindow === selectedWindow
      )?.buses ?? 0;
    });
    return out;
  }, [comparison.optimized.allocations, selectedWindow]);

  const baseCounts = useMemo(() => {
    const out: Record<string, number> = {};
    BUS_ROUTES.forEach((r) => {
      out[r.id] = comparison.baseline.allocations.find(
        (a) => a.routeId === r.id && a.timeWindow === selectedWindow
      )?.buses ?? 0;
    });
    return out;
  }, [comparison.baseline.allocations, selectedWindow]);

  useEffect(() => {
    if (mode === 'optimized') setBusCounts(optCounts);
    else if (mode === 'baseline') setBusCounts(baseCounts);
  }, [selectedWindow, optCounts, baseCounts, mode]);

  const adjustBus = (routeId: string, delta: number) => {
    setMode('manual');
    setBusCounts((prev) => {
      const total = Object.values(prev).reduce((s, n) => s + n, 0);
      const next = (prev[routeId] ?? 0) + delta;
      if (next < 0) return prev;
      if (delta > 0 && total >= scenario.fleetSize) return prev;
      return { ...prev, [routeId]: next };
    });
  };

  const evalResult = useMemo(
    () => evaluateCustomWindowAllocation(forecast.futureForecasts, scenario, selectedWindow, busCounts),
    [forecast.futureForecasts, scenario, selectedWindow, busCounts]
  );

  const reserveLeft = Math.max(0, scenario.fleetSize - evalResult.totalBuses);
  const activeRecs = useMemo(
    () => comparison.recommendations.filter((r) => r.timeWindow === selectedWindow || r.type === 'disruption'),
    [comparison.recommendations, selectedWindow]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1 max-w-xl">
          <h2 className="font-display text-2xl font-semibold text-slate-900">Fleet optimizer</h2>
          <p className="text-sm text-slate-600">
            Use <strong>+</strong> and <strong>−</strong> to try moving buses yourself, or apply the recommended plan.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/80 rounded-md overflow-x-auto shrink-0">
          {TIME_WINDOWS.map((tw) => (
            <button
              key={tw.id}
              type="button"
              onClick={() => setSelectedWindow(tw.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded whitespace-nowrap ${
                selectedWindow === tw.id ? 'bg-slate-900 text-white' : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              {tw.shortLabel}
            </button>
          ))}
        </div>
      </div>

      {/* Fleet Counter Bar */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-blue-700">
              {mode === 'manual' ? 'Your custom plan' : mode === 'optimized' ? 'Recommended plan' : 'Current fixed plan'}
            </div>
            <div className="font-mono tabular-nums text-xl font-semibold text-slate-900 mt-0.5">
              {evalResult.totalBuses} / {scenario.fleetSize} buses used{' '}
              <span className="text-xs font-sans font-normal text-slate-500">({reserveLeft} spare)</span>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setMode('baseline');
                setBusCounts(baseCounts);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 border border-slate-300 rounded-md hover:bg-slate-200"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Use Current</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('optimized');
                setBusCounts(optCounts);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 rounded-md hover:bg-blue-700"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Use Recommended</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="rounded-lg bg-blue-50/70 border border-blue-200/80 px-4 py-3">
            <span className="text-xs text-blue-700 font-medium">Avg wait time</span>
            <div className="font-mono font-bold text-lg text-slate-900 mt-0.5">{evalResult.avgWaitMin} min</div>
          </div>
          <div className={`rounded-lg border px-4 py-3 ${evalResult.totalUnmet > 0 ? 'bg-red-50/70 border-red-200' : 'bg-emerald-50/70 border-emerald-200'}`}>
            <span className={`text-xs font-medium ${evalResult.totalUnmet > 0 ? 'text-red-700' : 'text-emerald-700'}`}>Unable to board</span>
            <div className={`font-mono font-bold text-lg mt-0.5 ${evalResult.totalUnmet > 0 ? 'text-red-800' : 'text-emerald-800'}`}>
              {evalResult.totalUnmet} passengers
            </div>
          </div>
          <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3">
            <span className="text-xs text-slate-600 font-medium">Estimated cost</span>
            <div className="font-mono font-bold text-lg text-slate-900 mt-0.5">${evalResult.totalCost.toLocaleString()}</div>
          </div>
        </div>
      </section>

      {/* Route Table with +/- Controls */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-6 text-left">Route</th>
                <th className="py-3 px-4 text-right">Passengers</th>
                <th className="py-3 px-4 text-center">Buses</th>
                <th className="py-3 px-4 text-right">Trips</th>
                <th className="py-3 px-4 text-right">Wait</th>
                <th className="py-3 px-6 text-left">How full?</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {BUS_ROUTES.map((r) => {
                const sim = evalResult.rows.find((row) => row.routeId === r.id)!;
                const isCrowd = !sim.isDisabled && sim.loadFactorPct >= 95;
                const isBusy = !sim.isDisabled && sim.loadFactorPct >= 80 && sim.loadFactorPct < 95;
                const barColor = isCrowd ? 'bg-red-500' : isBusy ? 'bg-amber-500' : 'bg-emerald-500';
                const rowBg = sim.isDisabled ? 'bg-slate-50/60' : isCrowd ? 'bg-red-50/25' : isBusy ? 'bg-amber-50/20' : '';
                return (
                  <tr key={r.id} className={`${rowBg} hover:bg-slate-50/80`}>
                    <td className="py-3.5 px-6 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: r.color }} />
                        <div>
                          <div className="font-medium text-slate-900">{r.code} · {r.name}</div>
                          <div className="text-[11px] text-slate-500">Min {r.minBuses} · Recommended {optCounts[r.id] ?? 0}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-800">
                      {sim.isDisabled ? 'Closed' : sim.effectiveDemand.toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4">
                      {sim.isDisabled ? (
                        <div className="text-center text-xs text-slate-400">Closed</div>
                      ) : (
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => adjustBus(r.id, -1)}
                            disabled={sim.buses <= 0}
                            className="h-7 w-7 inline-flex items-center justify-center rounded border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 disabled:opacity-35"
                            aria-label={`Remove bus from ${r.code}`}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-7 text-center font-mono font-bold text-slate-900">{sim.buses}</span>
                          <button
                            type="button"
                            onClick={() => adjustBus(r.id, 1)}
                            disabled={reserveLeft <= 0}
                            className="h-7 w-7 inline-flex items-center justify-center rounded border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 disabled:opacity-35"
                            aria-label={`Add bus to ${r.code}`}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {sim.isDisabled ? '—' : sim.trips}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-800">
                      {sim.isDisabled ? '—' : `${sim.avgWaitMin} min`}
                    </td>
                    <td className="py-3.5 px-6 min-w-[150px]">
                      {sim.isDisabled ? (
                        <span className="text-xs text-slate-400">—</span>
                      ) : (
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2.5 bg-slate-200/70 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full transition-all duration-200 ${barColor}`} style={{ width: `${Math.min(100, sim.loadFactorPct)}%` }} />
                          </div>
                          <span className={`text-xs font-mono font-semibold w-12 text-right ${isCrowd ? 'text-red-700' : isBusy ? 'text-amber-700' : 'text-emerald-700'}`}>
                            {sim.loadFactorPct}%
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

      {/* Simple Recommendations */}
      <section className="space-y-3">
        <h3 className="font-display text-base font-semibold text-slate-900">Why we recommend this</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeRecs.map((rec) => (
            <div key={rec.id} className="bg-blue-50/50 border border-blue-200/80 rounded-lg p-5 space-y-1.5">
              <h4 className="font-display text-sm font-semibold text-slate-900">{rec.title}</h4>
              <p className="text-xs text-slate-700 leading-relaxed">{rec.reason}</p>
              <div className="text-xs font-semibold text-emerald-700 pt-1">{rec.impactSummary}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
