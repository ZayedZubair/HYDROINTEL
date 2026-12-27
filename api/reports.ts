import type { SavedReport } from '../src/types.ts';
import {
  deleteUserReportAsync,
  getUserReportsAsync,
  saveUserReportAsync,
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
  const match = rawPath.match(/\/api\/reports\/([^/]+)/i);
  return match ? decodeURIComponent(match[1]) : undefined;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const auth = await requireAuthUser(req, res);
  if (!auth) return;
  const method = (req.method || 'GET').toUpperCase();

  try {
    if (method === 'GET') {
      const reports = await getUserReportsAsync(auth.user.id);
      sendJson(res, 200, { reports });
      return;
    }

    if (method === 'POST') {
      const body = (await readJsonBody(req)) as SavedReport | null;
      if (!body || !body.id || !body.title || !body.prediction) {
        sendJson(res, 400, { error: 'Invalid report payload.' });
        return;
      }
      const saved = await saveUserReportAsync(auth.user.id, body);
      sendJson(res, 201, { report: saved });
      return;
    }

    if (method === 'DELETE') {
      const id = resolveId(req);
      if (!id) {
        sendJson(res, 400, { error: 'Report ID is required.' });
        return;
      }
      const ok = await deleteUserReportAsync(auth.user.id, id);
      if (!ok) {
        sendJson(res, 404, { error: 'Report not found.' });
        return;
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed.' });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to process report request.';
    sendJson(res, 500, { error: msg });
  }
}
