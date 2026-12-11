import { createHash } from "node:crypto";
import mongoose from "mongoose";
import { dbConnect } from "@/lib/mongodb";

export { daysSince, formatCount, formatDate, formatDuration, viewsPerDay } from "./format";

/**
 * Server-only access to the official YouTube Data API v3.
 * The key never leaves the server. Responses are cached in MongoDB so one
 * search (100 quota units) is paid once, not on every page view.
 */

export type YtVideo = {
  id: string;
  title: string;
  description: string;
  channelId: string;
  channelTitle: string;
  publishedAt: string;
  thumbnail: string;
  durationSeconds: number;
  views: number;
  likes: number;
  comments: number;
  tags: string[];
};

export type YtChannel = {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  banner: string;
  subscribers: number;
  videos: number;
  views: number;
};

export class YoutubeError extends Error {
  constructor(
    public code: "missing-key" | "quota" | "not-found" | "api" | "network",
    message: string
  ) {
    super(message);
    this.name = "YoutubeError";
  }
}

const API = "https://www.googleapis.com/youtube/v3";
const CACHE = "reel_signal_cache";
const DAY = 24 * 60 * 60 * 1000;

export function hasYoutubeKey(): boolean {
  return Boolean(process.env.YOUTUBE_API_KEY);
}

let cacheIndexReady = false;

async function cacheCollection() {
  await dbConnect();
  const db = mongoose.connection.db;
  if (!db) throw new Error("No database connection");
  const c = db.collection<{ _id: string; data: unknown; expiresAt: Date }>(CACHE);
  if (!cacheIndexReady) {
    cacheIndexReady = true;
    c.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }).catch(() => {});
  }
  return c;
}

/** Reads a fresh cached value, or loads and stores a new one. */
async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const id = createHash("sha256").update(key).digest("hex");

  try {
    const c = await cacheCollection();
    const hit = await c.findOne({ _id: id });
    if (hit && hit.expiresAt.getTime() > Date.now()) return hit.data as T;
  } catch {
    /* A cache miss is never an error: fall through to the network. */
  }

  const data = await load();

  try {
    const c = await cacheCollection();
    await c.updateOne(
      { _id: id },
      { $set: { data, expiresAt: new Date(Date.now() + ttlMs) } },
      { upsert: true }
    );
  } catch {
    /* The page still works when the cache cannot be written. */
  }

  return data;
}

type ApiItem = {
  id?: string | { videoId?: string; channelId?: string };
  snippet?: {
    title?: string;
    description?: string;
    channelId?: string;
    channelTitle?: string;
    publishedAt?: string;
    tags?: string[];
    thumbnails?: Record<string, { url?: string }>;
  };
  contentDetails?: { duration?: string; relatedPlaylists?: { uploads?: string } };
  statistics?: {
    viewCount?: string;
    likeCount?: string;
    commentCount?: string;
    subscriberCount?: string;
    videoCount?: string;
  };
  brandingSettings?: { image?: { bannerExternalUrl?: string } };
};

async function api<T>(path: string, params: Record<string, string>): Promise<T> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) {
    throw new YoutubeError(
      "missing-key",
      "ReelSignal needs a YouTube Data API key. Add YOUTUBE_API_KEY to the site environment."
    );
  }

  const url = new URL(`${API}/${path}`);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  url.searchParams.set("key", key);

  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store" });
  } catch {
    throw new YoutubeError("network", "The YouTube API could not be reached. Try again.");
  }

  const body = (await response.json().catch(() => ({}))) as {
    error?: { message?: string; errors?: { reason?: string }[] };
  };

  if (!response.ok) {
    const reason = body.error?.errors?.[0]?.reason;
    if (reason === "quotaExceeded" || reason === "dailyLimitExceeded") {
      throw new YoutubeError("quota", "The YouTube quota for today is used up. Try again tomorrow.");
    }
    if (reason === "commentsDisabled") {
      throw new YoutubeError("api", "Comments are turned off for this video.");
    }
    if (reason === "keyInvalid" || reason === "accessNotConfigured") {
      throw new YoutubeError("missing-key", "The YouTube API key is not valid. Check YOUTUBE_API_KEY.");
    }
    throw new YoutubeError("api", body.error?.message || "The YouTube API returned an error.");
  }

  return body as T;
}

function parseDuration(iso: string | undefined): number {
  if (!iso) return 0;
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  return Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
}

function bestThumb(thumbs: Record<string, { url?: string }> | undefined): string {
  return (
    thumbs?.maxres?.url ||
    thumbs?.standard?.url ||
    thumbs?.high?.url ||
    thumbs?.medium?.url ||
    thumbs?.default?.url ||
    ""
  );
}

function mapVideo(item: ApiItem): YtVideo {
  const s = item.snippet ?? {};
  return {
    id: String(item.id ?? ""),
    title: s.title ?? "Untitled",
    description: s.description ?? "",
    channelId: s.channelId ?? "",
    channelTitle: s.channelTitle ?? "",
    publishedAt: s.publishedAt ?? "",
    thumbnail: bestThumb(s.thumbnails),
    durationSeconds: parseDuration(item.contentDetails?.duration),
    views: Number(item.statistics?.viewCount ?? 0),
    likes: Number(item.statistics?.likeCount ?? 0),
    comments: Number(item.statistics?.commentCount ?? 0),
    tags: s.tags ?? [],
  };
}

function mapChannel(item: ApiItem): YtChannel {
  const s = item.snippet ?? {};
  const st = item.statistics ?? {};
  return {
    id: String(item.id ?? ""),
    title: s.title ?? "Untitled",
    description: s.description ?? "",
    thumbnail: bestThumb(s.thumbnails),
    banner: item.brandingSettings?.image?.bannerExternalUrl ?? "",
    subscribers: Number(st.subscriberCount ?? 0),
    videos: Number(st.videoCount ?? 0),
    views: Number(st.viewCount ?? 0),
  };
}

/** Fetches full details for video IDs in batches of 50 (one quota unit each). */
async function videoDetails(ids: string[]): Promise<YtVideo[]> {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return [];

  const out: YtVideo[] = [];
  for (let i = 0; i < unique.length; i += 50) {
    const chunk = unique.slice(i, i + 50);
    const data = await api<{ items?: ApiItem[] }>("videos", {
      part: "snippet,contentDetails,statistics",
      id: chunk.join(","),
      maxResults: "50",
    });
    const byId = new Map((data.items ?? []).map((item) => [String(item.id), mapVideo(item)]));
    for (const id of chunk) {
      const video = byId.get(id);
      if (video) out.push(video);
    }
  }
  return out;
}

/**
 * Returns the same cutoff date for the whole UTC day, so the search cache key
 * repeats and the 24-hour cache entry holds until the day changes. The cutoff
 * is at most one day older than the current time, so no recent video is lost.
 */
export function publishCutoff(days: number): string | undefined {
  if (days <= 0) return undefined;
  const cutoff = new Date();
  cutoff.setUTCHours(0, 0, 0, 0);
  cutoff.setUTCDate(cutoff.getUTCDate() - days);
  return cutoff.toISOString();
}

export type SearchOrder = "relevance" | "viewCount" | "date" | "rating";
export type VideoLength = "any" | "short" | "medium" | "long";

export type SearchOptions = {
  order?: SearchOrder;
  region?: string;
  /** 50 to 500. Each 50 costs one search call (100 calls a day). */
  limit?: number;
  duration?: VideoLength;
  hd?: boolean;
  captions?: boolean;
  /** ISO date. Only videos published after this date. */
  publishedAfter?: string;
};

export async function searchVideos(
  query: string,
  options: SearchOptions = {}
): Promise<YtVideo[]> {
  const q = query.trim();
  if (!q) return [];

  const order = options.order ?? "relevance";
  const region = options.region ?? "US";
  const limit = Math.min(500, Math.max(50, options.limit ?? 50));
  const duration = options.duration ?? "any";
  const hd = Boolean(options.hd);
  const captions = Boolean(options.captions);
  const publishedAfter = options.publishedAfter ?? "";

  return cached(
    `search:${q}:${order}:${region}:${limit}:${duration}:${hd}:${captions}:${publishedAfter}`,
    DAY,
    async () => {
      const ids: string[] = [];
      let pageToken: string | undefined;

      for (let page = 0; page < Math.ceil(limit / 50); page += 1) {
        const params: Record<string, string> = {
          part: "snippet",
          type: "video",
          q,
          maxResults: "50",
          order,
          regionCode: region,
          safeSearch: "moderate",
        };
        if (duration !== "any") params.videoDuration = duration;
        if (hd) params.videoDefinition = "high";
        if (captions) params.videoCaption = "closedCaption";
        if (publishedAfter) params.publishedAfter = publishedAfter;
        if (pageToken) params.pageToken = pageToken;

        const search = await api<{ items?: ApiItem[]; nextPageToken?: string }>("search", params);
        for (const item of search.items ?? []) {
          const id = typeof item.id === "object" ? item.id?.videoId : undefined;
          if (id) ids.push(id);
        }

        pageToken = search.nextPageToken;
        if (!pageToken) break;
      }

      return videoDetails(ids);
    }
  );
}

export async function searchChannels(query: string, limit = 50): Promise<YtChannel[]> {
  const q = query.trim();
  if (!q) return [];
  const size = Math.min(100, Math.max(50, limit));

  return cached(`channels:${q}:${size}`, DAY, async () => {
    const ids: string[] = [];
    let pageToken: string | undefined;

    for (let page = 0; page < Math.ceil(size / 50); page += 1) {
      const params: Record<string, string> = {
        part: "snippet",
        type: "channel",
        q,
        maxResults: "50",
        order: "relevance",
      };
      if (pageToken) params.pageToken = pageToken;

      const search = await api<{ items?: ApiItem[]; nextPageToken?: string }>("search", params);
      for (const item of search.items ?? []) {
        const id = typeof item.id === "object" ? item.id?.channelId : undefined;
        if (id) ids.push(id);
      }

      pageToken = search.nextPageToken;
      if (!pageToken) break;
    }

    return getChannels(ids);
  });
}

async function getChannels(ids: string[]): Promise<YtChannel[]> {
  const unique = [...new Set(ids)];
  const out: YtChannel[] = [];

  for (let i = 0; i < unique.length; i += 50) {
    const chunk = unique.slice(i, i + 50);
    const data = await api<{ items?: ApiItem[] }>("channels", {
      part: "snippet,statistics,brandingSettings",
      id: chunk.join(","),
      maxResults: "50",
    });
    const byId = new Map((data.items ?? []).map((item) => [String(item.id), mapChannel(item)]));
    for (const id of chunk) {
      const channel = byId.get(id);
      if (channel) out.push(channel);
    }
  }

  return out;
}

export async function getVideo(id: string): Promise<YtVideo | null> {
  const clean = id.trim();
  if (!/^[A-Za-z0-9_-]{6,20}$/.test(clean)) return null;
  return cached(`video:${clean}`, DAY, async () => {
    const list = await videoDetails([clean]);
    return list[0] ?? null;
  });
}

export async function getChannel(
  id: string
): Promise<{ channel: YtChannel; videos: YtVideo[] } | null> {
  const clean = id.trim();
  if (!/^[A-Za-z0-9_-]{6,40}$/.test(clean)) return null;

  return cached(`channel:${clean}`, DAY, async () => {
    const data = await api<{ items?: ApiItem[] }>("channels", {
      part: "snippet,statistics,brandingSettings,contentDetails",
      id: clean,
    });
    const item = data.items?.[0];
    if (!item) return null;

    const uploads = item.contentDetails?.relatedPlaylists?.uploads;
    let videos: YtVideo[] = [];

    if (uploads) {
      const playlist = await api<{ items?: { contentDetails?: { videoId?: string } }[] }>(
        "playlistItems",
        { part: "contentDetails", playlistId: uploads, maxResults: "50" }
      );
      const ids = (playlist.items ?? [])
        .map((entry) => entry.contentDetails?.videoId)
        .filter((v): v is string => Boolean(v));
      videos = await videoDetails(ids);
    }

    return { channel: mapChannel(item), videos };
  });
}

/**
 * Median views of a channel's latest 50 uploads. This is the channel's usual
 * result, so one video can be compared with it. Uses the cached channel data.
 */
export async function channelBaseline(channelId: string): Promise<{
  medianViews: number;
  sample: number;
  /** The oldest upload in the sample. A video older than this has no fair match. */
  oldestPublishedAt: string;
} | null> {
  const data = await getChannel(channelId);
  if (!data || data.videos.length === 0) return null;

  const views = data.videos.map((video) => video.views).sort((a, b) => a - b);
  const middle = Math.floor(views.length / 2);
  const medianViews =
    views.length % 2 === 1
      ? views[middle]
      : Math.round((views[middle - 1] + views[middle]) / 2);
  const oldestPublishedAt = data.videos.reduce(
    (oldest, video) => (video.publishedAt < oldest ? video.publishedAt : oldest),
    data.videos[0].publishedAt
  );

  return { medianViews, sample: views.length, oldestPublishedAt };
}

export async function getTrending(region = "US"): Promise<YtVideo[]> {
  const clean = /^[A-Z]{2}$/.test(region) ? region : "US";
  return cached(`trending:${clean}`, 60 * 60 * 1000, async () => {
    const data = await api<{ items?: ApiItem[] }>("videos", {
      part: "snippet,contentDetails,statistics",
      chart: "mostPopular",
      regionCode: clean,
      maxResults: "50",
    });
    return (data.items ?? []).map(mapVideo);
  });
}

const STOPWORDS = new Set(
  "a an and are as at be but by for from how i if in into is it its just my of on or our so that the their them then there these they this to was we were what when where which who why will with you your".split(
    " "
  )
);

export type TagStat = { tag: string; count: number; views: number; likes: number };

/** Ranks tags across a set of videos by how often they appear, then by reach. */
export function tagStats(videos: YtVideo[]): TagStat[] {
  const map = new Map<string, TagStat>();

  for (const video of videos) {
    const seen = new Set<string>();
    for (const raw of video.tags) {
      const tag = raw.trim();
      const key = tag.toLowerCase();
      if (!tag || seen.has(key)) continue;
      seen.add(key);
      const row = map.get(key) ?? { tag, count: 0, views: 0, likes: 0 };
      row.count += 1;
      row.views += video.views;
      row.likes += video.likes;
      map.set(key, row);
    }
  }

  return [...map.values()].sort((a, b) => b.count - a.count || b.views - a.views).slice(0, 40);
}

export type WordStat = { phrase: string; count: number };

/** Ranks repeated two- and three-word phrases across video titles. */
export function titleStats(videos: YtVideo[]): WordStat[] {
  const map = new Map<string, number>();

  for (const video of videos) {
    const words = video.title
      .toLowerCase()
      .replace(/[^a-z0-9\s']/g, " ")
      .split(/\s+/)
      .filter((word) => word.length > 2 && !STOPWORDS.has(word));

    for (const size of [2, 3]) {
      for (let i = 0; i + size <= words.length; i += 1) {
        const phrase = words.slice(i, i + size).join(" ");
        map.set(phrase, (map.get(phrase) ?? 0) + 1);
      }
    }
  }

  return [...map.entries()]
    .filter(([, count]) => count > 1)
    .map(([phrase, count]) => ({ phrase, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 50);
}

/* formatCount, formatDuration and formatDate live in ./format so client
   components can use them without loading the database code. */

/** Reads a video ID from a raw ID, a watch link, a short link or a Shorts link. */
export function extractVideoId(input: string): string | null {
  const value = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(value)) return value;

  const patterns = [
    /[?&]v=([A-Za-z0-9_-]{11})/,
    /youtu\.be\/([A-Za-z0-9_-]{11})/,
    /\/embed\/([A-Za-z0-9_-]{11})/,
    /\/shorts\/([A-Za-z0-9_-]{11})/,
    /\/live\/([A-Za-z0-9_-]{11})/,
  ];

  for (const pattern of patterns) {
    const match = value.match(pattern);
    if (match) return match[1];
  }

  return null;
}

export type YtComment = {
  id: string;
  author: string;
  text: string;
  likes: number;
  publishedAt: string;
};

/** Reads top-level comments in pages of 100. One quota unit per page. */
export async function getComments(videoId: string, limit = 100): Promise<YtComment[]> {
  const clean = extractVideoId(videoId);
  if (!clean) return [];
  const size = Math.min(500, Math.max(100, limit));

  return cached(`comments:${clean}:${size}`, DAY, async () => {
    const out: YtComment[] = [];
    let pageToken: string | undefined;

    for (let page = 0; page < Math.ceil(size / 100); page += 1) {
      const params: Record<string, string> = {
        part: "snippet",
        videoId: clean,
        maxResults: "100",
        order: "relevance",
        textFormat: "plainText",
      };
      if (pageToken) params.pageToken = pageToken;

      const data = await api<{
        nextPageToken?: string;
        items?: {
          id?: string;
          snippet?: {
            topLevelComment?: {
              snippet?: {
                authorDisplayName?: string;
                textDisplay?: string;
                likeCount?: number;
                publishedAt?: string;
              };
            };
          };
        }[];
      }>("commentThreads", params);

      for (const item of data.items ?? []) {
        const snippet = item.snippet?.topLevelComment?.snippet;
        out.push({
          id: item.id ?? "",
          author: snippet?.authorDisplayName ?? "",
          text: snippet?.textDisplay ?? "",
          likes: Number(snippet?.likeCount ?? 0),
          publishedAt: snippet?.publishedAt ?? "",
        });
      }

      pageToken = data.nextPageToken;
      if (!pageToken) break;
    }

    return out;
  });
}

export type KeywordRow = {
  keyword: string;
  words: number;
  chars: number;
  videos: number;
  views: number;
};

/**
 * Builds keyword ideas from the tags and repeated title phrases of the top
 * videos for a seed. Each row counts the videos that use the keyword.
 */
export function keywordStats(videos: YtVideo[]): KeywordRow[] {
  const map = new Map<string, { keyword: string; videos: number; views: number }>();

  const add = (raw: string, video: YtVideo) => {
    const keyword = raw.trim().replace(/\s+/g, " ");
    if (keyword.length < 3) return;
    const key = keyword.toLowerCase();
    const row = map.get(key) ?? { keyword, videos: 0, views: 0 };
    row.videos += 1;
    row.views += video.views;
    map.set(key, row);
  };

  for (const video of videos) {
    const seen = new Set<string>();

    for (const tag of video.tags) {
      const key = tag.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      add(tag, video);
    }

    const words = video.title
      .toLowerCase()
      .replace(/[^a-z0-9\s']/g, " ")
      .split(/\s+/)
      .filter((word) => word.length > 2 && !STOPWORDS.has(word));

    for (const size of [2, 3]) {
      for (let i = 0; i + size <= words.length; i += 1) {
        const phrase = words.slice(i, i + size).join(" ");
        if (seen.has(phrase)) continue;
        seen.add(phrase);
        add(phrase, video);
      }
    }
  }

  return [...map.values()]
    .filter((row) => row.videos > 1 || row.keyword.includes(" "))
    .map((row) => ({
      ...row,
      words: row.keyword.split(" ").length,
      chars: row.keyword.length,
    }))
    .sort((a, b) => b.videos - a.videos || b.views - a.views)
    .slice(0, 300);
}

export type HashtagRow = { hashtag: string; videos: number; views: number };

/** Counts the hashtags used in the titles and descriptions of a video set. */
export function hashtagStats(videos: YtVideo[]): HashtagRow[] {
  const map = new Map<string, HashtagRow>();

  for (const video of videos) {
    const text = `${video.title} ${video.description}`;
    const found = new Set(
      [...text.matchAll(/#([a-z0-9_]{2,30})/gi)].map((match) => match[1].toLowerCase())
    );

    for (const tag of found) {
      const row = map.get(tag) ?? { hashtag: `#${tag}`, videos: 0, views: 0 };
      row.videos += 1;
      row.views += video.views;
      map.set(tag, row);
    }
  }

  return [...map.values()].sort((a, b) => b.videos - a.videos || b.views - a.views).slice(0, 100);
}
