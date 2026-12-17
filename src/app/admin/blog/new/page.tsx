import PostEditor from "@/components/admin/PostEditor";
import { safeDb } from "@/lib/mongodb";
import { Affiliate, Post } from "@/lib/models";
import { serializeAffiliate } from "@/lib/serialize";
import { tools } from "@/lib/tools";

export const dynamic = "force-dynamic";

export default async function NewPostPage() {
  const [affiliates, postOptions] = await Promise.all([
    safeDb(async () => {
      const docs = await Affiliate.find().sort({ name: 1 }).lean();
      return docs.map(serializeAffiliate);
    }, []),
    safeDb(async () => {
      const docs = await Post.find().sort({ updatedAt: -1 }).select("slug title").lean();
      return docs.map((post) => ({ slug: post.slug, title: post.title }));
    }, []),
  ]);

  const toolOptions = tools
    .filter((tool) => tool.status !== "retired")
    .map((tool) => ({ slug: tool.slug, name: tool.name, category: tool.category }));

  return <PostEditor affiliates={affiliates} tools={toolOptions} posts={postOptions} />;
}
