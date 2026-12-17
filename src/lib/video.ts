/**
 * Reads a video link for a blog post. Supports YouTube, Vimeo and direct video
 * files. This file has no database or React imports, so tests can load it.
 */

export type VideoEmbed = {
  kind: "youtube" | "vimeo" | "file";
  /** Address for the iframe or the video tag. */
  src: string;
};

const YOUTUBE_ID = /^[A-Za-z0-9_-]{6,20}$/;
const VIDEO_FILE = /\.(mp4|webm|ogg|ogv|mov|m4v)$/i;

export function parseVideoUrl(input: string): VideoEmbed | null {
  const raw = (input ?? "").trim();
  if (!raw) return null;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;

  const host = url.hostname.replace(/^www\./i, "").toLowerCase();

  if (host === "youtu.be") {
    const id = url.pathname.split("/").filter(Boolean)[0] ?? "";
    return YOUTUBE_ID.test(id)
      ? { kind: "youtube", src: `https://www.youtube-nocookie.com/embed/${id}` }
      : null;
  }

  if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
    let id = "";
    if (url.pathname === "/watch") {
      id = url.searchParams.get("v") ?? "";
    } else {
      const parts = url.pathname.split("/").filter(Boolean);
      if ((parts[0] === "embed" || parts[0] === "shorts" || parts[0] === "live") && parts[1]) {
        id = parts[1];
      }
    }
    return YOUTUBE_ID.test(id)
      ? { kind: "youtube", src: `https://www.youtube-nocookie.com/embed/${id}` }
      : null;
  }

  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const parts = url.pathname.split("/").filter(Boolean);
    let id = "";
    if (host === "player.vimeo.com") {
      if (parts[0] === "video" && parts[1]) id = parts[1];
    } else {
      id = parts.find((part) => /^\d+$/.test(part)) ?? "";
    }
    return /^\d{5,12}$/.test(id)
      ? { kind: "vimeo", src: `https://player.vimeo.com/video/${id}` }
      : null;
  }

  if (url.hostname.includes(".") && VIDEO_FILE.test(url.pathname)) {
    return { kind: "file", src: url.toString() };
  }

  return null;
}
