import type { Metadata } from "next";
import ToolApp from "@/components/clipwright/ToolApp";

export const metadata: Metadata = {
  title: "Clipwright Prompter — teleprompter with voice recording",
  description:
    "Read a storyboard script on camera with adjustable text size and scroll speed. Record your voice and use it in the Recorder.",
};

export default function ClipwrightPrompterPage() {
  return <ToolApp tool="prompter" />;
}
