import type {
  GeoSearchResult,
  PersonalEmergencyContact,
  PredictionInput,
  PredictionResult,
  RainfallTrendData,
  SavedLocationItem,
  SavedReport,
  UserProfile,
  WeatherData,
} from '../types';

// Keep auth token strictly in memory (never localStorage/sessionStorage).
// Server also sets an HttpOnly session cookie so page refreshes keep registered sessions active.
let memoryToken: string | null = null;

// Short-lived client cache & in-flight deduplication to prevent duplicate weather fetches while navigating dashboard tabs
const clientWeatherCache = new Map<string, { data: WeatherData; expiresAt: number }>();
const clientRainfallCache = new Map<string, { data: RainfallTrendData; expiresAt: number }>();
const inflightWeather = new Map<string, Promise<WeatherData>>();
const inflightRainfall = new Map<string, Promise<RainfallTrendData>>();

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

function buildHeaders(extra?: Record<string, string>): HeadersInit {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'HYDROINTEL',
    ...extra,
  };
  if (memoryToken) {
    headers['Authorization'] = `Bearer ${memoryToken}`;
  }
  return headers;
}

async function handleResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface AssistantWeatherContext {
  locationName: string;
  temperatureC: number;
  condition: string;
  rainMm: number;
  humidityPct: number;
  maxForecastRainMm?: number;
}

export const api = {
  async health() {
    const res = await fetch('/api/health', { credentials: 'include' });
    return handleResponse<{
      status: string;
      geminiConfigured: boolean;
<<<<<<< HEAD
=======
      persistenceMode?: 'supabase' | 'demo_local';
      persistenceLabel?: string;
      isPersistent?: boolean;
      runtime?: string;
>>>>>>> 2502210 (Initial HYDROINTEL Vercel deployment)
      mlEngine: {
        engineType: string;
        trainingSampleCount: number;
        disclaimer: string;
        models: { id: string; name: string; details: string }[];
      };
    }>(res);
  },

  async me() {
    const res = await fetch('/api/auth/me', {
      headers: buildHeaders(),
      credentials: 'include',
    });
<<<<<<< HEAD
    return handleResponse<{ user: UserProfile | null; demoMode: boolean }>(res);
=======
    return handleResponse<{
      user: UserProfile | null;
      demoMode: boolean;
      persistenceMode?: 'supabase' | 'demo_local';
      persistenceLabel?: string;
    }>(res);
>>>>>>> 2502210 (Initial HYDROINTEL Vercel deployment)
  },

  async register(payload: {
    fullName: string;
    email: string;
    password: string;
    city?: string;
    organization?: string;
  }) {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: buildHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
<<<<<<< HEAD
    const data = await handleResponse<{ user: UserProfile; token: string; demoMode: boolean }>(res);
=======
    const data = await handleResponse<{
      user: UserProfile;
      token: string;
      demoMode: boolean;
      persistenceMode?: 'supabase' | 'demo_local';
    }>(res);
>>>>>>> 2502210 (Initial HYDROINTEL Vercel deployment)
    setAuthToken(data.token);
    return data;
  },

  async login(payload: { email: string; password: string }) {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: buildHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
<<<<<<< HEAD
    const data = await handleResponse<{ user: UserProfile; token: string; demoMode: boolean }>(res);
=======
    const data = await handleResponse<{
      user: UserProfile;
      token: string;
      demoMode: boolean;
      persistenceMode?: 'supabase' | 'demo_local';
    }>(res);
>>>>>>> 2502210 (Initial HYDROINTEL Vercel deployment)
    setAuthToken(data.token);
    return data;
  },

  async logout() {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: buildHeaders(),
      credentials: 'include',
    }).catch(() => undefined);
    setAuthToken(null);
  },

  async forgotPassword(email: string) {
    const res = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: buildHeaders(),
      credentials: 'include',
      body: JSON.stringify({ email }),
    });
    return handleResponse<{ message: string; demoVerificationCode?: string; demoMode: boolean }>(res);
  },

  async resetPassword(payload: { email: string; code: string; newPassword: string }) {
    const res = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: buildHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleResponse<{ ok: boolean; message: string }>(res);
  },

  async updateProfile(payload: {
    fullName?: string;
    city?: string;
    organization?: string;
    preferences?: Partial<UserProfile['preferences']>;
  }) {
    const res = await fetch('/api/auth/profile', {
      method: 'PATCH',
      headers: buildHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleResponse<{ user: UserProfile }>(res);
  },

  async predict(input: PredictionInput) {
    const res = await fetch('/api/predict', {
      method: 'POST',
      headers: buildHeaders(),
      credentials: 'include',
      body: JSON.stringify(input),
    });
    return handleResponse<PredictionResult>(res);
  },

  async listPredictions() {
    const res = await fetch('/api/predictions', {
      headers: buildHeaders(),
      credentials: 'include',
    });
    return handleResponse<{ predictions: PredictionResult[] }>(res);
  },

  async deletePrediction(id: string) {
    const res = await fetch(`/api/predictions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: buildHeaders(),
      credentials: 'include',
    });
    return handleResponse<{ ok: boolean }>(res);
  },

  async listReports() {
    const res = await fetch('/api/reports', {
      headers: buildHeaders(),
      credentials: 'include',
    });
    return handleResponse<{ reports: SavedReport[] }>(res);
  },

  async saveReport(report: SavedReport) {
    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: buildHeaders(),
      credentials: 'include',
      body: JSON.stringify(report),
    });
    return handleResponse<{ report: SavedReport }>(res);
  },

  async deleteReport(id: string) {
    const res = await fetch(`/api/reports/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: buildHeaders(),
      credentials: 'include',
    });
    return handleResponse<{ ok: boolean }>(res);
  },

  async getWeather(params: {
    lat: number;
    lng: number;
    name: string;
    region?: string;
    forceRefresh?: boolean;
  }): Promise<WeatherData> {
    const key = `${params.lat.toFixed(3)},${params.lng.toFixed(3)}`;
    if (!params.forceRefresh) {
      const hit = clientWeatherCache.get(key);
      if (hit && hit.expiresAt > Date.now()) {
        return { ...hit.data, locationName: params.name, cached: true };
      }
      const pending = inflightWeather.get(key);
      if (pending) {
        const shared = await pending;
        return { ...shared, locationName: params.name };
      }
    }
    const qs = new URLSearchParams({
      lat: String(params.lat),
      lng: String(params.lng),
      name: params.name,
      ...(params.region ? { region: params.region } : {}),
      ...(params.forceRefresh ? { refresh: '1' } : {}),
    });
    const req = fetch(`/api/weather?${qs.toString()}`)
      .then((res) => handleResponse<WeatherData>(res))
      .then((data) => {
        clientWeatherCache.set(key, { data, expiresAt: Date.now() + 5 * 60 * 1000 });
        return data;
      })
      .finally(() => {
        inflightWeather.delete(key);
      });
    inflightWeather.set(key, req);
    return req;
  },

  async searchLocations(query: string): Promise<GeoSearchResult[]> {
    if (query.trim().length < 2) return [];
    const res = await fetch(`/api/weather/search?q=${encodeURIComponent(query.trim())}`);
    const data = await handleResponse<{ results: GeoSearchResult[] }>(res);
    return data.results;
  },

  async getRainfallHistory(params: {
    lat: number;
    lng: number;
    name: string;
    range: 'daily' | 'weekly' | 'monthly';
  }): Promise<RainfallTrendData> {
    const key = `${params.lat.toFixed(3)},${params.lng.toFixed(3)},${params.range}`;
    const hit = clientRainfallCache.get(key);
    if (hit && hit.expiresAt > Date.now()) {
      return { ...hit.data, locationName: params.name, cached: true };
    }
    const pending = inflightRainfall.get(key);
    if (pending) {
      const shared = await pending;
      return { ...shared, locationName: params.name };
    }
    const qs = new URLSearchParams({
      lat: String(params.lat),
      lng: String(params.lng),
      name: params.name,
      range: params.range,
    });
    const req = fetch(`/api/weather/rainfall-history?${qs.toString()}`)
      .then((res) => handleResponse<RainfallTrendData>(res))
      .then((data) => {
        clientRainfallCache.set(key, { data, expiresAt: Date.now() + 10 * 60 * 1000 });
        return data;
      })
      .finally(() => {
        inflightRainfall.delete(key);
      });
    inflightRainfall.set(key, req);
    return req;
  },

  async listSavedLocations() {
    const res = await fetch('/api/locations', {
      headers: buildHeaders(),
      credentials: 'include',
    });
    return handleResponse<{ locations: SavedLocationItem[] }>(res);
  },

  async saveLocation(payload: { name: string; region: string; lat: number; lng: number }) {
    const res = await fetch('/api/locations', {
      method: 'POST',
      headers: buildHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleResponse<{ location: SavedLocationItem }>(res);
  },

  async deleteSavedLocation(id: string) {
    const res = await fetch(`/api/locations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: buildHeaders(),
      credentials: 'include',
    });
    return handleResponse<{ ok: boolean }>(res);
  },

  async listContacts() {
    const res = await fetch('/api/contacts', {
      headers: buildHeaders(),
      credentials: 'include',
    });
    return handleResponse<{ contacts: PersonalEmergencyContact[] }>(res);
  },

  async saveContact(payload: Omit<PersonalEmergencyContact, 'id'>) {
    const res = await fetch('/api/contacts', {
      method: 'POST',
      headers: buildHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleResponse<{ contact: PersonalEmergencyContact }>(res);
  },

  async deleteContact(id: string) {
    const res = await fetch(`/api/contacts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: buildHeaders(),
      credentials: 'include',
    });
    return handleResponse<{ ok: boolean }>(res);
  },

  async chatAssistant(payload: {
    message: string;
    history: { role: 'user' | 'assistant'; content: string }[];
    predictionContext?: PredictionResult | null;
    weatherContext?: AssistantWeatherContext | null;
  }) {
    const res = await fetch('/api/assistant/chat', {
      method: 'POST',
      headers: buildHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
    });
    return handleResponse<{ text: string; model: string }>(res);
  },

  async streamAssistant(
    payload: {
      message: string;
      history: { role: 'user' | 'assistant'; content: string }[];
      predictionContext?: PredictionResult | null;
      weatherContext?: AssistantWeatherContext | null;
    },
    onDelta: (textChunk: string) => void,
    signal?: AbortSignal
  ): Promise<string> {
    const res = await fetch('/api/assistant/stream', {
      method: 'POST',
      headers: buildHeaders(),
      credentials: 'include',
      body: JSON.stringify(payload),
      signal,
    });

    if (!res.ok || !res.body) {
      const errData = await res.json().catch(() => ({}));
      throw new Error((errData as { error?: string }).error || `Assistant error (${res.status})`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullText = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const chunks = buffer.split('\n\n');
      buffer = chunks.pop() || '';

      for (const chunk of chunks) {
        const line = chunk.trim();
        if (!line.startsWith('data:')) continue;
        const jsonStr = line.slice(5).trim();
        if (!jsonStr) continue;
        const evt = JSON.parse(jsonStr) as { type: string; text?: string; error?: string };
        if (evt.type === 'delta' && evt.text) {
          fullText += evt.text;
          onDelta(evt.text);
        } else if (evt.type === 'error') {
          throw new Error(evt.error || 'Assistant stream failed.');
        }
      }
    }

    return fullText;
  },
};
