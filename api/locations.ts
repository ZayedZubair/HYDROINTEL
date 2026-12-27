import { savedLocationSchema } from '../server/schemas.ts';
import {
  deleteUserLocationAsync,
  getUserSavedLocationsAsync,
  saveUserLocationAsync,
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
  const match = rawPath.match(/\/api\/locations\/([^/]+)/i);
  return match ? decodeURIComponent(match[1]) : undefined;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const auth = await requireAuthUser(req, res);
  if (!auth) return;
  const method = (req.method || 'GET').toUpperCase();

  try {
    if (method === 'GET') {
      const locations = await getUserSavedLocationsAsync(auth.user.id);
      sendJson(res, 200, { locations });
      return;
    }

    if (method === 'POST') {
      const body = await readJsonBody(req);
      const parsed = savedLocationSchema.safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid location.' });
        return;
      }
      const location = await saveUserLocationAsync(auth.user.id, parsed.data);
      sendJson(res, 201, { location });
      return;
    }

    if (method === 'DELETE') {
      const id = resolveId(req);
      if (!id) {
        sendJson(res, 400, { error: 'Location ID is required.' });
        return;
      }
      const ok = await deleteUserLocationAsync(auth.user.id, id);
      if (!ok) {
        sendJson(res, 404, { error: 'Saved location not found.' });
        return;
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed.' });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to process location request.';
    sendJson(res, 500, { error: msg });
  }
}
