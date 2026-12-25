import type { Metadata } from "next";
import ToolApp from "@/components/clipwright/ToolApp";

export const metadata: Metadata = {
  title: "Clipwright Editor — multitrack video editor",
  description:
    "Edit video on a multitrack timeline: trim, split, transitions, titles, captions, effects, keyframes, sound tools and video export.",
};

export default function ClipwrightEditorPage() {
  return <ToolApp tool="editor" />;
}
