import { requireAdminApi } from "@/lib/marketplace/api";
import { exportProductsCsv, logAudit } from "@/lib/marketplace/data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;
  const csv = await exportProductsCsv();
  await logAudit(auth.admin.email, "product.export", "product", "", "CSV export");
  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="trytools-marketplace-products.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
