import { formatCount, formatDate, tagStats, titleStats, type YtVideo } from "./youtube";
import { viewsPerDay } from "./format";

/** A research brief built from saved videos. Every line points to a source. */

export type BriefSource = {
  id: string;
  title: string;
  channel: string;
  views: number;
  viewsPerDay: number;
  publishedAt: string;
  url: string;
};

export type Brief = {
  sources: BriefSource[];
  topics: string[];
  phrases: string[];
  questions: string[];
  markdown: string;
};

export function buildBrief(videos: YtVideo[]): Brief {
  const sources: BriefSource[] = videos.map((video) => ({
    id: video.id,
    title: video.title,
    channel: video.channelTitle,
    views: video.views,
    viewsPerDay: viewsPerDay(video.views, video.publishedAt),
    publishedAt: video.publishedAt,
    url: `https://www.youtube.com/watch?v=${video.id}`,
  }));

  const topics = tagStats(videos)
    .slice(0, 12)
    .map((row) => row.tag);
  const phrases = titleStats(videos)
    .slice(0, 10)
    .map((row) => row.phrase);
  const questions = videos
    .map((video) => video.title.trim())
    .filter((title) => title.includes("?"))
    .slice(0, 10);

  const lines = [
    "# Video brief",
    "",
    "## Sources",
    ...sources.map(
      (source) =>
        `- [${source.title}](${source.url}) — ${source.channel} · ${formatCount(source.views)} views · ${formatCount(source.viewsPerDay)} views/day · ${formatDate(source.publishedAt)}`
    ),
    "",
    "## What the sources show",
    "",
    `Top tags: ${topics.length > 0 ? topics.join(", ") : "none found"}`,
    "",
    `Repeated title phrases: ${phrases.length > 0 ? phrases.join(", ") : "none found"}`,
    "",
    "## Questions to answer",
    "",
    ...(questions.length > 0
      ? questions.map((question) => `- ${question}`)
      : ["- Add the questions your audience asks."]),
    "",
    "## Worksheet",
    "",
    "Audience:",
    "",
    "Angle:",
    "",
    "Promise:",
    "",
    "Hook:",
    "",
    "Outline:",
    "1.",
    "2.",
    "3.",
    "",
    "Examples:",
    "",
    "Counterpoint:",
    "",
    "Call to action:",
    "",
    "## Fact-check checklist",
    "",
    "- [ ] Every claim has a source link",
    "- [ ] Numbers match the date on the source video",
    "- [ ] Quotes are short and credited",
    "- [ ] The script is your own words, not a copy",
    "",
    "## Data notes",
    "",
    "Views, likes and comments are public. Impressions, click-through rate, watch time and revenue are not public.",
  ];

  return { sources, topics, phrases, questions, markdown: lines.join("\n") };
}
