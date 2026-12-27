import {
  executeGeminiExportFiles,
  getEnvGeminiKeys,
  isSameOriginRequest,
  readApiBody,
  sendApiJson,
} from './_geminiCore.mjs';

const MAX_EXPORT_AI_BODY_BYTES = 4 * 1024 * 1024; // 4 MB

export default async function handler(req, res) {
  if (!isSameOriginRequest(req)) {
    sendApiJson(res, 403, { error: 'Forbidden origin' });
    return;
  }

  if ((req.method || 'GET').toUpperCase() !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendApiJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  try {
    const body = await readApiBody(req, MAX_EXPORT_AI_BODY_BYTES);
    const serverKeys = getEnvGeminiKeys(process.env);
    const result = await executeGeminiExportFiles(body, serverKeys);
    sendApiJson(res, 200, result);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    sendApiJson(res, 400, { error: message });
  }
}
