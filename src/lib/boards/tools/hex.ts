import type { DesignSpec } from "../../word-search/types";
import type { BoardSheet, BoardToolConfig } from "../types";
import { boardPage, cellText, clamp, finishBoardPages, hexPoints, parseLines, splitLine } from "../layout";

type Terrain = { name: string; resource: string };

const TERRAINS: Terrain[] = [
  { name: "Meadow", resource: "grain" },
  { name: "Forest", resource: "timber" },
  { name: "Hills", resource: "stone" },
  { name: "Mountain", resource: "ore" },
  { name: "Coast", resource: "fish" },
  { name: "Desert", resource: "glass" },
  { name: "Swamp", resource: "reeds" },
  { name: "Tundra", resource: "furs" },
];

export const hexBoard: BoardToolConfig = {
  slug: "hex-map-board-maker",
  tagline: "A hex-grid strategy map with terrain and resources.",
  instructions: "Pick the map radius, then describe territories as “name | resource”. Any tiles you do not describe get a terrain from the map’s palette. Use the resource line to plan collecting and trading rules.",
  fields: [
    { key: "lines", label: "Named territories", placeholder: "Northreach | timber\nEmberfield | ore\n…", hint: "One per line: name | resource. Optional; unnamed tiles use the palette.", rows: 8 },
    { key: "text", label: "Rules line", placeholder: "Claim a tile, collect its resource. Most resources after six rounds wins.", rows: 2 },
    { key: "number", label: "Map radius", min: 2, max: 5, hint: "3 gives 37 tiles; 4 gives 61." },
    { key: "option", label: "Palette", options: [{ value: "frontier", label: "Frontier" }, { value: "islands", label: "Islands" }, { value: "desert", label: "Desert" }] },
    { key: "flag", label: "Show tile coordinates" },
  ],
  defaults: {
    title: "The broken frontier",
    subtitle: "Claim territory · gather resources",
    lines: "Northreach | timber\nEmberfield | ore\nSaltmarsh | fish\nGold Hollow | gold\nStormwatch | stone\nGreenvale | grain",
    text: "Claim one tile per turn, collect its resource, and trade with neighbours. The player with the most resources after six rounds wins.",
    number: 3,
    option: "frontier",
    flag: false,
  },
  examples: [
    { label: "Frontier", spec: { title: "The broken frontier", number: 3, option: "frontier" } },
    { label: "Island chain", spec: { title: "Isles of the wind", subtitle: "A race for ports", number: 3, option: "islands", lines: "Pearl Bay | fish\nCoral Step | glass\nWindward | timber\nThe Narrows | stone\nSunken Crown | gold", flag: true } },
  ],
  build(spec, design: DesignSpec) {
    const radius = clamp(Math.round(spec.number) || 3, 2, 5);
    const palette = spec.option === "islands" ? ["Coast", "Coast", "Forest", "Hills", "Meadow", "Desert"] : spec.option === "desert" ? ["Desert", "Desert", "Hills", "Mountain", "Coast", "Meadow"] : TERRAINS.map((terrain) => terrain.name);
    const named = parseLines(spec.lines, 60).map((line) => {
      const [name, resource] = splitLine(line, 2);
      return { name, resource };
    });
    const coords: { q: number; r: number }[] = [];
    for (let q = -radius; q <= radius; q += 1) {
      for (let r = Math.max(-radius, -q - radius); r <= Math.min(radius, -q + radius); r += 1) coords.push({ q, r });
    }
    coords.sort((a, b) => a.r - b.r || a.q - b.q);

    const { page, content } = boardPage(design, {
      title: spec.title || "Hex map",
      subtitle: spec.subtitle,
      rules: spec.text,
      eyebrow: `${coords.length} tiles`,
    });
    const hexW = Math.min(content.w / ((radius * 2 + 1) * 1.72), content.h / ((radius * 2 + 1) * 1.46));
    const size = hexW * 0.98;
    const stepX = Math.sqrt(3) * size;
    const stepY = 1.5 * size;
    const centerX = content.x + content.w / 2;
    const centerY = content.y + content.h / 2;

    coords.forEach((coord, index) => {
      const terrainName = palette[Math.abs(coord.q * 7 + coord.r * 11) % palette.length];
      const terrain = TERRAINS.find((item) => item.name === terrainName) ?? TERRAINS[0];
      const custom = named[index];
      const name = custom?.name || terrain.name;
      const resource = custom?.resource || terrain.resource;
      const cx = centerX + stepX * (coord.q + coord.r / 2);
      const cy = centerY + stepY * coord.r;
      const points = hexPoints(cx, cy, size);
      page.ops.push({
        kind: "polygon",
        points,
        fill: index % 3 === 0 ? "panel" : "white",
        stroke: "ink",
        width: 0.009,
      });
      page.ops.push({ kind: "text", x: cx, y: cy - size * 0.05, text: name, size: Math.min(size * 0.2, 0.11), align: "center", bold: true });
      page.ops.push({ kind: "text", x: cx, y: cy + size * 0.2, text: resource, size: Math.min(size * 0.14, 0.075), align: "center", tone: "soft" });
      if (spec.flag) {
        page.ops.push({ kind: "text", x: cx, y: cy + size * 0.47, text: `${coord.q},${coord.r}`, size: Math.max(0.045, Math.min(size * 0.1, 0.05)), align: "center", tone: "line" });
      }
    });

    const totals = new Map<string, number>();
    coords.forEach((coord, index) => {
      const custom = named[index];
      const terrainName = palette[Math.abs(coord.q * 7 + coord.r * 11) % palette.length];
      const resource = custom?.resource || TERRAINS.find((item) => item.name === terrainName)?.resource || "resource";
      totals.set(resource, (totals.get(resource) ?? 0) + 1);
    });
    const legend = [...totals.entries()].map(([resource, count]) => `${resource} ${count}`).join("  ·  ");
    page.ops.push({ kind: "text", x: content.x, y: content.y + content.h - 0.02, text: legend, size: 0.07, tone: "soft" });

    return {
      sheets: finishBoardPages([page], design),
      stats: [
        { label: "Tiles", value: coords.length },
        { label: "Resources", value: totals.size },
        { label: "Radius", value: radius },
      ],
    } satisfies { sheets: BoardSheet[]; stats: { label: string; value: string | number }[] };
  },
};
