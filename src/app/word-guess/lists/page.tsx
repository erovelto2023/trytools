import type { Metadata } from "next";
import ListLibrary from "@/components/word-guess/ListLibrary";

export const metadata: Metadata = {
  title: "My word lists",
  description:
    "Create, import, edit, export, archive and delete private word lists for Daily Word Guess. Lists stay in your browser.",
};

export default function ListsPage() {
  return <ListLibrary />;
}
