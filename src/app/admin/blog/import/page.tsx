import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import PostImport from "@/components/admin/PostImport";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Import posts",
};

export default function ImportPostsPage() {
  return (
    <div>
      <Link
        href="/admin/blog"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-500 hover:text-brand-600"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to blog posts
      </Link>
      <div className="mt-3">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Import text files</h1>
        <p className="mt-1 text-sm text-slate-500">
          Turn .txt and .md files into blog posts. Check each file first, then create the posts.
        </p>
      </div>
      <div className="mt-6 max-w-4xl">
        <PostImport />
      </div>
    </div>
  );
}
