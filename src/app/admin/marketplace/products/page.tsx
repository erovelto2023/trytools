import ProductTable from "@/components/admin/marketplace/ProductTable";
import { listAdminProducts } from "@/lib/marketplace/data";

export const dynamic = "force-dynamic";

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default async function AdminProductsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const query = { q: first(sp.q).trim().slice(0, 80), status: first(sp.status), type: first(sp.type) };
  const page = Math.max(1, Math.floor(Number(first(sp.page))) || 1);
  const data = await listAdminProducts({ q: query.q, status: query.status, type: query.type, page, limit: 25 });
  return <ProductTable items={data.items} total={data.total} page={data.page} pageCount={data.pageCount} query={query} />;
}
