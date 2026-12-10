import { notFound } from "next/navigation";
import PageEditor from "@/components/admin/PageEditor";
import { LandingPage } from "@/lib/models";
import { safeDb } from "@/lib/mongodb";
import { serializePage } from "@/lib/serialize";

export const dynamic = "force-dynamic";
export const metadata = { title: "Page editor" };

export default async function AdminPageEditorRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const page = await safeDb(async () => {
    const doc = await LandingPage.findById(id).lean();
    return doc ? serializePage(doc) : null;
  }, null);

  if (!page) notFound();

  return <PageEditor page={page} />;
}
