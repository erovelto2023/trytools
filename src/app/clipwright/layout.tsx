import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Clipwright Studio — browser video planning studio",
  description:
    "An original browser studio for video: storyboard templates, a teleprompter, a short-clip finder, a camera and screen recorder, and a local clip cut planner. Private by design with no account and no uploads.",
};

export default function ClipwrightLayout({ children }: { children: React.ReactNode }) {
  return children;
}
