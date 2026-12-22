/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { LayoutShell } from './components/LayoutShell';
import { OverviewScreen } from './components/OverviewScreen';
import { ForecastScreen } from './components/ForecastScreen';
import { NetworkScreen } from './components/NetworkScreen';
import { OptimizerScreen } from './components/OptimizerScreen';
import { SimulatorScreen } from './components/SimulatorScreen';
import { AnalyticsScreen } from './components/AnalyticsScreen';
import { ManageNetworkScreen } from './components/ManageNetworkScreen';
import {
  BUS_ROUTES,
  BUS_STOPS,
  DEFAULT_SCENARIO,
  generateSyntheticDemand,
} from './data/networkData';
import { computeOperationalAlerts } from './lib/alerts';
import { downloadTextFile } from './lib/csvParser';
import { runDemandForecasting } from './lib/forecaster';
import { runFleetOptimization } from './lib/optimizer';
import {
  BusRoute,
  BusStop,
  CsvImportReport,
  DemandRecord,
  ForecastModelType,
  ScenarioConfig,
  ScreenId,
} from './types/transit';

const SAVED_SCENARIOS_KEY = 'fleetpulse_saved_scenarios_v2';
const CUSTOM_NETWORK_KEY = 'fleetpulse_custom_network_v1';

interface StoredNetwork {
  stops: BusStop[];
  routes: BusRoute[];
}

function loadStoredNetwork(): StoredNetwork {
  try {
    const raw = localStorage.getItem(CUSTOM_NETWORK_KEY);
    if (!raw) return { stops: BUS_STOPS, routes: BUS_ROUTES };
    const parsed = JSON.parse(raw) as Partial<StoredNetwork>;
    if (
      Array.isArray(parsed.stops) &&
      parsed.stops.length >= 2 &&
      Array.isArray(parsed.routes) &&
      parsed.routes.length >= 1
    ) {
      return { stops: parsed.stops, routes: parsed.routes };
    }
  } catch {
    // fallback to defaults
  }
  return { stops: BUS_STOPS, routes: BUS_ROUTES };
}

export default function App() {
  const [activeScreen, setActiveScreen] = useState<ScreenId>('overview');
  const [selectedModel, setSelectedModel] = useState<ForecastModelType>('ridge');
  const [scenario, setScenario] = useState<ScenarioConfig>(DEFAULT_SCENARIO);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [dismissedAlertIds, setDismissedAlertIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const handleQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const [network, setNetwork] = useState<StoredNetwork>(loadStoredNetwork);
  const { stops, routes } = network;

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_NETWORK_KEY, JSON.stringify(network));
    } catch {
      // ignore storage quota failures
    }
  }, [network]);

  // Synthetic 56-day dataset generated deterministically for the active routes
  const syntheticRecords = useMemo(() => generateSyntheticDemand(56, 20261222, routes), [routes]);
  const [uploadedRecords, setUploadedRecords] = useState<DemandRecord[] | null>(null);
  const [importReport, setImportReport] = useState<CsvImportReport | null>(null);

  const [savedScenarios, setSavedScenarios] = useState<ScenarioConfig[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_SCENARIOS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_SCENARIOS_KEY, JSON.stringify(savedScenarios));
    } catch {
      // ignore storage quota failures
    }
  }, [savedScenarios]);

  const activeRecords = uploadedRecords ?? syntheticRecords;
  const datasetSourceLabel = importReport
    ? `CSV: ${importReport.fileName}`
    : `Synthetic 56-day dataset · ${routes.length} route${routes.length === 1 ? '' : 's'}`;

  // Run genuine chronological forecasting whenever data, model, routes, or weekday/weekend target changes
  const forecast = useMemo(
    () => runDemandForecasting(activeRecords, selectedModel, scenario.targetDayType, routes),
    [activeRecords, selectedModel, scenario.targetDayType, routes]
  );

  // Run constrained baseline vs optimized fleet allocation + discrete-event queue simulation
  const comparison = useMemo(
    () => runFleetOptimization(forecast.futureForecasts, scenario, routes),
    [forecast.futureForecasts, scenario, routes]
  );

  const alerts = useMemo(
    () => computeOperationalAlerts(scenario, comparison, routes),
    [scenario, comparison, routes]
  );

  const handleDismissAlert = (id: string) => {
    setDismissedAlertIds((prev) => ({ ...prev, [id]: true }));
  };

  const handleResetDismissedAlerts = () => {
    setDismissedAlertIds({});
  };

  const handleSaveStop = (stop: BusStop, isNew: boolean) => {
    setNetwork((prev) => ({
      ...prev,
      stops: isNew
        ? [...prev.stops, stop]
        : prev.stops.map((s) => (s.id === stop.id ? stop : s)),
    }));
  };

  const handleDeleteStop = (stopId: string) => {
    setNetwork((prev) => ({
      stops: prev.stops.filter((s) => s.id !== stopId),
      routes: prev.routes.map((r) => ({
        ...r,
        stopIds: r.stopIds.filter((id) => id !== stopId),
      })),
    }));
  };

  const handleSaveRoute = (route: BusRoute, isNew: boolean) => {
    setNetwork((prev) => ({
      ...prev,
      routes: isNew
        ? [...prev.routes, route]
        : prev.routes.map((r) => (r.id === route.id ? route : r)),
    }));
  };

  const handleDeleteRoute = (routeId: string) => {
    setNetwork((prev) => ({
      ...prev,
      routes: prev.routes.filter((r) => r.id !== routeId),
    }));
    setScenario((prev) => {
      const nextMults = { ...prev.routeDemandMultipliers };
      delete nextMults[routeId];
      return {
        ...prev,
        disabledRouteIds: prev.disabledRouteIds.filter((id) => id !== routeId),
        routeDemandMultipliers: nextMults,
      };
    });
  };

  const handleResetNetwork = () => {
    setNetwork({ stops: BUS_STOPS, routes: BUS_ROUTES });
    setScenario((prev) => ({
      ...prev,
      disabledRouteIds: prev.disabledRouteIds.filter((id) => BUS_ROUTES.some((r) => r.id === id)),
    }));
  };

  const handleUploadRecords = (records: DemandRecord[], report: CsvImportReport) => {
    setUploadedRecords(records);
    setImportReport(report);
  };

  const handleResetSynthetic = () => {
    setUploadedRecords(null);
    setImportReport(null);
  };

  const handleToggleRouteDisabled = (routeId: string) => {
    setScenario((prev) => {
      const exists = prev.disabledRouteIds.includes(routeId);
      const next = exists
        ? prev.disabledRouteIds.filter((id) => id !== routeId)
        : [...prev.disabledRouteIds, routeId];
      return { ...prev, name: 'Custom Scenario', disabledRouteIds: next };
    });
  };

  const handleSaveScenario = (cfg: ScenarioConfig) => {
    setSavedScenarios((prev) => {
      const filtered = prev.filter((s) => s.name !== cfg.name);
      return [cfg, ...filtered].slice(0, 8);
    });
    setScenario(cfg);
  };

  const handleDeleteScenario = (name: string) => {
    setSavedScenarios((prev) => prev.filter((s) => s.name !== name));
  };

  const handleExportAllocation = () => {
    const header = [
      'Time Window',
      'Route ID',
      'Route Name',
      'Status',
      'Effective Demand',
      'Baseline Buses',
      'Optimized Buses',
      'Trips',
      'Headway (min)',
      'Total Capacity',
      'Load Factor (%)',
      'Baseline Wait (min)',
      'Optimized Wait (min)',
      'Unmet Riders',
      'Repositioned In',
      'Est Cost (INR)',
    ].join(',');

    const lines = comparison.optimized.allocations.map((opt) => {
      const base = comparison.baseline.allocations.find(
        (a) => a.routeId === opt.routeId && a.timeWindow === opt.timeWindow
      );
      const routeName = routes.find((r) => r.id === opt.routeId)?.name ?? opt.routeId;
      return [
        opt.timeWindow,
        opt.routeId,
        `"${routeName}"`,
        opt.isDisabled ? 'Disabled' : 'Active',
        opt.effectiveDemand,
        base?.buses ?? 0,
        opt.buses,
        opt.trips,
        opt.headwayMin ?? '',
        opt.totalCapacity,
        opt.loadFactorPct,
        base?.avgWaitMin ?? 0,
        opt.avgWaitMin,
        opt.unmetPassengers,
        opt.repositionedIn,
        opt.operatingCost,
      ].join(',');
    });

    downloadTextFile(
      `fleetpulse_allocation_${forecast.targetDateLabel}.csv`,
      `${header}\n${lines.join('\n')}`
    );
  };

  return (
    <>
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <LayoutShell
        activeScreen={activeScreen}
        onSelectScreen={setActiveScreen}
        scenario={scenario}
        datasetSourceLabel={datasetSourceLabel}
        onExportAllocation={handleExportAllocation}
        alerts={alerts}
        dismissedAlertIds={dismissedAlertIds}
        onDismissAlert={handleDismissAlert}
        onResetDismissedAlerts={handleResetDismissedAlerts}
      >
      {activeScreen === 'overview' && (
        <OverviewScreen
          routes={routes}
          scenario={scenario}
          forecast={forecast}
          comparison={comparison}
          onNavigate={setActiveScreen}
        />
      )}
      {activeScreen === 'forecast' && (
        <ForecastScreen
          routes={routes}
          records={activeRecords}
          forecast={forecast}
          selectedModel={selectedModel}
          onSelectModel={setSelectedModel}
          onUploadRecords={handleUploadRecords}
          onResetSynthetic={handleResetSynthetic}
          importReport={importReport}
        />
      )}
      {activeScreen === 'network' && (
        <NetworkScreen
          stops={stops}
          routes={routes}
          scenario={scenario}
          comparison={comparison}
          onToggleRouteDisabled={handleToggleRouteDisabled}
        />
      )}
      {activeScreen === 'optimizer' && (
        <OptimizerScreen routes={routes} scenario={scenario} forecast={forecast} comparison={comparison} />
      )}
      {activeScreen === 'simulator' && (
        <SimulatorScreen
          routes={routes}
          scenario={scenario}
          onUpdateScenario={setScenario}
          comparison={comparison}
          savedScenarios={savedScenarios}
          onSaveScenario={handleSaveScenario}
          onDeleteScenario={handleDeleteScenario}
          onNavigate={setActiveScreen}
        />
      )}
      {activeScreen === 'analytics' && (
        <AnalyticsScreen scenario={scenario} forecast={forecast} comparison={comparison} />
      )}
      {activeScreen === 'manage' && (
        <ManageNetworkScreen
          stops={stops}
          routes={routes}
          onSaveStop={handleSaveStop}
          onDeleteStop={handleDeleteStop}
          onSaveRoute={handleSaveRoute}
          onDeleteRoute={handleDeleteRoute}
          onResetDefaults={handleResetNetwork}
          onNavigate={setActiveScreen}
        />
      )}
      </LayoutShell>
    </>
  );
}
