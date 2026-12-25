import type { Metadata } from "next";
import ToolApp from "@/components/clipwright/ToolApp";

export const metadata: Metadata = {
  title: "Clipwright Cuts — trim clips and make a cut list",
  description:
    "Add local video clips, set in and out points, add captions and render a trimmed video. Everything runs in your browser.",
};

export default function ClipwrightCutsPage() {
  return <ToolApp tool="cuts" />;
}
