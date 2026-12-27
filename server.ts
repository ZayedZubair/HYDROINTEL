import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { getEngineMetadata, runFloodPrediction } from './server/mlEngine.ts';
import {
  createResetCode,
  deleteUserContact,
  deleteUserLocation,
  deleteUserPrediction,
  deleteUserReport,
  getUserBySessionToken,
  getUserContacts,
  getUserPredictions,
  getUserReports,
  getUserSavedLocations,
  loginUser,
  registerUser,
  resetPasswordWithCode,
  revokeSessionToken,
  saveUserContact,
  saveUserLocation,
  saveUserPrediction,
  saveUserReport,
  updateUserProfile,
} from './server/store.ts';
import {
  HYDROINTEL_SYSTEM_PROMPT,
  generatePreparednessReply,
  isGeminiConfigured,
  streamPreparednessReply,
} from './server/gemini.ts';
import { getHistoricalRainfall, getLiveWeather, searchLocations } from './server/weather.ts';
import type { PredictionResult, SavedReport, UserProfile } from './src/types.ts';

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

const COOKIE_NAME = 'fw_session';

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    result[key] = decodeURIComponent(val);
  }
  return result;
}

function getSessionToken(req: Request): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return { token: bearer, viaCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[COOKIE_NAME]) {
    return { token: cookies[COOKIE_NAME], viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  if (isHttps) {
    res.setHeader(
      'Set-Cookie',
      `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=${7 * 24 * 60 * 60}`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 60 * 60}`
    );
  }
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  if (isHttps) {
    res.setHeader(
      'Set-Cookie',
      `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`
    );
  } else {
    res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
  }
}

function verifyCsrfForCookieMutation(req: Request, res: Response): boolean {
  const { viaCookie } = getSessionToken(req);
  if (!viaCookie) return true;
  if (req.headers['x-requested-with'] === 'HYDROINTEL') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host.split(',')[0].trim()) return true;
    } catch {
      // fall through to reject
    }
  }
  res.status(403).json({ error: 'Invalid request origin.' });
  return false;
}

interface AuthedRequest extends Request {
  user?: UserProfile;
  sessionToken?: string | null;
}

function attachOptionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const { token } = getSessionToken(req);
  if (token) {
    const user = getUserBySessionToken(token);
    if (user) {
      req.user = user;
      req.sessionToken = token;
    }
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!verifyCsrfForCookieMutation(req, res)) return;
  const { token } = getSessionToken(req);
  if (!token) {
    res.status(401).json({ error: 'Please sign in to access saved account data.' });
    return;
  }
  const user = getUserBySessionToken(token);
  if (!user) {
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  req.user = user;
  req.sessionToken = token;
  next();
}

// --- Validation Schemas ---
const predictionSchema = z.object({
  location: z.string().trim().min(2, 'Location is required').max(80),
  rainfallMm: z.number().finite().min(0, 'Rainfall cannot be negative').max(1000, 'Rainfall value out of range (0–1000 mm)'),
  riverWaterLevelM: z.number().finite().min(0, 'River water level cannot be negative').max(30, 'River water level out of range (0–30 m)'),
  soilMoisturePct: z.number().finite().min(0, 'Soil moisture must be 0–100%').max(100, 'Soil moisture must be 0–100%'),
  humidityPct: z.number().finite().min(0, 'Humidity must be 0–100%').max(100, 'Humidity must be 0–100%'),
  temperatureC: z.number().finite().min(-20, 'Temperature out of range (-20 to 60 °C)').max(60, 'Temperature out of range (-20 to 60 °C)'),
  previousFloodOccurrence: z.boolean(),
  drainageCondition: z.enum(['Good', 'Average', 'Poor']),
  modelType: z.enum(['random_forest', 'logistic_regression']).default('random_forest'),
});

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(80),
  email: z.string().trim().email('Please enter a valid email address').max(120),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  city: z.string().trim().max(60).optional(),
  organization: z.string().trim().max(100).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(80).optional(),
  city: z.string().trim().min(2).max(60).optional(),
  organization: z.string().trim().max(100).optional(),
  preferences: z
    .object({
      theme: z.enum(['dark', 'light']).optional(),
      alertTips: z.boolean().optional(),
      defaultLocation: z.string().trim().max(60).optional(),
      defaultModel: z.enum(['random_forest', 'logistic_regression']).optional(),
    })
    .optional(),
});

const assistantSchema = z.object({
  message: z.string().trim().min(1, 'Please enter a question').max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(2000),
      })
    )
    .max(12)
    .optional(),
  predictionContext: z.any().optional(),
  weatherContext: z
    .object({
      locationName: z.string().max(80),
      temperatureC: z.number(),
      condition: z.string().max(60),
      rainMm: z.number(),
      humidityPct: z.number(),
      maxForecastRainMm: z.number().optional(),
    })
    .nullable()
    .optional(),
});

// --- Health & Metadata ---
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    geminiConfigured: isGeminiConfigured(),
    mlEngine: getEngineMetadata(),
  });
});

app.get('/api/ml/metadata', (_req, res) => {
  res.json({
    ...getEngineMetadata(),
    systemPromptPreview: HYDROINTEL_SYSTEM_PROMPT,
  });
});

// --- Prediction Endpoint ---
app.post('/api/predict', attachOptionalAuth, (req: AuthedRequest, res: Response) => {
  const parsed = predictionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid environmental input values.',
      issues: parsed.error.issues,
    });
    return;
  }
  const result = runFloodPrediction(parsed.data);
  if (req.user) {
    const saved = saveUserPrediction(req.user.id, result);
    res.json(saved);
    return;
  }
  res.json(result);
});

// --- Authentication Routes (Demo Mode with scrypt + salted hashes) ---
app.post('/api/auth/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration details.' });
    return;
  }
  const result = registerUser(parsed.data);
  if ('error' in result) {
    res.status(409).json({ error: result.error });
    return;
  }
  setSessionCookie(req, res, result.token);
  res.status(201).json({ user: result.user, token: result.token, demoMode: true });
});

app.post('/api/auth/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid login credentials.' });
    return;
  }
  const result = loginUser(parsed.data.email, parsed.data.password);
  if ('error' in result) {
    res.status(401).json({ error: result.error });
    return;
  }
  setSessionCookie(req, res, result.token);
  res.json({ user: result.user, token: result.token, demoMode: true });
});

app.post('/api/auth/logout', (req, res) => {
  const { token } = getSessionToken(req);
  revokeSessionToken(token);
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const { token } = getSessionToken(req);
  if (!token) {
    res.json({ user: null, demoMode: true });
    return;
  }
  const user = getUserBySessionToken(token);
  res.json({ user: user ?? null, demoMode: true });
});

app.patch('/api/auth/profile', requireAuth, (req: AuthedRequest, res: Response) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile update.' });
    return;
  }
  const updated = updateUserProfile(req.user!.id, parsed.data);
  if (!updated) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  res.json({ user: updated });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const schema = z.object({ email: z.string().trim().email('Please enter a valid email address') });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid email.' });
    return;
  }
  const created = createResetCode(parsed.data.email);
  if (!created) {
    // Keep message clear while avoiding confusing users in demo mode
    res.json({
      message: 'If an account exists for that email in Demo Mode, a reset code was issued.',
      demoMode: true,
    });
    return;
  }
  res.json({
    message: 'Demo Mode: No email server is configured. Use the temporary verification code shown below within 15 minutes.',
    demoVerificationCode: created.code,
    demoMode: true,
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  const schema = z.object({
    email: z.string().trim().email(),
    code: z.string().trim().length(6, 'Verification code must be 6 digits'),
    newPassword: z.string().min(6, 'New password must be at least 6 characters').max(128),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reset request.' });
    return;
  }
  const result = resetPasswordWithCode(parsed.data.email, parsed.data.code, parsed.data.newPassword);
  if ('error' in result) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ ok: true, message: 'Password updated. You can now sign in with your new password.' });
});

// --- Saved Predictions (Auth Required) ---
app.get('/api/predictions', requireAuth, (req: AuthedRequest, res: Response) => {
  res.json({ predictions: getUserPredictions(req.user!.id) });
});

app.post('/api/predictions', requireAuth, (req: AuthedRequest, res: Response) => {
  const prediction = req.body as PredictionResult;
  if (!prediction || !prediction.id || !prediction.input || !prediction.riskCategory) {
    res.status(400).json({ error: 'Invalid prediction payload.' });
    return;
  }
  const saved = saveUserPrediction(req.user!.id, prediction);
  res.status(201).json({ prediction: saved });
});

app.delete('/api/predictions/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const ok = deleteUserPrediction(req.user!.id, String(req.params.id));
  if (!ok) {
    res.status(404).json({ error: 'Prediction not found.' });
    return;
  }
  res.json({ ok: true });
});

// --- Saved Reports (Auth Required) ---
app.get('/api/reports', requireAuth, (req: AuthedRequest, res: Response) => {
  res.json({ reports: getUserReports(req.user!.id) });
});

app.post('/api/reports', requireAuth, (req: AuthedRequest, res: Response) => {
  const report = req.body as SavedReport;
  if (!report || !report.id || !report.title || !report.prediction) {
    res.status(400).json({ error: 'Invalid report payload.' });
    return;
  }
  const saved = saveUserReport(req.user!.id, report);
  res.status(201).json({ report: saved });
});

app.delete('/api/reports/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const ok = deleteUserReport(req.user!.id, String(req.params.id));
  if (!ok) {
    res.status(404).json({ error: 'Report not found.' });
    return;
  }
  res.json({ ok: true });
});

// --- Live Weather & 7-Day Forecast (Open-Meteo + 10-min Server Cache) ---
app.get('/api/weather', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const name = typeof req.query.name === 'string' ? req.query.name.trim().slice(0, 80) : 'Selected Location';
  const region = typeof req.query.region === 'string' ? req.query.region.trim().slice(0, 100) : undefined;
  const forceRefresh = req.query.refresh === '1';

  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
    return;
  }

  try {
    const data = await getLiveWeather({ lat, lng, name, region, forceRefresh });
    res.setHeader('Cache-Control', 'public, max-age=180');
    res.json(data);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to fetch live weather data.';
    res.status(502).json({ error: msg });
  }
});

app.get('/api/weather/search', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (q.length < 2) {
    res.json({ results: [] });
    return;
  }
  try {
    const results = await searchLocations(q.slice(0, 80));
    res.json({ results });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to search locations right now.';
    res.status(502).json({ error: msg });
  }
});

// --- Historical Rainfall Trends (Open-Meteo Archive API + 30-min Server Cache) ---
app.get('/api/weather/rainfall-history', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const name =
    typeof req.query.name === 'string' ? req.query.name.trim().slice(0, 80) : 'Selected Location';
  const rangeParam = req.query.range;
  const range =
    rangeParam === 'daily' || rangeParam === 'weekly' || rangeParam === 'monthly'
      ? rangeParam
      : 'monthly';

  if (
    !Number.isFinite(lat) ||
    lat < -90 ||
    lat > 90 ||
    !Number.isFinite(lng) ||
    lng < -180 ||
    lng > 180
  ) {
    res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
    return;
  }

  try {
    const data = await getHistoricalRainfall({ lat, lng, name, range });
    res.setHeader('Cache-Control', 'public, max-age=600');
    res.json(data);
  } catch (err: unknown) {
    const msg =
      err instanceof Error ? err.message : 'Unable to fetch historical rainfall observations.';
    res.status(502).json({ error: msg });
  }
});

// --- Saved Locations (Auth Required) ---
const savedLocationSchema = z.object({
  name: z.string().trim().min(2).max(80),
  region: z.string().trim().max(100).default('Pakistan'),
  lat: z.number().finite().min(-90).max(90),
  lng: z.number().finite().min(-180).max(180),
});

app.get('/api/locations', requireAuth, (req: AuthedRequest, res: Response) => {
  res.json({ locations: getUserSavedLocations(req.user!.id) });
});

app.post('/api/locations', requireAuth, (req: AuthedRequest, res: Response) => {
  const parsed = savedLocationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid location.' });
    return;
  }
  const location = saveUserLocation(req.user!.id, parsed.data);
  res.status(201).json({ location });
});

app.delete('/api/locations/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const ok = deleteUserLocation(req.user!.id, String(req.params.id));
  if (!ok) {
    res.status(404).json({ error: 'Saved location not found.' });
    return;
  }
  res.json({ ok: true });
});

// --- Personal Emergency Contacts (Auth Required) ---
const contactSchema = z.object({
  name: z.string().trim().min(2, 'Contact name is required').max(80),
  relation: z.string().trim().min(1, 'Relation is required').max(50),
  phone: z.string().trim().min(3, 'Phone number is required').max(40),
  notes: z.string().trim().max(160).optional(),
});

app.get('/api/contacts', requireAuth, (req: AuthedRequest, res: Response) => {
  res.json({ contacts: getUserContacts(req.user!.id) });
});

app.post('/api/contacts', requireAuth, (req: AuthedRequest, res: Response) => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid contact details.' });
    return;
  }
  const contact = saveUserContact(req.user!.id, parsed.data);
  res.status(201).json({ contact });
});

app.delete('/api/contacts/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const ok = deleteUserContact(req.user!.id, String(req.params.id));
  if (!ok) {
    res.status(404).json({ error: 'Contact not found.' });
    return;
  }
  res.json({ ok: true });
});

// --- AI Assistant (Non-streaming fallback) ---
app.post('/api/assistant/chat', async (req, res) => {
  const parsed = assistantSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid chat request.' });
    return;
  }

  try {
    const reply = await generatePreparednessReply({
      message: parsed.data.message,
      history: parsed.data.history,
      predictionContext: parsed.data.predictionContext ?? null,
      weatherContext: parsed.data.weatherContext ?? null,
    });
    res.json(reply);
  } catch (err: unknown) {
    const errorObj = err as { status?: number; message?: string };
    const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;
    const msg = errorObj?.message || 'Unable to reach the Gemini AI service right now.';

    if (status === 403 || msg.includes('PERMISSION_DENIED')) {
      res.status(403).json({
        error: 'Gemini API permission denied. Please verify GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }
    if (status === 400 && msg.includes('API_KEY_INVALID')) {
      res.status(400).json({
        error: 'The configured GEMINI_API_KEY appears invalid. Please update it in Settings > Secrets.',
      });
      return;
    }
    if (status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
      res.status(429).json({
        error: 'Gemini API rate limit or quota reached. Please wait briefly or review your API tier in Settings > Secrets.',
      });
      return;
    }
    if (status === 503 || msg.includes('high demand')) {
      res.status(503).json({
        error: 'The AI service is temporarily experiencing high demand. Please retry in a moment.',
      });
      return;
    }
    res.status(status === 503 ? 503 : 502).json({ error: msg });
  }
});

// --- AI Assistant (Fast Progressive SSE Stream) ---
app.post('/api/assistant/stream', async (req, res) => {
  const parsed = assistantSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid chat request.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const writeEvent = (payload: Record<string, unknown>) => {
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };

  let clientClosed = false;
  let emittedAny = false;
  const streamAbort = new AbortController();

  const firstChunkTimer = setTimeout(() => {
    if (!emittedAny && !clientClosed) {
      streamAbort.abort();
      writeEvent({
        type: 'error',
        error: 'The AI service took too long to respond. Please try again.',
      });
      clientClosed = true;
      if (!res.writableEnded) res.end();
    }
  }, 20000);

  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
      clearTimeout(firstChunkTimer);
      streamAbort.abort();
    }
  });

  try {
    for await (const delta of streamPreparednessReply({
      message: parsed.data.message,
      history: parsed.data.history,
      predictionContext: parsed.data.predictionContext ?? null,
      weatherContext: parsed.data.weatherContext ?? null,
      signal: streamAbort.signal,
    })) {
      if (clientClosed) break;
      if (!emittedAny) {
        emittedAny = true;
        clearTimeout(firstChunkTimer);
      }
      writeEvent({ type: 'delta', text: delta });
    }
    clearTimeout(firstChunkTimer);
    if (!clientClosed) {
      if (!emittedAny) {
        writeEvent({ type: 'error', error: 'The assistant returned an empty response. Please try again.' });
      } else {
        writeEvent({ type: 'done' });
      }
      res.end();
    }
  } catch (err: unknown) {
    clearTimeout(firstChunkTimer);
    if (clientClosed) return;
    const errorObj = err as { status?: number; message?: string };
    const msg = errorObj?.message || 'Unable to reach Gemini AI right now.';
    const friendly = msg.includes('PERMISSION_DENIED')
      ? 'Gemini API permission denied. Please verify GEMINI_API_KEY in Settings > Secrets.'
      : msg.includes('API_KEY_INVALID')
      ? 'The configured GEMINI_API_KEY appears invalid. Please update it in Settings > Secrets.'
      : msg.includes('RESOURCE_EXHAUSTED')
      ? 'Gemini API rate limit or quota reached. Please wait briefly or check Settings > Secrets.'
      : msg.includes('high demand') || errorObj?.status === 503
      ? 'The AI service is temporarily experiencing high demand. Please retry in a moment.'
      : msg;
    writeEvent({ type: 'error', error: friendly });
    res.end();
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req, res) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'API route not found.' });
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HYDROINTEL server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start HYDROINTEL server:', err);
  process.exit(1);
});
