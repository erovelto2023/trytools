import type { Metadata } from "next";
import ToolApp from "@/components/clipwright/ToolApp";

export const metadata: Metadata = {
  title: "Clipwright Storyboard — plan a video scene by scene",
  description:
    "Build a detailed storyboard with scene titles, narration, on-screen words and shot notes. Send the script straight to the Prompter.",
};

export default function ClipwrightStoryboardPage() {
  return <ToolApp tool="storyboard" />;
}
