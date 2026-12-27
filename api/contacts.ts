import { contactSchema } from '../server/schemas.ts';
import {
  deleteUserContactAsync,
  getUserContactsAsync,
  saveUserContactAsync,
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
  const match = rawPath.match(/\/api\/contacts\/([^/]+)/i);
  return match ? decodeURIComponent(match[1]) : undefined;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const auth = await requireAuthUser(req, res);
  if (!auth) return;
  const method = (req.method || 'GET').toUpperCase();

  try {
    if (method === 'GET') {
      const contacts = await getUserContactsAsync(auth.user.id);
      sendJson(res, 200, { contacts });
      return;
    }

    if (method === 'POST') {
      const body = await readJsonBody(req);
      const parsed = contactSchema.safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, {
          error: parsed.error.issues[0]?.message || 'Invalid contact details.',
        });
        return;
      }
      const contact = await saveUserContactAsync(auth.user.id, parsed.data);
      sendJson(res, 201, { contact });
      return;
    }

    if (method === 'DELETE') {
      const id = resolveId(req);
      if (!id) {
        sendJson(res, 400, { error: 'Contact ID is required.' });
        return;
      }
      const ok = await deleteUserContactAsync(auth.user.id, id);
      if (!ok) {
        sendJson(res, 404, { error: 'Contact not found.' });
        return;
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    sendJson(res, 405, { error: 'Method not allowed.' });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to process contact request.';
    sendJson(res, 500, { error: msg });
  }
}
