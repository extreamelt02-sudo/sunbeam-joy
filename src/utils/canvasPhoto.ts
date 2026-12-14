import { containsInappropriateLanguage } from './moderation';

export const MAX_DIRECT_ROOM_PHOTO_CHARS = 98000;

export async function compressSnapshotUnder100Kb(
  file: File,
  maxChars = MAX_DIRECT_ROOM_PHOTO_CHARS,
): Promise<string> {
  const lowerType = (file?.type || '').toLowerCase();
  const lowerName = (file?.name || '').toLowerCase();
  if (lowerType.includes('heic') || lowerType.includes('heif') || /\.(heic|heif)$/i.test(lowerName)) {
    throw new Error('HEIC photos cannot be decoded in all browsers—please pick a JPG, PNG, or WebP photo.');
  }
  const looksLikeImage =
    lowerType.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(lowerName);
  if (!file || !looksLikeImage) {
    throw new Error('Please choose a standard image file (JPG, PNG, or WebP).');
  }
  if (file.size > 18 * 1024 * 1024) {
    throw new Error('That photo is larger than 18 MB—try a smaller image or cropped screenshot.');
  }
  if (containsInappropriateLanguage(file.name)) {
    throw new Error('Please choose a family-friendly photo.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not open that image—please try a JPG or PNG photo.'));
    el.src = dataUrl;
  });

  const encodeJpeg = (maxDim: number, quality: number): string => {
    const srcW = Math.max(1, img.width);
    const srcH = Math.max(1, img.height);
    const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
    const width = Math.max(1, Math.round(srcW * scale));
    const height = Math.max(1, Math.round(srcH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable in this browser.');
    }
    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', quality);
  };

  const ladder: [number, number][] = [
    [680, 0.76],
    [580, 0.64],
    [480, 0.54],
    [380, 0.44],
    [300, 0.36],
    [240, 0.3],
    [190, 0.24],
  ];

  for (const [maxDim, quality] of ladder) {
    const encoded = encodeJpeg(maxDim, quality);
    if (encoded.startsWith('data:image/jpeg;base64,') && encoded.length <= maxChars) {
      return encoded;
    }
  }

  throw new Error('Could not shrink this photo under 100 KB. Try cropping or picking a simpler photo.');
}
