import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import ToolImportForm from "@/components/admin/ToolImportForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Import tools" };

export default function AdminToolImportPage() {
  return (
    <div>
      <Link
        href="/admin/tools"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-500 transition hover:text-slate-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to tools
      </Link>

      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">Import tools</h1>
      <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
        Paste rows as JSON or CSV. The checker tests every row, reports the lines to fix, and gives you
        ready-to-paste TypeScript entries. Nothing is saved until you add the code to the catalog.
      </p>

      <ToolImportForm />
    </div>
  );
}
