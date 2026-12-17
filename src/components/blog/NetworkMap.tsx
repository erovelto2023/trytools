import type { NetworkEdge } from "@/lib/blog-network";

type MapNode = { slug: string; title: string };

function shortTitle(title: string): string {
  return title.length > 18 ? `${title.slice(0, 17)}…` : title;
}

/** A simple circle map of the blog network. Strong lines are manual connections. */
export default function NetworkMap({
  nodes,
  edges,
}: {
  nodes: MapNode[];
  edges: NetworkEdge[];
}) {
  if (nodes.length === 0) {
    return (
      <div className="grid h-64 place-items-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 text-sm text-slate-500">
        Publish posts to see the topic map.
      </div>
    );
  }

  const width = 800;
  const height = 520;
  const cx = width / 2;
  const cy = height / 2;
  const rx = nodes.length === 1 ? 0 : 290;
  const ry = nodes.length === 1 ? 0 : 185;

  const points = new Map<string, { x: number; y: number }>();
  nodes.forEach((node, index) => {
    const angle = nodes.length === 1 ? 0 : (index / nodes.length) * Math.PI * 2 - Math.PI / 2;
    points.set(node.slug, {
      x: cx + Math.cos(angle) * rx,
      y: cy + Math.sin(angle) * ry,
    });
  });

  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`Blog topic map with ${nodes.length} posts and ${edges.length} links`}
        className="h-auto w-full min-w-[560px]"
      >
        <rect width={width} height={height} fill="#ffffff" />
        {edges.map((edge) => {
          const a = points.get(edge.from);
          const b = points.get(edge.to);
          if (!a || !b) return null;
          const explicit = edge.kinds.includes("connected");
          return (
            <line
              key={`${edge.from}-${edge.to}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={explicit ? "#0052ff" : "#cbd5e1"}
              strokeWidth={explicit ? 3 : 1.4}
              strokeOpacity={explicit ? 0.85 : 0.8}
              strokeLinecap="round"
            >
              <title>
                {edge.from} ↔ {edge.to}: {edge.kinds.join(", ")}
              </title>
            </line>
          );
        })}
        {nodes.map((node) => {
          const point = points.get(node.slug);
          if (!point) return null;
          const explicitNode = edges.some(
            (edge) =>
              edge.kinds.includes("connected") &&
              (edge.from === node.slug || edge.to === node.slug)
          );
          return (
            <g key={node.slug}>
              <circle
                cx={point.x}
                cy={point.y}
                r={explicitNode ? 11 : 8}
                fill={explicitNode ? "#0052ff" : "#64748b"}
                stroke="#ffffff"
                strokeWidth={2}
              >
                <title>{node.title}</title>
              </circle>
              <text
                x={point.x}
                y={point.y + (explicitNode ? 24 : 21)}
                textAnchor="middle"
                fontSize="11"
                fill="#334155"
                fontWeight={explicitNode ? 600 : 400}
              >
                {shortTitle(node.title)}
                <title>{node.title}</title>
              </text>
            </g>
          );
        })}
      </svg>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 px-4 py-2.5 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-0.5 w-5 rounded bg-brand-600" />
          Connected by hand
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-0.5 w-5 rounded bg-slate-300" />
          Linked by series, tool or tag
        </span>
      </p>
    </div>
  );
}
