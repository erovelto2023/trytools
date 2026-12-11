import { redirect } from "next/navigation";

/** The old card search now lives in the Videos and Channels tables. */
export default async function SearchRedirect({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string; order?: string }>;
}) {
  const params = await searchParams;
  const query = (params.q ?? "").trim().slice(0, 120);
  const type = params.type === "channels" ? "channels" : "videos";
  const order =
    params.order === "viewCount" || params.order === "date" ? params.order : "relevance";

  const search = new URLSearchParams();
  if (query) search.set("q", query);
  if (type === "videos" && order !== "relevance") search.set("order", order);

  const suffix = search.size > 0 ? `?${search.toString()}` : "";
  redirect(`/reel-signal/${type}${suffix}`);
}
