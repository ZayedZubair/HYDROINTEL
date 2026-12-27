import type {
  DailyForecastItem,
  GeoSearchResult,
  RainfallHistoryPoint,
  RainfallTrendData,
  WeatherData,
  WeatherIconKey,
} from '../src/types.ts';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const FORECAST_TTL_MS = 10 * 60 * 1000; // 10 minutes
const SEARCH_TTL_MS = 30 * 60 * 1000; // 30 minutes
const ARCHIVE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const MAX_CACHE_ENTRIES = 100;

const forecastCache = new Map<string, CacheEntry<WeatherData>>();
const searchCache = new Map<string, CacheEntry<GeoSearchResult[]>>();
const archiveCache = new Map<string, CacheEntry<RainfallTrendData>>();

function pruneCache<T>(map: Map<string, CacheEntry<T>>): void {
  const now = Date.now();
  for (const [k, v] of map.entries()) {
    if (v.expiresAt <= now) map.delete(k);
  }
  while (map.size > MAX_CACHE_ENTRIES) {
    const firstKey = map.keys().next().value;
    if (firstKey === undefined) break;
    map.delete(firstKey);
  }
}

function decodeWmoCode(code: number): { condition: string; icon: WeatherIconKey } {
  if (code === 0) return { condition: 'Clear sky', icon: 'clear' };
  if (code === 1 || code === 2) return { condition: 'Partly cloudy', icon: 'partly-cloudy' };
  if (code === 3) return { condition: 'Overcast clouds', icon: 'cloudy' };
  if (code === 45 || code === 48) return { condition: 'Fog / haze', icon: 'fog' };
  if (code >= 51 && code <= 57) return { condition: 'Light drizzle', icon: 'drizzle' };
  if (code === 61 || code === 63 || code === 80 || code === 81) {
    return { condition: 'Moderate rain', icon: 'rain' };
  }
  if (code === 65 || code === 66 || code === 67 || code === 82) {
    return { condition: 'Heavy rain', icon: 'heavy-rain' };
  }
  if (code >= 71 && code <= 77) return { condition: 'Snowfall', icon: 'snow' };
  if (code === 85 || code === 86) return { condition: 'Snow showers', icon: 'snow' };
  if (code >= 95 && code <= 99) return { condition: 'Thunderstorm', icon: 'thunderstorm' };
  return { condition: 'Variable clouds', icon: 'cloudy' };
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 8000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`Weather provider responded with HTTP ${res.status}.`);
    }
    return (await res.json()) as T;
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Weather request timed out. Please retry.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

interface OpenMeteoForecastResponse {
  timezone?: string;
  current?: {
    time: string;
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    precipitation: number;
    rain: number;
    cloud_cover: number;
    wind_speed_10m: number;
    weather_code: number;
  };
  daily?: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_sum: number[];
    precipitation_probability_max: number[];
    wind_speed_10m_max: number[];
  };
}

export async function getLiveWeather(params: {
  lat: number;
  lng: number;
  name: string;
  region?: string;
  forceRefresh?: boolean;
}): Promise<WeatherData> {
  const latKey = params.lat.toFixed(3);
  const lngKey = params.lng.toFixed(3);
  const cacheKey = `${latKey},${lngKey}`;

  if (!params.forceRefresh) {
    const cached = forecastCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return {
        ...cached.value,
        locationName: params.name || cached.value.locationName,
        region: params.region || cached.value.region,
        cached: true,
      };
    }
  }

  const query = new URLSearchParams({
    latitude: String(params.lat),
    longitude: String(params.lng),
    current:
      'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,rain,cloud_cover,wind_speed_10m,weather_code',
    daily:
      'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max',
    timezone: 'auto',
    forecast_days: '7',
  });

  const url = `https://api.open-meteo.com/v1/forecast?${query.toString()}`;
  const raw = await fetchJsonWithTimeout<OpenMeteoForecastResponse>(url, 8000);

  if (!raw.current || !raw.daily || !Array.isArray(raw.daily.time) || raw.daily.time.length === 0) {
    throw new Error('Incomplete forecast data returned by Open-Meteo.');
  }

  const currentMeta = decodeWmoCode(raw.current.weather_code);

  const daily: DailyForecastItem[] = raw.daily.time.map((dateStr, idx) => {
    const wmo = decodeWmoCode(raw.daily!.weather_code[idx] ?? 3);
    const rainMm = Math.round((raw.daily!.precipitation_sum[idx] ?? 0) * 10) / 10;
    return {
      date: dateStr,
      condition: wmo.condition,
      icon: wmo.icon,
      tempMinC: Math.round((raw.daily!.temperature_2m_min[idx] ?? 0) * 10) / 10,
      tempMaxC: Math.round((raw.daily!.temperature_2m_max[idx] ?? 0) * 10) / 10,
      precipitationMm: rainMm,
      precipitationProbPct: Math.round(raw.daily!.precipitation_probability_max[idx] ?? 0),
      windSpeedKmh: Math.round((raw.daily!.wind_speed_10m_max[idx] ?? 0) * 10) / 10,
      heavyRainIndicator: rainMm >= 20,
    };
  });

  const maxDailyRain = Math.max(...daily.map((d) => d.precipitationMm), 0);
  const currentRain = Math.round((raw.current.rain ?? raw.current.precipitation ?? 0) * 10) / 10;
  const heavyRainAlert =
    currentRain >= 10 || maxDailyRain >= 20
      ? 'Heavy rainfall is forecast for the selected area. Monitor official weather and disaster-management updates and review your preparedness plan. Note: This is a live weather forecast, not an official flood warning.'
      : null;

  const data: WeatherData = {
    locationName: params.name,
    region: params.region || raw.timezone || 'Pakistan',
    latitude: params.lat,
    longitude: params.lng,
    fetchedAt: new Date().toISOString(),
    source: 'Open-Meteo Weather Forecast API',
    forecastPeriod: `${daily[0].date} to ${daily[daily.length - 1].date} (7-Day Forecast)`,
    cached: false,
    current: {
      time: raw.current.time,
      temperatureC: Math.round(raw.current.temperature_2m * 10) / 10,
      feelsLikeC: Math.round(raw.current.apparent_temperature * 10) / 10,
      humidityPct: Math.round(raw.current.relative_humidity_2m),
      precipitationMm: Math.round((raw.current.precipitation ?? 0) * 10) / 10,
      rainMm: currentRain,
      cloudCoverPct: Math.round(raw.current.cloud_cover),
      windSpeedKmh: Math.round(raw.current.wind_speed_10m * 10) / 10,
      precipitationProbPct: daily[0]?.precipitationProbPct ?? 0,
      condition: currentMeta.condition,
      icon: currentMeta.icon,
    },
    daily,
    heavyRainAlert,
  };

  pruneCache(forecastCache);
  forecastCache.set(cacheKey, { value: data, expiresAt: Date.now() + FORECAST_TTL_MS });
  return data;
}

interface OpenMeteoGeocodingResponse {
  results?: Array<{
    name: string;
    country?: string;
    admin1?: string;
    latitude: number;
    longitude: number;
  }>;
}

export async function searchLocations(queryRaw: string): Promise<GeoSearchResult[]> {
  const q = queryRaw.trim();
  if (q.length < 2) return [];

  const key = q.toLowerCase();
  const cached = searchCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    q
  )}&count=6&language=en&format=json`;
  const raw = await fetchJsonWithTimeout<OpenMeteoGeocodingResponse>(url, 6000);

  const results: GeoSearchResult[] = (raw.results ?? []).map((item) => ({
    name: item.name,
    region: [item.admin1, item.country].filter(Boolean).join(', '),
    lat: item.latitude,
    lng: item.longitude,
  }));

  pruneCache(searchCache);
  searchCache.set(key, { value: results, expiresAt: Date.now() + SEARCH_TTL_MS });
  return results;
}

interface OpenMeteoArchiveResponse {
  daily?: {
    time: string[];
    precipitation_sum: (number | null)[];
  };
}

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export async function getHistoricalRainfall(params: {
  lat: number;
  lng: number;
  name: string;
  range: 'daily' | 'weekly' | 'monthly';
}): Promise<RainfallTrendData> {
  const latKey = params.lat.toFixed(3);
  const lngKey = params.lng.toFixed(3);
  const cacheKey = `${latKey},${lngKey},${params.range}`;
  const hit = archiveCache.get(cacheKey);
  if (hit && hit.expiresAt > Date.now()) {
    return { ...hit.value, locationName: params.name, cached: true };
  }

  // Open-Meteo archive API lags ~5 days behind today; use 5 days ago as endDate for reliable real observations.
  const end = new Date();
  end.setUTCDate(end.getUTCDate() - 5);
  const start = new Date(end);
  if (params.range === 'daily') start.setUTCDate(end.getUTCDate() - 29);
  else if (params.range === 'weekly') start.setUTCDate(end.getUTCDate() - 83);
  else start.setUTCDate(end.getUTCDate() - 364);

  const startDate = toIsoDate(start);
  const endDate = toIsoDate(end);

  const query = new URLSearchParams({
    latitude: String(params.lat),
    longitude: String(params.lng),
    start_date: startDate,
    end_date: endDate,
    daily: 'precipitation_sum',
    timezone: 'auto',
  });

  const url = `https://archive-api.open-meteo.com/v1/archive?${query.toString()}`;
  const raw = await fetchJsonWithTimeout<OpenMeteoArchiveResponse>(url, 10000);

  if (!raw.daily || !Array.isArray(raw.daily.time) || raw.daily.time.length === 0) {
    throw new Error('Historical rainfall archive returned no observations for this location.');
  }

  const dailySeries = raw.daily.time.map((dateStr, idx) => ({
    date: dateStr,
    mm: Math.max(0, Number(raw.daily!.precipitation_sum[idx] ?? 0)),
  }));

  let points: RainfallHistoryPoint[] = [];

  if (params.range === 'daily') {
    points = dailySeries.map((d) => {
      const dt = new Date(`${d.date}T00:00:00Z`);
      return {
        date: d.date,
        label: dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
        rainfallMm: Math.round(d.mm * 10) / 10,
      };
    });
  } else if (params.range === 'weekly') {
    for (let i = 0; i < dailySeries.length; i += 7) {
      const slice = dailySeries.slice(i, i + 7);
      if (slice.length === 0) continue;
      const sum = slice.reduce((acc, item) => acc + item.mm, 0);
      const rainyDays = slice.filter((item) => item.mm >= 1).length;
      const firstDt = new Date(`${slice[0].date}T00:00:00Z`);
      points.push({
        date: slice[0].date,
        label: firstDt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
        rainfallMm: Math.round(sum * 10) / 10,
        rainyDays,
      });
    }
  } else {
    const monthBuckets = new Map<string, { sum: number; rainyDays: number }>();
    for (const d of dailySeries) {
      const ym = d.date.slice(0, 7);
      const cur = monthBuckets.get(ym) ?? { sum: 0, rainyDays: 0 };
      cur.sum += d.mm;
      if (d.mm >= 1) cur.rainyDays += 1;
      monthBuckets.set(ym, cur);
    }
    points = Array.from(monthBuckets.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([ym, info]) => {
        const dt = new Date(`${ym}-01T00:00:00Z`);
        return {
          date: `${ym}-01`,
          label: dt.toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' }),
          rainfallMm: Math.round(info.sum * 10) / 10,
          rainyDays: info.rainyDays,
        };
      });
  }

  const totalRainfallMm = Math.round(points.reduce((a, p) => a + p.rainfallMm, 0) * 10) / 10;
  const avgRainfallMm =
    points.length > 0 ? Math.round((totalRainfallMm / points.length) * 10) / 10 : 0;
  const maxRainfallMm = Math.round(Math.max(...points.map((p) => p.rainfallMm), 0) * 10) / 10;

  const result: RainfallTrendData = {
    locationName: params.name,
    latitude: params.lat,
    longitude: params.lng,
    range: params.range,
    startDate,
    endDate,
    totalRainfallMm,
    avgRainfallMm,
    maxRainfallMm,
    source: 'Open-Meteo Historical Weather Archive (ERA5 Reanalysis)',
    fetchedAt: new Date().toISOString(),
    cached: false,
    points,
  };

  pruneCache(archiveCache);
  archiveCache.set(cacheKey, { value: result, expiresAt: Date.now() + ARCHIVE_TTL_MS });
  return result;
}

