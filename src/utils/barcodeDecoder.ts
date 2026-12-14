let zxingReaderPromise: Promise<import('@zxing/browser').BrowserMultiFormatReader> | null = null;

async function getZxingReader() {
  if (!zxingReaderPromise) {
    zxingReaderPromise = import('@zxing/browser').then(
      ({ BrowserMultiFormatReader }) => new BrowserMultiFormatReader()
    );
  }
  return zxingReaderPromise;
}

export async function decodeBarcodeFromDataUrl(dataUrl: string): Promise<string | null> {
  // 1. Try native BarcodeDetector first if available
  const BarcodeDetectorCtor = (window as unknown as { BarcodeDetector?: any }).BarcodeDetector;
  if (BarcodeDetectorCtor) {
    try {
      const detector = new BarcodeDetectorCtor({
        formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'qr_code'],
      });
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = dataUrl;
      });
      const codes = await detector.detect(img);
      if (codes && codes.length > 0 && codes[0].rawValue) {
        return String(codes[0].rawValue);
      }
    } catch {
      // Fallback to ZXing
    }
  }

  // 2. Fallback to universal client-side ZXing reader (works offline in all browsers)
  try {
    const reader = await getZxingReader();
    const result = await reader.decodeFromImageUrl(dataUrl);
    const text = result?.getText()?.trim();
    return text || null;
  } catch {
    return null;
  }
}

let frameCanvas: HTMLCanvasElement | null = null;

export async function decodeBarcodeFromVideo(video: HTMLVideoElement): Promise<string | null> {
  if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
    return null;
  }

  // 1. Try native BarcodeDetector first
  const BarcodeDetectorCtor = (window as unknown as { BarcodeDetector?: any }).BarcodeDetector;
  if (BarcodeDetectorCtor) {
    try {
      const detector = new BarcodeDetectorCtor({
        formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'],
      });
      const codes = await detector.detect(video);
      if (codes && codes.length > 0 && codes[0].rawValue) {
        return String(codes[0].rawValue);
      }
    } catch {
      // Fallback to ZXing
    }
  }

  // 2. Universal ZXing canvas decode
  try {
    if (!frameCanvas) {
      frameCanvas = document.createElement('canvas');
    }
    const maxW = 800;
    const scale = video.videoWidth > maxW ? maxW / video.videoWidth : 1;
    frameCanvas.width = Math.round(video.videoWidth * scale);
    frameCanvas.height = Math.round(video.videoHeight * scale);
    const ctx = frameCanvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, frameCanvas.width, frameCanvas.height);

    const reader = await getZxingReader();
    const result = reader.decodeFromCanvas(frameCanvas);
    const text = result?.getText()?.trim();
    return text || null;
  } catch {
    return null;
  }
}
