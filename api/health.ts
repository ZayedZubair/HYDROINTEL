import { getEngineMetadata } from '../server/mlEngine.ts';
import { isGeminiConfigured } from '../server/gemini.ts';
import { getPersistenceStatus } from '../server/repository.ts';
import { sendJson, type ApiRequest, type ApiResponse } from '../server/http.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if ((req.method || 'GET').toUpperCase() !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  const persistence = getPersistenceStatus();
  sendJson(res, 200, {
    status: 'ok',
    geminiConfigured: isGeminiConfigured(),
    persistenceMode: persistence.mode,
    persistenceLabel: persistence.label,
    isPersistent: persistence.isPersistent,
    runtime: process.env.VERCEL === '1' ? 'vercel-serverless' : 'node-server',
    mlEngine: getEngineMetadata(),
  });
}
