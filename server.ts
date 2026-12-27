import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { getEngineMetadata, runFloodPrediction } from './server/mlEngine.ts';
import {
  createResetCodeAsync,
  deleteUserContactAsync,
  deleteUserLocationAsync,
  deleteUserPredictionAsync,
  deleteUserReportAsync,
  getPersistenceStatus,
  getUserBySessionTokenAsync,
  getUserContactsAsync,
  getUserPredictionsAsync,
  getUserReportsAsync,
  getUserSavedLocationsAsync,
  loginUserAsync,
  registerUserAsync,
  resetPasswordWithCodeAsync,
  revokeSessionTokenAsync,
  saveUserContactAsync,
  saveUserLocationAsync,
  saveUserPredictionAsync,
  saveUserReportAsync,
  updateUserProfileAsync,
} from './server/repository.ts';
import {
  assistantSchema,
  contactSchema,
  forgotPasswordSchema,
  loginSchema,
  predictionSchema,
  profileUpdateSchema,
  registerSchema,
  resetPasswordSchema,
  savedLocationSchema,
} from './server/schemas.ts';
import { checkRateLimit } from './server/rateLimit.ts';
import {
  applySecurityHeaders,
  clearSessionCookie,
  getClientIp,
  getSessionTokenFromRequest,
  setSessionCookie,
  verifyCsrfForCookieMutation,
} from './server/http.ts';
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

// Apply baseline security headers on every response (no X-Frame-Options for preview iframes)
app.use((_req, res, next) => {
  applySecurityHeaders(res);
  next();
});

interface AuthedRequest extends Request {
  user?: UserProfile;
  sessionToken?: string | null;
}

async function attachOptionalAuth(
  req: AuthedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { token } = getSessionTokenFromRequest(req);
    if (token) {
      const user = await getUserBySessionTokenAsync(token);
      if (user) {
        req.user = user;
        req.sessionToken = token;
      }
    }
  } catch {
    // treat as guest if session lookup fails
  }
  next();
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  if (!verifyCsrfForCookieMutation(req, res)) return;
  try {
    const { token } = getSessionTokenFromRequest(req);
    if (!token) {
      res.status(401).json({ error: 'Please sign in to access saved account data.' });
      return;
    }
    const user = await getUserBySessionTokenAsync(token);
    if (!user) {
      res.status(401).json({ error: 'Session expired. Please sign in again.' });
      return;
    }
    req.user = user;
    req.sessionToken = token;
    next();
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Authentication check failed.';
    res.status(500).json({ error: msg });
  }
}

// --- Health & Metadata ---
app.get('/api/health', (_req, res) => {
  const persistence = getPersistenceStatus();
  res.json({
    status: 'ok',
    geminiConfigured: isGeminiConfigured(),
    persistenceMode: persistence.mode,
    persistenceLabel: persistence.label,
    isPersistent: persistence.isPersistent,
    runtime: 'node-express',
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
app.post('/api/predict', attachOptionalAuth, async (req: AuthedRequest, res: Response) => {
  const parsed = predictionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid environmental input values.',
      issues: parsed.error.issues,
    });
    return;
  }
  try {
    const result = runFloodPrediction(parsed.data);
    if (req.user) {
      const saved = await saveUserPredictionAsync(req.user.id, result);
      res.json(saved);
      return;
    }
    res.json(result);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to save prediction.';
    res.status(500).json({ error: msg });
  }
});

// --- Authentication Routes (Supabase PostgreSQL when configured, Demo Mode otherwise) ---
app.post('/api/auth/register', async (req, res) => {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`auth:register:${ip}`, 10, 10 * 60 * 1000);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    res.status(429).json({ error: 'Too many registration attempts. Please try again later.' });
    return;
  }
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration details.' });
    return;
  }
  try {
    const result = await registerUserAsync(parsed.data);
    if ('error' in result) {
      res.status(409).json({ error: result.error });
      return;
    }
    const persistence = getPersistenceStatus();
    setSessionCookie(req, res, result.token);
    res.status(201).json({
      user: result.user,
      token: result.token,
      demoMode: !persistence.isPersistent,
      persistenceMode: persistence.mode,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to create account.';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`auth:login:${ip}`, 15, 10 * 60 * 1000);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    res.status(429).json({ error: 'Too many login attempts. Please wait before retrying.' });
    return;
  }
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid login credentials.' });
    return;
  }
  try {
    const result = await loginUserAsync(parsed.data.email, parsed.data.password);
    if ('error' in result) {
      res.status(401).json({ error: result.error });
      return;
    }
    const persistence = getPersistenceStatus();
    setSessionCookie(req, res, result.token);
    res.json({
      user: result.user,
      token: result.token,
      demoMode: !persistence.isPersistent,
      persistenceMode: persistence.mode,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to sign in.';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/auth/logout', async (req, res) => {
  const { token } = getSessionTokenFromRequest(req);
  await revokeSessionTokenAsync(token).catch(() => undefined);
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.get('/api/auth/me', async (req, res) => {
  const persistence = getPersistenceStatus();
  const { token } = getSessionTokenFromRequest(req);
  if (!token) {
    res.json({
      user: null,
      demoMode: !persistence.isPersistent,
      persistenceMode: persistence.mode,
      persistenceLabel: persistence.label,
    });
    return;
  }
  try {
    const user = await getUserBySessionTokenAsync(token);
    res.json({
      user: user ?? null,
      demoMode: !persistence.isPersistent,
      persistenceMode: persistence.mode,
      persistenceLabel: persistence.label,
    });
  } catch {
    res.json({
      user: null,
      demoMode: !persistence.isPersistent,
      persistenceMode: persistence.mode,
      persistenceLabel: persistence.label,
    });
  }
});

app.patch('/api/auth/profile', requireAuth, async (req: AuthedRequest, res: Response) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile update.' });
    return;
  }
  try {
    const updated = await updateUserProfileAsync(req.user!.id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    res.json({ user: updated });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to update profile.';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`auth:forgot:${ip}`, 5, 15 * 60 * 1000);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    res.status(429).json({ error: 'Too many reset requests. Please try again later.' });
    return;
  }
  const parsed = forgotPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid email.' });
    return;
  }
  try {
    const persistence = getPersistenceStatus();
    const created = await createResetCodeAsync(parsed.data.email);
    if (persistence.isPersistent) {
      res.json({
        message:
          'If an account exists for that email, a reset request was recorded. Outbound email delivery requires configuring an email provider (e.g., Resend/SMTP).',
        demoMode: false,
      });
      return;
    }
    if (!created) {
      res.json({
        message: 'If an account exists for that email in Demo Mode, a reset code was issued.',
        demoMode: true,
      });
      return;
    }
    res.json({
      message:
        'Demo Mode: No email server is configured. Use the temporary verification code shown below within 15 minutes.',
      demoVerificationCode: created.code,
      demoMode: true,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to issue reset code.';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/auth/reset-password', async (req, res) => {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`auth:reset:${ip}`, 10, 15 * 60 * 1000);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    res.status(429).json({ error: 'Too many reset attempts. Please try again later.' });
    return;
  }
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reset request.' });
    return;
  }
  try {
    const result = await resetPasswordWithCodeAsync(
      parsed.data.email,
      parsed.data.code,
      parsed.data.newPassword
    );
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true, message: 'Password updated. You can now sign in with your new password.' });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to reset password.';
    res.status(500).json({ error: msg });
  }
});

// --- Saved Predictions (Auth Required) ---
app.get('/api/predictions', requireAuth, async (req: AuthedRequest, res: Response) => {
  const predictions = await getUserPredictionsAsync(req.user!.id);
  res.json({ predictions });
});

app.post('/api/predictions', requireAuth, async (req: AuthedRequest, res: Response) => {
  const prediction = req.body as PredictionResult;
  if (!prediction || !prediction.id || !prediction.input || !prediction.riskCategory) {
    res.status(400).json({ error: 'Invalid prediction payload.' });
    return;
  }
  try {
    const saved = await saveUserPredictionAsync(req.user!.id, prediction);
    res.status(201).json({ prediction: saved });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to save prediction.';
    res.status(500).json({ error: msg });
  }
});

app.delete('/api/predictions/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
  const ok = await deleteUserPredictionAsync(req.user!.id, String(req.params.id));
  if (!ok) {
    res.status(404).json({ error: 'Prediction not found.' });
    return;
  }
  res.json({ ok: true });
});

// --- Saved Reports (Auth Required) ---
app.get('/api/reports', requireAuth, async (req: AuthedRequest, res: Response) => {
  const reports = await getUserReportsAsync(req.user!.id);
  res.json({ reports });
});

app.post('/api/reports', requireAuth, async (req: AuthedRequest, res: Response) => {
  const report = req.body as SavedReport;
  if (!report || !report.id || !report.title || !report.prediction) {
    res.status(400).json({ error: 'Invalid report payload.' });
    return;
  }
  try {
    const saved = await saveUserReportAsync(req.user!.id, report);
    res.status(201).json({ report: saved });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to save report.';
    res.status(500).json({ error: msg });
  }
});

app.delete('/api/reports/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
  const ok = await deleteUserReportAsync(req.user!.id, String(req.params.id));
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
    res.setHeader('Cache-Control', forceRefresh ? 'no-store' : 'public, max-age=180');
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
app.get('/api/locations', requireAuth, async (req: AuthedRequest, res: Response) => {
  const locations = await getUserSavedLocationsAsync(req.user!.id);
  res.json({ locations });
});

app.post('/api/locations', requireAuth, async (req: AuthedRequest, res: Response) => {
  const parsed = savedLocationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid location.' });
    return;
  }
  try {
    const location = await saveUserLocationAsync(req.user!.id, parsed.data);
    res.status(201).json({ location });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to save location.';
    res.status(500).json({ error: msg });
  }
});

app.delete('/api/locations/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
  const ok = await deleteUserLocationAsync(req.user!.id, String(req.params.id));
  if (!ok) {
    res.status(404).json({ error: 'Saved location not found.' });
    return;
  }
  res.json({ ok: true });
});

// --- Personal Emergency Contacts (Auth Required) ---
app.get('/api/contacts', requireAuth, async (req: AuthedRequest, res: Response) => {
  const contacts = await getUserContactsAsync(req.user!.id);
  res.json({ contacts });
});

app.post('/api/contacts', requireAuth, async (req: AuthedRequest, res: Response) => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid contact details.' });
    return;
  }
  try {
    const contact = await saveUserContactAsync(req.user!.id, parsed.data);
    res.status(201).json({ contact });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to save emergency contact.';
    res.status(500).json({ error: msg });
  }
});

app.delete('/api/contacts/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
  const ok = await deleteUserContactAsync(req.user!.id, String(req.params.id));
  if (!ok) {
    res.status(404).json({ error: 'Contact not found.' });
    return;
  }
  res.json({ ok: true });
});

// --- AI Assistant (Non-streaming fallback) ---
app.post('/api/assistant/chat', async (req, res) => {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`assistant:${ip}`, 30, 5 * 60 * 1000);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    res.status(429).json({ error: 'Too many assistant requests. Please wait a moment.' });
    return;
  }
  const parsed = assistantSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid chat request.' });
    return;
  }

  try {
    const reply = await generatePreparednessReply({
      message: parsed.data.message,
      history: parsed.data.history,
      predictionContext: (parsed.data.predictionContext ?? null) as PredictionResult | null,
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
  const ip = getClientIp(req);
  const rl = checkRateLimit(`assistant:${ip}`, 30, 5 * 60 * 1000);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    res.status(429).json({ error: 'Too many assistant requests. Please wait a moment.' });
    return;
  }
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
      predictionContext: (parsed.data.predictionContext ?? null) as PredictionResult | null,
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
    const persistence = getPersistenceStatus();
    console.log(
      `HYDROINTEL server listening on http://localhost:${PORT} (storage: ${persistence.mode})`
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start HYDROINTEL server:', err);
  process.exit(1);
});
