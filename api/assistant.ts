import { assistantSchema } from '../server/schemas.ts';
import {
  generatePreparednessReply,
  streamPreparednessReply,
  type WeatherContextSummary,
} from '../server/gemini.ts';
import { checkRateLimit } from '../server/rateLimit.ts';
import {
  applySecurityHeaders,
  getClientIp,
  getQueryParam,
  readJsonBody,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../server/http.ts';
import type { PredictionResult } from '../src/types.ts';

function resolveMode(req: ApiRequest): 'chat' | 'stream' {
  const qp = getQueryParam(req, 'mode');
  if (qp === 'stream') return 'stream';
  if (qp === 'chat') return 'chat';
  const rawPath = (req.url || '').split('?')[0];
  return rawPath.endsWith('/stream') ? 'stream' : 'chat';
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const errorObj = err as { status?: number; message?: string };
  const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;
  const msg = errorObj?.message || 'Unable to reach the Gemini AI service right now.';

  if (status === 403 || msg.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'Gemini API permission denied. Please verify GEMINI_API_KEY in environment settings.',
    };
  }
  if (status === 400 && msg.includes('API_KEY_INVALID')) {
    return {
      status: 400,
      message: 'The configured GEMINI_API_KEY appears invalid. Please update it in environment settings.',
    };
  }
  if (status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Gemini API rate limit or quota reached. Please wait briefly and try again.',
    };
  }
  if (status === 503 || msg.includes('high demand')) {
    return {
      status: 503,
      message: 'The AI service is temporarily experiencing high demand. Please retry in a moment.',
    };
  }
  return { status: status === 503 ? 503 : 502, message: msg };
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if ((req.method || 'GET').toUpperCase() !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const ip = getClientIp(req);
  const rl = checkRateLimit(`assistant:${ip}`, 30, 5 * 60 * 1000);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    sendJson(res, 429, { error: 'Too many assistant requests. Please wait a moment.' });
    return;
  }

  const body = await readJsonBody(req);
  const parsed = assistantSchema.safeParse(body);
  if (!parsed.success) {
    sendJson(res, 400, {
      error: parsed.error.issues[0]?.message || 'Invalid chat request.',
    });
    return;
  }

  const mode = resolveMode(req);
  const predictionContext = (parsed.data.predictionContext ?? null) as PredictionResult | null;
  const weatherContext = (parsed.data.weatherContext ?? null) as WeatherContextSummary | null;

  if (mode === 'chat') {
    try {
      const reply = await generatePreparednessReply({
        message: parsed.data.message,
        history: parsed.data.history,
        predictionContext,
        weatherContext,
      });
      sendJson(res, 200, reply);
    } catch (err: unknown) {
      const mapped = mapGeminiError(err);
      sendJson(res, mapped.status, { error: mapped.message });
    }
    return;
  }

  applySecurityHeaders(res);
  res.statusCode = 200;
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
      predictionContext,
      weatherContext,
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
        writeEvent({
          type: 'error',
          error: 'The assistant returned an empty response. Please try again.',
        });
      } else {
        writeEvent({ type: 'done' });
      }
      res.end();
    }
  } catch (err: unknown) {
    clearTimeout(firstChunkTimer);
    if (clientClosed) return;
    const mapped = mapGeminiError(err);
    writeEvent({ type: 'error', error: mapped.message });
    res.end();
  }
}
