import type { Metadata } from "next";
import ListEditor from "@/components/word-guess/ListEditor";

export const metadata: Metadata = {
  title: "Create or import a word list",
  description:
    "Paste words or import a .txt or .csv file, check every accepted and rejected entry, then save a private word list in your browser.",
};

export default async function NewListPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;

  return <ListEditor listId={typeof id === "string" && id ? id : undefined} />;
}
