/**
 * Pure helpers for the blog network: links between posts come from manual
 * connections, shared series, shared tools and shared tags.
 * This file has no database or React imports, so tests can load it.
 */
export type NetworkNode = {
  slug: string;
  title: string;
  tags: string[];
  toolSlugs: string[];
  series: string;
  connectedSlugs: string[];
  createdAt?: string;
};

export type NetworkEdgeKind = "connected" | "series" | "tag" | "tool";

export type NetworkEdge = {
  from: string;
  to: string;
  kinds: NetworkEdgeKind[];
  weight: number;
};

export type NetworkNeighbor = {
  slug: string;
  weight: number;
  kinds: NetworkEdgeKind[];
};

/** True when either post connects to the other by hand. */
export function hasExplicitConnection(a: NetworkNode, b: NetworkNode): boolean {
  return (
    (Array.isArray(a.connectedSlugs) && a.connectedSlugs.includes(b.slug)) ||
    (Array.isArray(b.connectedSlugs) && b.connectedSlugs.includes(a.slug))
  );
}

/** A URL-safe form of a tag, kept here so this module has no imports. */
function normalizeTag(tag: string): string {
  return String(tag)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function cleanSlugList(list: string[] | undefined): string[] {
  return (Array.isArray(list) ? list : []).map((item) => String(item).trim().toLowerCase()).filter(Boolean);
}

function cleanTagList(list: string[] | undefined): string[] {
  return (Array.isArray(list) ? list : []).map(normalizeTag).filter(Boolean);
}

/** Every link between two live posts, heaviest first. */
export function buildNetworkEdges(nodes: NetworkNode[]): NetworkEdge[] {
  const bySlug = new Map<string, NetworkNode>();
  for (const node of nodes) {
    if (node && node.slug && !bySlug.has(node.slug)) bySlug.set(node.slug, node);
  }
  const unique = [...bySlug.values()].sort((a, b) => a.slug.localeCompare(b.slug));
  const edges: NetworkEdge[] = [];

  for (let i = 0; i < unique.length; i += 1) {
    for (let j = i + 1; j < unique.length; j += 1) {
      const a = unique[i];
      const b = unique[j];
      const kinds: NetworkEdgeKind[] = [];
      let weight = 0;

      if (hasExplicitConnection(a, b)) {
        kinds.push("connected");
        weight += 100;
      }

      const seriesA = (a.series ?? "").trim().toLowerCase();
      const seriesB = (b.series ?? "").trim().toLowerCase();
      if (seriesA && seriesA === seriesB) {
        kinds.push("series");
        weight += 30;
      }

      const toolsB = new Set(cleanSlugList(b.toolSlugs));
      const sharedTools = new Set(
        cleanSlugList(a.toolSlugs).filter((slug) => toolsB.has(slug))
      );
      if (sharedTools.size > 0) {
        kinds.push("tool");
        weight += sharedTools.size * 15;
      }

      const tagsB = new Set(cleanTagList(b.tags));
      const sharedTags = new Set(cleanTagList(a.tags).filter((tag) => tagsB.has(tag)));
      if (sharedTags.size > 0) {
        kinds.push("tag");
        weight += sharedTags.size * 8;
      }

      if (weight > 0) edges.push({ from: a.slug, to: b.slug, kinds, weight });
    }
  }

  return edges.sort(
    (x, y) =>
      y.weight - x.weight || x.from.localeCompare(y.from) || x.to.localeCompare(y.to)
  );
}

/** Other live posts linked to this one, strongest links first. */
export function networkNeighbors(slug: string, nodes: NetworkNode[]): NetworkNeighbor[] {
  return buildNetworkEdges(nodes)
    .filter((edge) => edge.from === slug || edge.to === slug)
    .map((edge) => ({
      slug: edge.from === slug ? edge.to : edge.from,
      weight: edge.weight,
      kinds: edge.kinds,
    }))
    .sort((a, b) => b.weight - a.weight || a.slug.localeCompare(b.slug));
}
