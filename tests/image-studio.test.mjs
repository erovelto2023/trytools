import test from "node:test";
import assert from "node:assert/strict";
import {
  FAVICON_SIZES,
  HARMONY_RULES,
  LOGO_PALETTES,
  PROFILE_SIZES,
  SOCIAL_PRESETS,
  SOCIAL_THEMES,
  buildIco,
  colorDistance,
  colorRamp,
  contrastText,
  cornerColor,
  hexToRgb,
  hslToRgb,
  initialsFromName,
  mixColors,
  paletteFromBase,
  removeBackgroundPixels,
  rgbToHex,
  rgbToHsl,
  wrapWords,
} from "../src/lib/image-studio.ts";

test("hex and rgb conversion handles short and long codes", () => {
  assert.deepEqual(hexToRgb("#ff0000"), { r: 255, g: 0, b: 0 });
  assert.deepEqual(hexToRgb("0f0"), { r: 0, g: 255, b: 0 });
  assert.deepEqual(hexToRgb("#4f46e580"), { r: 79, g: 70, b: 229 });
  assert.equal(hexToRgb("#12"), null);
  assert.equal(hexToRgb("blue"), null);
  assert.equal(rgbToHex({ r: 79, g: 70, b: 229 }), "#4f46e5");
  assert.equal(rgbToHex({ r: 300, g: -4, b: 10 }), "#ff000a");
});

test("hsl conversion round-trips common colors", () => {
  assert.deepEqual(rgbToHsl({ r: 255, g: 0, b: 0 }), { h: 0, s: 100, l: 50 });
  assert.deepEqual(hslToRgb({ h: 0, s: 100, l: 50 }), { r: 255, g: 0, b: 0 });
  assert.deepEqual(hslToRgb({ h: 180, s: 100, l: 50 }), { r: 0, g: 255, b: 255 });
  assert.deepEqual(hslToRgb({ h: 120, s: 100, l: 50 }), { r: 0, g: 255, b: 0 });
  assert.deepEqual(hslToRgb({ h: 360, s: 0, l: 100 }), { r: 255, g: 255, b: 255 });
  assert.deepEqual(hslToRgb({ h: -60, s: 100, l: 50 }), { r: 255, g: 0, b: 255 });

  const original = { r: 79, g: 70, b: 229 };
  const roundTrip = hslToRgb(rgbToHsl(original));
  assert.ok(Math.abs(roundTrip.r - original.r) <= 3);
  assert.ok(Math.abs(roundTrip.g - original.g) <= 3);
  assert.ok(Math.abs(roundTrip.b - original.b) <= 3);
});

test("mixColors and contrastText behave as expected", () => {
  assert.equal(mixColors("#000000", "#ffffff", 0.5), "#808080");
  assert.equal(mixColors("#000000", "#ffffff", 1), "#000000");
  assert.equal(mixColors("#000000", "#ffffff", 0), "#ffffff");
  assert.equal(mixColors("#000000", "#ffffff", 5), "#000000");

  assert.equal(contrastText("#ffffff"), "#0f172a");
  assert.equal(contrastText("#000000"), "#ffffff");
  assert.equal(contrastText("#4f46e5"), "#ffffff");
  assert.equal(contrastText("#facc15"), "#0f172a");
  assert.equal(contrastText("nope"), "#0f172a");
});

test("colorDistance measures rgb distance", () => {
  assert.equal(colorDistance({ r: 0, g: 0, b: 0 }, { r: 0, g: 0, b: 0 }), 0);
  assert.equal(Math.round(colorDistance({ r: 0, g: 0, b: 0 }, { r: 255, g: 0, b: 0 })), 255);
});

function makePixels(width, height, rows) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b, a = 255] = rows[y][x];
      const offset = (y * width + x) * 4;
      data[offset] = r;
      data[offset + 1] = g;
      data[offset + 2] = b;
      data[offset + 3] = a;
    }
  }
  return data;
}

const WHITE = [255, 255, 255];
const RED = [220, 40, 40];

function sample() {
  return [
    [WHITE, WHITE, WHITE, WHITE],
    [WHITE, RED, RED, WHITE],
    [WHITE, RED, RED, WHITE],
    [WHITE, WHITE, WHITE, WHITE],
  ];
}

test("cornerColor averages the four corners", () => {
  const pixels = makePixels(4, 4, sample());
  assert.deepEqual(cornerColor(pixels, 4, 4), { r: 255, g: 255, b: 255 });

  const mixed = makePixels(2, 2, [
    [[0, 0, 0], [255, 255, 255]],
    [[255, 255, 255], [0, 0, 0]],
  ]);
  assert.deepEqual(cornerColor(mixed, 2, 2), { r: 128, g: 128, b: 128 });
  assert.deepEqual(cornerColor(new Uint8ClampedArray(0), 0, 0), { r: 255, g: 255, b: 255 });
});

test("removeBackgroundPixels clears connected border pixels only", () => {
  const pixels = makePixels(4, 4, sample());
  const removed = removeBackgroundPixels(pixels, 4, 4, { tolerance: 10, softEdges: false });
  assert.equal(removed, 12);
  assert.equal(pixels[3], 0);
  assert.equal(pixels[(1 * 4 + 1) * 4 + 3], 255);
  assert.equal(pixels[(2 * 4 + 2) * 4 + 3], 255);

  const allWhite = makePixels(3, 3, [
    [WHITE, WHITE, WHITE],
    [WHITE, WHITE, WHITE],
    [WHITE, WHITE, WHITE],
  ]);
  assert.equal(removeBackgroundPixels(allWhite, 3, 3, { tolerance: 0 }), 9);
  assert.equal(allWhite[3], 0);
});

test("removeBackgroundPixels keeps an island of background color inside the image", () => {
  const island = [
    [WHITE, WHITE, WHITE, WHITE, WHITE],
    [WHITE, RED, RED, RED, WHITE],
    [WHITE, RED, WHITE, RED, WHITE],
    [WHITE, RED, RED, RED, WHITE],
    [WHITE, WHITE, WHITE, WHITE, WHITE],
  ];
  const pixels = makePixels(5, 5, island);
  const removed = removeBackgroundPixels(pixels, 5, 5, { tolerance: 10, softEdges: false });
  assert.equal(removed, 16);
  assert.equal(pixels[(2 * 5 + 2) * 4 + 3], 255);
});

test("removeBackgroundPixels uses tolerance and optional soft edges", () => {
  const nearBlack = makePixels(3, 3, [
    [[10, 10, 10], [10, 10, 10], [10, 10, 10]],
    [[10, 10, 10], [200, 40, 40], [10, 10, 10]],
    [[10, 10, 10], [10, 10, 10], [10, 10, 10]],
  ]);
  const strict = removeBackgroundPixels(nearBlack, 3, 3, {
    tolerance: 1,
    background: { r: 0, g: 0, b: 0 },
  });
  assert.equal(strict, 0);

  const loose = makePixels(3, 3, [
    [[10, 10, 10], [10, 10, 10], [10, 10, 10]],
    [[10, 10, 10], [200, 40, 40], [10, 10, 10]],
    [[10, 10, 10], [10, 10, 10], [10, 10, 10]],
  ]);
  const removed = removeBackgroundPixels(loose, 3, 3, {
    tolerance: 10,
    background: { r: 0, g: 0, b: 0 },
  });
  assert.equal(removed, 8);
  assert.equal(loose[(1 * 3 + 1) * 4 + 3], 255);

  const soft = makePixels(4, 4, sample());
  removeBackgroundPixels(soft, 4, 4, { tolerance: 10, softEdges: true });
  assert.equal(soft[(1 * 4 + 1) * 4 + 3], 128);
  assert.equal(soft[3], 0);

  const tiny = new Uint8ClampedArray(6);
  assert.equal(removeBackgroundPixels(tiny, 4, 4), 0);
});

test("initialsFromName takes up to two letters", () => {
  assert.equal(initialsFromName("Alex Morgan"), "AM");
  assert.equal(initialsFromName("northwind coffee house"), "NC");
  assert.equal(initialsFromName("Acme"), "AC");
  assert.equal(initialsFromName("  "), "");
  assert.equal(initialsFromName("TryTools", 1), "T");
});

test("wrapWords breaks text on spaces and long words", () => {
  assert.deepEqual(wrapWords("Make a great social post", 12), ["Make a great", "social post"]);
  assert.deepEqual(wrapWords("supercalifragilistic", 6), ["superc", "alifra", "gilist", "ic"]);
  assert.deepEqual(wrapWords("one two", 3), ["one", "two"]);
  assert.deepEqual(wrapWords("   ", 10), []);
  assert.deepEqual(wrapWords("hello world", 1), ["h", "e", "l", "l", "o", "w", "o", "r", "l", "d"]);
});

test("size presets list the expected dimensions", () => {
  assert.equal(SOCIAL_PRESETS.length, 7);
  const instagram = SOCIAL_PRESETS.find((preset) => preset.id === "instagram-post");
  assert.deepEqual([instagram?.width, instagram?.height], [1080, 1080]);
  const story = SOCIAL_PRESETS.find((preset) => preset.id === "instagram-story");
  assert.deepEqual([story?.width, story?.height], [1080, 1920]);
  assert.deepEqual(FAVICON_SIZES, [16, 32, 48, 180, 192, 512]);
  assert.deepEqual(PROFILE_SIZES, [256, 512, 1024]);
  assert.ok(SOCIAL_THEMES.length >= 4);
  assert.ok(LOGO_PALETTES.length >= 4);
  for (const palette of LOGO_PALETTES) {
    assert.ok(hexToRgb(palette.primary));
    assert.ok(hexToRgb(palette.accent));
  }
});

test("paletteFromBase follows each harmony rule", () => {
  assert.deepEqual(paletteFromBase("#ff0000", "complementary"), ["#ff0000", "#00ffff"]);
  assert.deepEqual(paletteFromBase("#ff0000", "triadic"), ["#ff0000", "#00ff00", "#0000ff"]);
  assert.deepEqual(paletteFromBase("#ff0000", "split"), ["#ff0000", "#00ff80", "#0080ff"]);
  assert.deepEqual(paletteFromBase("#ff0000", "tetradic"), ["#ff0000", "#80ff00", "#00ffff", "#8000ff"]);

  const analogous = paletteFromBase("#ff0000", "analogous");
  assert.equal(analogous.length, 5);
  assert.equal(analogous[2], "#ff0000");

  const mono = paletteFromBase("#ff0000", "monochrome");
  assert.equal(mono.length, 5);
  assert.equal(mono[2], "#ff0000");
  assert.notEqual(mono[0], mono[4]);

  assert.equal(paletteFromBase("bad", "triadic").length, 3);
  assert.equal(HARMONY_RULES.length, 6);
});

test("colorRamp builds a light-to-dark ramp", () => {
  const ramp = colorRamp("#4f46e5", 7);
  assert.equal(ramp.length, 7);
  assert.equal(new Set(ramp).size, 7);
  assert.equal(rgbToHsl(hexToRgb(ramp[0])).l, 95);
  assert.equal(rgbToHsl(hexToRgb(ramp[6])).l, 15);
  assert.equal(colorRamp("#4f46e5", 1).length, 1);
});

test("buildIco writes a valid header, directory and image data", () => {
  const png16 = new Uint8Array([1, 2, 3, 4]);
  const png32 = new Uint8Array([5, 6, 7, 8, 9]);
  const ico = buildIco([
    { size: 16, png: png16 },
    { size: 32, png: png32 },
  ]);
  assert.equal(ico.length, 6 + 16 * 2 + 4 + 5);
  const view = new DataView(ico.buffer);
  assert.equal(view.getUint16(0, true), 0);
  assert.equal(view.getUint16(2, true), 1);
  assert.equal(view.getUint16(4, true), 2);
  assert.equal(ico[6], 16);
  assert.equal(ico[7], 16);
  assert.equal(ico[22], 32);
  assert.equal(view.getUint32(14, true), 4);
  assert.equal(view.getUint32(18, true), 6 + 32);
  assert.equal(view.getUint32(30, true), 5);
  assert.equal(view.getUint32(34, true), 6 + 32 + 4);
  assert.deepEqual([...ico.slice(38, 42)], [1, 2, 3, 4]);
  assert.deepEqual([...ico.slice(42)], [5, 6, 7, 8, 9]);

  const large = buildIco([{ size: 256, png: png16 }]);
  assert.equal(large[6], 0);
  assert.equal(large[7], 0);
  assert.equal(buildIco([]).length, 6);
});
