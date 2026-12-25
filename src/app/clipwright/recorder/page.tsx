import type { Metadata } from "next";
import ToolApp from "@/components/clipwright/ToolApp";

export const metadata: Metadata = {
  title: "Clipwright Recorder — camera and screen recorder",
  description:
    "Record your camera, your screen or both with your microphone. Your storyboard script and Prompter voice recording stay at hand while you record.",
};

export default function ClipwrightRecorderPage() {
  return <ToolApp tool="recorder" />;
}
