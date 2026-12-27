export type RiskLevel = 'Low' | 'Moderate' | 'High' | 'Severe';
export type DrainageCondition = 'Good' | 'Average' | 'Poor';
export type ModelType = 'random_forest' | 'logistic_regression';
export type AppRoute =
  | 'home'
  | 'login'
  | 'register'
  | 'forgot-password'
  | 'overview'
  | 'predict'
  | 'weather'
  | 'preparedness'
  | 'map'
  | 'history'
  | 'assistant'
  | 'reports'
  | 'settings';

export type PreparednessTopicId =
  | 'before'
  | 'during'
  | 'after'
  | 'family-plan'
  | 'emergency-kit'
  | 'home-safety';

export interface SavedLocationItem {
  id: string;
  name: string;
  region: string;
  lat: number;
  lng: number;
  createdAt: string;
}

export interface PersonalEmergencyContact {
  id: string;
  name: string;
  relation: string;
  phone: string;
  notes?: string;
}

export interface RainfallHistoryPoint {
  label: string;
  date: string;
  rainfallMm: number;
  rainyDays?: number;
}

export interface RainfallTrendData {
  locationName: string;
  latitude: number;
  longitude: number;
  range: 'daily' | 'weekly' | 'monthly';
  startDate: string;
  endDate: string;
  totalRainfallMm: number;
  avgRainfallMm: number;
  maxRainfallMm: number;
  source: string;
  fetchedAt: string;
  cached: boolean;
  points: RainfallHistoryPoint[];
}

export interface PredictionInput {
  location: string;
  rainfallMm: number;
  riverWaterLevelM: number;
  soilMoisturePct: number;
  humidityPct: number;
  temperatureC: number;
  previousFloodOccurrence: boolean;
  drainageCondition: DrainageCondition;
  modelType: ModelType;
}

export interface FactorContribution {
  factor: string;
  rawValue: string;
  normalizedValue: number;
  impactScore: number; // positive increases risk, negative reduces risk
  direction: 'increases' | 'reduces' | 'neutral';
  detail: string;
}

export interface PredictionResult {
  id: string;
  createdAt: string;
  input: PredictionInput;
  riskCategory: RiskLevel;
  riskScore: number; // 0-100 demonstration index
  classProbabilities: Record<RiskLevel, number>;
  modelUsed: ModelType;
  modelDisplayName: string;
  isDemoEngine: boolean;
  datasetNotice: string;
  preprocessingSummary: {
    feature: string;
    raw: string;
    scaled: number;
  }[];
  contributingFactors: FactorContribution[];
  explanation: string;
  recommendations: {
    phase: 'Before' | 'During' | 'After';
    action: string;
  }[];
  dataSource: 'User-Entered Measurement (Demo ML Engine)';
  savedToAccount?: boolean;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  city: string;
  organization: string;
  role: 'registered' | 'guest';
  preferences: {
    theme: 'dark' | 'light';
    alertTips: boolean;
    defaultLocation: string;
    defaultModel: ModelType;
  };
  createdAt: string;
}

export interface SavedReport {
  id: string;
  title: string;
  createdAt: string;
  predictionId: string;
  prediction: PredictionResult;
  aiRecommendations?: string;
  notes?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  contextLocation?: string;
  contextRisk?: RiskLevel;
  error?: boolean;
}

export interface KPLocation {
  id: string;
  name: string;
  district: string;
  riverBasin: string;
  lat: number;
  lng: number;
  elevationM: number;
  baselineRisk: RiskLevel;
  baselineRainfallMm: number;
  baselineRiverLevelM: number;
  baselineSoilMoisturePct: number;
  vulnerabilityNotes: string;
  historicalContext: string;
  dataSource: 'Demonstration Baseline (Not Live Sensor Data)';
  lastUpdated: string;
}

export interface HistoricalRecord {
  date: string;
  location: string;
  rainfall_mm: number;
  river_level_m: number;
  soil_moisture_pct: number;
  humidity_pct: number;
  temperature_c: number;
  flood_occurred: string;
  drainage_condition: string;
  [key: string]: string | number;
}

export type WeatherIconKey =
  | 'clear'
  | 'partly-cloudy'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'heavy-rain'
  | 'snow'
  | 'thunderstorm';

export interface DailyForecastItem {
  date: string;
  condition: string;
  icon: WeatherIconKey;
  tempMinC: number;
  tempMaxC: number;
  precipitationMm: number;
  precipitationProbPct: number;
  windSpeedKmh: number;
  heavyRainIndicator: boolean;
}

export interface WeatherData {
  locationName: string;
  region: string;
  latitude: number;
  longitude: number;
  fetchedAt: string;
  source: string;
  forecastPeriod: string;
  cached: boolean;
  current: {
    time: string;
    temperatureC: number;
    feelsLikeC: number;
    humidityPct: number;
    precipitationMm: number;
    rainMm: number;
    cloudCoverPct: number;
    windSpeedKmh: number;
    precipitationProbPct: number;
    condition: string;
    icon: WeatherIconKey;
  };
  daily: DailyForecastItem[];
  heavyRainAlert: string | null;
}

export interface GeoSearchResult {
  name: string;
  region: string;
  lat: number;
  lng: number;
}


