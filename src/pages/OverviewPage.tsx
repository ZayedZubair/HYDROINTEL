import React, { useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { ArrowRight, BrainCircuit, CloudRain, FileText, MapPin, MessageSquareText } from 'lucide-react';
import { RiskLabel } from '../components/RiskBadge';
import { WeatherIcon } from '../components/WeatherIcon';
import { KP_LOCATIONS, RISK_COLORS, SAMPLE_HISTORICAL_RECORDS } from '../data/kpLocations';
import { api } from '../lib/api';
import type { AppRoute, PredictionResult, RiskLevel, UserProfile, WeatherData } from '../types';

interface OverviewPageProps {
  user: UserProfile | null;
  predictions: PredictionResult[];
  weather: WeatherData | null;
  onWeatherLoaded: (data: WeatherData) => void;
  theme: 'dark' | 'light';
  onNavigate: (route: AppRoute, options?: { focusLocation?: string }) => void;
  onSelectPredictionForAssistant: (prediction: PredictionResult) => void;
  onSelectPredictionForReport: (prediction: PredictionResult) => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  user,
  predictions,
  weather,
  onWeatherLoaded,
  theme,
  onNavigate,
  onSelectPredictionForAssistant,
  onSelectPredictionForReport,
}) => {
  const isDark = theme === 'dark';
  const gridColor = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(23,32,51,0.08)';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const [weatherErr, setWeatherErr] = useState(false);

  // Load cached Open-Meteo preview for Peshawar / user default location once
  useEffect(() => {
    if (weather) return;
    const defaultLoc =
      KP_LOCATIONS.find(
        (l) => l.name.toLowerCase() === (user?.preferences.defaultLocation || 'peshawar').toLowerCase()
      ) || KP_LOCATIONS[0];
    api
      .getWeather({
        lat: defaultLoc.lat,
        lng: defaultLoc.lng,
        name: defaultLoc.name,
        region: 'Khyber Pakhtunkhwa, Pakistan',
      })
      .then((d) => onWeatherLoaded(d))
      .catch(() => setWeatherErr(true));
  }, [weather, user?.preferences.defaultLocation, onWeatherLoaded]);

  const counts = useMemo(() => {
    const source =
      predictions.length > 0
        ? predictions.map((p) => p.riskCategory)
        : KP_LOCATIONS.map((l) => l.baselineRisk);

    const map: Record<RiskLevel, number> = { Low: 0, Moderate: 0, High: 0, Severe: 0 };
    for (const r of source) map[r]++;
    return {
      total: predictions.length,
      usingBaseline: predictions.length === 0,
      ...map,
    };
  }, [predictions]);

  const distributionData = useMemo(
    () => [
      { name: 'Low', value: counts.Low, color: RISK_COLORS.Low.hex },
      { name: 'Moderate', value: counts.Moderate, color: RISK_COLORS.Moderate.hex },
      { name: 'High', value: counts.High, color: RISK_COLORS.High.hex },
      { name: 'Severe', value: counts.Severe, color: RISK_COLORS.Severe.hex },
    ],
    [counts]
  );

  const rainfallTrend = useMemo(() => {
    const grouped = new Map<string, { label: string; sum: number; count: number }>();
    for (const rec of SAMPLE_HISTORICAL_RECORDS) {
      const ym = rec.date.slice(0, 7);
      const existing = grouped.get(ym) ?? { label: ym, sum: 0, count: 0 };
      existing.sum += rec.rainfall_mm;
      existing.count += 1;
      grouped.set(ym, existing);
    }
    return Array.from(grouped.values())
      .sort((a, b) => a.label.localeCompare(b.label))
      .map((item) => ({
        month: item.label,
        avgRainfall: Math.round(item.sum / item.count),
      }));
  }, []);

  const regionalData = useMemo(
    () =>
      KP_LOCATIONS.map((loc) => ({
        name: loc.name === 'Dera Ismail Khan' ? 'D.I. Khan' : loc.name,
        rainfall: loc.baselineRainfallMm,
        risk: loc.baselineRisk,
      })),
    []
  );

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight">
            {user ? `Welcome back, ${user.fullName.split(' ')[0]}` : 'HYDROINTEL Dashboard'}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-[#94A3B8]">
            Khyber Pakhtunkhwa intelligence workspace · Live weather clearly separated from demo baselines
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('predict')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1677C8] dark:bg-[#28A7E8] text-white dark:text-[#06111F] text-sm font-semibold hover:opacity-90 cursor-pointer whitespace-nowrap"
          >
            <BrainCircuit className="w-4 h-4" />
            <span>New Prediction</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('weather')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#172235] text-sm font-medium hover:border-[#28A7E8] cursor-pointer whitespace-nowrap"
          >
            <CloudRain className="w-4 h-4" />
            <span>7-Day Weather</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('map')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#172235] text-sm font-medium hover:border-[#28A7E8] cursor-pointer whitespace-nowrap"
          >
            <MapPin className="w-4 h-4" />
            <span>Risk Map</span>
          </button>
        </div>
      </div>

      {/* Top KPI Cards: Predictions + Live Weather */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">Total Predictions</p>
            <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500">User / Session</span>
          </div>
          <p className="mt-2 font-mono text-3xl font-bold text-[#0284C7] dark:text-[#28A7E8] tabular-nums">
            {counts.total}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {user ? 'Saved to account' : 'Current guest session'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('weather')}
          className="rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10 text-left hover:border-[#28A7E8] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8] truncate">
              Current Weather {weather ? `· ${weather.locationName}` : ''}
            </p>
            <span className="text-[10px] font-medium text-[#0284C7] dark:text-[#38BDF8] shrink-0">Live · Open-Meteo</span>
          </div>
          {weather ? (
            <>
              <div className="mt-2 flex items-center gap-2.5">
                <WeatherIcon icon={weather.current.icon} className="w-6 h-6" />
                <span className="font-mono text-2xl font-bold tabular-nums">
                  {weather.current.temperatureC}°C
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {weather.current.condition} · Feels {weather.current.feelsLikeC}°C
              </p>
            </>
          ) : (
            <p className="mt-2 text-xs text-slate-500">
              {weatherErr ? 'Weather unavailable — click to retry' : 'Loading Open-Meteo…'}
            </p>
          )}
        </button>

        <button
          type="button"
          onClick={() => onNavigate('weather')}
          className="rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10 text-left hover:border-[#28A7E8] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
              Rainfall
            </p>
            <span className="text-[10px] font-medium text-[#0284C7] dark:text-[#38BDF8] shrink-0">Live · Open-Meteo</span>
          </div>
          {weather ? (
            <>
              <p className="mt-2 font-mono text-3xl font-bold text-[#0DAD83] dark:text-[#16C79A] tabular-nums">
                {weather.current.rainMm} <span className="text-sm font-normal">mm</span>
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Today prob: {weather.current.precipitationProbPct}% · Humidity {weather.current.humidityPct}%
              </p>
            </>
          ) : (
            <p className="mt-2 text-xs text-slate-500">
              {weatherErr ? 'Unavailable' : 'Loading…'}
            </p>
          )}
        </button>

        <div className="rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-500 dark:text-[#94A3B8]">
              Active Risk Categories
            </p>
            <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 shrink-0">
              {counts.usingBaseline ? 'Demo Baseline' : 'User / Session'}
            </span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
            <span className="flex justify-between">
              <span className="text-[#0A8A68] dark:text-[#16C79A]">Low</span>
              <strong className="font-mono tabular-nums">{counts.Low}</strong>
            </span>
            <span className="flex justify-between">
              <span className="text-[#A16207] dark:text-[#FACC15]">Mod</span>
              <strong className="font-mono tabular-nums">{counts.Moderate}</strong>
            </span>
            <span className="flex justify-between">
              <span className="text-[#C2410C] dark:text-[#FB923C]">High</span>
              <strong className="font-mono tabular-nums">{counts.High}</strong>
            </span>
            <span className="flex justify-between">
              <span className="text-[#B91C1C] dark:text-[#F87171]">Severe</span>
              <strong className="font-mono tabular-nums">{counts.Severe}</strong>
            </span>
          </div>
          <p className="mt-1.5 text-[10px] text-slate-500">
            {counts.usingBaseline ? 'Illustrative KP baseline (6 districts)' : 'From your session predictions'}
          </p>
        </div>
      </div>

      {/* Weather Forecast Preview Strip */}
      {weather && (
        <div className="rounded-xl p-4 sm:p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="font-display text-sm font-bold">
                Weather Forecast Preview — {weather.locationName}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                Open-Meteo 7-day daily precipitation & temperature outlook
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('weather')}
              className="text-xs font-semibold text-[#1677C8] dark:text-[#28A7E8] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              Full forecast <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-7 gap-2">
            {weather.daily.map((d) => {
              const dt = new Date(`${d.date}T00:00:00`);
              const day = dt.toLocaleDateString('en-US', { weekday: 'short' });
              return (
                <div
                  key={d.date}
                  className="rounded-lg py-2.5 px-2 bg-slate-50 dark:bg-[#0B1525] text-center flex flex-col items-center gap-1"
                >
                  <span className="text-[11px] font-semibold">{day}</span>
                  <WeatherIcon icon={d.icon} className="w-5 h-5" />
                  <span className="font-mono text-[11px] font-bold tabular-nums">
                    {d.tempMaxC}°/{d.tempMinC}°
                  </span>
                  <span className="font-mono text-[10px] text-[#0284C7] dark:text-[#28A7E8] tabular-nums">
                    {d.precipitationMm} mm
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
            <div>
              <h3 className="font-display text-base font-bold">Illustrative Historical Rainfall Trend (KP)</h3>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                Monthly sample rainfall averages (2022–2025 · Demonstration Data)
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="text-xs font-semibold text-[#1677C8] dark:text-[#28A7E8] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              Analyze CSV <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={rainfallTrend} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="month" tick={{ fill: tickColor, fontSize: 11 }} />
                <YAxis tick={{ fill: tickColor, fontSize: 11 }} unit="mm" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#101827' : '#FFFFFF',
                    borderColor: isDark ? 'rgba(148,163,184,0.2)' : '#E2E8F0',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="avgRainfall"
                  name="Sample Avg Rainfall (mm)"
                  stroke={isDark ? '#28A7E8' : '#1677C8'}
                  strokeWidth={2.2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10 flex flex-col">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display text-base font-bold">Risk Distribution</h3>
            <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 shrink-0 mt-1">
              {counts.usingBaseline ? 'Illustrative Demo' : 'User / Session'}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8] mb-2">
            {counts.usingBaseline ? '6 KP baseline districts' : `${counts.total} recorded predictions`}
          </p>
          <div className="h-[180px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={distributionData.filter((d) => d.value > 0)}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={44}
                  outerRadius={72}
                  paddingAngle={3}
                >
                  {distributionData
                    .filter((d) => d.value > 0)
                    .map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#101827' : '#FFFFFF',
                    borderColor: isDark ? 'rgba(148,163,184,0.2)' : '#E2E8F0',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-auto grid grid-cols-2 gap-x-4 gap-y-1.5 pt-2 border-t border-slate-100 dark:border-white/10 text-xs">
            {distributionData.map((d) => (
              <div key={d.name} className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: d.color }} />
                  {d.name}
                </span>
                <span className="font-mono font-semibold tabular-nums">{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Regional Baseline Chart + Recent Predictions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h3 className="font-display text-base font-bold">Regional Risk Overview</h3>
            <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 shrink-0 mt-1">
              Illustrative Demo Baseline
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8] mb-3">
            KP district rainfall baseline comparison (not live alerts)
          </p>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={regionalData} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="name" tick={{ fill: tickColor, fontSize: 10 }} />
                <YAxis tick={{ fill: tickColor, fontSize: 10 }} unit="mm" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDark ? '#101827' : '#FFFFFF',
                    borderColor: isDark ? 'rgba(148,163,184,0.2)' : '#E2E8F0',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="rainfall" name="Baseline Rain (mm)" radius={[4, 4, 0, 0]}>
                  {regionalData.map((entry) => (
                    <Cell key={entry.name} fill={RISK_COLORS[entry.risk].hex} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10 overflow-hidden flex flex-col">
          <div className="p-5 flex items-center justify-between gap-2 border-b border-slate-100 dark:border-white/10">
            <div>
              <h3 className="font-display text-base font-bold">Recent Predictions</h3>
              <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                {user ? 'Saved account evaluations' : 'Current guest session'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('predict')}
              className="text-xs font-semibold text-[#0284C7] dark:text-[#28A7E8] hover:underline cursor-pointer"
            >
              Run new
            </button>
          </div>
          {predictions.length === 0 ? (
            <div className="p-10 flex-1 flex flex-col items-center justify-center text-center gap-3">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                No predictions recorded yet
              </p>
              <p className="text-xs text-slate-500 dark:text-[#94A3B8] max-w-xs">
                Enter environmental parameters to generate a demonstration risk score and unlock explanations and PDF reports.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('predict')}
                className="mt-1 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0284C7] dark:bg-[#28A7E8] text-white dark:text-[#06111F] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
              >
                <BrainCircuit className="w-3.5 h-3.5" />
                <span>Run First Prediction</span>
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-500 dark:text-[#94A3B8] bg-slate-50 dark:bg-[#0B1525]">
                    <th className="py-2.5 px-4 font-semibold">Location</th>
                    <th className="py-2.5 px-3 font-semibold">Risk</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Score</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Rain</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                  {predictions.slice(0, 6).map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03] transition-colors">
                      <td className="py-2.5 px-4 font-medium">{p.input.location}</td>
                      <td className="py-2.5 px-3">
                        <RiskLabel level={p.riskCategory} compact showIcon={false} />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{p.riskScore}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{p.input.rainfallMm} mm</td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectPredictionForAssistant(p)}
                          title="Open in Environmental AI Assistant"
                          aria-label={`Explain ${p.input.location} prediction in Environmental AI Assistant`}
                          className="p-1.5 rounded text-slate-500 hover:text-[#28A7E8] hover:bg-white/5 cursor-pointer"
                        >
                          <MessageSquareText className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectPredictionForReport(p)}
                          title="Create PDF Report"
                          aria-label={`Create PDF report for ${p.input.location}`}
                          className="p-1.5 rounded text-slate-500 hover:text-[#16C79A] hover:bg-white/5 cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
