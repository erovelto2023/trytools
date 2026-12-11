/* Shared image aspect ratios. Each preset carries the pixel size InvokeAI is
   asked for; every size stays within the server's 256–2048 px limit. */
export const IMAGE_RATIOS = [
  { id: "1:1", label: "1:1 — square", width: 1024, height: 1024 },
  { id: "free", label: "Free — custom width × height", width: 1024, height: 1024 },
  { id: "8:1", label: "8:1 — ultra-wide banner", width: 2048, height: 256 },
  { id: "4:1", label: "4:1 — wide banner", width: 2048, height: 512 },
  { id: "21:9", label: "21:9 — cinematic", width: 1344, height: 576 },
  { id: "16:9", label: "16:9 — widescreen", width: 1536, height: 864 },
  { id: "3:4", label: "3:4 — portrait", width: 896, height: 1152 },
  { id: "4:5", label: "4:5 — social portrait", width: 1024, height: 1280 },
  { id: "2:3", label: "2:3 — book cover / pin", width: 1024, height: 1536 },
  { id: "9:16", label: "9:16 — story / vertical", width: 864, height: 1536 },
  { id: "1:4", label: "1:4 — tall banner", width: 512, height: 2048 },
  { id: "9:21", label: "9:21 — tall cinematic", width: 576, height: 1344 },
  { id: "1:8", label: "1:8 — ultra-tall banner", width: 256, height: 2048 },
];

export const ratioById = (id) => IMAGE_RATIOS.find((ratio) => ratio.id === id) || IMAGE_RATIOS[0];

/* Option markup for a <select>. `free` is opt-in because only the Invoke form
   offers width/height inputs for it. */
export function ratioOptions({ selected = "1:1", includeFree = false } = {}) {
  return IMAGE_RATIOS.filter((ratio) => includeFree || ratio.id !== "free")
    .map(
      (ratio) =>
        `<option value="${ratio.id}"${ratio.id === selected ? " selected" : ""}>${
          ratio.id === "free" ? ratio.label : `${ratio.label} · ${ratio.width}×${ratio.height}`
        }</option>`
    )
    .join("");
}
