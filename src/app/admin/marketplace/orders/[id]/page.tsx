import Link from "next/link";
import { notFound } from "next/navigation";
import OrderActions from "@/components/admin/marketplace/OrderActions";
import { getOrderAdmin } from "@/lib/marketplace/commerce";

export const dynamic = "force-dynamic";

export default async function AdminOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = await getOrderAdmin(id);
  if (!detail) notFound();
  return (
    <div>
      <Link href="/admin/marketplace/orders" className="text-[12px] font-medium text-slate-500 hover:text-slate-900">← All orders</Link>
      <h1 className="mkt-heading mt-1 mb-4 text-2xl font-bold text-slate-900">Order {detail.order.orderNumber}</h1>
      <OrderActions initial={detail} />
    </div>
  );
}
