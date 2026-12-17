export type BroadcastResult = { ok: boolean; sent: number; error?: string };

export type BroadcastPost = {
  title: string;
  slug: string;
  excerpt: string;
  coverImage: string;
};

export type BroadcastSubscriber = { email: string; unsubscribeUrl: string };

/** True when an email tool address is set on the server. */
export function broadcastConfigured(): boolean {
  return Boolean(process.env.BLOG_EMAIL_BROADCAST_URL?.trim());
}

/**
 * Sends a new-post email to the email tool chosen in BLOG_EMAIL_BROADCAST_URL.
 * The tool receives the post details and the list of subscribed readers.
 */
export async function sendNewPostEmail(
  post: BroadcastPost,
  subscribers: BroadcastSubscriber[]
): Promise<BroadcastResult> {
  const url = process.env.BLOG_EMAIL_BROADCAST_URL?.trim();
  if (!url) {
    return { ok: false, sent: 0, error: "Set BLOG_EMAIL_BROADCAST_URL on the server to send email." };
  }
  if (subscribers.length === 0) {
    return { ok: false, sent: 0, error: "There are no subscribed readers yet." };
  }

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://trytools.cloud").replace(/\/$/, "");

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "new_post",
        post: {
          title: post.title,
          slug: post.slug,
          excerpt: post.excerpt,
          coverImage: post.coverImage,
          url: `${siteUrl}/blog/${post.slug}`,
        },
        subscribers,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      return { ok: false, sent: 0, error: `Email tool returned ${response.status}.` };
    }
    return { ok: true, sent: subscribers.length };
  } catch {
    return { ok: false, sent: 0, error: "Could not reach the email tool." };
  }
}
