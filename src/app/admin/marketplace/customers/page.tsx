import CustomersPanel from "@/components/admin/marketplace/CustomersPanel";
import { emailProviderConfigured } from "@/lib/marketplace/email";
import { listAdminCustomers } from "@/lib/marketplace/commerce";

export const dynamic = "force-dynamic";

export default async function AdminCustomersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const q = String(Array.isArray(sp.q) ? sp.q[0] : (sp.q ?? "")).trim().slice(0, 80);
  const customers = await listAdminCustomers(q);
  return <CustomersPanel initial={customers} emailReady={emailProviderConfigured()} />;
}
