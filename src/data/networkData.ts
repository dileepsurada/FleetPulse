import { BusRoute, BusStop, DemandRecord, ScenarioConfig, TimeWindowId, TimeWindowMeta } from '../types/transit';

export const TIME_WINDOWS: TimeWindowMeta[] = [
  { id: 'morning', label: 'Morning Peak', shortLabel: 'Morning', range: '06:00–10:00', durationMinutes: 240, hours: 4 },
  { id: 'afternoon', label: 'Afternoon Midday', shortLabel: 'Afternoon', range: '10:00–14:00', durationMinutes: 240, hours: 4 },
  { id: 'evening', label: 'Evening Peak', shortLabel: 'Evening', range: '14:00–19:00', durationMinutes: 300, hours: 5 },
  { id: 'night', label: 'Night Off-Peak', shortLabel: 'Night', range: '19:00–22:00', durationMinutes: 180, hours: 3 },
];

export const TIME_WINDOW_MAP: Record<TimeWindowId, TimeWindowMeta> = TIME_WINDOWS.reduce(
  (acc, tw) => {
    acc[tw.id] = tw;
    return acc;
  },
  {} as Record<TimeWindowId, TimeWindowMeta>
);

// 18 stops positioned along real Portland, OR corridors for clean OSM rendering
export const BUS_STOPS: BusStop[] = [
  { id: 'S01', name: 'Central Station', lat: 45.5236, lng: -122.6775, zone: 'Downtown', isHub: true },
  { id: 'S02', name: 'Pearl District', lat: 45.5284, lng: -122.6838, zone: 'Downtown' },
  { id: 'S03', name: 'Riverfront Quay', lat: 45.5192, lng: -122.6708, zone: 'Waterfront' },
  { id: 'S04', name: 'Burnside Market', lat: 45.5230, lng: -122.6602, zone: 'Inner East' },
  { id: 'S05', name: 'Civic Plaza', lat: 45.5153, lng: -122.6789, zone: 'Downtown', isHub: true },
  { id: 'S06', name: 'Museum Quarter', lat: 45.5162, lng: -122.6841, zone: 'West End' },
  { id: 'S07', name: 'Goose Hollow', lat: 45.5205, lng: -122.6948, zone: 'West End' },
  { id: 'S08', name: 'St. Johns Overpass', lat: 45.5378, lng: -122.6912, zone: 'Northwest' },
  { id: 'S09', name: 'Eastbridge Hub', lat: 45.5256, lng: -122.6480, zone: 'Inner East', isHub: true },
  { id: 'S10', name: 'Laurelhurst Park', lat: 45.5218, lng: -122.6285, zone: 'Eastside' },
  { id: 'S11', name: 'Hollywood Transit', lat: 45.5349, lng: -122.6238, zone: 'Northeast' },
  { id: 'S12', name: 'Tech Park Terminal', lat: 45.5396, lng: -122.6495, zone: 'Northeast', isHub: true },
  { id: 'S13', name: 'North Depot', lat: 45.5458, lng: -122.6652, zone: 'North' },
  { id: 'S14', name: 'Hawthorne Row', lat: 45.5122, lng: -122.6524, zone: 'Southeast' },
  { id: 'S15', name: 'University Commons', lat: 45.5110, lng: -122.6836, zone: 'South', isHub: true },
  { id: 'S16', name: 'South Waterfront', lat: 45.5021, lng: -122.6716, zone: 'South' },
  { id: 'S17', name: 'Sellwood Bridge', lat: 45.4956, lng: -122.6624, zone: 'Southeast' },
  { id: 'S18', name: 'Division Medical', lat: 45.5048, lng: -122.6362, zone: 'Southeast' },
];

export const STOP_MAP: Record<string, BusStop> = BUS_STOPS.reduce(
  (acc, stop) => {
    acc[stop.id] = stop;
    return acc;
  },
  {} as Record<string, BusStop>
);

// 5 interconnected bus routes summing to 20 baseline buses (rigid 4 buses/route fixed allocation)
export const BUS_ROUTES: BusRoute[] = [
  {
    id: 'R1',
    code: 'R1',
    name: 'Central–Tech Express',
    corridor: 'Downtown · Inner East · Tech Park',
    color: '#2563EB', // Royal Blue
    stopIds: ['S01', 'S04', 'S09', 'S12', 'S13', 'S02', 'S01'],
    distanceKm: 11.4,
    travelDurationMin: 28,
    roundTripDurationMin: 64,
    minBuses: 2,
    baselineBuses: 4,
    importance: 'High',
    repositioningMin: 12,
    description: 'High-volume commuter trunk linking Central Station and Eastbridge with the northeast Tech Park campus.',
  },
  {
    id: 'R2',
    code: 'R2',
    name: 'University–Civic Line',
    corridor: 'University · Civic Plaza · Pearl',
    color: '#0D9488', // Deep Teal
    stopIds: ['S16', 'S15', 'S05', 'S06', 'S07', 'S02', 'S01'],
    distanceKm: 9.2,
    travelDurationMin: 24,
    roundTripDurationMin: 56,
    minBuses: 2,
    baselineBuses: 4,
    importance: 'High',
    repositioningMin: 10,
    description: 'Student and office corridor feeding Civic Plaza, Museum Quarter, and downtown rail transfers.',
  },
  {
    id: 'R3',
    code: 'R3',
    name: 'Eastside Arterial',
    corridor: 'Civic Plaza · Hawthorne · Hollywood',
    color: '#EA580C', // Vivid Orange
    stopIds: ['S05', 'S03', 'S14', 'S18', 'S10', 'S11', 'S09'],
    distanceKm: 13.6,
    travelDurationMin: 34,
    roundTripDurationMin: 76,
    minBuses: 2,
    baselineBuses: 4,
    importance: 'Medium',
    repositioningMin: 16,
    description: 'Crosstown connector serving residential neighborhoods, medical centers, and Eastbridge interchange.',
  },
  {
    id: 'R4',
    code: 'R4',
    name: 'Riverfront Connector',
    corridor: 'North Depot · Central · Sellwood',
    color: '#7C3AED', // Violet
    stopIds: ['S13', 'S01', 'S03', 'S05', 'S15', 'S16', 'S17'],
    distanceKm: 10.8,
    travelDurationMin: 27,
    roundTripDurationMin: 60,
    minBuses: 2,
    baselineBuses: 4,
    importance: 'Medium',
    repositioningMin: 14,
    description: 'North–south riverfront corridor carrying steady midday shoppers, commuters, and weekend riders.',
  },
  {
    id: 'R5',
    code: 'R5',
    name: 'Northwest Loop',
    corridor: 'Central · Pearl · St. Johns · Depot',
    color: '#0891B2', // Bright Cyan-Teal
    stopIds: ['S01', 'S02', 'S08', 'S13', 'S12'],
    distanceKm: 8.5,
    travelDurationMin: 22,
    roundTripDurationMin: 50,
    minBuses: 1,
    baselineBuses: 4,
    importance: 'Standard',
    repositioningMin: 12,
    description: 'Lower-density industrial and northwest residential shuttle with off-peak surplus capacity.',
  },
];

export const ROUTE_MAP: Record<string, BusRoute> = BUS_ROUTES.reduce(
  (acc, route) => {
    acc[route.id] = route;
    return acc;
  },
  {} as Record<string, BusRoute>
);

export const DEFAULT_ROUTE_MULTIPLIERS: Record<string, number> = {
  R1: 1.0,
  R2: 1.0,
  R3: 1.0,
  R4: 1.0,
  R5: 1.0,
};

export const DEFAULT_SCENARIO: ScenarioConfig = {
  name: 'Standard Operations Baseline',
  fleetSize: 20,
  busCapacity: 55,
  demandMultiplier: 1.0,
  routeDemandMultipliers: { ...DEFAULT_ROUTE_MULTIPLIERS },
  peakSurgeMode: false,
  targetDayType: 'weekday',
  disabledRouteIds: [],
  costPerKm: 4.2,
  maxRepositionPenalty: 0.45,
};

// Map stops to routes that serve them (for shared stop identification and graph topology)
export function getRoutesForStop(stopId: string): BusRoute[] {
  return BUS_ROUTES.filter((r) => r.stopIds.includes(stopId));
}

export function getSharedStops(): Array<{ stop: BusStop; routes: BusRoute[] }> {
  return BUS_STOPS.map((stop) => ({
    stop,
    routes: getRoutesForStop(stop.id),
  })).filter((item) => item.routes.length >= 2);
}

// Connected routes via shared stops (used for disruption spillover)
export function getConnectedRouteIds(routeId: string): string[] {
  const target = ROUTE_MAP[routeId];
  if (!target) return [];
  const connected = new Set<string>();
  target.stopIds.forEach((stopId) => {
    BUS_ROUTES.forEach((r) => {
      if (r.id !== routeId && r.stopIds.includes(stopId)) {
        connected.add(r.id);
      }
    });
  });
  return Array.from(connected);
}

// Deterministic seeded PRNG (Mulberry32) so synthetic datasets stay reproducible
function createRng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussianNoise(rng: () => number): number {
  const u = Math.max(1e-6, rng());
  const v = Math.max(1e-6, rng());
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

/**
 * Documented Synthetic Demand Assumptions:
 * - 56 historical days (42 training / 14 held-out chronological test)
 * - Route R1 (Central–Tech Express) & R2 (University–Civic) carry heavy weekday morning/evening peaks
 * - Route R3 (Eastside Arterial) peaks moderately during afternoon & evening
 * - Route R4 (Riverfront Connector) grows on weekends with recreational travel
 * - Route R5 (Northwest Loop) has lower overall demand, making it a strong reallocation donor
 */
const BASE_DEMAND_TABLE: Record<string, Record<TimeWindowId, { weekday: number; weekend: number }>> = {
  R1: {
    morning: { weekday: 840, weekend: 290 },
    afternoon: { weekday: 690, weekend: 480 },
    evening: { weekday: 880, weekend: 340 },
    night: { weekday: 210, weekend: 170 },
  },
  R2: {
    morning: { weekday: 760, weekend: 260 },
    afternoon: { weekday: 740, weekend: 510 },
    evening: { weekday: 720, weekend: 360 },
    night: { weekday: 240, weekend: 190 },
  },
  R3: {
    morning: { weekday: 410, weekend: 210 },
    afternoon: { weekday: 520, weekend: 440 },
    evening: { weekday: 540, weekend: 320 },
    night: { weekday: 145, weekend: 120 },
  },
  R4: {
    morning: { weekday: 280, weekend: 270 },
    afternoon: { weekday: 390, weekend: 580 },
    evening: { weekday: 320, weekend: 410 },
    night: { weekday: 120, weekend: 155 },
  },
  R5: {
    morning: { weekday: 190, weekend: 110 },
    afternoon: { weekday: 210, weekend: 145 },
    evening: { weekday: 175, weekend: 125 },
    night: { weekday: 80, weekend: 65 },
  },
};

export function generateSyntheticDemand(totalDays = 56, seed = 20261222): DemandRecord[] {
  const rng = createRng(seed);
  const records: DemandRecord[] = [];
  const startDate = new Date('2026-10-26T00:00:00Z');
  const trainCutoff = Math.floor(totalDays * 0.75); // 42 train / 14 test

  const dowFactor: Record<number, number> = {
    0: 0.92, // Sun
    1: 1.03, // Mon
    2: 1.07, // Tue
    3: 1.06, // Wed
    4: 1.04, // Thu
    5: 0.96, // Fri
    6: 1.08, // Sat
  };

  for (let d = 0; d < totalDays; d++) {
    const dt = new Date(startDate.getTime() + d * 86400000);
    const isoDate = dt.toISOString().slice(0, 10);
    const dayOfWeek = dt.getUTCDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const trendFactor = 1 + (d / totalDays) * 0.06; // subtle 6% ridership growth over 8 weeks
    const split: 'train' | 'test' = d < trainCutoff ? 'train' : 'test';

    // Correlated daily weather/event shock across network
    const dailyShock = 1 + gaussianNoise(rng) * 0.045;

    for (const route of BUS_ROUTES) {
      for (const tw of TIME_WINDOWS) {
        const base = isWeekend
          ? BASE_DEMAND_TABLE[route.id][tw.id].weekend
          : BASE_DEMAND_TABLE[route.id][tw.id].weekday;
        const routeNoise = 1 + gaussianNoise(rng) * 0.068;
        const count = Math.max(
          45,
          Math.round(base * (dowFactor[dayOfWeek] ?? 1) * trendFactor * dailyShock * routeNoise)
        );
        records.push({
          date: isoDate,
          routeId: route.id,
          timeWindow: tw.id,
          passengerCount: count,
          dayOfWeek,
          isWeekend,
          split,
          source: 'synthetic',
        });
      }
    }
  }

  return records;
}
