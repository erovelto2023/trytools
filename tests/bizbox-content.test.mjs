import test from "node:test";
import assert from "node:assert/strict";

import {
  defaultContent,
  blogTitlesFor,
  videoIdeasFor,
  keywordsFor,
  CONTENT_KEYS,
} from "../src/lib/bizbox/content.ts";
import { BIZBOX_DAYS } from "../src/lib/bizbox/calendar.ts";
import { BIZBOX_PLR_DAYS } from "../src/lib/bizbox/calendar-plr.ts";

const MAX_FIELD_CHARS = 120_000;

function headingsWithPrefix(markdown, prefix) {
  return markdown
    .split("\n")
    .filter((line) => line.startsWith(prefix))
    .map((line) => line.replace(prefix, ""));
}

for (const [label, days] of [
  ["plr", BIZBOX_PLR_DAYS],
  ["niche", BIZBOX_DAYS],
]) {
  test(`${label}: all 365 boxes use the 17-step structure`, () => {
    assert.equal(days.length, 365);
    for (const day of days) {
      const content = defaultContent(day);
      const where = `${label} day ${day.day} (${day.title})`;

      for (const key of CONTENT_KEYS) {
        assert.equal(typeof content[key], "string", `${where}: ${key} must be text`);
        assert.ok(content[key].trim().length > 0, `${where}: ${key} must not be empty`);
        assert.ok(content[key].length <= MAX_FIELD_CHARS, `${where}: ${key} is too long`);
      }

      const all = Object.values(content).join("\n");
      assert.ok(
        !/undefined|\[object Object\]|NaN/.test(all),
        `${where}: generated text has a bad value`
      );

      assert.ok(content.overview.includes("17-step structure"), `${where}: overview misses the structure`);

      const guideSteps = headingsWithPrefix(content.playbook, "## Step ").map((text) =>
        Number(text.slice(0, text.indexOf(" ")))
      );
      assert.deepEqual(
        guideSteps,
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
        `${where}: guide must have Steps 1–13 in order`
      );
      assert.ok(content.playbook.includes("### Pillar titles (30)"), `${where}: missing blog pillars`);
      assert.ok(content.playbook.includes("### Sub-topic titles (70)"), `${where}: missing blog subtopics`);
      assert.ok(content.playbook.includes("### Hero video ideas (30)"), `${where}: missing video heroes`);
      assert.ok(content.playbook.includes("### Sub-topic video ideas (70)"), `${where}: missing video subtopics`);
      assert.ok(content.playbook.includes("### Product title ideas (20)"), `${where}: missing product titles`);

      assert.ok(content.steps.includes("## Step 14 —"), `${where}: missing Step 14`);
      const dayTasks = content.steps.match(/^- \*\*Day \d+:\*\*/gm) ?? [];
      assert.equal(dayTasks.length, 30, `${where}: 30-day plan must have 30 tasks`);

      assert.ok(content.articles.includes("## Step 15 —"), `${where}: missing Step 15`);
      assert.ok(content.articles.includes("## Step 16 —"), `${where}: missing Step 16`);
      assert.equal((content.articles.match(/^### Article \d:/gm) ?? []).length, 4, `${where}: 4 articles`);
      assert.ok(content.articles.includes("**FAQ:**"), `${where}: missing FAQ`);

      assert.ok(content.scripts.includes("## Step 17 —"), `${where}: missing Step 17`);
      assert.equal(
        (content.scripts.match(/^### Prompt \d+ —/gm) ?? []).length,
        13,
        `${where}: 13 AI prompts`
      );
      assert.ok(content.scripts.includes("## Outreach DM"), `${where}: missing DM script`);
      assert.ok(content.scripts.includes("## 15 social post ideas"), `${where}: missing post ideas`);

      assert.ok(content.videoGuide.includes("### Module map (6 modules)"), `${where}: missing module map`);
      assert.ok(content.videoGuide.includes("### Lesson outline"), `${where}: missing lesson outline`);

      const blogs = blogTitlesFor(day);
      assert.equal(blogs.length, 100, `${where}: 100 blog titles`);
      assert.equal(new Set(blogs.map((item) => item.toLowerCase())).size, 100, `${where}: unique blog titles`);

      const videos = videoIdeasFor(day);
      assert.equal(videos.length, 100, `${where}: 100 video ideas`);
      assert.equal(new Set(videos.map((item) => item.toLowerCase())).size, 100, `${where}: unique video ideas`);

      const keywords = keywordsFor(day);
      assert.ok(keywords.main.length > 0, `${where}: main keyword`);
      assert.ok(
        keywords.supporting.length >= 8 && keywords.supporting.length <= 12,
        `${where}: 8–12 supporting keywords`
      );
      assert.ok(
        keywords.longTail.length >= 4 && keywords.longTail.length <= 6,
        `${where}: 4–6 long-tail questions`
      );
    }
  });
}
