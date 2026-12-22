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
import { DEFAULT_SCENARIO, generateSyntheticDemand, ROUTE_MAP } from './data/networkData';
import { downloadTextFile } from './lib/csvParser';
import { runDemandForecasting } from './lib/forecaster';
import { runFleetOptimization } from './lib/optimizer';
import {
  CsvImportReport,
  DemandRecord,
  ForecastModelType,
  ScenarioConfig,
  ScreenId,
} from './types/transit';

const SAVED_SCENARIOS_KEY = 'fleetpulse_saved_scenarios_v2';

export default function App() {
  const [activeScreen, setActiveScreen] = useState<ScreenId>('overview');
  const [selectedModel, setSelectedModel] = useState<ForecastModelType>('ridge');
  const [scenario, setScenario] = useState<ScenarioConfig>(DEFAULT_SCENARIO);

  // Synthetic 56-day dataset generated deterministically on startup
  const syntheticRecords = useMemo(() => generateSyntheticDemand(56, 20261222), []);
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
    : 'Synthetic 56-day dataset · 5 routes';

  // Run genuine chronological forecasting whenever data, model, or weekday/weekend target changes
  const forecast = useMemo(
    () => runDemandForecasting(activeRecords, selectedModel, scenario.targetDayType),
    [activeRecords, selectedModel, scenario.targetDayType]
  );

  // Run constrained baseline vs optimized fleet allocation + discrete-event queue simulation
  const comparison = useMemo(
    () => runFleetOptimization(forecast.futureForecasts, scenario),
    [forecast.futureForecasts, scenario]
  );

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
      'Est Cost ($)',
    ].join(',');

    const lines = comparison.optimized.allocations.map((opt) => {
      const base = comparison.baseline.allocations.find(
        (a) => a.routeId === opt.routeId && a.timeWindow === opt.timeWindow
      );
      const routeName = ROUTE_MAP[opt.routeId]?.name ?? opt.routeId;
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
    <LayoutShell
      activeScreen={activeScreen}
      onSelectScreen={setActiveScreen}
      scenario={scenario}
      datasetSourceLabel={datasetSourceLabel}
      onExportAllocation={handleExportAllocation}
    >
      {activeScreen === 'overview' && (
        <OverviewScreen
          scenario={scenario}
          forecast={forecast}
          comparison={comparison}
          onNavigate={setActiveScreen}
        />
      )}
      {activeScreen === 'forecast' && (
        <ForecastScreen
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
          scenario={scenario}
          comparison={comparison}
          onToggleRouteDisabled={handleToggleRouteDisabled}
        />
      )}
      {activeScreen === 'optimizer' && (
        <OptimizerScreen scenario={scenario} forecast={forecast} comparison={comparison} />
      )}
      {activeScreen === 'simulator' && (
        <SimulatorScreen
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
    </LayoutShell>
  );
}
