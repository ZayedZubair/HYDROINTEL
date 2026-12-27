import React, { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  ReferenceLine,
} from 'recharts';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Info,
  Loader2,
  MessageSquareText,
  RotateCcw,
  CloudRain,
} from 'lucide-react';
import { RiskLabel } from '../components/RiskBadge';
import { KP_LOCATION_NAMES, RISK_COLORS, findLocationMeta } from '../data/kpLocations';
import { api } from '../lib/api';
import type { DrainageCondition, ModelType, PredictionResult, WeatherData } from '../types';

interface PredictionPageProps {
  theme: 'dark' | 'light';
  defaultLocation?: string;
  defaultModel?: ModelType;
  latestPrediction: PredictionResult | null;
  importedWeather?: {
    locationName: string;
    rainfallMm: number;
    humidityPct: number;
    temperatureC: number;
    note: string;
  } | null;
  onClearImportedWeather?: () => void;
  onPredictionComplete: (result: PredictionResult) => void;
  onExplainWithAI: (result: PredictionResult) => void;
  onCreateReport: (result: PredictionResult) => void;
}

const SCENARIO_PRESETS = [
  {
    label: 'Dry / Low',
    location: 'Mardan',
    rainfallMm: '12',
    riverWaterLevelM: '1.6',
    soilMoisturePct: '26',
    humidityPct: '38',
    temperatureC: '34',
    previousFloodOccurrence: false,
    drainageCondition: 'Good' as DrainageCondition,
  },
  {
    label: 'Moderate Shower',
    location: 'Peshawar',
    rainfallMm: '74',
    riverWaterLevelM: '3.6',
    soilMoisturePct: '58',
    humidityPct: '72',
    temperatureC: '31',
    previousFloodOccurrence: false,
    drainageCondition: 'Average' as DrainageCondition,
  },
  {
    label: 'High Surge',
    location: 'Nowshera',
    rainfallMm: '132',
    riverWaterLevelM: '6.3',
    soilMoisturePct: '79',
    humidityPct: '84',
    temperatureC: '29',
    previousFloodOccurrence: true,
    drainageCondition: 'Poor' as DrainageCondition,
  },
  {
    label: 'Severe Monsoon',
    location: 'Swat',
    rainfallMm: '218',
    riverWaterLevelM: '9.1',
    soilMoisturePct: '93',
    humidityPct: '94',
    temperatureC: '21',
    previousFloodOccurrence: true,
    drainageCondition: 'Poor' as DrainageCondition,
  },
];

export const PredictionPage: React.FC<PredictionPageProps> = ({
  theme,
  defaultLocation = 'Peshawar',
  defaultModel = 'random_forest',
  latestPrediction,
  importedWeather,
  onClearImportedWeather,
  onPredictionComplete,
  onExplainWithAI,
  onCreateReport,
}) => {
  const isDark = theme === 'dark';
  const gridColor = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(23,32,51,0.08)';
  const tickColor = isDark ? '#94A3B8' : '#64748B';

  const [location, setLocation] = useState(importedWeather?.locationName && KP_LOCATION_NAMES.includes(importedWeather.locationName) ? importedWeather.locationName : defaultLocation);
  const [rainfallMm, setRainfallMm] = useState(importedWeather ? String(importedWeather.rainfallMm) : '84');
  const [riverWaterLevelM, setRiverWaterLevelM] = useState('4.5');
  const [soilMoisturePct, setSoilMoisturePct] = useState('64');
  const [humidityPct, setHumidityPct] = useState(importedWeather ? String(importedWeather.humidityPct) : '76');
  const [temperatureC, setTemperatureC] = useState(importedWeather ? String(importedWeather.temperatureC) : '30');
  const [previousFloodOccurrence, setPreviousFloodOccurrence] = useState(true);
  const [drainageCondition, setDrainageCondition] = useState<DrainageCondition>('Average');
  const [modelType, setModelType] = useState<ModelType>(defaultModel);
  const [weatherNote, setWeatherNote] = useState<string | null>(importedWeather?.note || null);
  const [liveWeatherRef, setLiveWeatherRef] = useState<WeatherData | null>(null);
  const [fetchingWeather, setFetchingWeather] = useState(false);
  const [weatherErr, setWeatherErr] = useState<string | null>(null);

  const fetchWeatherForSelected = async () => {
    setFetchingWeather(true);
    setWeatherErr(null);
    try {
      const meta = findLocationMeta(location);
      const data = await api.getWeather({
        lat: meta.lat,
        lng: meta.lng,
        name: meta.name,
        region: 'Khyber Pakhtunkhwa, Pakistan',
      });
      setLiveWeatherRef(data);
    } catch (err: unknown) {
      setWeatherErr(err instanceof Error ? err.message : 'Could not fetch live weather forecast.');
    } finally {
      setFetchingWeather(false);
    }
  };

  const applyForecastRainfall = () => {
    if (!liveWeatherRef) return;
    const peakRain = Math.max(
      liveWeatherRef.current.rainMm,
      ...liveWeatherRef.daily.map((d) => d.precipitationMm)
    );
    setRainfallMm(String(peakRain));
    setHumidityPct(String(liveWeatherRef.current.humidityPct));
    setTemperatureC(String(liveWeatherRef.current.temperatureC));
    setWeatherNote(
      `Imported Open-Meteo peak 7-day forecast rainfall (${peakRain} mm), humidity (${liveWeatherRef.current.humidityPct}%), and temperature (${liveWeatherRef.current.temperatureC}°C) for ${liveWeatherRef.locationName}. River water level and soil moisture are NOT provided by weather APIs — verify and enter them manually.`
    );
    onClearImportedWeather?.();
  };

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!location.trim()) errs.location = 'Please select or enter a location.';

    const rain = Number(rainfallMm);
    if (rainfallMm === '' || Number.isNaN(rain) || rain < 0 || rain > 1000) {
      errs.rainfallMm = 'Enter a non-negative rainfall value between 0 and 1000 mm.';
    }

    const river = Number(riverWaterLevelM);
    if (riverWaterLevelM === '' || Number.isNaN(river) || river < 0 || river > 30) {
      errs.riverWaterLevelM = 'Enter a river water level between 0 and 30 m.';
    }

    const soil = Number(soilMoisturePct);
    if (soilMoisturePct === '' || Number.isNaN(soil) || soil < 0 || soil > 100) {
      errs.soilMoisturePct = 'Soil moisture percentage must be between 0% and 100%.';
    }

    const hum = Number(humidityPct);
    if (humidityPct === '' || Number.isNaN(hum) || hum < 0 || hum > 100) {
      errs.humidityPct = 'Humidity percentage must be between 0% and 100%.';
    }

    const temp = Number(temperatureC);
    if (temperatureC === '' || Number.isNaN(temp) || temp < -20 || temp > 60) {
      errs.temperatureC = 'Temperature must be between -20 °C and 60 °C.';
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    setLoading(true);
    try {
      const result = await api.predict({
        location: location.trim(),
        rainfallMm: Number(rainfallMm),
        riverWaterLevelM: Number(riverWaterLevelM),
        soilMoisturePct: Number(soilMoisturePct),
        humidityPct: Number(humidityPct),
        temperatureC: Number(temperatureC),
        previousFloodOccurrence,
        drainageCondition,
        modelType,
      });
      onPredictionComplete(result);
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : 'Prediction failed.');
    } finally {
      setLoading(false);
    }
  };

  const applyPreset = (preset: (typeof SCENARIO_PRESETS)[number]) => {
    setLocation(preset.location);
    setRainfallMm(preset.rainfallMm);
    setRiverWaterLevelM(preset.riverWaterLevelM);
    setSoilMoisturePct(preset.soilMoisturePct);
    setHumidityPct(preset.humidityPct);
    setTemperatureC(preset.temperatureC);
    setPreviousFloodOccurrence(preset.previousFloodOccurrence);
    setDrainageCondition(preset.drainageCondition);
    setFieldErrors({});
    setSubmitError(null);
  };

  const resetForm = () => {
    setLocation('Peshawar');
    setRainfallMm('');
    setRiverWaterLevelM('');
    setSoilMoisturePct('');
    setHumidityPct('');
    setTemperatureC('');
    setPreviousFloodOccurrence(false);
    setDrainageCondition('Average');
    setFieldErrors({});
    setSubmitError(null);
  };

  const probData = latestPrediction
    ? (['Low', 'Moderate', 'High', 'Severe'] as const).map((tier) => ({
        tier,
        pct: latestPrediction.classProbabilities[tier],
        color: RISK_COLORS[tier].hex,
      }))
    : [];

  const factorChartData = latestPrediction
    ? latestPrediction.contributingFactors.map((f) => ({
        name: f.factor.replace(' Condition', '').replace(' Occurrence', '').replace('Atmospheric ', ''),
        impact: f.impactScore,
      }))
    : [];

  return (
    <div className="space-y-6">
      {/* Transparent Demo Engine Notice */}
      <div className="rounded-xl p-4 bg-[#0284C7]/8 dark:bg-[#28A7E8]/10 border border-[#0284C7]/20 dark:border-[#28A7E8]/25 flex items-start gap-3 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
        <Info className="w-4.5 h-4.5 text-[#0284C7] dark:text-[#28A7E8] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Demonstration Prediction Engine:</strong> Predictions run on an in-process Node.js implementation of Multinomial Logistic Regression and a Random Forest-style bagged tree ensemble trained on a 480-row synthetic reference dataset. Outputs are <strong>not</strong> certified operational probabilities or official warnings.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Input Form */}
        <div className="xl:col-span-5 rounded-xl p-5 sm:p-6 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-lg font-bold">Environmental Input Parameters</h2>
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Clear
            </button>
          </div>

          {/* Quick Live Weather Forecast Connector */}
          <div className="mb-4 rounded-lg p-3 bg-slate-50 dark:bg-[#0B1525] border border-slate-200 dark:border-white/10 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <CloudRain className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#28A7E8]" />
                <span>Live Weather ({location})</span>
              </span>
              <button
                type="button"
                onClick={fetchWeatherForSelected}
                disabled={fetchingWeather}
                className="text-xs font-semibold text-[#1677C8] dark:text-[#28A7E8] hover:underline disabled:opacity-50 cursor-pointer"
              >
                {fetchingWeather ? 'Loading…' : liveWeatherRef ? 'Refresh Forecast' : 'Check Forecast'}
              </button>
            </div>
            {weatherErr && <p className="text-[11px] text-red-500">{weatherErr}</p>}
            {liveWeatherRef && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-600 dark:text-[#94A3B8]">
                <span>
                  Current: <strong className="font-mono text-slate-900 dark:text-white">{liveWeatherRef.current.temperatureC}°C</strong> · {liveWeatherRef.current.rainMm} mm now · Peak 7d: <strong className="font-mono text-slate-900 dark:text-white">{Math.max(...liveWeatherRef.daily.map((d) => d.precipitationMm))} mm</strong>
                </span>
                <button
                  type="button"
                  onClick={applyForecastRainfall}
                  className="px-2.5 py-1 rounded bg-[#1677C8] dark:bg-[#28A7E8] text-white dark:text-[#06111F] font-semibold cursor-pointer"
                >
                  Import Forecast Rainfall
                </button>
              </div>
            )}
            {weatherNote && (
              <p className="text-[11px] leading-relaxed text-[#0A8A68] dark:text-[#6EE7B7] pt-1 border-t border-slate-200/70 dark:border-white/10">
                {weatherNote}
              </p>
            )}
          </div>

          {/* Quick Scenario Presets */}
          <div className="mb-5">
            <p className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] mb-2">
              Load test scenario preset
            </p>
            <div className="flex flex-wrap gap-1.5">
              {SCENARIO_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className="px-2.5 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B1525] hover:border-[#28A7E8] transition-colors cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {submitError && (
            <div className="mb-4 rounded-lg p-3 text-xs bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="pred-location" className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-200">
                Location (Khyber Pakhtunkhwa / Pakistan)
              </label>
              <select
                id="pred-location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1525] text-sm focus:outline-none focus:ring-2 focus:ring-[#28A7E8]"
              >
                {KP_LOCATION_NAMES.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
              {fieldErrors.location && (
                <p className="mt-1 text-xs text-red-500">{fieldErrors.location}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="pred-rain"
                  title="24-hour or storm-event cumulative rainfall in millimeters"
                  className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-200"
                >
                  Rainfall (mm)
                </label>
                <input
                  id="pred-rain"
                  type="number"
                  step="any"
                  min={0}
                  max={1000}
                  value={rainfallMm}
                  onChange={(e) => setRainfallMm(e.target.value)}
                  placeholder="0–1000"
                  className={`w-full px-3 py-2 rounded-lg border bg-white dark:bg-[#0B1525] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#28A7E8] ${
                    fieldErrors.rainfallMm ? 'border-red-500' : 'border-slate-300 dark:border-white/15'
                  }`}
                />
                {fieldErrors.rainfallMm && (
                  <p className="mt-1 text-xs text-red-500">{fieldErrors.rainfallMm}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="pred-river"
                  title="Estimated river gauge height above baseline datum in meters"
                  className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-200"
                >
                  River Water Level (m)
                </label>
                <input
                  id="pred-river"
                  type="number"
                  step="0.1"
                  min={0}
                  max={30}
                  value={riverWaterLevelM}
                  onChange={(e) => setRiverWaterLevelM(e.target.value)}
                  placeholder="0–30"
                  className={`w-full px-3 py-2 rounded-lg border bg-white dark:bg-[#0B1525] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#28A7E8] ${
                    fieldErrors.riverWaterLevelM ? 'border-red-500' : 'border-slate-300 dark:border-white/15'
                  }`}
                />
                {fieldErrors.riverWaterLevelM && (
                  <p className="mt-1 text-xs text-red-500">{fieldErrors.riverWaterLevelM}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="pred-soil"
                  title="Percentage of ground saturation (0–100%)"
                  className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-200"
                >
                  Soil Moisture (%)
                </label>
                <input
                  id="pred-soil"
                  type="number"
                  step="any"
                  min={0}
                  max={100}
                  value={soilMoisturePct}
                  onChange={(e) => setSoilMoisturePct(e.target.value)}
                  placeholder="0–100"
                  className={`w-full px-3 py-2 rounded-lg border bg-white dark:bg-[#0B1525] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#28A7E8] ${
                    fieldErrors.soilMoisturePct ? 'border-red-500' : 'border-slate-300 dark:border-white/15'
                  }`}
                />
                {fieldErrors.soilMoisturePct && (
                  <p className="mt-1 text-xs text-red-500">{fieldErrors.soilMoisturePct}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="pred-hum"
                  title="Relative atmospheric humidity (0–100%)"
                  className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-200"
                >
                  Humidity (%)
                </label>
                <input
                  id="pred-hum"
                  type="number"
                  step="any"
                  min={0}
                  max={100}
                  value={humidityPct}
                  onChange={(e) => setHumidityPct(e.target.value)}
                  placeholder="0–100"
                  className={`w-full px-3 py-2 rounded-lg border bg-white dark:bg-[#0B1525] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#28A7E8] ${
                    fieldErrors.humidityPct ? 'border-red-500' : 'border-slate-300 dark:border-white/15'
                  }`}
                />
                {fieldErrors.humidityPct && (
                  <p className="mt-1 text-xs text-red-500">{fieldErrors.humidityPct}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="pred-temp"
                  title="Ambient temperature in degrees Celsius"
                  className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-200"
                >
                  Temperature (°C)
                </label>
                <input
                  id="pred-temp"
                  type="number"
                  step="0.5"
                  min={-20}
                  max={60}
                  value={temperatureC}
                  onChange={(e) => setTemperatureC(e.target.value)}
                  placeholder="-20 to 60"
                  className={`w-full px-3 py-2 rounded-lg border bg-white dark:bg-[#0B1525] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#28A7E8] ${
                    fieldErrors.temperatureC ? 'border-red-500' : 'border-slate-300 dark:border-white/15'
                  }`}
                />
                {fieldErrors.temperatureC && (
                  <p className="mt-1 text-xs text-red-500">{fieldErrors.temperatureC}</p>
                )}
              </div>

              <div>
                <label htmlFor="pred-drainage" className="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-200">
                  Drainage Condition
                </label>
                <select
                  id="pred-drainage"
                  value={drainageCondition}
                  onChange={(e) => setDrainageCondition(e.target.value as DrainageCondition)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-[#0B1525] text-sm focus:outline-none focus:ring-2 focus:ring-[#28A7E8]"
                >
                  <option value="Good">Good</option>
                  <option value="Average">Average</option>
                  <option value="Poor">Poor</option>
                </select>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold mb-1.5 text-slate-700 dark:text-slate-200">
                Previous Flood Occurrence
              </p>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-slate-100 dark:bg-[#0B1525]">
                <button
                  type="button"
                  onClick={() => setPreviousFloodOccurrence(true)}
                  className={`py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    previousFloodOccurrence
                      ? 'bg-white dark:bg-[#111D30] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Yes — History of Floods
                </button>
                <button
                  type="button"
                  onClick={() => setPreviousFloodOccurrence(false)}
                  className={`py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    !previousFloodOccurrence
                      ? 'bg-white dark:bg-[#111D30] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  No — None Recorded
                </button>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold mb-1.5 text-slate-700 dark:text-slate-200">
                Classifier Model (Demo Engine)
              </p>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-slate-100 dark:bg-[#0B1525]">
                <button
                  type="button"
                  onClick={() => setModelType('random_forest')}
                  className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    modelType === 'random_forest'
                      ? 'bg-white dark:bg-[#111D30] text-[#0284C7] dark:text-[#28A7E8] shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Random Forest
                </button>
                <button
                  type="button"
                  onClick={() => setModelType('logistic_regression')}
                  className={`py-2 px-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    modelType === 'logistic_regression'
                      ? 'bg-white dark:bg-[#111D30] text-[#0284C7] dark:text-[#28A7E8] shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Logistic Regression
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-lg bg-[#0284C7] dark:bg-[#28A7E8] text-white dark:text-[#06111F] text-sm font-semibold hover:opacity-90 disabled:opacity-60 transition-opacity inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Predict Flood Risk</span>
            </button>
          </form>
        </div>

        {/* Right: Results Visualization */}
        <div className="xl:col-span-7 space-y-5">
          {!latestPrediction ? (
            <div className="rounded-xl p-10 sm:p-14 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10 text-center">
              <p className="font-display text-lg font-bold">Ready for Environmental Analysis</p>
              <p className="mt-2 text-sm text-slate-600 dark:text-[#94A3B8] max-w-md mx-auto leading-relaxed">
                Choose a scenario preset or enter custom environmental measurements on the left, then click <strong>Predict Flood Risk</strong> to inspect the demonstration risk score, class weights, factor impacts, and preparedness steps.
              </p>
            </div>
          ) : (
            <>
              {/* Top Result Summary */}
              <div className="rounded-xl p-5 sm:p-6 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                      {latestPrediction.input.location} · {latestPrediction.modelDisplayName}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      <RiskLabel level={latestPrediction.riskCategory} />
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-2xl font-bold tabular-nums">
                          {latestPrediction.riskScore}
                          <span className="text-sm font-normal text-slate-500"> / 100</span>
                        </span>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8]">
                          Demonstration Risk Score
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onExplainWithAI(latestPrediction)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0284C7]/12 dark:bg-[#28A7E8]/15 text-[#0284C7] dark:text-[#28A7E8] text-xs font-semibold hover:opacity-85 cursor-pointer"
                    >
                      <MessageSquareText className="w-3.5 h-3.5" />
                      <span>Explain with AI</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onCreateReport(latestPrediction)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0DAD83]/12 dark:bg-[#16C79A]/15 text-[#0A8A68] dark:text-[#16C79A] text-xs font-semibold hover:opacity-85 cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>PDF Report</span>
                    </button>
                  </div>
                </div>

                {/* Risk Meter Bar */}
                <div className="mt-5">
                  <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${latestPrediction.riskScore}%`,
                        backgroundColor: RISK_COLORS[latestPrediction.riskCategory].hex,
                      }}
                    />
                  </div>
                  <div className="mt-1.5 flex justify-between text-[11px] font-mono text-slate-500">
                    <span>0 · Low</span>
                    <span>Moderate</span>
                    <span>High</span>
                    <span>100 · Severe</span>
                  </div>
                </div>

                <p className="mt-4 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {latestPrediction.explanation}
                </p>

                {/* Model & Data Source Summary Row */}
                <div className="mt-5 pt-4 border-t border-slate-100 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500">Data Source</p>
                    <p className="mt-0.5 font-medium text-slate-800 dark:text-slate-200">User-Entered Measurements</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500">Model</p>
                    <p className="mt-0.5 font-medium text-slate-800 dark:text-slate-200">{latestPrediction.modelDisplayName}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500">Training Data</p>
                    <p className="mt-0.5 font-medium text-slate-800 dark:text-slate-200">Synthetic 480-row dataset (Demo)</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500">Validation Status</p>
                    <p className="mt-0.5 font-medium text-amber-700 dark:text-amber-300">Not certified operational telemetry</p>
                  </div>
                </div>
              </div>

              {/* Charts: Class Probabilities + Factor Impact */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
                  <h3 className="font-display text-sm font-bold mb-1">Model Class Distribution (Demo)</h3>
                  <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mb-3">
                    Relative output weight across risk classes (not validated probability)
                  </p>
                  <div className="h-[190px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={probData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                        <XAxis dataKey="tier" tick={{ fill: tickColor, fontSize: 11 }} />
                        <YAxis tick={{ fill: tickColor, fontSize: 11 }} unit="%" />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: isDark ? '#0B1525' : '#FFFFFF',
                            borderColor: isDark ? 'rgba(148,163,184,0.2)' : '#E2E8F0',
                            borderRadius: 8,
                            fontSize: 12,
                          }}
                        />
                        <Bar dataKey="pct" name="Model Weight (%)" radius={[4, 4, 0, 0]}>
                          {probData.map((d) => (
                            <Cell key={d.tier} fill={d.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
                  <h3 className="font-display text-sm font-bold mb-1">Contributing Factor Impact</h3>
                  <p className="text-[11px] text-slate-500 dark:text-[#94A3B8] mb-3">
                    Positive values increase risk relative to KP normal baseline
                  </p>
                  <div className="h-[190px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={factorChartData}
                        layout="vertical"
                        margin={{ top: 4, right: 12, left: 8, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                        <XAxis type="number" tick={{ fill: tickColor, fontSize: 11 }} />
                        <YAxis type="category" dataKey="name" width={92} tick={{ fill: tickColor, fontSize: 10 }} />
                        <ReferenceLine x={0} stroke={tickColor} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: isDark ? '#0B1525' : '#FFFFFF',
                            borderColor: isDark ? 'rgba(148,163,184,0.2)' : '#E2E8F0',
                            borderRadius: 8,
                            fontSize: 12,
                          }}
                        />
                        <Bar dataKey="impact" name="Relative Impact" radius={[0, 4, 4, 0]}>
                          {factorChartData.map((d) => (
                            <Cell
                              key={d.name}
                              fill={d.impact >= 0 ? '#F97316' : '#16C79A'}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Contributing Factors Breakdown Table */}
              <div className="rounded-xl bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 dark:border-white/10 flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-display text-sm font-bold">Contributing Factors Breakdown</h3>
                  <span className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                    Demonstration estimate relative to KP normal baseline
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-slate-500 dark:text-[#94A3B8] bg-slate-50 dark:bg-[#0B1525]">
                        <th className="py-2.5 px-4 font-semibold">Factor</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Entered Value</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Normalized</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Impact Score</th>
                        <th className="py-2.5 px-4 font-semibold">Assessment</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                      {latestPrediction.contributingFactors.map((f) => (
                        <tr key={f.factor} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03]">
                          <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                            {f.factor}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                            {f.rawValue}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                            {f.normalizedValue.toFixed(2)}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                              f.impactScore > 0
                                ? 'text-orange-600 dark:text-orange-400'
                                : f.impactScore < 0
                                ? 'text-[#0A8A68] dark:text-[#16C79A]'
                                : 'text-slate-500'
                            }`}
                          >
                            {f.impactScore > 0 ? `+${f.impactScore}` : f.impactScore}
                          </td>
                          <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 min-w-[200px]">
                            {f.detail}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Preparedness Recommendations */}
              <div className="rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
                <h3 className="font-display text-sm font-bold mb-3">Recommended Preparedness Actions</h3>
                <ul className="space-y-2.5 text-sm">
                  {latestPrediction.recommendations.map((rec, i) => (
                    <li key={i} className="flex items-start gap-2.5 leading-relaxed">
                      <CheckCircle2 className="w-4 h-4 text-[#0DAD83] dark:text-[#16C79A] shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-slate-900 dark:text-white">{rec.phase}:</strong>{' '}
                        <span className="text-slate-600 dark:text-slate-300">{rec.action}</span>
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 pt-3 border-t border-slate-100 dark:border-white/10 text-[11px] text-slate-500 dark:text-[#94A3B8]">
                  Note: These outputs are demonstration estimates generated from synthetic training data. For emergency decisions, follow official advisories from NDMA, PDMA KP, and PMD.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
