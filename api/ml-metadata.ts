import { getEngineMetadata } from '../server/mlEngine.ts';
import { HYDROINTEL_SYSTEM_PROMPT } from '../server/gemini.ts';
import { sendJson, type ApiRequest, type ApiResponse } from '../server/http.ts';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if ((req.method || 'GET').toUpperCase() !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  sendJson(res, 200, {
    ...getEngineMetadata(),
    systemPromptPreview: HYDROINTEL_SYSTEM_PROMPT,
  });
}
