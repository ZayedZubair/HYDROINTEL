import type { PredictionResult } from '../src/types.ts';
import {
  deleteUserPredictionAsync,
  getUserPredictionsAsync,
  saveUserPredictionAsync,
} from '../server/repository.ts';
import {
  getQueryParam,
  readJsonBody,
  requireAuthUser,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../server/http.ts';

function resolveId(req: ApiRequest): string | undefined {
  const qp = getQueryParam(req, 'id');
  if (qp) return qp;
  const rawPath = (req.url || '').split('?')[0];
  const match = rawPath.match(/\/api\/predictions\/([^/]+)/i);
  return match ? decodeURIComponent(match[1]) : undefined;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const auth = await requireAuthUser(req, res);
  if (!auth) return;
  const method = (req.method || 'GET').toUpperCase();

  try {
    if (method === 'GET') {
      const predictions = await getUserPredictionsAsync(auth.user.id);
      sendJson(res, 200, { predictions });
      return;
    }

    if (method === 'POST') {
      const body = (await readJsonBody(req)) as PredictionResult | null;
      if (!body || !body.id || !body.input || !body.riskCategory) {
        sendJson(res, 400, { error: 'Invalid prediction payload.' });
        return;
      }
      const saved = await saveUserPredictionAsync(auth.user.id, body);
      sendJson(res, 201, { prediction: saved });
      return;
    }

    if (method === 'DELETE') {
      const id = resolveId(req);
      if (!id) {
        sendJson(res, 400, { error: 'Prediction ID is required.' });
        return;
      }
      const ok = await deleteUserPredictionAsync(auth.user.id, id);
      if (!ok) {
        sendJson(res, 404, { error: 'Prediction not found.' });
        return;
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed.' });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to process prediction request.';
    sendJson(res, 500, { error: msg });
  }
}
