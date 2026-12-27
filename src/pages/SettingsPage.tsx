import React, { useState } from 'react';
import { Check, Copy, Moon, Sun, ShieldAlert, LogOut, BookOpen, User } from 'lucide-react';
import { KP_LOCATION_NAMES } from '../data/kpLocations';
import { api } from '../lib/api';
import type { AppRoute, ModelType, UserProfile } from '../types';

interface SettingsPageProps {
  user: UserProfile | null;
  theme: 'dark' | 'light';
<<<<<<< HEAD
=======
  persistenceMode?: 'supabase' | 'demo_local' | null;
>>>>>>> 2502210 (Initial HYDROINTEL Vercel deployment)
  onToggleTheme: () => void;
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => void;
  onNavigate: (route: AppRoute) => void;
}

const LINKEDIN_POST_TEMPLATE = `Introducing HYDROINTEL — Environmental Intelligence Platform

Predict Smarter. Prepare Better.

Pakistan's Khyber Pakhtunkhwa region faces recurring monsoon and riverine flood risks across districts such as Peshawar, Nowshera, Charsadda, Swat, Mardan, and Dera Ismail Khan.

HYDROINTEL brings intelligent flood risk prediction, weather forecasting, environmental data analysis, and emergency preparedness together in one connected platform.

Key Capabilities:
• Environmental Intelligence Workspace: Cinematic landing experience + responsive dashboard with persistent Dark/Light themes
• Flood Prediction: Evaluates 7 environmental parameters with Random Forest & Logistic Regression demonstration classifiers
• Weather Forecast: Live conditions, 7-day precipitation outlooks, and historical rainfall archive trends via Open-Meteo
• Interactive Risk Map: Leaflet + OpenStreetMap view covering 6 KP districts and saved prediction markers
• Historical Analysis: Upload CSV datasets for missing-value & duplicate checks, data cleaning, correlations, and charts
• Environmental AI Assistant: Server-side Google Gemini integration explaining risk factors and before/during/after preparedness steps
• Downloadable PDF Reports: Export formatted assessments complete with factor breakdowns and official agency references

<<<<<<< HEAD
Tech Stack: React, TypeScript, Vite, Tailwind CSS, Express, Node.js, Recharts, Leaflet, PapaParse, jsPDF, and Google Gemini API.
=======
Tech Stack: React, TypeScript, Vite, Tailwind CSS, Vercel Serverless Functions, Express, Node.js, Supabase PostgreSQL, Recharts, Leaflet, PapaParse, jsPDF, Open-Meteo, and Google Gemini API.
>>>>>>> 2502210 (Initial HYDROINTEL Vercel deployment)

Note: HYDROINTEL uses transparent demonstration baselines for risk classification — always follow official warnings from NDMA, PDMA KP, PMD, and Rescue 1122.

#HYDROINTEL #EnvironmentalIntelligence #FloodPreparedness #WeatherForecasting #Pakistan #ClimateTech #DataAnalytics`;

const SYSTEM_PROMPT_TEXT = `You are HYDROINTEL, an environmental risk information and emergency preparedness assistant.
Explain environmental information in simple language.
When a user provides flood prediction results:
1. Explain the risk category.
2. Explain the environmental factors.
3. Describe why the factors matter.
4. Generate practical preparedness recommendations.
5. Clearly state prediction limitations.
Never invent live rainfall readings, river levels, official warnings or historical statistics.
Never claim that a location is completely safe.
Never issue official evacuation orders.
Direct users to relevant official authorities (NDMA, PDMA KP, PMD, Rescue 1122).`;

export const SettingsPage: React.FC<SettingsPageProps> = ({
  user,
  theme,
<<<<<<< HEAD
=======
  persistenceMode,
>>>>>>> 2502210 (Initial HYDROINTEL Vercel deployment)
  onToggleTheme,
  onUserUpdated,
  onLogout,
  onNavigate,
}) => {
  const [activeTab, setActiveTab] = useState<'settings' | 'docs'>('settings');
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [city, setCity] = useState(user?.city || 'Peshawar');
  const [organization, setOrganization] = useState(user?.organization || '');
  const [defaultModel, setDefaultModel] = useState<ModelType>(
    user?.preferences.defaultModel || 'random_forest'
  );
  const [alertTips, setAlertTips] = useState(user?.preferences.alertTips ?? true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setMsg(null);
    try {
      const res = await api.updateProfile({
        fullName,
        city,
        organization,
        preferences: { theme, alertTips, defaultLocation: city, defaultModel },
      });
      onUserUpdated(res.user);
      setMsg('Profile and preferences saved to your account.');
    } catch (err: unknown) {
      setMsg(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Tab Switcher */}
      <div className="inline-flex p-1 rounded-lg bg-slate-200/70 dark:bg-[#0B1525]">
        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold cursor-pointer ${
            activeTab === 'settings'
              ? 'bg-white dark:bg-[#111D30] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-[#94A3B8]'
          }`}
        >
          <User className="w-3.5 h-3.5" /> Preferences & Account
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('docs')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold cursor-pointer ${
            activeTab === 'docs'
              ? 'bg-white dark:bg-[#111D30] text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-[#94A3B8]'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" /> Documentation & Overview
        </button>
      </div>

      {activeTab === 'settings' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Profile & Account */}
          <div className="lg:col-span-7 rounded-xl p-5 sm:p-6 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
            <h2 className="font-display text-base font-bold mb-1">User Profile</h2>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8] mb-5">
              {user
<<<<<<< HEAD
                ? 'Manage your registered Demo Mode profile and default workspace choices.'
=======
                ? persistenceMode === 'supabase'
                  ? 'Manage your registered account profile stored in Supabase PostgreSQL.'
                  : 'Manage your Demo Mode profile (temporary local server storage — connect Supabase for cloud persistence).'
>>>>>>> 2502210 (Initial HYDROINTEL Vercel deployment)
                : 'You are currently exploring in Guest Mode. Sign in to save prediction and report history.'}
            </p>

            {user ? (
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Full Name</label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101827] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Email (read-only)</label>
                    <input
                      type="email"
                      value={user.email}
                      disabled
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0B1220] text-sm opacity-75"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Default KP District</label>
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101827] text-sm"
                    >
                      {KP_LOCATION_NAMES.map((loc) => (
                        <option key={loc} value={loc}>{loc}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Organization</label>
                    <input
                      type="text"
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101827] text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Default Prediction Model</label>
                  <select
                    value={defaultModel}
                    onChange={(e) => setDefaultModel(e.target.value as ModelType)}
                    className="w-full sm:w-64 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101827] text-sm"
                  >
                    <option value="random_forest">Random Forest Ensemble (Demo)</option>
                    <option value="logistic_regression">Logistic Regression Softmax (Demo)</option>
                  </select>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alertTips}
                    onChange={(e) => setAlertTips(e.target.checked)}
                    className="accent-[#28A7E8]"
                  />
                  <span>Show preparedness reminders inside risk summaries</span>
                </label>

                {msg && (
                  <p className="text-xs text-[#0A8A68] dark:text-[#6EE7B7]">{msg}</p>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-lg bg-[#1677C8] dark:bg-[#28A7E8] text-white dark:text-[#06111F] text-xs font-semibold cursor-pointer"
                  >
                    {saving ? 'Saving…' : 'Save Preferences'}
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-red-500/40 text-red-600 dark:text-red-400 text-xs font-semibold hover:bg-red-500/10 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Logout
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="px-5 py-2.5 rounded-lg bg-[#1677C8] dark:bg-[#28A7E8] text-white dark:text-[#06111F] text-xs font-semibold cursor-pointer"
                >
                  Login to Account
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="px-5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Create Demo Account
                </button>
              </div>
            )}
          </div>

          {/* Theme + About + Limitations */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
              <h3 className="font-display text-sm font-bold mb-3">Theme Preferences</h3>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Appearance Mode</p>
                  <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                    Persisted across browser visits ({theme === 'dark' ? 'Dark' : 'Light'})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-white/15 text-xs font-semibold hover:border-[#28A7E8] cursor-pointer"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  <span>Switch to {theme === 'dark' ? 'Light' : 'Dark'}</span>
                </button>
              </div>
            </div>

            <div className="rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold">
                <ShieldAlert className="w-4 h-4 text-[#F97316]" />
                <h3>About &amp; Application Limitations</h3>
              </div>
              <p className="text-xs text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                HYDROINTEL is an environmental intelligence decision-support prototype focused on Khyber Pakhtunkhwa, Pakistan. It is <strong>not</strong> an officially certified forecasting or emergency warning platform.
              </p>
              <ul className="text-xs text-slate-600 dark:text-[#94A3B8] space-y-1.5 list-disc pl-4 leading-relaxed">
                <li>Prediction models run in-process on a synthetic 480-sample reference dataset (demonstration only).</li>
                <li>Map baseline markers and included sample CSV rows represent illustrative patterns, not live sensor feeds.</li>
<<<<<<< HEAD
                <li>Authentication runs in Demo Mode with salted server-side <span className="font-mono">scrypt</span> hashing.</li>
=======
                <li>
                  {persistenceMode === 'supabase'
                    ? 'Account records, sessions, predictions, and reports are persisted in Supabase PostgreSQL with salted scrypt password hashing and Row Level Security enabled.'
                    : 'Authentication currently runs in Demo Mode with salted server-side scrypt hashing and temporary local storage. Configure Supabase PostgreSQL variables for permanent cloud storage.'}
                </li>
>>>>>>> 2502210 (Initial HYDROINTEL Vercel deployment)
                <li>Always verify official alerts with NDMA Pakistan, PDMA KP, PMD, and Rescue 1122.</li>
              </ul>
              <p className="pt-2.5 border-t border-slate-100 dark:border-white/10 text-xs text-slate-500 dark:text-slate-400">
                Created &amp; Developed by{' '}
                <span className="font-semibold text-slate-900 dark:text-white tracking-wide">
                  ZAYED ZUBAIR
                </span>
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Flowchart SVG */}
          <div className="rounded-xl p-5 sm:p-6 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
            <h2 className="font-display text-base font-bold mb-1">System Workflow Flowchart</h2>
            <p className="text-xs text-slate-500 dark:text-[#94A3B8] mb-4">
              End-to-end architecture from user input to ML inference, Environmental AI Assistant explanation, and PDF report export.
            </p>
            <div className="overflow-x-auto pb-2">
              <svg viewBox="0 0 920 120" className="w-full min-w-[700px] h-auto" role="img" aria-label="HYDROINTEL system workflow">
                {[
                  { x: 10, title: '1. User Input', sub: '7 Parameters / CSV' },
                  { x: 192, title: '2. Validation', sub: 'Zod + Scaling' },
                  { x: 374, title: '3. Demo ML Engine', sub: 'RF / Logistic Reg.' },
                  { x: 556, title: '4. Gemini AI', sub: 'Risk Explanation' },
                  { x: 738, title: '5. Output & PDF', sub: 'Map / Charts / PDF' },
                ].map((box, idx) => (
                  <g key={box.title}>
                    <rect
                      x={box.x}
                      y={22}
                      width={156}
                      height={74}
                      rx={10}
                      fill={theme === 'dark' ? '#101827' : '#F5F8FC'}
                      stroke="#28A7E8"
                      strokeWidth={1.6}
                    />
                    <text
                      x={box.x + 78}
                      y={53}
                      textAnchor="middle"
                      fill={theme === 'dark' ? '#F5F7FA' : '#172033'}
                      fontSize="13"
                      fontWeight="700"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {box.title}
                    </text>
                    <text
                      x={box.x + 78}
                      y={75}
                      textAnchor="middle"
                      fill={theme === 'dark' ? '#94A3B8' : '#64748B'}
                      fontSize="11"
                      fontFamily="DM Sans, sans-serif"
                    >
                      {box.sub}
                    </text>
                    {idx < 4 && (
                      <line
                        x1={box.x + 156}
                        y1={59}
                        x2={box.x + 182}
                        y2={59}
                        stroke="#16C79A"
                        strokeWidth={2}
                      />
                    )}
                  </g>
                ))}
              </svg>
            </div>
          </div>

          {/* Prompt Engineering + Announcement Copy */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="font-display text-sm font-bold">Environmental AI Assistant System Prompt</h3>
                <button
                  type="button"
                  onClick={() => copyText('prompt', SYSTEM_PROMPT_TEXT)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0284C7] dark:text-[#28A7E8] cursor-pointer"
                >
                  {copiedKey === 'prompt' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'prompt' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1525] border border-slate-200 dark:border-white/10 text-[11px] font-mono whitespace-pre-wrap leading-relaxed text-slate-700 dark:text-slate-300">
                {SYSTEM_PROMPT_TEXT}
              </pre>
            </div>

            <div className="rounded-xl p-5 bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="font-display text-sm font-bold">Platform Announcement Copy</h3>
                <button
                  type="button"
                  onClick={() => copyText('linkedin', LINKEDIN_POST_TEMPLATE)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0284C7] dark:text-[#28A7E8] cursor-pointer"
                >
                  {copiedKey === 'linkedin' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'linkedin' ? 'Copied' : 'Copy Post'}</span>
                </button>
              </div>
              <pre className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B1525] border border-slate-200 dark:border-white/10 text-[11px] font-sans whitespace-pre-wrap leading-relaxed max-h-[290px] overflow-y-auto text-slate-700 dark:text-slate-300">
                {LINKEDIN_POST_TEMPLATE}
              </pre>
            </div>
          </div>

          {/* Reference Validation & Test Scenario Matrix */}
          <div className="rounded-xl bg-white dark:bg-[#111D30] border border-slate-200/90 dark:border-white/10 overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-white/10 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold">Reference Validation &amp; Test Scenarios</h3>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  Test directly inside the Flood Prediction, Historical Analysis, and Auth modules.
                </p>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Created &amp; Developed by <strong className="text-slate-900 dark:text-white">ZAYED ZUBAIR</strong>
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-slate-500 dark:text-[#94A3B8] bg-slate-50 dark:bg-[#0B1525]">
                    <th className="py-2.5 px-4 font-semibold">Case</th>
                    <th className="py-2.5 px-4 font-semibold">Module</th>
                    <th className="py-2.5 px-4 font-semibold">Sample Input</th>
                    <th className="py-2.5 px-4 font-semibold">Expected Behavior</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/10">
                  <tr>
                    <td className="py-2.5 px-4 font-mono">TC-01</td>
                    <td className="py-2.5 px-4">Prediction</td>
                    <td className="py-2.5 px-4">Mardan · 12 mm rain, 1.6 m river, 26% soil, Good drainage</td>
                    <td className="py-2.5 px-4">Low Risk classification with low runoff impact bars</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-mono">TC-02</td>
                    <td className="py-2.5 px-4">Prediction</td>
                    <td className="py-2.5 px-4">Swat · 218 mm rain, 9.1 m river, 93% soil, Poor drainage</td>
                    <td className="py-2.5 px-4">Severe Risk classification + urgent safety steps</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-mono">TC-03</td>
                    <td className="py-2.5 px-4">Validation</td>
                    <td className="py-2.5 px-4">Soil Moisture = 140% or Rainfall = -15 mm</td>
                    <td className="py-2.5 px-4">Rejected client & server side with clear field errors</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-mono">TC-04</td>
                    <td className="py-2.5 px-4">CSV Analysis</td>
                    <td className="py-2.5 px-4">Upload non-CSV file or Load Sample KP Dataset (48 rows)</td>
                    <td className="py-2.5 px-4">Clear error on invalid file; dynamic charts & r value on valid CSV</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-4 font-mono">TC-05</td>
                    <td className="py-2.5 px-4">PDF Reports</td>
                    <td className="py-2.5 px-4">Generate & Download report for latest prediction</td>
                    <td className="py-2.5 px-4">Downloads formatted A4 PDF with tables, score & disclaimer</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
