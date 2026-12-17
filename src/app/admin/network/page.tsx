import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import NetworkManager from "@/components/admin/NetworkManager";
import NetworkMap from "@/components/blog/NetworkMap";
import { getNetworkPosts } from "@/lib/blog";
import { buildNetworkEdges, type NetworkNode } from "@/lib/blog-network";

export const dynamic = "force-dynamic";

export const metadata = { title: "Blog network" };

export default async function AdminNetworkPage() {
  const posts = await getNetworkPosts();
  const nodes: NetworkNode[] = posts.map((post) => ({
    slug: post.slug,
    title: post.title,
    tags: post.tags,
    toolSlugs: post.toolSlugs,
    series: post.series,
    connectedSlugs: post.connectedSlugs,
    createdAt: post.createdAt,
  }));
  const edges = buildNetworkEdges(nodes);
  const manualEdges = edges.filter((edge) => edge.kinds.includes("connected"));
  const autoEdges = edges.filter((edge) => !edge.kinds.includes("connected"));

  const managerPosts = posts.map((post) => ({
    slug: post.slug,
    title: post.title,
    connectedSlugs: manualEdges
      .filter((edge) => edge.from === post.slug || edge.to === post.slug)
      .map((edge) => (edge.from === post.slug ? edge.to : edge.from))
      .sort(),
  }));

  return (
    <div>
      <Link
        href="/admin/blog"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-500 hover:text-brand-600"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Blog posts
      </Link>

      <div className="mt-4">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Blog network</h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
          Connect posts by hand to build paths through the blog. The map also shows links that are
          added on their own from shared series, tools and tags. Search engines follow these links.
        </p>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Live posts</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{posts.length}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Connected pairs</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{manualEdges.length}</p>
        </div>
        <div className="card p-4">
          <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">Auto links</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{autoEdges.length}</p>
        </div>
      </div>

      <div className="mt-5">
        <NetworkMap
          nodes={posts.map((post) => ({ slug: post.slug, title: post.title }))}
          edges={edges}
        />
      </div>

      <div className="mt-5 grid gap-4">
        <NetworkManager posts={managerPosts} />
      </div>

      <p className="mt-3 text-[11px] leading-5 text-slate-400">
        The public map is at{" "}
        <Link href="/blog/network" className="font-medium text-brand-600 hover:underline">
          /blog/network
        </Link>
        . You can also connect posts in the post editor.
      </p>
    </div>
  );
}
