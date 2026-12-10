import type { Metadata } from "next";
import "./coinbase.css";

export const metadata: Metadata = {
  title: { default: "TryTools", template: "%s · TryTools" },
  description: "Every little tool you need, right in your browser. Free tools with no uploads."
};

export default function BlockwiseLayout({ children }: { children: React.ReactNode }) {
  return children;
}
