import type { ReferenceImage } from '../types/studio';

const MAX_DIM = 1280;
const MAX_SMALL_PNG_BYTES = 180 * 1024;
export const MAX_REFERENCE_IMAGES = 3;

function createImgId(): string {
  return `img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Görsel okunamadı.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Görsel yüklenemedi.'));
    img.src = src;
  });
}

function extractBase64(dataUrl: string): string {
  const comma = dataUrl.indexOf(',');
  return comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
}

export async function processReferenceImage(file: File | Blob, fallbackName = 'referans.png'): Promise<ReferenceImage> {
  const name = file instanceof File && file.name ? file.name : fallbackName;
  const origType = file.type || 'image/png';
  const rawDataUrl = await readAsDataUrl(file);

  // Keep small PNG logos crisp and untouched
  if (origType === 'image/png' && file.size <= MAX_SMALL_PNG_BYTES) {
    return {
      id: createImgId(),
      name,
      mimeType: 'image/png',
      dataUrl: rawDataUrl,
      base64: extractBase64(rawDataUrl),
    };
  }

  try {
    const img = await loadImage(rawDataUrl);
    let { width, height } = img;
    if (width > MAX_DIM || height > MAX_DIM) {
      const scale = Math.min(MAX_DIM / width, MAX_DIM / height);
      width = Math.max(1, Math.round(width * scale));
      height = Math.max(1, Math.round(height * scale));
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no-ctx');

    // Fill white behind transparent images when converting to JPEG
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const outType = origType === 'image/png' && width <= 512 && height <= 512 ? 'image/png' : 'image/jpeg';
    const outDataUrl =
      outType === 'image/png'
        ? canvas.toDataURL('image/png')
        : canvas.toDataURL('image/jpeg', 0.82);

    return {
      id: createImgId(),
      name,
      mimeType: outType,
      dataUrl: outDataUrl,
      base64: extractBase64(outDataUrl),
    };
  } catch {
    return {
      id: createImgId(),
      name,
      mimeType: origType.startsWith('image/') ? origType : 'image/png',
      dataUrl: rawDataUrl,
      base64: extractBase64(rawDataUrl),
    };
  }
}

export async function processImageFiles(
  files: FileList | File[],
  existingCount: number
): Promise<ReferenceImage[]> {
  const remaining = Math.max(0, MAX_REFERENCE_IMAGES - existingCount);
  if (remaining === 0) return [];
  const imageFiles = Array.from(files)
    .filter((f) => f.type.startsWith('image/'))
    .slice(0, remaining);
  return Promise.all(imageFiles.map((f, i) => processReferenceImage(f, `gorsel-${i + 1}.png`)));
}

export function extractClipboardImageFiles(e: ClipboardEvent | React.ClipboardEvent): File[] {
  const items = e.clipboardData?.items;
  if (!items) return [];
  const out: File[] = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item && item.type.startsWith('image/')) {
      const f = item.getAsFile();
      if (f) out.push(f);
    }
  }
  return out;
}
