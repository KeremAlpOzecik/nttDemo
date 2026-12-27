import {
  executeGeminiGenerateStream,
  getEnvGeminiKeys,
  isSameOriginRequest,
  readApiBody,
  sendApiJson,
} from './_geminiCore.mjs';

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

  let body;
  try {
    body = await readApiBody(req);
  } catch (err) {
    sendApiJson(res, 400, { error: err instanceof Error ? err.message : String(err) });
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.flushHeaders?.();

  let closed = false;
  const requestAbort = new AbortController();
  req.on?.('close', () => {
    closed = true;
    if (!res.writableEnded && !requestAbort.signal.aborted) {
      requestAbort.abort(new Error('client_disconnected'));
    }
  });

  const writeRaw = (chunk) => {
    if (!closed && !res.writableEnded) {
      res.write(chunk);
    }
  };

  const sendEvent = (event, data) => {
    writeRaw(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  const keepaliveTimer = setInterval(() => {
    writeRaw(': keepalive\n\n');
  }, 8000);

  try {
    const serverKeys = getEnvGeminiKeys(process.env);
    await executeGeminiGenerateStream(body, serverKeys, sendEvent, {
      signal: requestAbort.signal,
    });
  } catch (err) {
    if (!closed && !requestAbort.signal.aborted) {
      sendEvent('error', { error: err instanceof Error ? err.message : String(err) });
    }
  } finally {
    clearInterval(keepaliveTimer);
    if (!res.writableEnded) {
      res.end();
    }
  }
}
