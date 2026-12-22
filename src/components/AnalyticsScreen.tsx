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
import { Printer } from 'lucide-react';
import { TIME_WINDOWS } from '../data/networkData';
import { ComparisonResult, ForecastOutput, ScenarioConfig } from '../types/transit';

interface AnalyticsScreenProps {
  scenario: ScenarioConfig;
  forecast: ForecastOutput;
  comparison: ComparisonResult;
}

export const AnalyticsScreen: React.FC<AnalyticsScreenProps> = ({
  scenario,
  comparison,
}) => {
  const { baseline, optimized } = comparison;

  const waitData = useMemo(() => {
    return TIME_WINDOWS.map((tw) => {
      const bAll = baseline.allocations.filter((a) => a.timeWindow === tw.id && !a.isDisabled);
      const oAll = optimized.allocations.filter((a) => a.timeWindow === tw.id && !a.isDisabled);
      const bDem = bAll.reduce((s, a) => s + a.effectiveDemand, 0);
      const oDem = oAll.reduce((s, a) => s + a.effectiveDemand, 0);
      return {
        time: tw.shortLabel,
        Current: bDem > 0 ? Number((bAll.reduce((s, a) => s + a.avgWaitMin * a.effectiveDemand, 0) / bDem).toFixed(1)) : 0,
        Recommended: oDem > 0 ? Number((oAll.reduce((s, a) => s + a.avgWaitMin * a.effectiveDemand, 0) / oDem).toFixed(1)) : 0,
      };
    });
  }, [baseline, optimized]);

  const unmetData = useMemo(() => {
    return TIME_WINDOWS.map((tw) => ({
      time: tw.shortLabel,
      Current: baseline.allocations.filter((a) => a.timeWindow === tw.id).reduce((s, a) => s + a.unmetPassengers, 0),
      Recommended: optimized.allocations.filter((a) => a.timeWindow === tw.id).reduce((s, a) => s + a.unmetPassengers, 0),
    }));
  }, [baseline, optimized]);

  const rows = [
    { label: 'Average waiting time', before: `${baseline.avgWaitMin} min`, after: `${optimized.avgWaitMin} min`, change: `${comparison.waitTimeDeltaPct > 0 ? '+' : ''}${comparison.waitTimeDeltaPct}%` },
    { label: 'Passengers unable to board', before: baseline.totalUnmet.toLocaleString(), after: optimized.totalUnmet.toLocaleString(), change: `${comparison.unmetDeltaPct > 0 ? '+' : ''}${comparison.unmetDeltaPct}%` },
    { label: 'Bus usage (how full)', before: `${baseline.capacityUtilizationPct}%`, after: `${optimized.capacityUtilizationPct}%`, change: `${comparison.capacityUtilDeltaPts > 0 ? '+' : ''}${comparison.capacityUtilDeltaPts} pts` },
    { label: 'Total distance driven', before: `${baseline.totalVehicleKm.toLocaleString()} km`, after: `${optimized.totalVehicleKm.toLocaleString()} km`, change: `${baseline.totalVehicleKm > 0 ? Math.round(((optimized.totalVehicleKm - baseline.totalVehicleKm) / baseline.totalVehicleKm) * 100) : 0}%` },
    { label: 'Estimated operating cost', before: `$${baseline.totalOperatingCost.toLocaleString()}`, after: `$${optimized.totalOperatingCost.toLocaleString()}`, change: `${comparison.costDeltaPct > 0 ? '+' : ''}${comparison.costDeltaPct}%` },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-semibold text-slate-900">Before-and-after results</h2>
          <p className="text-sm text-slate-600">
            Same {scenario.fleetSize} buses, same {optimized.totalDemand.toLocaleString()} passengers, smarter distribution.
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 self-start sm:self-auto"
        >
          <Printer className="h-3.5 w-3.5" />
          <span>Print Summary</span>
        </button>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-5">
          <div className="text-xs font-medium text-emerald-800">Waiting time</div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-emerald-950">{optimized.avgWaitMin} min</div>
          <div className="text-xs text-emerald-700 mt-1">Was {baseline.avgWaitMin} min ({comparison.waitTimeDeltaPct}%)</div>
        </div>
        <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-5">
          <div className="text-xs font-medium text-emerald-800">Unable to board</div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-emerald-950">{optimized.totalUnmet.toLocaleString()}</div>
          <div className="text-xs text-emerald-700 mt-1">Was {baseline.totalUnmet.toLocaleString()} ({comparison.unmetDeltaPct}%)</div>
        </div>
        <div className="bg-blue-50/70 border border-blue-200 rounded-lg p-5">
          <div className="text-xs font-medium text-blue-800">Bus usage</div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-blue-950">{optimized.capacityUtilizationPct}%</div>
          <div className="text-xs text-blue-700 mt-1">Was {baseline.capacityUtilizationPct}%</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-600">Estimated cost</div>
          <div className="mt-1.5 font-mono tabular-nums text-2xl font-bold text-slate-900">${optimized.totalOperatingCost.toLocaleString()}</div>
          <div className="text-xs text-slate-500 mt-1">Was ${baseline.totalOperatingCost.toLocaleString()}</div>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-slate-900">Waiting time (minutes)</h3>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={waitData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="time" tick={{ fill: '#334155', fontSize: 12 }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                <YAxis tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #CBD5E1', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Current" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={36} />
                <Bar dataKey="Recommended" fill="#2563EB" radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-slate-900">Passengers unable to board</h3>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={unmetData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }} barGap={6}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="time" tick={{ fill: '#334155', fontSize: 12 }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                <YAxis tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #CBD5E1', fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Current" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={36} />
                <Bar dataKey="Recommended" fill="#059669" radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-6 text-left">Metric</th>
                <th className="py-3 px-4 text-right">Current</th>
                <th className="py-3 px-4 text-right">Recommended</th>
                <th className="py-3 px-6 text-right">Change</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => {
                const isGood = r.change.startsWith('-') && !r.label.includes('usage');
                return (
                  <tr key={r.label} className="hover:bg-slate-50/70">
                    <td className="py-3 px-6 font-medium text-slate-800">{r.label}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">{r.before}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-blue-700">{r.after}</td>
                    <td className={`py-3 px-6 text-right font-mono tabular-nums text-xs font-semibold ${isGood ? 'text-emerald-700' : 'text-slate-700'}`}>
                      {r.change}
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
