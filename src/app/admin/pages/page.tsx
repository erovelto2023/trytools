import PageList from "@/components/admin/PageList";
import { LandingPage } from "@/lib/models";
import { safeDb } from "@/lib/mongodb";
import { serializePage } from "@/lib/serialize";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pages" };

export default async function AdminPagesPage() {
  const pages = await safeDb(async () => {
    const docs = await LandingPage.find().sort({ updatedAt: -1 }).lean();
    return docs.map(serializePage);
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Pages</h1>
      <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
        Build product and sales pages from blocks, or paste a complete HTML page. Every page is served at{" "}
        <span className="font-mono text-slate-600">trytools.cloud/your-slug</span> with your GrooveSell head and body
        code included.
      </p>

      <PageList initialPages={pages} />
    </div>
  );
}
