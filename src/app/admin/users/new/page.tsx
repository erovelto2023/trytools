import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import NewUserForm from "./NewUserForm";

export const metadata = { title: "Add user" };

export default function NewUserPage() {
  return (
    <div>
      <Link
        href="/admin/users"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to users
      </Link>

      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">Add user</h1>
      <p className="mt-1 text-sm text-slate-500">
        Create an account with a temporary password and choose its membership level.
      </p>

      <div className="mt-6 max-w-xl">
        <NewUserForm />
      </div>
    </div>
  );
}
