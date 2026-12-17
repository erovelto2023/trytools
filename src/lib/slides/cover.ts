/**
 * Draws a whole HTML page into one picture for the slide background. The page
 * goes inside an SVG image, which the browser renders as a picture: scripts do
 * not run and web resources do not load. Every export then treats the result as
 * an ordinary background picture.
 */

const WIDTH = 1280;
const HEIGHT = 720;

/** Scripts and frames make no sense inside a picture, so they are removed. */
function withoutScripts(source: string): string {
  return source
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<script\b[^>]*\/?>/gi, "")
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe\s*>/gi, "")
    .replace(/<object\b[^>]*>[\s\S]*?<\/object\s*>/gi, "");
}

function page(markup: string): string {
  const body =
    `width:${WIDTH}px;height:${HEIGHT}px;margin:0;padding:0;overflow:hidden;` +
    "background:#ffffff;color:#0f172a;" +
    "font-family:system-ui,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;" +
    "font-size:24px;line-height:1.35;";
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">` +
    `<foreignObject x="0" y="0" width="${WIDTH}" height="${HEIGHT}">` +
    `<div xmlns="http://www.w3.org/1999/xhtml" style="${body}">${markup}</div>` +
    "</foreignObject></svg>"
  );
}

/** Renders the source to a PNG data URL that covers one 16:9 slide. */
export async function renderHtmlCover(source: string): Promise<string> {
  if (typeof document === "undefined") throw new Error("A browser is needed to draw HTML.");
  const markup = withoutScripts(source).slice(0, 20000).trim();
  if (!markup) throw new Error("Write some HTML first.");

  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(page(markup))}`;
  const image = new Image();
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("The browser could not draw this HTML."));
    image.src = url;
  });

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("The browser could not draw this HTML.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.drawImage(image, 0, 0, WIDTH, HEIGHT);

  try {
    /* A cover is a full-slide picture, so a JPEG keeps the deck small. */
    return canvas.toDataURL("image/jpeg", 0.92);
  } catch {
    throw new Error("The picture could not be saved.");
  }
}
