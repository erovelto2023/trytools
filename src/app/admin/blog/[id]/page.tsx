import { notFound } from "next/navigation";
import PostEditor from "@/components/admin/PostEditor";
import { safeDb } from "@/lib/mongodb";
import { Affiliate, Post } from "@/lib/models";
import { serializeAffiliate, serializePost } from "@/lib/serialize";

export const dynamic = "force-dynamic";

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const data = await safeDb(
    async () => {
      const [doc, affiliates] = await Promise.all([
        Post.findById(id).lean(),
        Affiliate.find().sort({ name: 1 }).lean(),
      ]);
      return {
        post: doc ? serializePost(doc) : null,
        affiliates: affiliates.map(serializeAffiliate),
      };
    },
    { post: null, affiliates: [] as ReturnType<typeof serializeAffiliate>[] }
  );

  if (!data.post) notFound();

  return <PostEditor post={data.post} affiliates={data.affiliates} />;
}
