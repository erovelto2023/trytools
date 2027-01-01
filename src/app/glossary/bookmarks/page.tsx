import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import BookmarksClient from "./BookmarksClient";

export const metadata: Metadata = {
  title: "Saved glossary terms",
  description: "Your saved glossary terms on TryTools.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function GlossaryBookmarksPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/glossary/bookmarks");
  return <BookmarksClient name={user.name} />;
}
