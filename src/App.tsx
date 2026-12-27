import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { HomePage } from './pages/HomePage';
import { DashboardLayout } from './components/DashboardLayout';
import { api } from './lib/api';
import type {
  AppRoute,
  ChatMessage,
  PersonalEmergencyContact,
  PredictionResult,
  PreparednessTopicId,
  SavedLocationItem,
  SavedReport,
  UserProfile,
  WeatherData,
} from './types';

// Lazy-load heavy dashboard modules so the homepage renders instantly without downloading
// Leaflet, Recharts, PapaParse, or jsPDF until the user actually opens those pages.
const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const OverviewPage = lazy(() => import('./pages/OverviewPage').then((m) => ({ default: m.OverviewPage })));
const PredictionPage = lazy(() => import('./pages/PredictionPage').then((m) => ({ default: m.PredictionPage })));
const WeatherForecastPage = lazy(() =>
  import('./pages/WeatherForecastPage').then((m) => ({ default: m.WeatherForecastPage }))
);
const PreparednessPage = lazy(() =>
  import('./pages/PreparednessPage').then((m) => ({ default: m.PreparednessPage }))
);
const RiskMapPage = lazy(() => import('./pages/RiskMapPage').then((m) => ({ default: m.RiskMapPage })));
const HistoricalAnalysisPage = lazy(() =>
  import('./pages/HistoricalAnalysisPage').then((m) => ({ default: m.HistoricalAnalysisPage }))
);
const AssistantPage = lazy(() => import('./pages/AssistantPage').then((m) => ({ default: m.AssistantPage })));
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));

const GUEST_LOCATIONS_KEY = 'hydrointel-guest-saved-locations-v1';
const LEGACY_GUEST_LOCATIONS_KEY = 'floodwatch-guest-saved-locations-v1';
const GUEST_CONTACTS_KEY = 'hydrointel-guest-contacts-v1';
const LEGACY_GUEST_CONTACTS_KEY = 'floodwatch-guest-contacts-v1';

const DashboardSkeleton = () => (
  <div className="space-y-5 animate-pulse" aria-label="Loading module">
    <div className="h-8 w-56 rounded-lg bg-slate-200 dark:bg-[#172235]" />
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="h-28 rounded-xl bg-slate-200 dark:bg-[#172235]" />
      ))}
    </div>
    <div className="h-72 rounded-xl bg-slate-200 dark:bg-[#172235]" />
  </div>
);

const VALID_ROUTES: AppRoute[] = [
  'home',
  'login',
  'register',
  'forgot-password',
  'overview',
  'predict',
  'weather',
  'preparedness',
  'map',
  'history',
  'assistant',
  'reports',
  'settings',
];

function getInitialRoute(): AppRoute {
  const hash = window.location.hash.replace(/^#\/?/, '').trim() as AppRoute;
  if (VALID_ROUTES.includes(hash)) return hash;
  return 'home';
}

function getInitialTheme(): 'dark' | 'light' {
  try {
    const saved =
      localStorage.getItem('hydrointel-theme') || localStorage.getItem('floodwatch-theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

function readLocalArray<T>(key: string, fallbackKey?: string): T[] {
  try {
    const raw = localStorage.getItem(key) ?? (fallbackKey ? localStorage.getItem(fallbackKey) : null);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(getInitialRoute);
  const [theme, setTheme] = useState<'dark' | 'light'>(getInitialTheme);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);
<<<<<<< HEAD
=======
  const [persistenceMode, setPersistenceMode] = useState<'supabase' | 'demo_local' | null>(null);
>>>>>>> 2502210 (Initial HYDROINTEL Vercel deployment)

  const [predictions, setPredictions] = useState<PredictionResult[]>([]);
  const [latestPrediction, setLatestPrediction] = useState<PredictionResult | null>(null);
  const [reportTargetPrediction, setReportTargetPrediction] = useState<PredictionResult | null>(null);
  const [reports, setReports] = useState<SavedReport[]>([]);
  const [savedLocations, setSavedLocations] = useState<SavedLocationItem[]>(() =>
    readLocalArray<SavedLocationItem>(GUEST_LOCATIONS_KEY, LEGACY_GUEST_LOCATIONS_KEY)
  );
  const [personalContacts, setPersonalContacts] = useState<PersonalEmergencyContact[]>(() =>
    readLocalArray<PersonalEmergencyContact>(GUEST_CONTACTS_KEY, LEGACY_GUEST_CONTACTS_KEY)
  );

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [latestAiGuidance, setLatestAiGuidance] = useState<string | null>(null);
  const [autoAssistantPrompt, setAutoAssistantPrompt] = useState<string | null>(null);
  const [mapFocusLocation, setMapFocusLocation] = useState<string | null>(null);
  const [preparednessTopic, setPreparednessTopic] = useState<PreparednessTopicId | null>(null);
  const [predictionDefaultLocation, setPredictionDefaultLocation] = useState<string>('Peshawar');

  // Shared live weather state cached across Overview, Weather Forecast, Prediction, and Assistant
  const [latestWeather, setLatestWeather] = useState<WeatherData | null>(null);
  const [importedWeather, setImportedWeather] = useState<{
    locationName: string;
    rainfallMm: number;
    humidityPct: number;
    temperatureC: number;
    note: string;
  } | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('hydrointel-theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const onHashChange = () => setRoute(getInitialRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const loadAccountData = useCallback(async () => {
    try {
      const [predsRes, repsRes, locsRes, contactsRes] = await Promise.all([
        api.listPredictions(),
        api.listReports(),
        api.listSavedLocations(),
        api.listContacts(),
      ]);
      setPredictions(predsRes.predictions);
      if (predsRes.predictions.length > 0) setLatestPrediction(predsRes.predictions[0]);
      setReports(repsRes.reports);
      setSavedLocations(locsRes.locations);
      setPersonalContacts(contactsRes.contacts);
    } catch {
      // keep current state
    }
  }, []);

  useEffect(() => {
    api
      .health()
<<<<<<< HEAD
      .then((h) => setGeminiConfigured(h.geminiConfigured))
=======
      .then((h) => {
        setGeminiConfigured(h.geminiConfigured);
        if (h.persistenceMode) setPersistenceMode(h.persistenceMode);
      })
>>>>>>> 2502210 (Initial HYDROINTEL Vercel deployment)
      .catch(() => setGeminiConfigured(null));

    api
      .me()
      .then((res) => {
        if (res.user) {
          setUser(res.user);
          setPredictionDefaultLocation(res.user.preferences.defaultLocation || res.user.city || 'Peshawar');
          loadAccountData();
        }
      })
      .catch(() => undefined);
  }, [loadAccountData]);

  const navigate = useCallback(
    (
      nextRoute: AppRoute,
      options?: {
        focusLocation?: string;
        assistantPrompt?: string;
        preparednessTopic?: PreparednessTopicId;
      }
    ) => {
      setRoute(nextRoute);
      if (options?.focusLocation) setMapFocusLocation(options.focusLocation);
      if (options?.assistantPrompt) setAutoAssistantPrompt(options.assistantPrompt);
      if (options?.preparednessTopic) setPreparednessTopic(options.preparednessTopic);
      const targetHash = nextRoute === 'home' ? '#/' : `#/${nextRoute}`;
      if (window.location.hash !== targetHash) window.location.hash = targetHash;
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    []
  );

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      if (user) api.updateProfile({ preferences: { theme: next } }).catch(() => undefined);
      return next;
    });
  }, [user]);

  const handleToggleSaveLocation = useCallback(
    async (loc: { name: string; region: string; lat: number; lng: number }) => {
      const existing = savedLocations.find(
        (s) =>
          s.name.toLowerCase() === loc.name.toLowerCase() ||
          (Math.abs(s.lat - loc.lat) < 0.01 && Math.abs(s.lng - loc.lng) < 0.01)
      );

      if (existing) {
        if (user) await api.deleteSavedLocation(existing.id).catch(() => undefined);
        const next = savedLocations.filter((s) => s.id !== existing.id);
        setSavedLocations(next);
        if (!user) {
          try {
            localStorage.setItem(GUEST_LOCATIONS_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
        }
        return;
      }

      if (user) {
        try {
          const res = await api.saveLocation(loc);
          setSavedLocations((prev) => [res.location, ...prev.filter((s) => s.id !== res.location.id)]);
          return;
        } catch {
          // fall back to session state
        }
      }

      const localItem: SavedLocationItem = {
        id: `local-${Date.now()}`,
        name: loc.name,
        region: loc.region,
        lat: loc.lat,
        lng: loc.lng,
        createdAt: new Date().toISOString(),
      };
      const next = [localItem, ...savedLocations].slice(0, 15);
      setSavedLocations(next);
      try {
        localStorage.setItem(GUEST_LOCATIONS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
    },
    [savedLocations, user]
  );

  const handleAddContact = useCallback(
    async (contact: Omit<PersonalEmergencyContact, 'id'>) => {
      if (user) {
        const res = await api.saveContact(contact);
        setPersonalContacts((prev) => [res.contact, ...prev]);
        return;
      }
      const localItem: PersonalEmergencyContact = {
        id: `contact-${Date.now()}`,
        ...contact,
      };
      const next = [localItem, ...personalContacts].slice(0, 25);
      setPersonalContacts(next);
      try {
        localStorage.setItem(GUEST_CONTACTS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
    },
    [personalContacts, user]
  );

  const handleDeleteContact = useCallback(
    async (id: string) => {
      if (user) await api.deleteContact(id).catch(() => undefined);
      const next = personalContacts.filter((c) => c.id !== id);
      setPersonalContacts(next);
      if (!user) {
        try {
          localStorage.setItem(GUEST_CONTACTS_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
    },
    [personalContacts, user]
  );

  const handleAuthSuccess = async (authenticatedUser: UserProfile) => {
    setUser(authenticatedUser);
    setPredictionDefaultLocation(
      authenticatedUser.preferences.defaultLocation || authenticatedUser.city || 'Peshawar'
    );
    await loadAccountData();
    navigate('overview');
  };

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
    setPredictions([]);
    setReports([]);
    setSavedLocations(readLocalArray<SavedLocationItem>(GUEST_LOCATIONS_KEY, LEGACY_GUEST_LOCATIONS_KEY));
    setPersonalContacts(readLocalArray<PersonalEmergencyContact>(GUEST_CONTACTS_KEY, LEGACY_GUEST_CONTACTS_KEY));
    setLatestPrediction(null);
    setReportTargetPrediction(null);
    navigate('home');
  };

  const handlePredictionComplete = (result: PredictionResult) => {
    setLatestPrediction(result);
    setPredictions((prev) => [result, ...prev.filter((p) => p.id !== result.id)].slice(0, 100));
  };

  const handleExplainWithAI = (prediction: PredictionResult) => {
    setLatestPrediction(prediction);
    setAutoAssistantPrompt(
      `Explain my flood risk for ${prediction.input.location} (${prediction.riskCategory} Risk, demo score ${prediction.riskScore}/100) and give short preparedness steps.`
    );
    navigate('assistant');
  };

  const handleAskWeatherAI = (w: WeatherData) => {
    setLatestWeather(w);
    setAutoAssistantPrompt(
      `Explain today's weather forecast for ${w.locationName} and what it means for flood preparedness.`
    );
    navigate('assistant');
  };

  const handleCreateReportFromPrediction = (prediction: PredictionResult) => {
    setLatestPrediction(prediction);
    setReportTargetPrediction(prediction);
    navigate('reports');
  };

  const handleSaveReport = async (report: SavedReport) => {
    if (user) {
      try {
        const res = await api.saveReport(report);
        setReports((prev) => [res.report, ...prev.filter((r) => r.id !== res.report.id)]);
        return;
      } catch {
        // fallback to session list
      }
    }
    setReports((prev) => [report, ...prev.filter((r) => r.id !== report.id)]);
  };

  const handleDeleteReport = async (id: string) => {
    if (user) await api.deleteReport(id).catch(() => undefined);
    setReports((prev) => prev.filter((r) => r.id !== id));
  };

  if (route === 'home') {
    return (
      <HomePage
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigate={navigate}
        user={user}
        savedLocations={savedLocations}
        onToggleSaveLocation={handleToggleSaveLocation}
      />
    );
  }

  if (route === 'login' || route === 'register' || route === 'forgot-password') {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#080D18]" />}>
        <AuthPage
          mode={route}
<<<<<<< HEAD
=======
          persistenceMode={persistenceMode}
>>>>>>> 2502210 (Initial HYDROINTEL Vercel deployment)
          onNavigate={navigate}
          onAuthSuccess={handleAuthSuccess}
          onContinueGuest={() => navigate('overview')}
        />
      </Suspense>
    );
  }

  return (
    <DashboardLayout
      activeRoute={route}
      onNavigate={(r) => navigate(r)}
      theme={theme}
      onToggleTheme={toggleTheme}
      user={user}
      onLogout={handleLogout}
    >
      <Suspense fallback={<DashboardSkeleton />}>
        {route === 'overview' && (
          <OverviewPage
            user={user}
            predictions={predictions}
            weather={latestWeather}
            onWeatherLoaded={setLatestWeather}
            theme={theme}
            onNavigate={navigate}
            onSelectPredictionForAssistant={handleExplainWithAI}
            onSelectPredictionForReport={handleCreateReportFromPrediction}
          />
        )}

        {route === 'predict' && (
          <PredictionPage
            theme={theme}
            defaultLocation={predictionDefaultLocation}
            defaultModel={user?.preferences.defaultModel || 'random_forest'}
            latestPrediction={latestPrediction}
            importedWeather={importedWeather}
            onClearImportedWeather={() => setImportedWeather(null)}
            onPredictionComplete={handlePredictionComplete}
            onExplainWithAI={handleExplainWithAI}
            onCreateReport={handleCreateReportFromPrediction}
          />
        )}

        {route === 'weather' && (
          <WeatherForecastPage
            theme={theme}
            user={user}
            predictions={predictions}
            savedLocations={savedLocations}
            onToggleSaveLocation={handleToggleSaveLocation}
            weather={latestWeather}
            onWeatherLoaded={setLatestWeather}
            onUseRainfallInPrediction={(payload) => {
              setImportedWeather(payload);
              setPredictionDefaultLocation(payload.locationName);
              navigate('predict');
            }}
            onAskWeatherAI={handleAskWeatherAI}
          />
        )}

        {route === 'preparedness' && (
          <PreparednessPage
            user={user}
            initialTopic={preparednessTopic}
            contacts={personalContacts}
            onAddContact={handleAddContact}
            onDeleteContact={handleDeleteContact}
          />
        )}

        {route === 'map' && (
          <RiskMapPage
            predictions={predictions}
            focusLocation={mapFocusLocation}
            onNavigate={navigate}
            onStartPredictionForLocation={(loc) => {
              setPredictionDefaultLocation(loc);
              navigate('predict');
            }}
          />
        )}

        {route === 'history' && <HistoricalAnalysisPage theme={theme} />}

        {route === 'assistant' && (
          <AssistantPage
            latestPrediction={latestPrediction}
            latestWeather={latestWeather}
            messages={chatMessages}
            setMessages={setChatMessages}
            geminiConfigured={geminiConfigured}
            autoPrompt={autoAssistantPrompt}
            onAutoPromptConsumed={() => setAutoAssistantPrompt(null)}
            onSaveGuidanceForReport={(text) => setLatestAiGuidance(text)}
          />
        )}

        {route === 'reports' && (
          <ReportsPage
            user={user}
            predictions={predictions}
            reports={reports}
            selectedPrediction={reportTargetPrediction || latestPrediction}
            latestAiGuidance={latestAiGuidance}
            onGenerateReport={handleSaveReport}
            onDeleteReport={handleDeleteReport}
            onNavigate={navigate}
          />
        )}

        {route === 'settings' && (
          <SettingsPage
            user={user}
            theme={theme}
<<<<<<< HEAD
=======
            persistenceMode={persistenceMode}
>>>>>>> 2502210 (Initial HYDROINTEL Vercel deployment)
            onToggleTheme={toggleTheme}
            onUserUpdated={(updated) => setUser(updated)}
            onLogout={handleLogout}
            onNavigate={navigate}
          />
        )}
      </Suspense>
    </DashboardLayout>
  );
}
