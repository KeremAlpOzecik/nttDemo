import { deleteApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getFirestore,
  onSnapshot,
  setDoc,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import type { FirebaseConfig, ProjectSession } from '../types/studio';

const APP_NAME = 'pitchforge-studio-sync';
const COLLECTION_NAME = 'pitchforge_projects';

let currentApp: FirebaseApp | null = null;
let currentDb: Firestore | null = null;
let currentConfigKey = '';

function configKey(cfg: FirebaseConfig): string {
  return `${cfg.projectId}:${cfg.apiKey}:${cfg.appId}`;
}

export function parseFirebaseConfigInput(input: string): FirebaseConfig {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error('Firebase yapılandırma metni boş olamaz.');
  }

  // Extract object block if user pasted `const firebaseConfig = { ... };`
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start < 0 || end <= start) {
    throw new Error('Geçerli bir JSON nesnesi ({ ... }) bulunamadı.');
  }

  let objectText = trimmed.slice(start, end + 1);

  // First try strict JSON
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(objectText) as Record<string, unknown>;
  } catch {
    // Convert JS object literal syntax to JSON safely
    objectText = objectText
      .replace(/\/\/.*$/gm, '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/([{,]\s*)([a-zA-Z0-9_]+)\s*:/g, '$1"$2":')
      .replace(/'([^']*)'/g, '"$1"')
      .replace(/,\s*([}\]])/g, '$1');
    parsed = JSON.parse(objectText) as Record<string, unknown>;
  }

  const required: Array<keyof FirebaseConfig> = ['apiKey', 'authDomain', 'projectId', 'appId'];
  for (const field of required) {
    if (typeof parsed[field] !== 'string' || !(parsed[field] as string).trim()) {
      throw new Error(`Eksik veya geçersiz Firebase alanı: ${field}`);
    }
  }

  return {
    apiKey: String(parsed.apiKey).trim(),
    authDomain: String(parsed.authDomain).trim(),
    projectId: String(parsed.projectId).trim(),
    storageBucket: typeof parsed.storageBucket === 'string' ? parsed.storageBucket.trim() : undefined,
    messagingSenderId:
      typeof parsed.messagingSenderId === 'string' ? parsed.messagingSenderId.trim() : undefined,
    appId: String(parsed.appId).trim(),
  };
}

export async function getOrInitFirestore(config: FirebaseConfig | null): Promise<Firestore | null> {
  if (!config || !config.apiKey || !config.projectId || !config.appId) {
    return null;
  }

  const nextKey = configKey(config);
  if (currentDb && currentConfigKey === nextKey) {
    return currentDb;
  }

  try {
    const existing = getApps().find((a) => a.name === APP_NAME);
    if (existing) {
      await deleteApp(existing);
    }
    currentApp = initializeApp(config, APP_NAME);
    currentDb = getFirestore(currentApp);
    currentConfigKey = nextKey;
    return currentDb;
  } catch (err) {
    console.warn('Firebase başlatılamadı, yerel modda devam ediliyor:', err);
    currentApp = null;
    currentDb = null;
    currentConfigKey = '';
    return null;
  }
}

export async function syncProjectToFirebase(
  config: FirebaseConfig | null,
  project: ProjectSession
): Promise<boolean> {
  const db = await getOrInitFirestore(config);
  if (!db) return false;

  try {
    const sanitized = JSON.parse(JSON.stringify({ ...project, syncedToFirebase: true }));
    await setDoc(doc(db, COLLECTION_NAME, project.id), sanitized, { merge: true });
    return true;
  } catch (err) {
    console.warn('Firebase proje senkronizasyonu başarısız:', err);
    return false;
  }
}

export async function deleteProjectFromFirebase(
  config: FirebaseConfig | null,
  projectId: string
): Promise<boolean> {
  const db = await getOrInitFirestore(config);
  if (!db) return false;

  try {
    await deleteDoc(doc(db, COLLECTION_NAME, projectId));
    return true;
  } catch (err) {
    console.warn('Firebase proje silme hatası:', err);
    return false;
  }
}

export function subscribeProjectsFromFirebase(
  config: FirebaseConfig | null,
  onProjects: (projects: ProjectSession[]) => void,
  onError?: (err: Error) => void
): Unsubscribe | null {
  if (!config || !config.apiKey || !config.projectId) return null;

  let activeUnsub: Unsubscribe | null = null;
  let cancelled = false;

  void getOrInitFirestore(config).then((db) => {
    if (cancelled || !db) return;
    try {
      activeUnsub = onSnapshot(
        collection(db, COLLECTION_NAME),
        (snapshot) => {
          const items: ProjectSession[] = [];
          snapshot.forEach((docSnap) => {
            const data = docSnap.data() as ProjectSession;
            if (data && data.id && Array.isArray(data.versions) && data.versions.length > 0) {
              items.push({ ...data, syncedToFirebase: true });
            }
          });
          items.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
          if (items.length > 0) onProjects(items);
        },
        (error) => {
          onError?.(new Error(error.message));
        }
      );
    } catch (err) {
      onError?.(err instanceof Error ? err : new Error(String(err)));
    }
  });

  return () => {
    cancelled = true;
    activeUnsub?.();
  };
}
