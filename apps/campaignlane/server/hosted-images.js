// Hosted image providers. Each one returns a buffer plus the size and model
// name, so the rest of the app treats the result like an InvokeAI image.
const TIMEOUT = 180000;

export const HOSTED_PROVIDERS = {
  openai: { name: "OpenAI Images", model: "OpenAI gpt-image-1" },
  stability: { name: "Stability AI", model: "Stability Stable Image Core" },
  ideogram: { name: "Ideogram", model: "Ideogram V2 Turbo" },
  fal: { name: "fal.ai", model: "fal.ai FLUX.1 schnell" },
};

export const isHosted = (value) => Object.prototype.hasOwnProperty.call(HOSTED_PROVIDERS, value);

const shape = (width, height) => {
  const ratio = Number(width) / Math.max(1, Number(height));
  if (ratio > 1.2) return "landscape";
  if (ratio < 0.83) return "portrait";
  return "square";
};

async function detail(res, name) {
  let text = "";
  try {
    const body = await res.json();
    const raw = body?.error?.message || body?.error || body?.message || body?.detail || "";
    text = typeof raw === "string" ? raw : JSON.stringify(raw).slice(0, 200);
  } catch {
    // A non-JSON error body is fine; the status code says enough.
  }
  return `${name} returned ${res.status}${text ? `: ${text}` : ""}`;
}

async function fetchImage(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT) });
  if (!res.ok) throw new Error(`The image file could not be downloaded (${res.status}).`);
  return Buffer.from(await res.arrayBuffer());
}

async function openai(key, job) {
  const size =
    shape(job.width, job.height) === "landscape"
      ? "1536x1024"
      : shape(job.width, job.height) === "portrait"
        ? "1024x1536"
        : "1024x1024";
  const [width, height] = size.split("x").map(Number);

  const res = await fetch("https://api.openai.com/v1/images/generations", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ model: "gpt-image-1", prompt: job.prompt, size, n: 1 }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!res.ok) throw new Error(await detail(res, "OpenAI"));

  const body = await res.json();
  const item = body?.data?.[0];
  if (item?.b64_json) {
    return {
      buffer: Buffer.from(item.b64_json, "base64"),
      ext: "png",
      width,
      height,
      model: HOSTED_PROVIDERS.openai.model,
    };
  }
  if (item?.url) {
    return {
      buffer: await fetchImage(item.url),
      ext: "png",
      width,
      height,
      model: HOSTED_PROVIDERS.openai.model,
    };
  }
  throw new Error("OpenAI returned no image.");
}

async function stability(key, job) {
  const form = new FormData();
  form.set("prompt", job.prompt);
  form.set("output_format", "png");
  form.set(
    "aspect_ratio",
    shape(job.width, job.height) === "landscape"
      ? "16:9"
      : shape(job.width, job.height) === "portrait"
        ? "9:16"
        : "1:1"
  );

  const res = await fetch("https://api.stability.ai/v2beta/stable-image/generate/core", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, accept: "image/*" },
    body: form,
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!res.ok) throw new Error(await detail(res, "Stability"));

  const buffer = Buffer.from(await res.arrayBuffer());
  if (!buffer.length) throw new Error("Stability returned an empty image.");
  return {
    buffer,
    ext: "png",
    width: job.width,
    height: job.height,
    model: HOSTED_PROVIDERS.stability.model,
  };
}

async function ideogram(key, job) {
  const aspect =
    shape(job.width, job.height) === "landscape"
      ? "ASPECT_16_9"
      : shape(job.width, job.height) === "portrait"
        ? "ASPECT_9_16"
        : "ASPECT_1_1";

  const res = await fetch("https://api.ideogram.ai/generate", {
    method: "POST",
    headers: { "Api-Key": key, "content-type": "application/json" },
    body: JSON.stringify({
      image_request: {
        prompt: job.prompt,
        aspect_ratio: aspect,
        model: "V_2_TURBO",
        magic_prompt_option: "AUTO",
      },
    }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!res.ok) throw new Error(await detail(res, "Ideogram"));

  const body = await res.json();
  const url = body?.data?.[0]?.url;
  if (!url) throw new Error("Ideogram returned no image.");
  return {
    buffer: await fetchImage(url),
    ext: "png",
    width: job.width,
    height: job.height,
    model: HOSTED_PROVIDERS.ideogram.model,
  };
}

async function fal(key, job) {
  const imageSize =
    shape(job.width, job.height) === "landscape"
      ? "landscape_16_9"
      : shape(job.width, job.height) === "portrait"
        ? "portrait_16_9"
        : "square_hd";

  const res = await fetch("https://fal.run/fal-ai/flux/schnell", {
    method: "POST",
    headers: { authorization: `Key ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ prompt: job.prompt, image_size: imageSize, num_images: 1 }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!res.ok) throw new Error(await detail(res, "fal.ai"));

  const body = await res.json();
  const url = body?.images?.[0]?.url;
  if (!url) throw new Error("fal.ai returned no image.");
  return {
    buffer: await fetchImage(url),
    ext: "png",
    width: job.width,
    height: job.height,
    model: HOSTED_PROVIDERS.fal.model,
  };
}

export async function hostedImage(provider, key, job) {
  if (provider === "openai") return openai(key, job);
  if (provider === "stability") return stability(key, job);
  if (provider === "ideogram") return ideogram(key, job);
  if (provider === "fal") return fal(key, job);
  throw new Error("Unknown image provider.");
}
