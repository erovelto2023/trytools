function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not open that image."));
    image.src = src;
  });
}

/**
 * Reads an uploaded image and shrinks it so it stays small enough to save with a
 * page or a book. Everything happens in the browser.
 */
export async function imageFileToDataUrl(file: File, maxDimension = 1600): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file (PNG, JPG or WebP).");

  const source = await readAsDataUrl(file);
  const image = await loadImage(source);
  const scale = Math.min(1, maxDimension / Math.max(image.width, image.height) || 1);
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return source;
  context.drawImage(image, 0, 0, width, height);

  const keepPng = file.type === "image/png" || file.type === "image/webp";
  let output = canvas.toDataURL(keepPng ? "image/png" : "image/jpeg", 0.88);
  if (output.length > 2_200_000) output = canvas.toDataURL("image/jpeg", 0.7);
  return output;
}

export function dataUrlFormat(dataUrl: string): "PNG" | "JPEG" {
  return dataUrl.startsWith("data:image/png") ? "PNG" : "JPEG";
}

export function imageAspect(dataUrl: string): Promise<number> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image.width / Math.max(1, image.height));
    image.onerror = () => resolve(1);
    image.src = dataUrl;
  });
}
