import ReviewModeration from "@/components/admin/marketplace/ReviewModeration";
import { listAdminReviews } from "@/lib/marketplace/commerce";

export const dynamic = "force-dynamic";

export default async function AdminReviewsPage() {
  const reviews = await listAdminReviews();
  return <ReviewModeration initial={reviews} />;
}
