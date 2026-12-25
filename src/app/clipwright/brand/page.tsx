import type { Metadata } from "next";
import ToolApp from "@/components/clipwright/ToolApp";

export const metadata: Metadata = {
  title: "Clipwright Brand kit — one style for every video tool",
  description:
    "Set your brand name, words and accent colour once. Every Clipwright tool uses them, and backups keep all of your projects safe.",
};

export default function ClipwrightBrandPage() {
  return <ToolApp tool="brand" />;
}
