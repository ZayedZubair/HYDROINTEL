import type { KPLocation, HistoricalRecord } from '../types';

export const KP_LOCATIONS: KPLocation[] = [
  {
    id: 'peshawar',
    name: 'Peshawar',
    district: 'Peshawar District',
    riverBasin: 'Kabul River & Bara Nullah Basin',
    lat: 34.0151,
    lng: 71.5249,
    elevationM: 359,
    baselineRisk: 'Moderate',
    baselineRainfallMm: 62,
    baselineRiverLevelM: 3.1,
    baselineSoilMoisturePct: 54,
    vulnerabilityNotes:
      'Urban surface runoff along Budhni and Bara nullahs can rise rapidly during intense monsoon cloudbursts.',
    historicalContext:
      'Historically susceptible to localized urban flash flooding and spillover across low-lying peri-urban corridors during peak July–August monsoon spells.',
    dataSource: 'Demonstration Baseline (Not Live Sensor Data)',
    lastUpdated: 'Illustrative Reference Baseline',
  },
  {
    id: 'nowshera',
    name: 'Nowshera',
    district: 'Nowshera District',
    riverBasin: 'Kabul River Lower Floodplain',
    lat: 34.0153,
    lng: 71.9747,
    elevationM: 290,
    baselineRisk: 'High',
    baselineRainfallMm: 88,
    baselineRiverLevelM: 5.4,
    baselineSoilMoisturePct: 68,
    vulnerabilityNotes:
      'Downstream convergence of Kabul, Swat, and Kalpani flows elevates overbank flood exposure along riverside settlements.',
    historicalContext:
      'Repeatedly impacted by major monsoon riverine floods (notably 2010 and 2022) when upstream catchment rainfall and glacial melt coincide.',
    dataSource: 'Demonstration Baseline (Not Live Sensor Data)',
    lastUpdated: 'Illustrative Reference Baseline',
  },
  {
    id: 'charsadda',
    name: 'Charsadda',
    district: 'Charsadda District',
    riverBasin: 'Swat–Kabul River Confluence',
    lat: 34.1482,
    lng: 71.7406,
    elevationM: 276,
    baselineRisk: 'High',
    baselineRainfallMm: 84,
    baselineRiverLevelM: 4.9,
    baselineSoilMoisturePct: 66,
    vulnerabilityNotes:
      'Agricultural plains situated directly at the confluence of the Swat, Jindi, and Kabul rivers face compounded inflow pressure.',
    historicalContext:
      'Riverine embankments and rural transport links near Shabqadar and Sardaryab have historically experienced high discharge surges during late monsoon.',
    dataSource: 'Demonstration Baseline (Not Live Sensor Data)',
    lastUpdated: 'Illustrative Reference Baseline',
  },
  {
    id: 'swat',
    name: 'Swat',
    district: 'Swat District (Mingora)',
    riverBasin: 'Upper Swat River Valley',
    lat: 34.7717,
    lng: 72.3602,
    elevationM: 984,
    baselineRisk: 'Severe',
    baselineRainfallMm: 118,
    baselineRiverLevelM: 6.2,
    baselineSoilMoisturePct: 74,
    vulnerabilityNotes:
      'Steep mountain gradients accelerate flash-flood velocity, carrying debris and threatening riverbank roads and bridges.',
    historicalContext:
      'Upper catchment combines intense orographic rainfall with rapid snow and glacier melt, producing sudden discharge spikes that also feed downstream Charsadda and Nowshera.',
    dataSource: 'Demonstration Baseline (Not Live Sensor Data)',
    lastUpdated: 'Illustrative Reference Baseline',
  },
  {
    id: 'mardan',
    name: 'Mardan',
    district: 'Mardan District',
    riverBasin: 'Kalpani Nullah & Bagh-e-Iram Drainage',
    lat: 34.1986,
    lng: 72.0404,
    elevationM: 283,
    baselineRisk: 'Moderate',
    baselineRainfallMm: 58,
    baselineRiverLevelM: 2.9,
    baselineSoilMoisturePct: 52,
    vulnerabilityNotes:
      'Blocked urban drains and seasonal streams converging into Kalpani Nullah drive localized waterlogging after heavy showers.',
    historicalContext:
      'Primarily exposed to storm-water drainage congestion and moderate seasonal swelling along agricultural canal networks.',
    dataSource: 'Demonstration Baseline (Not Live Sensor Data)',
    lastUpdated: 'Illustrative Reference Baseline',
  },
  {
    id: 'di-khan',
    name: 'Dera Ismail Khan',
    district: 'Dera Ismail Khan District',
    riverBasin: 'Indus River & Sulaiman Hill Torrents',
    lat: 31.8326,
    lng: 70.9024,
    elevationM: 165,
    baselineRisk: 'High',
    baselineRainfallMm: 79,
    baselineRiverLevelM: 5.1,
    baselineSoilMoisturePct: 61,
    vulnerabilityNotes:
      'Dual flood exposure from broad Indus River discharge and fast-moving Rod-Kohi hill torrents descending from western ranges.',
    historicalContext:
      'Low-lying southern plain receives cumulative upstream Indus flow alongside seasonal torrential runoff, particularly in July and August.',
    dataSource: 'Demonstration Baseline (Not Live Sensor Data)',
    lastUpdated: 'Illustrative Reference Baseline',
  },
];

export const KP_LOCATION_NAMES = KP_LOCATIONS.map((l) => l.name);

export function findLocationMeta(name: string): KPLocation {
  const normalized = name.trim().toLowerCase();
  const found = KP_LOCATIONS.find(
    (loc) =>
      loc.name.toLowerCase() === normalized ||
      loc.id === normalized ||
      normalized.includes(loc.name.toLowerCase())
  );
  return found || KP_LOCATIONS[0];
}

// Illustrative educational dataset representing seasonal patterns across KP districts (2022–2025).
// Explicitly labeled as Demonstration / Sample Data — NOT official PMD or NDMA station readings.
export const SAMPLE_HISTORICAL_RECORDS: HistoricalRecord[] = [
  { date: '2022-06-15', location: 'Peshawar', rainfall_mm: 24, river_level_m: 1.9, soil_moisture_pct: 36, humidity_pct: 48, temperature_c: 39, flood_occurred: 'No', drainage_condition: 'Average' },
  { date: '2022-07-15', location: 'Peshawar', rainfall_mm: 92, river_level_m: 3.8, soil_moisture_pct: 69, humidity_pct: 76, temperature_c: 34, flood_occurred: 'No', drainage_condition: 'Average' },
  { date: '2022-08-15', location: 'Peshawar', rainfall_mm: 138, river_level_m: 5.4, soil_moisture_pct: 84, humidity_pct: 88, temperature_c: 30, flood_occurred: 'Yes', drainage_condition: 'Poor' },
  { date: '2022-09-15', location: 'Peshawar', rainfall_mm: 46, river_level_m: 2.5, soil_moisture_pct: 49, humidity_pct: 61, temperature_c: 32, flood_occurred: 'No', drainage_condition: 'Average' },
  { date: '2022-06-15', location: 'Nowshera', rainfall_mm: 30, river_level_m: 2.6, soil_moisture_pct: 40, humidity_pct: 51, temperature_c: 40, flood_occurred: 'No', drainage_condition: 'Average' },
  { date: '2022-07-15', location: 'Nowshera', rainfall_mm: 112, river_level_m: 5.5, soil_moisture_pct: 76, humidity_pct: 80, temperature_c: 35, flood_occurred: 'Yes', drainage_condition: 'Poor' },
  { date: '2022-08-15', location: 'Nowshera', rainfall_mm: 174, river_level_m: 8.1, soil_moisture_pct: 92, humidity_pct: 91, temperature_c: 29, flood_occurred: 'Yes', drainage_condition: 'Poor' },
  { date: '2022-09-15', location: 'Nowshera', rainfall_mm: 52, river_level_m: 3.4, soil_moisture_pct: 56, humidity_pct: 65, temperature_c: 33, flood_occurred: 'No', drainage_condition: 'Average' },
  { date: '2022-07-15', location: 'Charsadda', rainfall_mm: 108, river_level_m: 5.2, soil_moisture_pct: 74, humidity_pct: 79, temperature_c: 34, flood_occurred: 'Yes', drainage_condition: 'Poor' },
  { date: '2022-08-15', location: 'Charsadda', rainfall_mm: 162, river_level_m: 7.4, soil_moisture_pct: 90, humidity_pct: 89, temperature_c: 30, flood_occurred: 'Yes', drainage_condition: 'Poor' },
  { date: '2022-07-15', location: 'Swat', rainfall_mm: 146, river_level_m: 6.4, soil_moisture_pct: 82, humidity_pct: 83, temperature_c: 25, flood_occurred: 'Yes', drainage_condition: 'Average' },
  { date: '2022-08-15', location: 'Swat', rainfall_mm: 210, river_level_m: 8.9, soil_moisture_pct: 94, humidity_pct: 92, temperature_c: 22, flood_occurred: 'Yes', drainage_condition: 'Poor' },
  { date: '2022-08-15', location: 'Mardan', rainfall_mm: 98, river_level_m: 3.9, soil_moisture_pct: 71, humidity_pct: 78, temperature_c: 31, flood_occurred: 'No', drainage_condition: 'Average' },
  { date: '2022-08-15', location: 'Dera Ismail Khan', rainfall_mm: 158, river_level_m: 7.8, soil_moisture_pct: 87, humidity_pct: 86, temperature_c: 33, flood_occurred: 'Yes', drainage_condition: 'Poor' },
  { date: '2023-05-15', location: 'Peshawar', rainfall_mm: 18, river_level_m: 1.6, soil_moisture_pct: 29, humidity_pct: 40, temperature_c: 37, flood_occurred: 'No', drainage_condition: 'Good' },
  { date: '2023-06-15', location: 'Peshawar', rainfall_mm: 32, river_level_m: 2.0, soil_moisture_pct: 39, humidity_pct: 52, temperature_c: 38, flood_occurred: 'No', drainage_condition: 'Average' },
  { date: '2023-07-15', location: 'Peshawar', rainfall_mm: 78, river_level_m: 3.2, soil_moisture_pct: 61, humidity_pct: 73, temperature_c: 34, flood_occurred: 'No', drainage_condition: 'Average' },
  { date: '2023-08-15', location: 'Peshawar', rainfall_mm: 88, river_level_m: 3.6, soil_moisture_pct: 66, humidity_pct: 77, temperature_c: 32, flood_occurred: 'No', drainage_condition: 'Average' },
  { date: '2023-09-15', location: 'Peshawar', rainfall_mm: 29, river_level_m: 2.1, soil_moisture_pct: 41, humidity_pct: 54, temperature_c: 33, flood_occurred: 'No', drainage_condition: 'Good' },
  { date: '2023-07-15', location: 'Nowshera', rainfall_mm: 94, river_level_m: 4.9, soil_moisture_pct: 68, humidity_pct: 75, temperature_c: 35, flood_occurred: 'No', drainage_condition: 'Average' },
  { date: '2023-08-15', location: 'Nowshera', rainfall_mm: 121, river_level_m: 6.1, soil_moisture_pct: 79, humidity_pct: 84, temperature_c: 31, flood_occurred: 'Yes', drainage_condition: 'Poor' },
  { date: '2023-07-15', location: 'Swat', rainfall_mm: 128, river_level_m: 5.8, soil_moisture_pct: 76, humidity_pct: 80, temperature_c: 24, flood_occurred: 'Yes', drainage_condition: 'Average' },
  { date: '2023-08-15', location: 'Swat', rainfall_mm: 134, river_level_m: 6.0, soil_moisture_pct: 79, humidity_pct: 82, temperature_c: 23, flood_occurred: 'Yes', drainage_condition: 'Average' },
  { date: '2023-07-15', location: 'Charsadda', rainfall_mm: 82, river_level_m: 4.1, soil_moisture_pct: 64, humidity_pct: 74, temperature_c: 34, flood_occurred: 'No', drainage_condition: 'Average' },
  { date: '2023-08-15', location: 'Charsadda', rainfall_mm: 118, river_level_m: 5.8, soil_moisture_pct: 78, humidity_pct: 82, temperature_c: 31, flood_occurred: 'Yes', drainage_condition: 'Poor' },
  { date: '2023-07-15', location: 'Mardan', rainfall_mm: 64, river_level_m: 2.7, soil_moisture_pct: 55, humidity_pct: 69, temperature_c: 33, flood_occurred: 'No', drainage_condition: 'Good' },
  { date: '2023-08-15', location: 'Mardan', rainfall_mm: 74, river_level_m: 3.1, soil_moisture_pct: 59, humidity_pct: 72, temperature_c: 32, flood_occurred: 'No', drainage_condition: 'Average' },
  { date: '2023-07-15', location: 'Dera Ismail Khan', rainfall_mm: 86, river_level_m: 4.6, soil_moisture_pct: 61, humidity_pct: 71, temperature_c: 36, flood_occurred: 'No', drainage_condition: 'Average' },
  { date: '2023-08-15', location: 'Dera Ismail Khan', rainfall_mm: 119, river_level_m: 5.9, soil_moisture_pct: 74, humidity_pct: 78, temperature_c: 34, flood_occurred: 'Yes', drainage_condition: 'Poor' },
  { date: '2024-06-15', location: 'Peshawar', rainfall_mm: 21, river_level_m: 1.8, soil_moisture_pct: 34, humidity_pct: 46, temperature_c: 40, flood_occurred: 'No', drainage_condition: 'Good' },
  { date: '2024-07-15', location: 'Peshawar', rainfall_mm: 69, river_level_m: 3.0, soil_moisture_pct: 58, humidity_pct: 70, temperature_c: 35, flood_occurred: 'No', drainage_condition: 'Average' },
  { date: '2024-08-15', location: 'Peshawar', rainfall_mm: 116, river_level_m: 4.8, soil_moisture_pct: 77, humidity_pct: 84, temperature_c: 31, flood_occurred: 'Yes', drainage_condition: 'Poor' },
  { date: '2024-07-15', location: 'Nowshera', rainfall_mm: 89, river_level_m: 4.7, soil_moisture_pct: 66, humidity_pct: 76, temperature_c: 35, flood_occurred: 'No', drainage_condition: 'Average' },
  { date: '2024-08-15', location: 'Nowshera', rainfall_mm: 149, river_level_m: 7.2, soil_moisture_pct: 86, humidity_pct: 88, temperature_c: 30, flood_occurred: 'Yes', drainage_condition: 'Poor' },
  { date: '2024-07-15', location: 'Charsadda', rainfall_mm: 91, river_level_m: 4.6, soil_moisture_pct: 69, humidity_pct: 77, temperature_c: 34, flood_occurred: 'No', drainage_condition: 'Average' },
  { date: '2024-08-15', location: 'Charsadda', rainfall_mm: 136, river_level_m: 6.4, soil_moisture_pct: 83, humidity_pct: 86, temperature_c: 30, flood_occurred: 'Yes', drainage_condition: 'Poor' },
  { date: '2024-07-15', location: 'Swat', rainfall_mm: 115, river_level_m: 5.4, soil_moisture_pct: 72, humidity_pct: 79, temperature_c: 24, flood_occurred: 'Yes', drainage_condition: 'Average' },
  { date: '2024-08-15', location: 'Swat', rainfall_mm: 178, river_level_m: 7.7, soil_moisture_pct: 89, humidity_pct: 90, temperature_c: 21, flood_occurred: 'Yes', drainage_condition: 'Poor' },
  { date: '2024-08-15', location: 'Mardan', rainfall_mm: 81, river_level_m: 3.4, soil_moisture_pct: 63, humidity_pct: 75, temperature_c: 32, flood_occurred: 'No', drainage_condition: 'Average' },
  { date: '2024-08-15', location: 'Dera Ismail Khan', rainfall_mm: 132, river_level_m: 6.6, soil_moisture_pct: 79, humidity_pct: 82, temperature_c: 33, flood_occurred: 'Yes', drainage_condition: 'Poor' },
  { date: '2025-05-15', location: 'Swat', rainfall_mm: 42, river_level_m: 2.8, soil_moisture_pct: 47, humidity_pct: 58, temperature_c: 22, flood_occurred: 'No', drainage_condition: 'Good' },
  { date: '2025-06-15', location: 'Nowshera', rainfall_mm: 36, river_level_m: 2.9, soil_moisture_pct: 44, humidity_pct: 56, temperature_c: 39, flood_occurred: 'No', drainage_condition: 'Average' },
  { date: '2025-07-15', location: 'Peshawar', rainfall_mm: 83, river_level_m: 3.5, soil_moisture_pct: 63, humidity_pct: 75, temperature_c: 33, flood_occurred: 'No', drainage_condition: 'Average' },
  { date: '2025-07-15', location: 'Nowshera', rainfall_mm: 104, river_level_m: 5.3, soil_moisture_pct: 73, humidity_pct: 79, temperature_c: 34, flood_occurred: 'Yes', drainage_condition: 'Average' },
  { date: '2025-07-15', location: 'Charsadda', rainfall_mm: 97, river_level_m: 4.9, soil_moisture_pct: 71, humidity_pct: 78, temperature_c: 33, flood_occurred: 'No', drainage_condition: 'Average' },
  { date: '2025-07-15', location: 'Swat', rainfall_mm: 139, river_level_m: 6.1, soil_moisture_pct: 80, humidity_pct: 84, temperature_c: 23, flood_occurred: 'Yes', drainage_condition: 'Average' },
  { date: '2025-07-15', location: 'Mardan', rainfall_mm: 59, river_level_m: 2.8, soil_moisture_pct: 52, humidity_pct: 68, temperature_c: 33, flood_occurred: 'No', drainage_condition: 'Good' },
  { date: '2025-07-15', location: 'Dera Ismail Khan', rainfall_mm: 94, river_level_m: 5.1, soil_moisture_pct: 67, humidity_pct: 74, temperature_c: 35, flood_occurred: 'No', drainage_condition: 'Average' },
];

export const RISK_COLORS: Record<
  'Low' | 'Moderate' | 'High' | 'Severe',
  { hex: string; softBgDark: string; softBgLight: string; textDark: string; textLight: string; label: string }
> = {
  Low: {
    hex: '#16C79A',
    softBgDark: 'rgba(22, 199, 154, 0.14)',
    softBgLight: 'rgba(13, 173, 131, 0.12)',
    textDark: '#16C79A',
    textLight: '#0A8A68',
    label: 'Low Risk',
  },
  Moderate: {
    hex: '#EAB308',
    softBgDark: 'rgba(234, 179, 8, 0.14)',
    softBgLight: 'rgba(202, 138, 4, 0.12)',
    textDark: '#FACC15',
    textLight: '#A16207',
    label: 'Moderate Risk',
  },
  High: {
    hex: '#F97316',
    softBgDark: 'rgba(249, 115, 22, 0.15)',
    softBgLight: 'rgba(234, 88, 12, 0.12)',
    textDark: '#FB923C',
    textLight: '#C2410C',
    label: 'High Risk',
  },
  Severe: {
    hex: '#EF4444',
    softBgDark: 'rgba(239, 68, 68, 0.16)',
    softBgLight: 'rgba(220, 38, 38, 0.12)',
    textDark: '#F87171',
    textLight: '#B91C1C',
    label: 'Severe Risk',
  },
};
