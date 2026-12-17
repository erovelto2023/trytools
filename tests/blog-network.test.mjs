/**
 * Checks for the blog network graph: manual connections, series, tools and tags.
 * Runs straight from the TypeScript source with `npm run test:blog-network`.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  buildNetworkEdges,
  hasExplicitConnection,
  networkNeighbors,
} from "../src/lib/blog-network.ts";

function node(partial) {
  return {
    slug: "post",
    title: "Post",
    tags: [],
    toolSlugs: [],
    series: "",
    connectedSlugs: [],
    ...partial,
  };
}

test("manual connections make one strong edge and work from either side", () => {
  const a = node({ slug: "a", connectedSlugs: ["b"] });
  const b = node({ slug: "b" });
  assert.equal(hasExplicitConnection(a, b), true);
  assert.equal(hasExplicitConnection(b, a), true);

  const edges = buildNetworkEdges([a, b]);
  assert.equal(edges.length, 1);
  assert.deepEqual(edges[0], {
    from: "a",
    to: "b",
    kinds: ["connected"],
    weight: 100,
  });
});

test("shared series, tools and tags add weight to one edge", () => {
  const a = node({
    slug: "a",
    tags: ["Images", "How to"],
    toolSlugs: ["image-compressor", "image-resizer"],
    series: "Image School",
  });
  const b = node({
    slug: "b",
    tags: ["images", "PDF"],
    toolSlugs: ["image-compressor", "pdf-to-images"],
    series: "image school",
  });

  const edges = buildNetworkEdges([a, b]);
  assert.equal(edges.length, 1);
  assert.deepEqual(edges[0].kinds, ["series", "tool", "tag"]);
  assert.equal(edges[0].weight, 30 + 15 + 8);
});

test("unrelated posts have no edge and self links are ignored", () => {
  const a = node({ slug: "a", tags: ["Images"] });
  const b = node({ slug: "b", tags: ["Games"] });
  assert.deepEqual(buildNetworkEdges([a, b]), []);
  assert.deepEqual(buildNetworkEdges([node({ slug: "solo", connectedSlugs: ["solo"] })]), []);
  assert.deepEqual(buildNetworkEdges([]), []);
});

test("connections to posts that are not live are left out", () => {
  const a = node({ slug: "a", connectedSlugs: ["draft-post"] });
  const edges = buildNetworkEdges([a, node({ slug: "b" })]);
  assert.deepEqual(edges, []);
});

test("neighbors come strongest first and only include linked posts", () => {
  const a = node({ slug: "a", tags: ["Images"], series: "S", connectedSlugs: ["manual"] });
  const b = node({ slug: "b", tags: ["Images"] });
  const manual = node({ slug: "manual" });
  const unrelated = node({ slug: "unrelated", tags: ["Games"] });

  const edges = buildNetworkEdges([a, b, manual, unrelated]);
  assert.deepEqual(
    edges.map((edge) => [edge.from, edge.to, edge.weight]),
    [
      ["a", "manual", 100],
      ["a", "b", 8],
    ]
  );

  const neighbors = networkNeighbors("a", [a, b, manual, unrelated]);
  assert.deepEqual(
    neighbors.map((item) => [item.slug, item.weight, item.kinds]),
    [
      ["manual", 100, ["connected"]],
      ["b", 8, ["tag"]],
    ]
  );
  assert.deepEqual(networkNeighbors("missing", [a, b]), []);
});
