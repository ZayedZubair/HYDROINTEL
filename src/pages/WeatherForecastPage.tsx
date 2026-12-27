import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Cloud,
  Droplets,
  LocateFixed,
  RefreshCw,
  Search,
  Wind,
  AlertCircle,
  Loader2,
  MessageSquareText,
  Bookmark,
  TrendingUp,
  Scale,
  X,
} from 'lucide-react';
import { WeatherIcon } from '../components/WeatherIcon';
import { RiskLabel } from '../components/RiskBadge';
import { KP_LOCATIONS } from '../data/kpLocations';
import { api } from '../lib/api';
import type {
  GeoSearchResult,
  PredictionResult,
  RainfallTrendData,
  SavedLocationItem,
  UserProfile,
  WeatherData,
} from '../types';

interface WeatherForecastPageProps {
  theme: 'dark' | 'light';
  user: UserProfile | null;
  predictions: PredictionResult[];
  savedLocations: SavedLocationItem[];
  onToggleSaveLocation: (loc: { name: string; region: string; lat: number; lng: number }) => void;
  weather: WeatherData | null;
  onWeatherLoaded: (data: WeatherData) => void;
  onUseRainfallInPrediction: (payload: {
    locationName: string;
    rainfallMm: number;
    humidityPct: number;
    temperatureC: number;
    note: string;
  }) => void;
  onAskWeatherAI: (weather: WeatherData) => void;
}

function formatDayLabel(dateStr: string): { day: string; shortDate: string } {
  const dt = new Date(`${dateStr}T00:00:00`);
  return {
    day: dt.toLocaleDateString('en-US', { weekday: 'short' }),
    shortDate: dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
  };
}

export const WeatherForecastPage: React.FC<WeatherForecastPageProps> = ({
  theme,
  user,
  predictions,
  savedLocations,
  onToggleSaveLocation,
  weather,
  onWeatherLoaded,
  onUseRainfallInPrediction,
  onAskWeatherAI,
}) => {
  const isDark = theme === 'dark';
  const gridColor = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(23,32,51,0.08)';
  const tickColor = isDark ? '#94A3B8' : '#64748B';

  const [selectedLoc, setSelectedLoc] = useState<{
    name: string;
    region: string;
    lat: number;
    lng: number;
  }>(() =>
    weather
      ? {
          name: weather.locationName,
          region: weather.region,
          lat: weather.latitude,
          lng: weather.longitude,
        }
      : {
          name: KP_LOCATIONS[0].name,
          region: 'Khyber Pakhtunkhwa, Pakistan',
          lat: KP_LOCATIONS[0].lat,
          lng: KP_LOCATIONS[0].lng,
        }
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GeoSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  // Rainfall Trend Intelligence (Open-Meteo archive API)
  const [trendRange, setTrendRange] = useState<'daily' | 'weekly' | 'monthly'>('monthly');
  const [trendData, setTrendData] = useState<RainfallTrendData | null>(null);
  const [trendLoading, setTrendLoading] = useState(false);
  const [trendError, setTrendError] = useState<string | null>(null);

  // Multi-location comparison state
  const [compareIds, setCompareIds] = useState<string[]>(['peshawar', 'nowshera']);
  const [compareWeatherMap, setCompareWeatherMap] = useState<Record<string, WeatherData | 'error' | 'loading'>>({});
  const requestedCompareRef = useRef<Set<string>>(new Set());

  const loadWeather = useCallback(
    async (
      target: { name: string; region?: string; lat: number; lng: number },
      forceRefresh = false
    ) => {
      setLoading(true);
      setError(null);
      try {
        const data = await api.getWeather({ ...target, forceRefresh });
        onWeatherLoaded(data);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Could not fetch live weather data.');
      } finally {
        setLoading(false);
      }
    },
    [onWeatherLoaded]
  );

  useEffect(() => {
    if (
      !weather ||
      Math.abs(weather.latitude - selectedLoc.lat) > 0.01 ||
      Math.abs(weather.longitude - selectedLoc.lng) > 0.01
    ) {
      loadWeather(selectedLoc);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLoc.lat, selectedLoc.lng]);

  // Fetch historical rainfall trend from real Open-Meteo Archive API
  const loadRainfallTrend = useCallback(async () => {
    setTrendLoading(true);
    setTrendError(null);
    try {
      const data = await api.getRainfallHistory({
        lat: selectedLoc.lat,
        lng: selectedLoc.lng,
        name: selectedLoc.name,
        range: trendRange,
      });
      setTrendData(data);
    } catch (err: unknown) {
      setTrendData(null);
      setTrendError(
        err instanceof Error ? err.message : 'Unable to fetch historical rainfall data.'
      );
    } finally {
      setTrendLoading(false);
    }
  }, [selectedLoc.lat, selectedLoc.lng, selectedLoc.name, trendRange]);

  useEffect(() => {
    loadRainfallTrend();
  }, [loadRainfallTrend]);

  // Fetch live weather for each location selected in the Comparison tool (ref-guarded to avoid re-render loops)
  useEffect(() => {
    compareIds.forEach((id) => {
      if (requestedCompareRef.current.has(id)) return;
      const loc = KP_LOCATIONS.find((l) => l.id === id);
      if (!loc) return;
      requestedCompareRef.current.add(id);
      setCompareWeatherMap((prev) => ({ ...prev, [id]: 'loading' }));
      api
        .getWeather({
          lat: loc.lat,
          lng: loc.lng,
          name: loc.name,
          region: 'Khyber Pakhtunkhwa, Pakistan',
        })
        .then((data) => {
          setCompareWeatherMap((prev) => ({ ...prev, [id]: data }));
        })
        .catch(() => {
          setCompareWeatherMap((prev) => ({ ...prev, [id]: 'error' }));
        });
    });
  }, [compareIds]);

  const toggleCompareLocation = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) {
        return prev.length <= 2 ? prev : prev.filter((item) => item !== id);
      }
      return prev.length >= 4 ? [...prev.slice(1), id] : [...prev, id];
    });
  };

  const isSelectedSaved = savedLocations.some(
    (s) =>
      s.name.toLowerCase() === selectedLoc.name.toLowerCase() ||
      (Math.abs(s.lat - selectedLoc.lat) < 0.01 && Math.abs(s.lng - selectedLoc.lng) < 0.01)
  );

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim().length < 2) return;
    setSearching(true);
    setGeoError(null);
    try {
      const results = await api.searchLocations(searchQuery);
      setSearchResults(results);
      if (results.length === 0) {
        setGeoError('No matching locations found. Try another city name.');
      }
    } catch (err: unknown) {
      setGeoError(err instanceof Error ? err.message : 'Location search failed.');
    } finally {
      setSearching(false);
    }
  };

  const handleUseMyLocation = () => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError('Browser geolocation is unavailable on this device.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = {
          name: 'My Location',
          region: `${pos.coords.latitude.toFixed(2)}°N, ${pos.coords.longitude.toFixed(2)}°E`,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setSelectedLoc(next);
        setSearchResults([]);
      },
      () => {
        setGeoError('Location permission denied. Select a Khyber Pakhtunkhwa district or search manually.');
      },
      { timeout: 8000 }
    );
  };

  const chartData =
    weather?.daily.map((d) => ({
      day: formatDayLabel(d.date).day,
      rain: d.precipitationMm,
      prob: d.precipitationProbPct,
      maxC: d.tempMaxC,
      minC: d.tempMinC,
      heavy: d.heavyRainIndicator,
    })) || [];

  const total7DayRain = weather
    ? Math.round(weather.daily.reduce((acc, d) => acc + d.precipitationMm, 0) * 10) / 10
    : 0;
  const maxDayRain = weather
    ? Math.max(...weather.daily.map((d) => d.precipitationMm), 0)
    : 0;

  return (
    <div className="space-y-6">
      {/* Location Picker & Search */}
      <div className="rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold">Live Weather & 7-Day Forecast</h2>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
              Real-time conditions and daily precipitation forecasts powered by Open-Meteo (cached 10 minutes)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleSaveLocation(selectedLoc)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                isSelectedSaved
                  ? 'border-[#28A7E8] bg-[#28A7E8]/12 text-[#1677C8] dark:text-[#28A7E8]'
                  : 'border-slate-300 dark:border-slate-700 hover:border-[#28A7E8]'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isSelectedSaved ? 'fill-current' : ''}`} />
              <span>{isSelectedSaved ? 'Saved' : 'Save Location'}</span>
            </button>
            <button
              type="button"
              onClick={handleUseMyLocation}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:border-[#28A7E8] cursor-pointer"
            >
              <LocateFixed className="w-3.5 h-3.5" />
              <span>Use My Location</span>
            </button>
            <button
              type="button"
              onClick={() => loadWeather(selectedLoc, true)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1677C8]/12 dark:bg-[#28A7E8]/15 text-[#1677C8] dark:text-[#28A7E8] text-xs font-semibold hover:opacity-85 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Saved Locations Quick Access */}
        {savedLocations.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs pt-1 border-t border-slate-100 dark:border-white/10">
            <span className="text-slate-500 dark:text-[#94A3B8] font-medium">
              {user ? 'Saved:' : 'Saved (local):'}
            </span>
            {savedLocations.map((loc) => (
              <button
                key={loc.id}
                type="button"
                onClick={() =>
                  setSelectedLoc({
                    name: loc.name,
                    region: loc.region,
                    lat: loc.lat,
                    lng: loc.lng,
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#28A7E8]/35 bg-[#28A7E8]/10 text-[#1677C8] dark:text-[#7DD3FC] font-medium cursor-pointer"
              >
                <Bookmark className="w-3 h-3 fill-current" />
                {loc.name}
              </button>
            ))}
          </div>
        )}

        {/* KP District Quick Selector */}
        <div className="flex flex-wrap items-center gap-2">
          {KP_LOCATIONS.map((loc) => {
            const active = selectedLoc.name.toLowerCase() === loc.name.toLowerCase();
            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => {
                  setSelectedLoc({
                    name: loc.name,
                    region: 'Khyber Pakhtunkhwa, Pakistan',
                    lat: loc.lat,
                    lng: loc.lng,
                  });
                  setSearchResults([]);
                  setGeoError(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1677C8] dark:bg-[#28A7E8] text-white dark:text-[#06111F]'
                    : 'bg-slate-100 dark:bg-[#101827] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/10'
                }`}
              >
                {loc.name}
              </button>
            );
          })}
        </div>

        {/* Global Location Search */}
        <form onSubmit={handleSearch} className="flex gap-2 max-w-md">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search another city (e.g., Islamabad, Lahore, Abbottabad)..."
              aria-label="Search location"
              className="w-full pl-9 pr-8 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1525] text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#28A7E8]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                  setGeoError(null);
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={searching}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-white/15 text-xs font-semibold hover:border-[#28A7E8] cursor-pointer shrink-0 inline-flex items-center gap-1"
          >
            {searching && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Search</span>
          </button>
        </form>

        {geoError && <p className="text-xs text-amber-600 dark:text-amber-400">{geoError}</p>}

        {searchResults.length > 0 && (
          <div className="rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#101827] divide-y divide-slate-200/70 dark:divide-white/10 max-w-md">
            {searchResults.map((res, idx) => (
              <button
                key={`${res.name}-${idx}`}
                type="button"
                onClick={() => {
                  setSelectedLoc(res);
                  setSearchResults([]);
                  setSearchQuery('');
                }}
                className="w-full px-3.5 py-2.5 text-left hover:bg-slate-100 dark:hover:bg-white/5 flex items-center justify-between text-xs cursor-pointer"
              >
                <span className="font-semibold">{res.name}</span>
                <span className="text-slate-500 dark:text-[#94A3B8]">{res.region}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Error State with Retry (Never fabricates fake weather) */}
      {error && (
        <div className="rounded-xl p-5 bg-red-500/10 border border-red-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 text-sm text-red-700 dark:text-red-300">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Unable to retrieve live weather data</p>
              <p className="text-xs mt-0.5 opacity-90">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => loadWeather(selectedLoc, true)}
            className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            Retry Fetch
          </button>
        </div>
      )}

      {/* Skeleton Loading State */}
      {loading && !weather && (
        <div className="space-y-4 animate-pulse">
          <div className="h-44 rounded-xl bg-slate-200 dark:bg-[#111D30]" />
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {[1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div key={i} className="h-36 rounded-xl bg-slate-200 dark:bg-[#111D30]" />
            ))}
          </div>
        </div>
      )}

      {weather && (
        <>
          {/* Heavy Rainfall Informational Notice */}
          {weather.heavyRainAlert && (
            <div className="rounded-xl p-4 bg-orange-500/12 border border-orange-500/35 flex items-start gap-3 text-xs sm:text-sm text-orange-800 dark:text-orange-200">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-orange-500" />
              <div>
                <p className="font-semibold">Heavy Rainfall Forecast Notice</p>
                <p className="mt-0.5 leading-relaxed">{weather.heavyRainAlert}</p>
              </div>
            </div>
          )}

          {/* Current Weather Hero Strip */}
          <div className="rounded-xl p-6 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0284C7] dark:text-[#38BDF8] mb-3">
              Current Observation · Open-Meteo API
            </p>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-[#0B1525] flex items-center justify-center shrink-0">
                  <WeatherIcon icon={weather.current.icon} className="w-9 h-9" />
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                    {weather.locationName} · {weather.region}
                  </p>
                  <div className="flex items-baseline gap-3 mt-0.5">
                    <span className="font-mono text-4xl font-bold tabular-nums">
                      {weather.current.temperatureC}°C
                    </span>
                    <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      {weather.current.condition}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-1">
                    Feels like <span className="font-mono tabular-nums">{weather.current.feelsLikeC}°C</span>
                    {' · '}Updated {new Date(weather.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    {weather.cached ? ' (cached)' : ''}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onUseRainfallInPrediction({
                      locationName: weather.locationName,
                      rainfallMm: Math.max(weather.current.rainMm, maxDayRain),
                      humidityPct: weather.current.humidityPct,
                      temperatureC: weather.current.temperatureC,
                      note: `Imported Open-Meteo peak daily forecast rainfall (${maxDayRain} mm) and current humidity/temperature for ${weather.locationName}. Forecast data does NOT supply river levels or soil moisture — enter those manually.`,
                    })
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1677C8] dark:bg-[#28A7E8] text-white dark:text-[#06111F] text-xs font-semibold hover:opacity-90 cursor-pointer"
                >
                  <span>Use Rainfall in Flood Prediction</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onAskWeatherAI(weather)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:border-[#28A7E8] cursor-pointer"
                >
                  <MessageSquareText className="w-3.5 h-3.5" />
                  <span>Ask AI</span>
                </button>
              </div>
            </div>

            {/* Current Details Grid */}
            <div className="mt-6 pt-5 border-t border-slate-100 dark:border-white/10 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-4 text-xs">
              <div className="flex items-center gap-2.5">
                <Droplets className="w-4 h-4 text-[#28A7E8] shrink-0" />
                <div>
                  <p className="text-slate-500 dark:text-[#94A3B8]">Humidity</p>
                  <p className="font-mono text-sm font-bold tabular-nums">{weather.current.humidityPct}%</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <Wind className="w-4 h-4 text-[#16C79A] shrink-0" />
                <div>
                  <p className="text-slate-500 dark:text-[#94A3B8]">Wind Speed</p>
                  <p className="font-mono text-sm font-bold tabular-nums">{weather.current.windSpeedKmh} km/h</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <WeatherIcon icon="rain" className="w-4 h-4 shrink-0" />
                <div>
                  <p className="text-slate-500 dark:text-[#94A3B8]">Current Rainfall</p>
                  <p className="font-mono text-sm font-bold tabular-nums">{weather.current.rainMm} mm</p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <Cloud className="w-4 h-4 text-slate-400 shrink-0" />
                <div>
                  <p className="text-slate-500 dark:text-[#94A3B8]">Cloud Cover</p>
                  <p className="font-mono text-sm font-bold tabular-nums">{weather.current.cloudCoverPct}%</p>
                </div>
              </div>
              <div>
                <p className="text-slate-500 dark:text-[#94A3B8]">Precip. Probability</p>
                <p className="font-mono text-sm font-bold tabular-nums">{weather.current.precipitationProbPct}%</p>
              </div>
            </div>
          </div>

          {/* 7-Day Forecast Cards */}
          <div className="rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0284C7] dark:text-[#38BDF8] mb-1">
                  7-Day Forecast · Open-Meteo Forecast
                </p>
                <h3 className="font-display text-base font-bold">7-Day Daily Outlook</h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                Total 7-day precipitation: <strong className="font-mono text-slate-900 dark:text-white">{total7DayRain} mm</strong>
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {weather.daily.map((d) => {
                const { day, shortDate } = formatDayLabel(d.date);
                return (
                  <div
                    key={d.date}
                    className={`rounded-lg p-3.5 border text-center flex flex-col items-center gap-2 ${
                      d.heavyRainIndicator
                        ? 'bg-orange-500/10 border-orange-500/35'
                        : 'bg-slate-50 dark:bg-[#0B1525] border-slate-200/80 dark:border-white/10'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold">{day}</p>
                      <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">{shortDate}</p>
                    </div>
                    <WeatherIcon icon={d.icon} className="w-6 h-6" />
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-tight">{d.condition}</p>
                    <p className="font-mono text-xs font-bold tabular-nums">
                      {d.tempMaxC}° <span className="font-normal text-slate-500">/ {d.tempMinC}°</span>
                    </p>
                    <div className="text-[11px] font-mono tabular-nums text-[#1677C8] dark:text-[#28A7E8]">
                      {d.precipitationMm} mm · {d.precipitationProbPct}%
                    </div>
                    <p className="text-[10px] font-mono text-slate-500 tabular-nums">
                      {d.windSpeedKmh} km/h
                    </p>
                    {d.heavyRainIndicator && (
                      <span className="text-[10px] font-semibold text-orange-600 dark:text-orange-400">
                        Heavy Rain
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Charts: Daily Precipitation + Temperature Trend */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
              <h3 className="font-display text-sm font-bold mb-1">Daily Precipitation Forecast (mm)</h3>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] mb-3">
                Orange bars indicate days with ≥20 mm forecast rainfall
              </p>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                    <XAxis dataKey="day" tick={{ fill: tickColor, fontSize: 11 }} />
                    <YAxis tick={{ fill: tickColor, fontSize: 11 }} unit="mm" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? '#0B1525' : '#FFFFFF',
                        borderColor: isDark ? 'rgba(148,163,184,0.2)' : '#E2E8F0',
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="rain" name="Forecast Rain (mm)" radius={[5, 5, 0, 0]}>
                      {chartData.map((d) => (
                        <Cell
                          key={d.day}
                          fill={d.heavy ? '#F97316' : isDark ? '#28A7E8' : '#0284C7'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
              <h3 className="font-display text-sm font-bold mb-1">7-Day Temperature Range (°C)</h3>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] mb-3">
                Projected daily maximum and minimum air temperatures
              </p>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                    <XAxis dataKey="day" tick={{ fill: tickColor, fontSize: 11 }} />
                    <YAxis tick={{ fill: tickColor, fontSize: 11 }} unit="°" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? '#101827' : '#FFFFFF',
                        borderColor: isDark ? 'rgba(148,163,184,0.2)' : '#E2E8F0',
                        borderRadius: 8,
                        fontSize: 12,
                      }}
                    />
                    <Line type="monotone" dataKey="maxC" name="Max Temp (°C)" stroke="#F97316" strokeWidth={2.2} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="minC" name="Min Temp (°C)" stroke={isDark ? '#16C79A' : '#0DAD83'} strokeWidth={2.2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Transparent Data Attribution */}
          <div className="text-xs text-slate-500 dark:text-[#94A3B8] flex flex-wrap items-center justify-between gap-2 px-1">
            <span>
              Source: <strong>{weather.source}</strong> · Period: {weather.forecastPeriod}
            </span>
            <span>
              Coordinates: <span className="font-mono">{weather.latitude.toFixed(3)}°N, {weather.longitude.toFixed(3)}°E</span> · Forecast only, not official flood warnings
            </span>
          </div>
        </>
      )}

      {/* RAINFALL TREND INTELLIGENCE (REAL OPEN-METEO ARCHIVE) */}
      <div className="rounded-xl p-5 sm:p-6 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0DAD83] dark:text-[#16C79A] mb-1">
              Historical Archive · Open-Meteo ERA5 Reanalysis
            </p>
            <h3 className="font-display text-base font-bold flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#0284C7] dark:text-[#28A7E8]" />
              <span>Rainfall Trend Intelligence — {selectedLoc.name}</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
              Observed archive precipitation aggregated from Open-Meteo ERA5 Reanalysis
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B1525] shrink-0">
            {([
              { id: 'daily', label: 'Daily (30d)' },
              { id: 'weekly', label: 'Weekly (12w)' },
              { id: 'monthly', label: 'Monthly (12m)' },
            ] as const).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTrendRange(opt.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  trendRange === opt.id
                    ? 'bg-white dark:bg-[#172235] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {trendLoading ? (
          <div className="h-[220px] flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#28A7E8]" />
            <span>Loading {trendRange} rainfall archive...</span>
          </div>
        ) : trendError ? (
          <div className="rounded-lg p-4 bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3 text-xs text-amber-800 dark:text-amber-200">
            <span>{trendError}</span>
            <button
              type="button"
              onClick={loadRainfallTrend}
              className="px-3 py-1.5 rounded-md bg-amber-600 text-white font-semibold cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        ) : trendData ? (
          <>
            <div className="grid grid-cols-3 gap-4 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#101827]">
                <p className="text-slate-500 dark:text-[#94A3B8]">Total Observed</p>
                <p className="mt-1 font-mono text-lg font-bold text-[#1677C8] dark:text-[#28A7E8] tabular-nums">
                  {trendData.totalRainfallMm} mm
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#101827]">
                <p className="text-slate-500 dark:text-[#94A3B8]">
                  Avg per {trendRange === 'daily' ? 'Day' : trendRange === 'weekly' ? 'Week' : 'Month'}
                </p>
                <p className="mt-1 font-mono text-lg font-bold tabular-nums">
                  {trendData.avgRainfallMm} mm
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#101827]">
                <p className="text-slate-500 dark:text-[#94A3B8]">Peak Period</p>
                <p className="mt-1 font-mono text-lg font-bold text-[#0DAD83] dark:text-[#16C79A] tabular-nums">
                  {trendData.maxRainfallMm} mm
                </p>
              </div>
            </div>

            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendData.points} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 10 }} />
                  <YAxis tick={{ fill: tickColor, fontSize: 11 }} unit="mm" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#101827' : '#FFFFFF',
                      borderColor: isDark ? 'rgba(148,163,184,0.2)' : '#E2E8F0',
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                  <Bar
                    dataKey="rainfallMm"
                    name="Observed Rainfall (mm)"
                    fill={isDark ? '#16C79A' : '#0DAD83'}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
              Source: <strong>{trendData.source}</strong> · Range: {trendData.startDate} to {trendData.endDate}
              {trendData.cached ? ' (cached)' : ''}
            </p>
          </>
        ) : null}
      </div>

      {/* MULTI-LOCATION COMPARISON */}
      <div className="rounded-xl p-5 sm:p-6 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500 mb-1">
              District Baselines (Demo) &amp; User-Entered Predictions
            </p>
            <h3 className="font-display text-base font-bold flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#0284C7] dark:text-[#28A7E8]" />
              <span>Location Comparison</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8] mt-0.5">
              Select 2–4 KP districts to compare live Open-Meteo weather, illustrative historical baselines, and your saved predictions.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {KP_LOCATIONS.map((loc) => {
            const active = compareIds.includes(loc.id);
            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => toggleCompareLocation(loc.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1677C8]/12 dark:bg-[#28A7E8]/15 border-[#1677C8] dark:border-[#28A7E8] text-[#1677C8] dark:text-[#28A7E8]'
                    : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#94A3B8] hover:border-slate-400'
                }`}
              >
                {loc.name}
              </button>
            );
          })}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-500 dark:text-[#94A3B8] bg-slate-50 dark:bg-[#101827]">
                <th className="py-2.5 px-4 font-semibold">District</th>
                <th className="py-2.5 px-3 font-semibold">Live Weather (Open-Meteo)</th>
                <th className="py-2.5 px-3 font-semibold text-right">Current Rain</th>
                <th className="py-2.5 px-3 font-semibold text-right">7d Forecast Sum</th>
                <th className="py-2.5 px-3 font-semibold">Historical Baseline (Demo)</th>
                <th className="py-2.5 px-4 font-semibold">Your Latest Model Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/10">
              {compareIds.map((id) => {
                const loc = KP_LOCATIONS.find((l) => l.id === id);
                if (!loc) return null;
                const live = compareWeatherMap[id];
                const matchingPred = predictions.find(
                  (p) => p.input.location.toLowerCase() === loc.name.toLowerCase()
                );
                const sevenDaySum =
                  live && live !== 'loading' && live !== 'error'
                    ? Math.round(live.daily.reduce((a, d) => a + d.precipitationMm, 0) * 10) / 10
                    : null;

                return (
                  <tr key={id}>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900 dark:text-white">{loc.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">{loc.riverBasin}</p>
                    </td>
                    <td className="py-3 px-3">
                      {!live || live === 'loading' ? (
                        <span className="text-slate-400">Loading...</span>
                      ) : live === 'error' ? (
                        <span className="text-amber-600 dark:text-amber-400">Unavailable</span>
                      ) : (
                        <span className="inline-flex items-center gap-2 font-mono tabular-nums">
                          <WeatherIcon icon={live.current.icon} className="w-4 h-4" />
                          <strong>{live.current.temperatureC}°C</strong>
                          <span className="font-sans text-slate-500">{live.current.condition}</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {live && live !== 'loading' && live !== 'error' ? `${live.current.rainMm} mm` : '—'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums">
                      {sevenDaySum !== null ? `${sevenDaySum} mm` : '—'}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <RiskLabel level={loc.baselineRisk} compact showIcon={false} />
                        <span className="text-[11px] text-slate-500 font-mono">
                          {loc.baselineRainfallMm} mm
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {matchingPred ? (
                        <div className="flex items-center gap-2">
                          <RiskLabel level={matchingPred.riskCategory} compact showIcon={false} />
                          <span className="font-mono text-[11px] text-slate-500">
                            {matchingPred.riskScore}/100
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">No prediction yet</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
          Note: Live weather columns come directly from Open-Meteo. Historical Baseline columns are illustrative reference data (not live alerts). Model Risk reflects your own predictions.
        </p>
      </div>
    </div>
  );
};

