import TipsThread from "@/components/TipsThread";

/** Tips and support for one weekly challenge. New tips wait for admin approval. */
export default function ChallengeTalk({
  challengeId,
  signedIn,
}: {
  challengeId: string;
  signedIn: boolean;
}) {
  return (
    <TipsThread
      variant="inline"
      id={`community-tip-${challengeId}`}
      heading="Tips and support"
      emptyText="No tips yet. Share what worked for you."
      placeholder="Share a tip or a few words of support…"
      signInHref={`/login?next=${encodeURIComponent("/community")}`}
      loadUrl={`/api/community/talk?challenge=${encodeURIComponent(challengeId)}`}
      postUrl="/api/community/talk"
      postBody={{ challengeId }}
      signedIn={signedIn}
    />
  );
}
