import PostEditor from "@/components/admin/PostEditor";
import { safeDb } from "@/lib/mongodb";
import { Affiliate } from "@/lib/models";
import { serializeAffiliate } from "@/lib/serialize";

export const dynamic = "force-dynamic";

export default async function NewPostPage() {
  const affiliates = await safeDb(async () => {
    const docs = await Affiliate.find().sort({ name: 1 }).lean();
    return docs.map(serializeAffiliate);
  }, []);

  return <PostEditor affiliates={affiliates} />;
}
