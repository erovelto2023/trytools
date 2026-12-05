import type { Dir } from '../types';
import { readFileAsDataUrl } from '../components/common';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not load image'));
    image.src = src;
  });
}

export async function optimizeImageDataUrl(
  file: File,
  options: { maxSize?: number; trim?: boolean } = {},
): Promise<string> {
  const dataUrl = await readFileAsDataUrl(file);
  const image = await loadImage(dataUrl);
  const maxSize = Math.max(256, options.maxSize ?? 2048);
  const limit = Math.min(1, maxSize / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * limit));
  const height = Math.max(1, Math.round(image.naturalHeight * limit));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(image, 0, 0, width, height);
  if (!options.trim) return canvas.toDataURL('image/png');

  const pixels = ctx.getImageData(0, 0, width, height).data;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (pixels[(y * width + x) * 4 + 3] === 0) continue;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  if (maxX < minX || maxY < minY) return canvas.toDataURL('image/png');
  const trimmed = document.createElement('canvas');
  trimmed.width = maxX - minX + 1;
  trimmed.height = maxY - minY + 1;
  const tctx = trimmed.getContext('2d');
  if (!tctx) return canvas.toDataURL('image/png');
  tctx.drawImage(canvas, minX, minY, trimmed.width, trimmed.height, 0, 0, trimmed.width, trimmed.height);
  return trimmed.toDataURL('image/png');
}

export async function sliceSpriteSheet(
  dataUrl: string,
  frameWidth: number,
  frameHeight: number,
  rows: 4 | 8 = 4,
): Promise<Record<Dir, string[]>> {
  const image = await loadImage(dataUrl);
  const width = Math.max(1, Math.floor(frameWidth));
  const height = Math.max(1, Math.floor(frameHeight));
  const rowCount = Math.min(rows === 8 ? 8 : 4, Math.max(1, Math.floor(image.naturalHeight / height)));
  const cols = Math.max(1, Math.floor(image.naturalWidth / width));
  const directions: Dir[] = ['down', 'left', 'right', 'up'];
  const result: Record<Dir, string[]> = { down: [], left: [], right: [], up: [] };
  const indexForRow = (row: number): Dir => {
    if (rows === 8) {
      const order: Dir[] = ['down', 'down', 'left', 'left', 'right', 'right', 'up', 'up'];
      return order[Math.min(7, row)];
    }
    return directions[Math.min(3, row)];
  };
  for (let row = 0; row < rowCount; row += 1) {
    const dir = indexForRow(row);
    for (let col = 0; col < cols; col += 1) {
      const sourceX = col * width;
      const sourceY = rows === 8 ? row * height : row * height;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      ctx.drawImage(image, sourceX, sourceY, width, height, 0, 0, width, height);
      const pixels = ctx.getImageData(0, 0, width, height).data;
      let visible = false;
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i] > 0) {
          visible = true;
          break;
        }
      }
      if (visible) result[dir].push(canvas.toDataURL('image/png'));
    }
  }
  return result;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
