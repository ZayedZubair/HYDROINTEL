import { runFloodPrediction } from '../server/mlEngine.ts';
import { predictionSchema } from '../server/schemas.ts';
import { saveUserPredictionAsync } from '../server/repository.ts';
import {
  getOptionalAuthUser,
  readJsonBody,
  sendJson,
  type ApiRequest,
  type ApiResponse,
} from '../server/http.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if ((req.method || 'GET').toUpperCase() !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  const body = await readJsonBody(req);
  const parsed = predictionSchema.safeParse(body);
  if (!parsed.success) {
    sendJson(res, 400, {
      error: parsed.error.issues[0]?.message || 'Invalid environmental input values.',
      issues: parsed.error.issues,
    });
    return;
  }

  try {
    const result = runFloodPrediction(parsed.data);
    const { user } = await getOptionalAuthUser(req);
    if (user) {
      const saved = await saveUserPredictionAsync(user.id, result);
      sendJson(res, 200, saved);
      return;
    }
    sendJson(res, 200, result);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to generate prediction.';
    sendJson(res, 500, { error: msg });
  }
}
