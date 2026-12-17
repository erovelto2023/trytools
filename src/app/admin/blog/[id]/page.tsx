import { notFound } from "next/navigation";
import PostEditor from "@/components/admin/PostEditor";
import { safeDb } from "@/lib/mongodb";
import { Affiliate, Post } from "@/lib/models";
import { serializeAffiliate, serializePost } from "@/lib/serialize";
import { tools } from "@/lib/tools";

export const dynamic = "force-dynamic";

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const data = await safeDb(
    async () => {
      const [doc, affiliates, postOptions] = await Promise.all([
        Post.findById(id).lean(),
        Affiliate.find().sort({ name: 1 }).lean(),
        Post.find().sort({ updatedAt: -1 }).select("slug title").lean(),
      ]);
      return {
        post: doc ? serializePost(doc) : null,
        affiliates: affiliates.map(serializeAffiliate),
        postOptions: postOptions.map((item) => ({ slug: item.slug, title: item.title })),
      };
    },
    {
      post: null,
      affiliates: [] as ReturnType<typeof serializeAffiliate>[],
      postOptions: [] as { slug: string; title: string }[],
    }
  );

  if (!data.post) notFound();

  const toolOptions = tools
    .filter((tool) => tool.status !== "retired")
    .map((tool) => ({ slug: tool.slug, name: tool.name, category: tool.category }));

  return (
    <PostEditor
      post={data.post}
      affiliates={data.affiliates}
      tools={toolOptions}
      posts={data.postOptions}
    />
  );
}
