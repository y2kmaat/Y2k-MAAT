/**
 * Local OCR with tesseract.js. The library is loaded only when someone scans,
 * and it downloads its engine and English language data (about 10 MB, cached
 * by the browser afterwards) the first time. No image is uploaded anywhere.
 */
export type OcrProgress = { stage: string; progress: number };

export async function prepareImage(file: Blob, maxSide = 1800): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("This image couldn't be opened. Try a JPG or PNG photo."));
      i.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Image processing is not available in this browser.');
    ctx.drawImage(img, 0, 0, w, h);
    // Greyscale with a gentle contrast stretch helps OCR on thermal receipts.
    const px = ctx.getImageData(0, 0, w, h);
    const d = px.data;
    let lo = 255;
    let hi = 0;
    for (let i = 0; i < d.length; i += 4) {
      const g = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      d[i] = g;
      if (g < lo) lo = g;
      if (g > hi) hi = g;
    }
    const range = Math.max(1, hi - lo);
    for (let i = 0; i < d.length; i += 4) {
      const v = ((d[i] - lo) / range) * 255;
      d[i] = d[i + 1] = d[i + 2] = v;
    }
    ctx.putImageData(px, 0, 0);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function recognize(image: HTMLCanvasElement, onProgress: (p: OcrProgress) => void, signal?: AbortSignal): Promise<string> {
  onProgress({ stage: 'Loading the text reader', progress: 0 });
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    logger: (m: { status: string; progress: number }) => {
      const stage = m.status.startsWith('recognizing') ? 'Reading the receipt' : m.status.includes('language') ? 'Downloading language data (first time only)' : 'Starting the text reader';
      onProgress({ stage, progress: m.progress });
    },
  });
  const abort = () => void worker.terminate();
  signal?.addEventListener('abort', abort);
  try {
    const res = await worker.recognize(image);
    return res.data.text ?? '';
  } finally {
    signal?.removeEventListener('abort', abort);
    await worker.terminate().catch(() => undefined);
  }
}
