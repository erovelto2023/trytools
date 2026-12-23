/**
 * Make a Windows .ico file from an image in the browser.
 *
 * The browser draws the picture at 16, 32, 48 and 256 pixels. Small sizes are
 * saved as 32-bit bitmaps and 256 as a PNG, the usual layout for Windows icons.
 * Any image the browser can decode works, such as .png or .jpg.
 */

export function isIco(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 22 &&
    bytes[0] === 0 &&
    bytes[1] === 0 &&
    bytes[2] === 1 &&
    bytes[3] === 0 &&
    (bytes[4] | (bytes[5] << 8)) > 0
  );
}

function put16(out: Uint8Array, at: number, value: number): void {
  out[at] = value & 0xff;
  out[at + 1] = (value >>> 8) & 0xff;
}

function put32(out: Uint8Array, at: number, value: number): void {
  out[at] = value & 0xff;
  out[at + 1] = (value >>> 8) & 0xff;
  out[at + 2] = (value >>> 16) & 0xff;
  out[at + 3] = (value >>> 24) & 0xff;
}

/** A 32-bit bottom-up bitmap with the AND mask that Windows expects in an icon. */
function bitmapFrame(rgba: Uint8ClampedArray, size: number): Uint8Array {
  const xorSize = size * size * 4;
  const maskRow = Math.ceil(size / 32) * 4;
  const maskSize = maskRow * size;
  const out = new Uint8Array(40 + xorSize + maskSize);
  put32(out, 0, 40);
  put32(out, 4, size);
  put32(out, 8, size * 2);
  put16(out, 12, 1);
  put16(out, 14, 32);
  put32(out, 16, 0);
  put32(out, 20, xorSize + maskSize);
  /* Pixels go bottom-up, in blue, green, red, alpha order. */
  let at = 40;
  for (let y = size - 1; y >= 0; y -= 1) {
    for (let x = 0; x < size; x += 1) {
      const p = (y * size + x) * 4;
      out[at] = rgba[p + 2];
      out[at + 1] = rgba[p + 1];
      out[at + 2] = rgba[p];
      out[at + 3] = rgba[p + 3];
      at += 4;
    }
  }
  /* The AND mask stays all zero (opaque); the alpha channel carries soft edges. */
  return out;
}

function canvasFor(size: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Could not draw the icon in this browser.");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  return { canvas, ctx };
}

async function canvasPng(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not save the icon.");
  return new Uint8Array(await blob.arrayBuffer());
}

/** Draw the picture at four sizes and join the frames into one .ico file. */
export async function imageToIco(file: Blob): Promise<Uint8Array> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Could not read that image. Use a .png or .ico file.");
  }
  try {
    if (!bitmap.width || !bitmap.height) throw new Error("That image is empty.");
    const sizes = [16, 32, 48, 256];
    const frames: { size: number; data: Uint8Array }[] = [];
    for (const size of sizes) {
      const { canvas, ctx } = canvasFor(size);
      ctx.clearRect(0, 0, size, size);
      /* Keep the picture's shape and centre it in the square. */
      const scale = Math.min(size / bitmap.width, size / bitmap.height);
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      ctx.drawImage(bitmap, Math.round((size - w) / 2), Math.round((size - h) / 2), w, h);
      let data: Uint8Array;
      if (size === 256) {
        data = await canvasPng(canvas);
      } else {
        const image = ctx.getImageData(0, 0, size, size);
        data = bitmapFrame(image.data, size);
      }
      frames.push({ size, data });
    }

    const headerSize = 6 + frames.length * 16;
    const total = headerSize + frames.reduce((sum, frame) => sum + frame.data.length, 0);
    const out = new Uint8Array(total);
    put16(out, 0, 0);
    put16(out, 2, 1);
    put16(out, 4, frames.length);
    let offset = headerSize;
    let entry = 6;
    for (const frame of frames) {
      out[entry] = frame.size >= 256 ? 0 : frame.size;
      out[entry + 1] = frame.size >= 256 ? 0 : frame.size;
      out[entry + 2] = 0;
      out[entry + 3] = 0;
      put16(out, entry + 4, 1);
      put16(out, entry + 6, 32);
      put32(out, entry + 8, frame.data.length);
      put32(out, entry + 12, offset);
      out.set(frame.data, offset);
      offset += frame.data.length;
      entry += 16;
    }
    return out;
  } finally {
    bitmap.close();
  }
}
