import { NextResponse } from "next/server";
import { parseTranscriptResponse } from "@/lib/clipwright-captions";

/**
 * Speech to text for Clipwright auto captions. The app stays local and needs no
 * account: the key comes from the server environment. Any OpenAI-compatible
 * transcription endpoint works, for example OpenAI Whisper or Baseten.
 *
 *   CLIPWRIGHT_STT_KEY   API key (OPENAI_API_KEY is used when this is empty)
 *   CLIPWRIGHT_STT_URL   default https://api.openai.com/v1/audio/transcriptions
 *   CLIPWRIGHT_STT_MODEL default whisper-1
 */

const DEFAULT_URL = "https://api.openai.com/v1/audio/transcriptions";
const DEFAULT_MODEL = "whisper-1";
const MAX_BYTES = 25 * 1024 * 1024;

function settings() {
  const key = (process.env.CLIPWRIGHT_STT_KEY || process.env.OPENAI_API_KEY || "").trim();
  const url = (process.env.CLIPWRIGHT_STT_URL || DEFAULT_URL).trim();
  const model = (process.env.CLIPWRIGHT_STT_MODEL || DEFAULT_MODEL).trim();
  return { key, url, model };
}

const SETUP_HELP =
  "Automatic captions need a speech-to-text key on this computer. Add CLIPWRIGHT_STT_KEY (or OPENAI_API_KEY) to the server environment and restart the site. Any OpenAI-compatible transcription endpoint works: set CLIPWRIGHT_STT_URL and CLIPWRIGHT_STT_MODEL to change it.";

export async function GET() {
  const { key, model } = settings();
  return NextResponse.json({ configured: Boolean(key), model: key ? model : "" });
}

export async function POST(request: Request) {
  const { key, url, model } = settings();
  if (!key) return NextResponse.json({ error: SETUP_HELP }, { status: 503 });
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "The sound file could not be read." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof Blob) || file.size === 0) {
    return NextResponse.json({ error: "Record or add a voice clip first." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "That recording is over 25 MB. Cut it into shorter clips, then try again." },
      { status: 413 }
    );
  }
  const language = String(form.get("language") || "").trim();
  const upstream = new FormData();
  upstream.append("file", file, "sound.webm");
  upstream.append("model", model);
  upstream.append("response_format", "verbose_json");
  if (language) upstream.append("language", language);
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: upstream,
    });
  } catch {
    return NextResponse.json({ error: "Could not reach the speech-to-text service. Check the internet connection." }, { status: 502 });
  }
  const body = (await response.json().catch(() => null)) as unknown;
  if (!response.ok) {
    const detail =
      body && typeof body === "object" && "error" in body
        ? String((body as { error?: unknown }).error).slice(0, 200)
        : `The speech-to-text service answered with status ${response.status}.`;
    return NextResponse.json({ error: detail }, { status: 502 });
  }
  const segments = parseTranscriptResponse(body);
  if (segments.length === 0) {
    return NextResponse.json({ error: "No speech was found in this recording." }, { status: 422 });
  }
  return NextResponse.json({ segments });
}
