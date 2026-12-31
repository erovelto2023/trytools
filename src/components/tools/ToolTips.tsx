import TipsThread from "@/components/TipsThread";

/** Tips from people who use a tool. New tips wait for admin approval. */
export default function ToolTips({ slug, signedIn }: { slug: string; signedIn: boolean }) {
  return (
    <TipsThread
      variant="card"
      id="tool-tips"
      heading="Tips"
      intro="Ideas and advice from people who use this tool."
      emptyText="No tips yet. Be the first to share an idea for this tool."
      placeholder="Share a tip or an idea for this tool…"
      signInHref={`/login?next=${encodeURIComponent(`/tools/${slug}`)}`}
      loadUrl={`/api/tools/tips?slug=${encodeURIComponent(slug)}`}
      postUrl="/api/tools/tips"
      postBody={{ slug }}
      signedIn={signedIn}
    />
  );
}
