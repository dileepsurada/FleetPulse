import React, { useState } from 'react';
import {
  BarChart3,
  Bus,
  Download,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  SlidersHorizontal,
  TrendingUp,
  X,
} from 'lucide-react';
import { ScenarioConfig, ScreenId } from '../types/transit';

interface LayoutShellProps {
  activeScreen: ScreenId;
  onSelectScreen: (screen: ScreenId) => void;
  scenario: ScenarioConfig;
  datasetSourceLabel: string;
  onExportAllocation: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: ScreenId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'forecast', label: 'Demand Prediction', icon: TrendingUp },
  { id: 'network', label: 'Route Map', icon: MapIcon },
  { id: 'optimizer', label: 'Fleet Optimizer', icon: Bus },
  { id: 'simulator', label: 'Simulator', icon: SlidersHorizontal },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
];

export const LayoutShell: React.FC<LayoutShellProps> = ({
  activeScreen,
  onSelectScreen,
  scenario,
  datasetSourceLabel,
  onExportAllocation,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const currentMeta = NAV_ITEMS.find((item) => item.id === activeScreen) ?? NAV_ITEMS[0];

  const handleNav = (id: ScreenId) => {
    onSelectScreen(id);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0B1224] text-slate-200 border-r border-slate-800/80">
      <div className="flex h-16 items-center justify-between px-6 border-b border-slate-800/80">
        <button
          type="button"
          onClick={() => handleNav('overview')}
          className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
            <rect width="24" height="24" rx="6" fill="url(#fpGrad)" />
            <path d="M4 13H7.5L10 7.5L13.5 16.5L16 11.5H20" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            <defs>
              <linearGradient id="fpGrad" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
                <stop stopColor="#2563EB" />
                <stop offset="1" stopColor="#0D9488" />
              </linearGradient>
            </defs>
          </svg>
          <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
            FLEETPULSE
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-md"
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeScreen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                active
                  ? 'bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Simple Color Guide so users immediately understand the whole app */}
      <div className="mx-3 mb-3 rounded-lg bg-slate-900/90 border border-slate-800 px-3.5 py-3 space-y-2">
        <div className="text-[11px] font-medium text-slate-400">Color guide</div>
        <div className="grid grid-cols-2 gap-y-1.5 gap-x-2 text-[11px] text-slate-300">
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 shrink-0" />Normal</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-amber-500 shrink-0" />Busy</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-red-500 shrink-0" />Crowded</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-blue-500 shrink-0" />Recommended</span>
        </div>
      </div>

      <div className="px-5 py-3.5 border-t border-slate-800/80 space-y-1.5 text-[11px] text-slate-400">
        <div className="tabular-nums text-slate-300">
          {scenario.fleetSize} buses · {scenario.busCapacity} seats · {scenario.targetDayType === 'weekday' ? 'Weekday' : 'Weekend'}
        </div>
        <div className="text-slate-500 truncate" title={datasetSourceLabel}>
          {datasetSourceLabel}
        </div>
        <div className="pt-1 text-slate-500">
          Built by <span className="text-teal-400 font-medium">NEXUS</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F1F5F9] text-slate-900">
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setMobileOpen(false)} aria-hidden="true" />
          <aside className="relative w-60 max-w-[82vw] h-full z-10">{sidebarContent}</aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="font-display font-semibold text-slate-900 text-lg truncate">
              {currentMeta.label}
            </h1>
          </div>

          <button
            type="button"
            onClick={onExportAllocation}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download Plan</span>
          </button>
        </header>

        <main
          key={activeScreen}
          className="fp-screen-enter flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1320px] w-full mx-auto"
        >
          {children}
        </main>
      </div>
    </div>
  );
};
