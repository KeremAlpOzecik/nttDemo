export type RuntimeMode = 'tauri' | 'local-bridge' | 'browser';

export interface GeminiHistoryEntry {
  role: 'user' | 'model' | 'assistant' | 'system';
  text: string;
}

export interface GeminiBlueprintRequest {
  apiKey: string;
  model: string;
  prompt: string;
  currentBlueprintJson: string;
  history: GeminiHistoryEntry[];
  audioBase64?: string;
  audioMimeType?: string;
}

export interface GeminiBlueprintResponse {
  assistantMessage: string;
  transcript: string;
  versionLabel: string;
  changeTags: string[];
  blueprintJson: string;
}

export interface ExportWebAppRequest {
  targetDir: string;
  projectSlug: string;
  files: Record<string, string>;
}

export interface ExportWebAppResponse {
  outputPath: string;
  filesWritten: number;
}

const STORAGE_PREFIX = 'pitchforge_studio_v1:';

let cachedMode: RuntimeMode | null = null;
let modeDetectionPromise: Promise<RuntimeMode> | null = null;

export function isTauriEnvironment(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function getRuntimeMode(): RuntimeMode {
  if (isTauriEnvironment()) return 'tauri';
  return cachedMode ?? 'browser';
}

export function canExportToDisk(): boolean {
  const mode = getRuntimeMode();
  return mode === 'tauri' || mode === 'local-bridge';
}

export async function detectRuntimeMode(): Promise<RuntimeMode> {
  if (isTauriEnvironment()) {
    cachedMode = 'tauri';
    return 'tauri';
  }
  if (cachedMode !== null) {
    return cachedMode;
  }
  if (!modeDetectionPromise) {
    modeDetectionPromise = (async () => {
      if (typeof window === 'undefined' || typeof fetch === 'undefined') {
        cachedMode = 'browser';
        return 'browser';
      }
      try {
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 900);
        const res = await fetch('/api/health', {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        window.clearTimeout(timeout);
        if (res.ok) {
          const data = (await res.json()) as { ok?: boolean; mode?: string };
          if (data?.ok === true && data?.mode === 'local-bridge') {
            cachedMode = 'local-bridge';
            return 'local-bridge';
          }
        }
      } catch {
        // Pure browser / Vite dev mode without local bridge
      }
      cachedMode = 'browser';
      return 'browser';
    })();
  }
  return modeDetectionPromise;
}

async function tauriInvoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<T>(cmd, args);
}

async function bridgeJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!res.ok) {
    let message = `Yerel köprü hatası (${res.status})`;
    try {
      const errData = (await res.json()) as { error?: string; message?: string };
      if (errData?.error) message = errData.error;
      else if (errData?.message) message = errData.message;
    } catch {
      const text = await res.text().catch(() => '');
      if (text.trim()) message = text.slice(0, 220);
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}

function sanitizeJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function normalizeGeminiPayload(
  rawText: string,
  fallbackBlueprintJson: string
): GeminiBlueprintResponse {
  const cleaned = sanitizeJsonText(rawText);
  const parsed = JSON.parse(cleaned) as Record<string, unknown>;

  const rawBlueprint = parsed.blueprintJson ?? parsed.blueprint;
  const blueprintJson =
    typeof rawBlueprint === 'string'
      ? sanitizeJsonText(rawBlueprint)
      : rawBlueprint
        ? JSON.stringify(rawBlueprint)
        : fallbackBlueprintJson;

  return {
    assistantMessage:
      typeof parsed.assistantMessage === 'string' && parsed.assistantMessage.trim()
        ? parsed.assistantMessage.trim()
        : 'İstenen değişiklikler canlı prototipe başarıyla uygulandı.',
    transcript: typeof parsed.transcript === 'string' ? parsed.transcript.trim() : '',
    versionLabel:
      typeof parsed.versionLabel === 'string' && parsed.versionLabel.trim()
        ? parsed.versionLabel.trim()
        : 'AI Revizyonu',
    changeTags: Array.isArray(parsed.changeTags)
      ? parsed.changeTags.filter((x): x is string => typeof x === 'string').slice(0, 6)
      : ['Tasarım Güncellemesi'],
    blueprintJson,
  };
}

export async function invokeGeminiGenerateBlueprint(
  request: GeminiBlueprintRequest,
  systemInstruction: string
): Promise<GeminiBlueprintResponse> {
  const mode = await detectRuntimeMode();

  if (mode === 'tauri') {
    try {
      return await tauriInvoke<GeminiBlueprintResponse>('gemini_generate_blueprint', {
        request,
      });
    } catch (err) {
      throw new Error(err instanceof Error ? err.message : String(err));
    }
  }

  if (mode === 'local-bridge') {
    return bridgeJson<GeminiBlueprintResponse>('/api/gemini', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  // Tier 3: Pure browser dev fallback using x-goog-api-key header
  const model = request.model || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const parts: Array<Record<string, unknown>> = [];

  if (request.audioBase64 && request.audioMimeType) {
    parts.push({
      inlineData: {
        mimeType: request.audioMimeType,
        data: request.audioBase64,
      },
    });
  }

  const historyText = request.history
    .slice(-8)
    .map((h) => `${h.role === 'user' ? 'Kullanıcı' : 'Asistan'}: ${h.text}`)
    .join('\n');

  parts.push({
    text: [
      historyText ? `SON KONUŞMA GEÇMİŞİ:\n${historyText}\n` : '',
      `MEVCUT APP BLUEPRINT JSON:\n${request.currentBlueprintJson}\n`,
      request.audioBase64
        ? `KULLANICI SESLİ TALİMATI (ses kaydını dikkatle dinle, transcript alanına yaz ve uygula). Ek metin notu: "${
            request.prompt || '(sadece sesli komut)'
          }"`
        : `KULLANICI TALİMATI:\n${request.prompt}`,
    ]
      .filter(Boolean)
      .join('\n'),
  });

  const body = {
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents: [
      {
        role: 'user',
        parts,
      },
    ],
    generationConfig: {
      temperature: 0.45,
      responseMimeType: 'application/json',
    },
  };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': request.apiKey.trim(),
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API hatası (${res.status}): ${errText.slice(0, 260) || res.statusText}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const candidateText =
    data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('\n') ?? '';
  if (!candidateText.trim()) {
    throw new Error('Gemini API boş yanıt döndürdü. Lütfen tekrar deneyin.');
  }

  return normalizeGeminiPayload(candidateText, request.currentBlueprintJson);
}

export interface GeminiStatusResponse {
  hasServerKey: boolean;
}

export async function invokeGetGeminiStatus(): Promise<GeminiStatusResponse> {
  const mode = await detectRuntimeMode();

  if (mode === 'local-bridge') {
    try {
      const res = await bridgeJson<{ hasServerKey?: boolean }>('/api/gemini-status', {
        method: 'GET',
      });
      return { hasServerKey: Boolean(res?.hasServerKey) };
    } catch {
      return { hasServerKey: false };
    }
  }

  return { hasServerKey: false };
}

export async function invokeCheckGeminiConnection(apiKey: string, model: string): Promise<string> {
  const mode = await detectRuntimeMode();

  if (!apiKey.trim() && mode !== 'local-bridge' && mode !== 'tauri') {
    throw new Error('Geçerli bir Gemini API anahtarı girin.');
  }

  if (mode === 'tauri') {
    return tauriInvoke<string>('check_gemini_connection', { apiKey, model });
  }

  if (mode === 'local-bridge') {
    const res = await bridgeJson<{ message: string }>('/api/check-gemini', {
      method: 'POST',
      body: JSON.stringify({ apiKey: apiKey.trim(), model: model || 'gemini-2.5-flash' }),
    });
    return res.message;
  }

  if (!apiKey.trim()) {
    throw new Error('Geçerli bir Gemini API anahtarı girin.');
  }

  const targetModel = model || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    targetModel
  )}:generateContent`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey.trim(),
    },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: 'Sadece "OK" yaz.' }] }],
      generationConfig: { maxOutputTokens: 8, temperature: 0 },
    }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`Bağlantı başarısız (${res.status}): ${errBody.slice(0, 180) || res.statusText}`);
  }

  return `Bağlantı başarılı — ${targetModel} kullanıma hazır.`;
}

export async function invokeExportWebApp(
  request: ExportWebAppRequest
): Promise<ExportWebAppResponse> {
  const mode = await detectRuntimeMode();

  if (mode === 'tauri') {
    return tauriInvoke<ExportWebAppResponse>('export_web_app', { request });
  }

  if (mode === 'local-bridge') {
    return bridgeJson<ExportWebAppResponse>('/api/export', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  // Tier 3: Browser fallback downloads portable bundle JSON
  const entries = Object.entries(request.files);
  const bundlePayload = {
    projectSlug: request.projectSlug,
    exportedAt: new Date().toISOString(),
    files: request.files,
  };

  const blob = new Blob([JSON.stringify(bundlePayload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${request.projectSlug}-web-app-bundle.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return {
    outputPath: `Tarayıcı İndirilenler / ${request.projectSlug}-web-app-bundle.json`,
    filesWritten: entries.length,
  };
}

export async function invokeOpenFolderInExplorer(path: string): Promise<void> {
  const mode = await detectRuntimeMode();

  if (mode === 'tauri') {
    await tauriInvoke<void>('open_folder_in_explorer', { path });
    return;
  }

  if (mode === 'local-bridge') {
    await bridgeJson<{ ok: boolean }>('/api/open-folder', {
      method: 'POST',
      body: JSON.stringify({ path }),
    });
    return;
  }
}

export async function invokeSaveStudioData(key: string, jsonData: string): Promise<void> {
  const mode = await detectRuntimeMode();

  if (mode === 'tauri') {
    try {
      await tauriInvoke<void>('save_studio_data', { key, jsonData });
      return;
    } catch {
      // Fall through to localStorage
    }
  } else if (mode === 'local-bridge') {
    try {
      await bridgeJson<{ ok: boolean }>(`/api/storage/${encodeURIComponent(key)}`, {
        method: 'POST',
        body: JSON.stringify({ jsonData }),
      });
      return;
    } catch {
      // Fall through to localStorage
    }
  }

  try {
    window.localStorage.setItem(STORAGE_PREFIX + key, jsonData);
  } catch {
    // Ignore quota errors
  }
}

export async function invokeLoadStudioData(key: string): Promise<string | null> {
  const mode = await detectRuntimeMode();

  if (mode === 'tauri') {
    try {
      const value = await tauriInvoke<string | null>('load_studio_data', { key });
      if (value !== null && value !== undefined) return value;
    } catch {
      // Fall through to localStorage
    }
  } else if (mode === 'local-bridge') {
    try {
      const res = await bridgeJson<{ data: string | null }>(
        `/api/storage/${encodeURIComponent(key)}`,
        { method: 'GET' }
      );
      if (res?.data !== null && res?.data !== undefined) return res.data;
    } catch {
      // Fall through to localStorage
    }
  }

  try {
    return window.localStorage.getItem(STORAGE_PREFIX + key);
  } catch {
    return null;
  }
}

export async function invokeGetDefaultExportDir(): Promise<string> {
  const mode = await detectRuntimeMode();

  if (mode === 'tauri') {
    try {
      return await tauriInvoke<string>('get_default_export_dir');
    } catch {
      // Fall through
    }
  } else if (mode === 'local-bridge') {
    try {
      const res = await bridgeJson<{ path: string }>('/api/default-export-dir', {
        method: 'GET',
      });
      if (res?.path) return res.path;
    } catch {
      // Fall through
    }
  }

  return 'C:\\PitchForgeExports';
}
