import type { Metadata } from "next";
import CustomGame from "@/components/word-guess/CustomGame";

export const metadata: Metadata = {
  title: "Play with a word list",
  description:
    "Choose a saved or built-in word list, pick a word length and number of tries, and play a private round in your browser.",
};

export default async function CustomPage({
  searchParams,
}: {
  searchParams: Promise<{ list?: string; sample?: string; practice?: string }>;
}) {
  const { list, sample, practice } = await searchParams;

  return (
    <CustomGame
      listId={typeof list === "string" ? list : undefined}
      sampleId={typeof sample === "string" ? sample : undefined}
      practice={practice === "1"}
    />
  );
}
