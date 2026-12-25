import type { Metadata } from "next";
import ToolApp from "@/components/clipwright/ToolApp";

export const metadata: Metadata = {
  title: "Clipwright Shorts — build YouTube Shorts, TikTok and Reels",
  description:
    "Turn your clips into vertical shorts for YouTube Shorts, TikTok and Instagram Reels, or find short clip ideas in a long script.",
};

export default function ClipwrightShortsPage() {
  return <ToolApp tool="shorts" />;
}
