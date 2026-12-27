import { getEnvGeminiKeys, isSameOriginRequest, sendApiJson } from './_geminiCore.mjs';

export default async function handler(req, res) {
  if (!isSameOriginRequest(req)) {
    sendApiJson(res, 403, { error: 'Forbidden origin' });
    return;
  }

  if ((req.method || 'GET').toUpperCase() !== 'GET') {
    res.setHeader('Allow', 'GET');
    sendApiJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  const { primaryKey, freeKey } = getEnvGeminiKeys(process.env);
  const hasServerKey = Boolean(primaryKey || freeKey);
  sendApiJson(res, 200, { hasServerKey });
}
