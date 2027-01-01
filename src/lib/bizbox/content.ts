/**
 * The default contents of each daily Business in a Box.
 * Every box uses the same 17-step standard structure. All text is generated
 * from the calendar row and stays fully editable by an admin (see db.ts and
 * the admin editor). Members read the merged text.
 */
import type { BizBoxBase } from "./calendar";

export type BizBoxContent = {
  overview: string;
  videoGuide: string;
  playbook: string;
  steps: string;
  articles: string;
  scripts: string;
};

export const CONTENT_KEYS = [
  "overview",
  "videoGuide",
  "playbook",
  "steps",
  "articles",
  "scripts",
] as const;
export type ContentKey = (typeof CONTENT_KEYS)[number];

export const BASIC_KEYS = ["title", "whoPays", "pricing", "tool", "videoUrl"] as const;
export type BasicKey = (typeof BASIC_KEYS)[number];

export const EDITABLE_KEYS = [...BASIC_KEYS, ...CONTENT_KEYS] as const;
export type EditableKey = (typeof EDITABLE_KEYS)[number];

export type BizBoxEditable = Record<EditableKey, string>;

export const CONTENT_LABELS: Record<ContentKey, string> = {
  overview: "Overview (how to use this box)",
  videoGuide: "Training video lesson plan",
  playbook: "Step-by-step guide (Steps 1–13)",
  steps: "30-day launch plan (Step 14)",
  articles: "PLR kit and 90-day growth (Steps 15–16)",
  scripts: "AI prompts, scripts and swipes (Step 17)",
};

/** Fixed product ladder used by every box. */
export const LADDER = [
  { price: "$7", name: "Starter Kit" },
  { price: "$27", name: "Core ebook + workbook" },
  { price: "$47", name: "Pro Pack" },
  { price: "$97", name: "Flagship bundle" },
  { price: "$197", name: "Done-with-you coaching" },
  { price: "$19/mo", name: "Momentum Club" },
  { price: "$297+", name: "Resell / license rights" },
] as const;

const BLOG_ANGLES = [
  "Step-by-Step Starter Guide",
  "Cost Breakdown: What It Really Costs",
  "First Week Action Plan",
  "Common Mistakes & Fixes",
  "Pricing Guide for Beginners",
  "How to Find First Customers",
  "Tools You Need (Free Tier)",
];

const FALLBACK_SUBTOPICS = [
  "Getting started",
  "Pricing and packages",
  "Finding first clients",
  "Delivery and client results",
  "Marketing content",
  "Tools and setup",
  "Costs and budget",
  "Mistakes to avoid",
  "Reviews and referrals",
  "Scaling and monthly income",
];

const PROPER_START = /^(AI|DIY|Airbnb|Amazon|Android|Chromebook|Etsy|Facebook|Instagram|iPhone|Mac|Pinterest|Reiki|Windows|YouTube)\b/;

function clean(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function lowerFirst(text: string): string {
  if (PROPER_START.test(text)) return text;
  return text.charAt(0).toLowerCase() + text.slice(1);
}

function capFirst(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const PROPER_WORDS = new Set([
  "ai", "diy", "airbnb", "amazon", "android", "chromebook", "etsy", "facebook", "instagram",
  "iphone", "ipad", "ios", "linux", "mac", "pinterest", "reiki", "windows", "youtube",
  "tiktok", "canva", "excel", "google", "notion", "shopify", "zoom", "chatgpt",
]);

/** Lowercase a phrase, but keep acronyms and common brand names as written. */
function lowerPhrase(text: string): string {
  return text
    .split(/(\s+)/)
    .map((token) => {
      if (!/[A-Za-z]/.test(token)) return token;
      const bare = token.replace(/[^A-Za-z]/g, "");
      if (bare.length > 1 && bare === bare.toUpperCase()) return token;
      if (PROPER_WORDS.has(bare.toLowerCase())) return token;
      return token.toLowerCase();
    })
    .join("");
}

function stripSuffix(title: string): string {
  const short = title.replace(/\s+—\s+Start-and-Run Business\s*$/i, "").trim();
  return short || title;
}

function unique(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const value = clean(item);
    const key = value.toLowerCase();
    if (!value || seen.has(key)) continue;
    seen.add(key);
    out.push(value);
  }
  return out;
}

function numbered(items: string[]): string {
  return items.map((item, index) => `${index + 1}. ${item}`).join("\n");
}

function bullets(items: string[]): string {
  return items.map((item) => `- ${item}`).join("\n");
}

function codeBlock(text: string): string {
  return ["```", text, "```"].join("\n");
}

function splitItems(value: string, pattern: RegExp): string[] {
  return value
    .split(pattern)
    .map((item) => clean(item).replace(/^[•\-–]\s*/, "").replace(/[.;]+$/, ""))
    .filter(Boolean);
}

function topicsFor(d: BizBoxBase): string[] {
  const out: string[] = [];
  const add = (raw: string) => {
    const value = capFirst(clean(raw));
    if (!value || value.length > 48) return;
    if (out.some((item) => item.toLowerCase() === value.toLowerCase())) return;
    out.push(value);
  };
  splitItems(clean(d.tool), /\s*\+\s*/).forEach(add);
  splitItems(clean(d.kit), /\s*[·,]\s*/).forEach(add);
  for (const fallback of FALLBACK_SUBTOPICS) {
    if (out.length >= 10) break;
    add(fallback);
  }
  return out.slice(0, 10);
}

type Ctx = {
  title: string;
  niche: string;
  T: string;
  t: string;
  who: string;
  whoLower: string;
  whoTitle: string;
  tool: string;
  pricing: string;
  kit: string;
  category: string;
  theme: string;
  reuse: string;
  video: string;
  workbook: string;
  retail: string;
  mainKw: string;
  supporting: string[];
  longTail: string[];
  subtopics: string[];
  toolKind: string;
};

function toolKindFor(tool: string): string {
  const lower = tool.toLowerCase();
  if (/quiz|picker/.test(lower)) return "quiz";
  if (/calculator|estimator|cost/.test(lower)) return "calculator";
  if (/generator/.test(lower)) return "generator";
  if (/tracker|log/.test(lower)) return "tracker";
  if (/checklist/.test(lower)) return "checklist";
  if (/builder/.test(lower)) return "builder";
  if (/planner|calendar|schedule/.test(lower)) return "planner";
  return "planner";
}

function buildContext(d: BizBoxBase): Ctx {
  const title = clean(d.title);
  const niche = stripSuffix(title);
  const who = lowerFirst(clean(d.whoPays));
  const whoLower = who;
  const tool = clean(d.tool);
  const pricing = clean(d.pricing);
  const kit = clean(d.kit);
  const category = clean(d.category ?? d.theme);
  const theme = clean(d.theme);
  const t = lowerPhrase(niche).replace(/\s+/g, " ");
  const mainKw = t;
  const hasBeginner = /beginner/i.test(mainKw);
  const forWho =
    whoLower.includes(mainKw) || hasBeginner || whoLower.length > 60
      ? `${mainKw} mistakes`
      : `${mainKw} for ${whoLower}`;

  const supporting = unique([
    hasBeginner ? `${mainKw} tips` : `${mainKw} for beginners`,
    `best ${mainKw}`,
    `${mainKw} step by step`,
    `${mainKw} ideas 2027`,
    `${mainKw} pricing`,
    `${mainKw} checklist`,
    `${mainKw} without social media`,
    `${mainKw} tools`,
    `how to get clients for ${mainKw}`,
    `${mainKw} startup cost`,
    forWho,
    `${mainKw} mistakes`,
    hasBeginner ? `how to start ${mainKw}` : `${mainKw} for beginners`,
    `how to start ${mainKw}`,
  ]).slice(0, 12);

  const longTail = unique([
    hasBeginner ? `what is the best ${mainKw}` : `what is the best ${mainKw} for a beginner`,
    `how much does it cost to start ${mainKw}`,
    `how do I get my first client for ${mainKw}`,
    `is ${mainKw} worth it in 2027`,
    `what do I need to start ${mainKw}`,
    `how to start ${mainKw} with no money`,
  ]);

  const whoTitle =
    whoLower.includes(mainKw) || mainKw.includes(whoLower) || (hasBeginner && /^beginners?\b/i.test(whoLower))
      ? "Newcomers"
      : who;

  return {
    title,
    niche,
    T: niche,
    t,
    who,
    whoLower,
    whoTitle,
    tool,
    pricing,
    kit,
    category,
    theme,
    reuse: clean(d.reuse),
    video: clean(d.video),
    workbook: clean(d.workbook ?? ""),
    retail: clean(d.retail ?? ""),
    mainKw,
    supporting,
    longTail,
    subtopics: topicsFor(d),
    toolKind: toolKindFor(tool),
  };
}

function makeBlogTitles(ctx: Ctx): string[] {
  const { T, t, whoTitle, tool } = ctx;
  const pillars = [
    `Best ${T} Ideas in 2027: Options Ranked by Startup Cost`,
    `${T} With No Startup Money (Really $0)`,
    `How to Pick Your First ${t} Offer: The 10-Minute Quiz`,
    `I Tried 5 ${t} Offers — What Actually Paid First`,
    `Weekend ${T} Ideas for People With a Full-Time Job`,
    `Evening ${T} Ideas You Can Start After Work Tonight`,
    `${T} for Introverts Who Hate Showing Their Face`,
    `${T} Without Social Media (Groups, Local, Referrals)`,
    `${T} Using Skills You Already Have at Work`,
    `${T} for ${whoTitle}: What to Charge and What to Include`,
    `$100 First Sale: A 7-Day ${T} Starter Plan`,
    `From First Sale to First $1,000/mo: ${T} Roadmap`,
    `${T} Mistakes Beginners Make (and $50 Fixes)`,
    `How Much Time Does ${T} Really Take? Honest Hours`,
    `${T} vs. a Part-Time Job: Pay, Taxes & Flexibility Compared`,
    `Beginner ${T} Checklist: Legal, Tax & Payment Setup`,
    `${T} Pricing for Beginners: What to Charge First`,
    `How to Get Your First ${T} Client This Week (Scripts)`,
    `${T} Tools: 12 Free Tools Beginners Actually Need`,
    `Local ${T}: Step-by-Step First-Week Guide`,
    `Digital ${T}: Sell Without Inventory or Ads`,
    `How to Use ${tool} to Plan Your First Client`,
    `${T} Starter Offer: What to Sell for $19–$49`,
    `${T} Core Offer: What to Sell for $99–$299`,
    `${T} Monthly Plan: Build Steady Recurring Income`,
    `${T} for ${whoTitle} — A Plain-English Starter Guide`,
    `${T}: 30-Day Launch Calendar (Day by Day)`,
    `${T} on a $150 Budget: What to Buy and Skip`,
    `${T} Swipe File: 10 Messages That Book Calls`,
    `Is ${T} Worth It in 2027? Honest Costs, Hours and Pay`,
  ];
  const templated = ctx.subtopics.flatMap((topic) =>
    BLOG_ANGLES.map((angle) => `${topic}: ${angle}`)
  );
  const all = unique([...pillars, ...templated]);
  for (const angle of BLOG_ANGLES) {
    if (all.length >= 100) break;
    all.push(`${T} Guide: ${angle}`);
  }
  return all.slice(0, 100);
}

function makeVideoIdeas(ctx: Ctx): string[] {
  const { T, whoTitle, tool } = ctx;
  const pillars = [
    `Pick Your ${T} Offer in 10 Minutes (Quiz Walkthrough)`,
    `I Started With $0: My First ${T} Sale, Day by Day`,
    `5 ${T} Mistakes I Would NOT Make in 2027 (and Why)`,
    `Weekend ${T}: $200–$500/mo in 8 Hours a Week?`,
    `Evening ${T} After a 9-to-5 (Real Schedules)`,
    `${T} for Introverts: No Face, No Calls, Real Pay`,
    `${T} Without Social Media: Groups & Local Clients`,
    `Turn Your Day-Job Skills Into a ${T} (Real Examples)`,
    `${T} Pricing: Charge This on Day One (Calculator)`,
    `First Client Script: The DM That Books Calls`,
    `${T} Taxes for Beginners (Plain English Basics)`,
    `${T} for ${whoTitle}`,
    `How to Use ${tool} (Full Demo)`,
    `Your First ${T} Week: What to Do Every Day`,
    `How to Get Your First 3 ${T} Clients Without Ads`,
    `${T} on a Small Budget: What to Buy First`,
    `From Hobby to Paid ${T}: The 30-Day Path`,
    `${T} Offer Breakdown: Starter, Core and Monthly`,
    `What to Say When the Price Is Too High`,
    `Review and Referral Ask: The Exact Script`,
    `${T} Delivery Walkthrough: Intake to Handover`,
    `${T} for ${whoTitle}: Live Q&A`,
    `Build a ${T} Landing Page in 30 Minutes`,
    `${T} Content Plan: 2 Blogs + 1 Video a Week`,
    `The $7, $27, $47 Ladder for ${T} (Explained)`,
    `${T} Product Ideas: 20 Titles You Can Sell`,
    `How to Make Your First ${T} Sale Today`,
    `Behind the Scenes: A Real ${T} Client Project`,
    `Raise Your ${T} Price After 5 Clients (Here Is How)`,
    `90-Day ${T} Roadmap: Content, Clients and Monthly Income`,
  ];
  const templated = ctx.subtopics.flatMap((topic) =>
    BLOG_ANGLES.map((angle) => `${topic} — ${T} Beginner Tutorial: ${angle}`)
  );
  const all = unique([...pillars, ...templated]);
  for (const angle of BLOG_ANGLES) {
    if (all.length >= 100) break;
    all.push(`${T} Beginner Tutorial: ${angle}`);
  }
  return all.slice(0, 100);
}

/** The 100 blog titles for one box (30 pillar + 70 sub-topic × angle). */
export function blogTitlesFor(d: BizBoxBase): string[] {
  return makeBlogTitles(buildContext(d));
}

/** The 100 video ideas for one box (30 hero + 70 sub-topic × angle). */
export function videoIdeasFor(d: BizBoxBase): string[] {
  return makeVideoIdeas(buildContext(d));
}

/** The keyword cluster for one box. */
export function keywordsFor(d: BizBoxBase): {
  main: string;
  supporting: string[];
  longTail: string[];
} {
  const ctx = buildContext(d);
  return { main: ctx.mainKw, supporting: ctx.supporting, longTail: ctx.longTail };
}

/** The default, editable text for one calendar day. */
export function defaultContent(d: BizBoxBase): BizBoxContent {
  const ctx = buildContext(d);
  const {
    title,
    T,
    t,
    who,
    whoLower,
    tool,
    pricing,
    kit,
    category,
    theme,
    video,
    workbook,
    retail,
    mainKw,
    supporting,
    longTail,
    subtopics,
    toolKind,
  } = ctx;
  const blogTitles = makeBlogTitles(ctx);
  const videoIdeas = makeVideoIdeas(ctx);
  const toolLink = boxToolLink(d);

  const overview = `**${title}** is a complete Business in a Box for ${who}. They pay like this: ${pricing}.

This box is a step-by-step guide. Every box uses the same 17-step structure, so you can follow it fast:

${numbered([
    "The concept",
    "Target audience",
    "The problem and the desire",
    "Keywords",
    "100 blog titles",
    "100 video ideas",
    "Free giveaway",
    "App / tool idea",
    "Product ladder and 20 product title ideas",
    "Core offer (Starter, Core, Monthly)",
    "Startup plan",
    "First 10 clients",
    "Delivery system",
    "30-day launch plan",
    "PLR kit contents",
    "90-day growth",
    "AI prompts, scripts and swipes",
  ])}

**How to use this box:**

1. Read Steps 1–3 and write your one-line promise for ${who}.
2. Use the keywords in Step 4 and the content banks in Steps 5–6 for every blog and video.
3. Build the free giveaway (Step 7), the tool (Step 8) and the product ladder (Step 9).
4. Sell the core offer in Step 10. Find your first 10 clients with Step 12.
5. Launch with the 30-day plan (Step 14). Grow with Steps 15–16.
6. Copy the AI prompts in Step 17 to draft each asset. Edit every draft in your own voice.

This box works as private label rights (PLR) material. Put your name on it, change the price and the look, and use it for your own business or products. It fits ${theme} best.`;

  const videoGuide = `## ${video}

**Goal:** teach one person how to start ${t} in 15 minutes.
**Length:** 15 minutes. The short version fits in 8 minutes.
**Format:** share your screen with your face in a corner, or record slides with a voice-over.

### Module map (6 modules)

1. **Pick and price (0:00–2:30).** Show the Starter, Core and Monthly offers.
2. **Tool demo (2:30–5:30).** Build one real plan in ${tool}.
3. **Offer and page (5:30–8:00).** Show the one-line promise and the one-page site.
4. **First 3 clients (8:00–11:00).** Walk through the DM script and 3 places to post.
5. **Delivery and reviews (11:00–13:00).** Show the intake form, the plan and the review ask.
6. **Productize and grow (13:00–15:00).** Show how to turn the service into a $7 and $27 product.

### Lesson outline

- **0:00–1:30 — The promise.** Say who this is for (${who}) and what they will have at the end: one clear offer and the first steps to a paying customer.
- **1:30–4:00 — The buyer.** Show the problem your buyer has now and why they pay to fix it.
- **4:00–7:00 — The offer and the price.** Read the pricing line: ${pricing}. Show the Starter, Core and Monthly options on one slide.
- **7:00–10:30 — Tool walkthrough.** Open ${tool} and build one real example on screen.
- **10:30–13:00 — The first client.** Walk through the outreach script and the follow-up. Show where to find the first 10 buyers.
- **13:00–15:00 — Homework.** Tell the viewer to send 10 messages today, post one offer, and book 15 minutes tomorrow to review the replies.

### Recording checklist

1. Open ${tool} in a second tab with a real example.
2. Have the pricing line ready: ${pricing}.
3. Keep slides to one line each. Keep the whole lesson under 15 minutes.
4. End with ONE call to action: the free giveaway (Step 7) and Product #1 ($7).
5. Record it, then upload the file on this page (admin) or paste a YouTube, Vimeo or MP4 link.

### Do the task

- Watch or record the lesson once.
- Pick your own business name.
- Write your own price in the same shape: ${pricing}.
- Post the video and the free giveaway on the same day.`;

  const playbook = `## How to use this guide

Follow Steps 1–13 in order. Step 14 is the 30-day launch plan below. Steps 15–16 are the PLR kit and 90-day growth. Step 17 holds the AI prompts, scripts and swipes. Every step tells you what to do, what to write and what to sell.

## Step 1 — The concept (one line)

**Business name:** ${title}
**One-line promise:** "I help ${who} get their first paying customer in 30 days with a simple plan for ${t}, without ads or a big budget."

Fill your own version: "I help [specific person] get [specific result] in [timeframe] without [biggest fear or obstacle]."

- **Buyer:** ${who}
- **First revenue line:** ${pricing}
- **Custom tool:** ${tool}
- **Kit:** ${kit}

## Step 2 — Target audience

- **Primary buyer:** ${who}.
- **Situation:** They want a clear result from ${t} but do not want to waste time or money on the wrong path.
- **Income goal:** Pay one bill first, then add $300–$1,000/mo of steady income.
- **Time per week:** 5–10 hours to start. Evenings and weekends are enough.
- **Startup budget:** Under $150. Start with free tools and no stock.
- **Where they gather:** Facebook groups, Reddit, YouTube, TikTok, local community boards, workplace chats and ${category} groups.
- **What they already pay for:** Courses they did not finish, planners, templates, memberships and tools.
- **Secondary segments:** Pick 3 people who fit the main buyer. Ask what they would pay for a simple ${t} starter. Write their words down.

## Step 3 — The problem and the desire

**Top 4 pains (in their words):**

- "I do not know where to start with ${t}."
- "I have tried free advice, but it does not tell me what to do first."
- "I have no time to build something big. I need a plan for evenings and weekends."
- "I do not want to spend money before I know it works."

**Top desires:**

- A clear pick that fits their skills, time and budget.
- Their first paying customer or first sale in 30 days.
- A step-by-step plan, not theory.
- A price they can say out loud without feeling unsure.

**What they have tried and why it failed:** Free videos, saved posts, courses they did not finish, and advice built for someone with more time or money. It failed because there was no order, no tool and no first step.

**What "worth it" looks like in 7–30 days:** The buyer gets one clear offer, a one-page plan, a working ${tool}, and a message that books the first call or sale.

**Ask 3 real buyers:** Record their exact words in a note. Use the same words on your page.

## Step 4 — Keywords

Use one keyword cluster for every blog, video and tool title. No orphan content.

**Main keyword:** ${mainKw}

**Supporting keywords (8–12):**

${bullets(supporting)}

**Long-tail questions (4–6):**

${bullets(longTail)}

**Rule:** Every title below uses a keyword from this list. If a title has no keyword, change it or drop it.

## Step 5 — Content bank: 100 blog titles

30 pillar titles plus 70 templated titles (10 sub-topics × 7 angles). Publish 2 blogs a week.

**Sub-topics (10):** ${subtopics.join(" · ")}
**Angles (7):** ${BLOG_ANGLES.join(" · ")}

### Pillar titles (30)

${numbered(blogTitles.slice(0, 30))}

### Sub-topic titles (70)

${numbered(blogTitles.slice(30))}

## Step 6 — Content bank: 100 video ideas

30 hero videos plus 70 templated videos (10 sub-topics × 7 angles). End every video with ONE call to action: the free giveaway (Step 7) then Product #1 ($7).

### Hero video ideas (30)

${numbered(videoIdeas.slice(0, 30))}

### Sub-topic video ideas (70)

${numbered(videoIdeas.slice(30))}

## Step 7 — Free giveaway (lead magnet)

- **Name:** ${T} Quick-Start Kit
- **Format:** 8-page PDF plus a one-page checklist.
- **Pages:** 8
- **Promise:** Find your ${t} pick in 10 minutes and start your 7-day sprint.
- **Inside:** The 10-minute picker quiz · 10 offers ranked by startup cost and time · a 7-day starter sprint · the first-client DM script.
- **Deliver by:** Email. Send the PDF at once, then one follow-up after 2 days.
- **Upsell path:** The last page sells Product #1: ${T} First Sale Starter Kit ($7).
- **Opt-in headline:** "Find your ${t} pick in 10 minutes — free picker + 7-day plan."
- **Opt-in fields:** First name and email. One button: "Send my free kit".

## Step 8 — App / tool idea (TryTools)

- **Tool name:** ${tool}
${toolLink ? `- **Open the tool:** [${toolLink.name}](${toolLink.href})${toolLink.href.includes("example=") ? " (loads the first example: side hustles for beginners)" : ""}\n` : ""}- **Type:** ${toolKind}
- **Inputs:** The buyer's goal, time per week, budget, skill level and deadline.
- **Outputs:** A ranked plan, a startup cost estimate, a 7-day checklist and the first-client message.
- **Share and print:** A share link and a print-friendly page. The buyer can send the plan to a friend or client.
- **Reuse from TryTools:** ${ctx.reuse}
- **How the tool makes money:** The free tier shows the top result. The full plan, ranking and templates unlock with Product #1 ($7).
- **Why it is the daily differentiator:** Each box has one tool. Members open it every day and get a new plan they can use at once.

## Step 9 — Product ladder ($7 → max)

Fixed ladder prices for every box. Change the names and contents, keep the steps.

- **$7 — Tripwire: ${T} First Sale Starter Kit.** Picker PDF + 7-day sprint + DM scripts. For the curious beginner. Margin: about 95% (digital).
- **$27 — Core: Launch & Run: ${T} (PLR ebook + workbook).** 50-page ebook, workbook and templates. For the buyer who is ready to start. Margin: about 95%.
- **$47 — Pro: ${T} Pro Pack: Pricing, Clients & Tax Basics.** Calculators, proposal and invoice pack, client scripts and a tax checklist. For the buyer with first clients. Margin: about 95%.
- **$97 — Flagship: ${T} Business in a Box Bundle.** This box plus related boxes and all tools. For the serial starter. Margin: about 95%.
- **$197 — Done-with-you: ${T} Launch Coaching (1:1, 4 calls).** Pick, price and first-client plan with a coach. For the buyer who wants hand-holding. Margin: high (time-for-money).
- **$19/mo — Membership: ${T} Momentum Club.** New playbook each month, accountability, Q&A and tool updates. For the ongoing earner. Margin: recurring.
- **$297+ — Resell / license rights:** PLR resale rights and your-brand rights, plus an affiliate option. For resellers and coaches. Margin: high.

### Product title ideas (20)

${bullets([
    `The ${T} Starter Kit`,
    `${T} in 7 Days`,
    `${T} Quick-Start Playbook`,
    `${T} Client Magnet Kit`,
    `${T} Pricing Playbook`,
    `${T} First Client Scripts`,
    `${T} 30-Day Launch Calendar`,
    `${T} Done-for-You Templates`,
    `${T} Workbook`,
    `${T} Checklist Pack`,
    `${T} Starter Quiz`,
    `The Simple ${T} Method`,
    `${T} From Zero to First Sale`,
    `${T} Beyond $1,000/mo`,
    `${T} Marketing Swipe File`,
    `${T} Tax and Admin Starter`,
    `${T} Monthly Club`,
    `${T} Accelerator`,
    `${T} Tool Kit`,
    `The Complete ${T} System`,
  ])}

## Step 10 — Core offer (the service they sell)

Three lines. Sell these to the buyer. Use the first revenue line from this box as your price guide: ${pricing}.

- **Starter — $49.** For ${who} who want a clear first step. They get the picker, a one-page plan for ${t} and one starter template. Done in 48 hours.
- **Core — $197.** For ${who} who want to launch now. They get the full plan, ${tool} set up, first-client scripts, two calls over 14 days and a review of their first messages.
- **Monthly — $19/mo.** For buyers who want to keep going. They get one check-in a month, a fresh content plan, tool updates and a members' Q&A.

**Promise for all three:** a clear ${t} offer and the first step to a paying customer.

## Step 11 — Startup plan

**Lean starter costs (under $150):**

- One-page site or free page builder: $0–$20.
- Email address with your business name: $0–$6/mo.
- Booking link or form: $0.
- ${tool}: use TryTools. $0.
- Printed flyer or test ad: $20–$50, only after the first buyer pays.

**Free tools:** TryTools ${tool}, a simple spreadsheet, a free form, a free email account and a free design tool.

**Test budget rule:** No spend until the first buyer pays. Then use $20–$50 to test one channel: flyers, a small ad or a partner offer. Track the cost per lead. Stop if it is above the price of your starter.

## Step 12 — First 10 clients (14-day sprint)

1. **List 30 names.** Friends, past co-workers, neighbors and people in groups you belong to. Do not pitch. Ask one question: "Do you know anyone who needs ${t}?"
2. **Pick 3 gathering places.** ${category} groups, local community boards and online groups for ${whoLower}. Post one offer in each.
3. **Send 10 DMs a day.** Use the DM script in Step 17. Short, friendly, one question. Track every reply.
4. **Contact 5 partners.** Who already serves ${whoLower}? A shop, coach, teacher or local business. Offer a simple referral fee.
5. **Give a free first step.** A 15-minute call or a one-page plan. End with one clear offer.
6. **Ask for a review and a name.** Ask the same day you deliver a result. Send the review link.
7. **Follow up.** Message again after 2–3 days. Most buyers say yes after the second or third message.

**Daily scorecard:** messages sent, replies, calls booked, offers sent, clients won.

## Step 13 — Delivery system

1. **Intake (5 questions):** What is the goal? What is the deadline? What have you tried? What is the budget? What does success look like?
2. **Plan:** Open ${tool} and build a one-page plan for this client.
3. **Deliver:** Do the work in the order on the plan. Keep notes in one folder.
4. **Halfway update:** Send a short message: what is done, what is next and the date.
5. **Handover:** Give the result in one place. Tell the client the next step.
6. **Day-3 follow-up:** Check that it works. Ask one question.
7. **Day-30 follow-up:** Ask for a review, a referral and a yes or no on the monthly plan.`;

  const steps = `## Step 14 — 30-day launch plan

One task a day. Tick each day off. Use the prompts in Step 17 when you need a draft.

### Week 1 — Build the foundation (Days 1–7)

- **Day 1:** Choose your business name and write your one-line promise for ${who}.
- **Day 2:** Pick your buyer: ${who}. Write down where they spend time and money.
- **Day 3:** Write your three offers: Starter, Core and Monthly (Step 10).
- **Day 4:** Set your price: ${pricing}. Write down what is included and what is not.
- **Day 5:** Build one simple page with the offer, your name and a way to contact you.
- **Day 6:** Set up ${tool} with a first example.
- **Day 7:** Review the week. List 30 people you know and 5 places where your buyer gathers.

### Week 2 — Share the offer and find buyers (Days 8–14)

- **Day 8:** Post your offer in 3 places where ${whoLower} gather.
- **Day 9:** Send 10 personal messages with the DM script. Track every reply.
- **Day 10:** Send 10 more messages and post one useful tip from the blog titles.
- **Day 11:** Contact 5 partners who already serve ${whoLower}. Offer a share or referral fee.
- **Day 12:** Follow up with everyone who read your message and did not reply.
- **Day 13:** Offer a small free first step to 5 people: a 15-minute call or a one-page plan.
- **Day 14:** Review your numbers: messages sent, replies, calls booked. Do more of what worked.

### Week 3 — Deliver and collect proof (Days 15–21)

- **Day 15:** Send your first proposal: problem, plan, price and date.
- **Day 16:** Collect a 50% deposit and schedule the work.
- **Day 17:** Deliver the first client's plan using ${tool}.
- **Day 18:** Send a short update at the halfway point.
- **Day 19:** Hand over the result and tell the client what to do next.
- **Day 20:** Ask the client for a short review and one name.
- **Day 21:** Add the review to your page and your posts. Keep sending 10 messages a day.

### Week 4 — Raise the price and repeat (Days 22–30)

- **Day 22:** Raise your core price a little for new clients.
- **Day 23:** Build the monthly option: a check-in, a refresh or a monthly plan.
- **Day 24:** Create one template from the ${kit} pack that you will reuse for every client.
- **Day 25:** Post a before-and-after story from your first client.
- **Day 26:** Message past leads again with one clear offer and a deadline.
- **Day 27:** Ask every happy client for a referral.
- **Day 28:** Review your week and cut the one task that brought no buyers.
- **Day 29:** Write your simple process on one page so you can repeat it or hand it off.
- **Day 30:** Set your next-month goal: more clients at the higher price, or more monthly clients.`;

  const articles = `## Step 15 — PLR kit contents

**PLR means private label rights:** you can rename, rebrand and resell this material as your own.

**Ebook outline (10 chapters):**

1. Who pays for ${t} — and why they buy
2. The offer: Starter, Core and Monthly
3. Pricing: what to charge first
4. Startup on a tight budget
5. First 10 clients
6. Delivery and handover
7. Marketing every week
8. Systems and admin
9. Mistakes to avoid
10. Scale: monthly income and repeat clients

**Video lesson plan:** A 15-minute script plus the 6-module map in the training video section above.

**Workbook pages (8):** Scorecard · Startup budget · Pricing sheet · Ideal client · 7-day sprint · Client tracker · Ops checklist · Referral scripts.${workbook ? ` Source workbook: ${workbook}.` : ""}

**Templates and swipes:** ${kit}. Plus the AI prompts in Step 17.

**Articles (4):** Written below. You can publish them on your blog, in email or as social posts.

### Article 1: Who buys ${title}, and why

The buyer is simple to name: ${who}. They do not want more information. They want the result, a clear plan and someone to help them get it done.

Ask three questions to sharpen your buyer:

- What is the one problem they talk about most?
- What have they already tried, and why did it not stick?
- What would make them say "this was worth it" one week later?

Answer those questions in your own words. Then use those words in your posts, your messages and your page. When ${whoLower} read their own words back, they trust you.

### Article 2: How to price ${title} without guessing

Price comes from the result and the effort, not from what you feel brave enough to ask.

- Look at the first revenue line for this business: ${pricing}.
- Charge a deposit before you start. 50% is normal.
- Offer a small starter price and a full core price. Let the buyer choose.
- Raise your price after the first 5 happy clients. Add a little each time.

Do not cut your price to win a client. Add less to the offer instead: fewer calls, fewer extras, same clear result. A low price with a clear promise beats a low price with a weak one.

### Article 3: The first 10 clients for ${title}

Your first 10 clients will not come from ads. They will come from people.

1. Start with 30 people you know. Ask for a name, not a sale.
2. Post one clear offer in 3 places where ${whoLower} gather.
3. Send 10 short personal messages a day. Use the DM script in Step 17.
4. Partner with 5 businesses or people who already serve your buyer.
5. Ask every happy client for a review and one name.

Do this for 14 days without stopping. Keep one list of every message, reply and call. Your list is the real asset you are building.

### Article 4: 7 mistakes to avoid when you start ${title}

- **Waiting for a perfect page.** Post the offer first. Fix the page later.
- **Talking about features.** Lead with the result for ${whoLower}.
- **Lowering your price.** Add a smaller offer instead.
- **Talking to everyone.** Pick one buyer and speak only to them.
- **No deposit.** Take 50% before you start the work.
- **No follow-up.** Most buyers say yes after the second or third message.
- **No proof.** Ask for a review the same day you deliver a result.

**FAQ:**

- **Do I need a website?** No. One simple page or a social profile is enough to start.
- **How long until the first client?** Most people get a reply in the first week and a paid client in 2–4 weeks if they send messages every day.
- **What if the buyer says the price is too high?** Offer the smaller starter option, not a lower price for the full service.
- **Can I change this content?** Yes. It is PLR-style. Change the name, the look and the prices, then sell it as your own.
- **What do I need from TryTools?** ${tool} and the other tools listed under "Tool stack" on this page.

**What to rebrand and resell:**

- **Rename it.** Change the title, the business name and the cover.
- **Change the look.** Use your colors, fonts and photos.
- **Set your price.** Suggested PLR retail: ${retail || "$7 starter, $27 ebook, $47 Pro Pack, $97 bundle, $197 coaching and $19/mo club"}.${category ? ` Source category: ${category}.` : ""}
- **Sell it your way.** Sell it as a PDF, a course, a coaching program or a membership.
- **Keep the structure.** Steps 1–17 are the value. Change the words, keep the path.

## Step 16 — 90-day growth

- **Content cadence:** 2 blog posts and 1 video a week. Publish on Monday, Wednesday and Friday.
- **SEO clusters:** Weeks 1–2 use the 30 pillar titles in Step 5. Weeks 3–4 use the sub-topic titles. Link every post to the free giveaway in Step 7.
- **Video plan:** Use the 30 hero video ideas in Step 6. End every video with one call to action: free kit → Product #1 ($7).
- **Weekly outreach:** 50 personal messages and 5 partner check-ins a week.
- **Email:** One useful email a week. Share a tip, a story and one link to the starter kit.
- **Partners and affiliates:** Find 5 businesses that serve ${whoLower}. Offer 20–30% of the first sale or a flat referral fee.
- **Price-raise triggers:** Raise the core price after 5 happy clients, after 5 reviews, or when 3 buyers in a row say yes without asking for a discount.
- **Metrics dashboard:** Track leads, replies, calls, offers, sales, revenue, cost per lead, monthly return rate and reviews. Review it every Friday.
- **Day 90 goal:** 10 paying clients, 5 reviews, one monthly offer with 5 members and a repeatable delivery system.`;

  const scripts = `## Step 17 — AI prompts

Copy a prompt into your AI writer. Replace [your name] and [your city], then edit the result in your own voice.

### Prompt 1 — Buyer research

${codeBlock(`You are a market researcher. My buyer is ${who}. List 10 pains in their own words, 5 desires, what they have tried and why it failed, where they gather online and offline, and what they already pay for. Keep it in plain English. No jargon.`)}

### Prompt 2 — Offer builder

${codeBlock(`You are an offer strategist. Build a 3-level offer for ${title} for ${who}. Starter $49: a clear first step in 48 hours. Core $197: the full result in 14 days. Monthly $19/mo: ongoing help. For each level give the name, what is inside, the result and the timeline.`)}
### Prompt 3 — 100 blog titles

${codeBlock(`You are an SEO editor. Write 100 blog titles for ${title}. Main keyword: ${mainKw}. Use these supporting keywords: ${supporting.join(", ")}. Write 30 pillar titles and 70 sub-topic titles (10 sub-topics × 7 angles: starter guide, cost breakdown, first week plan, mistakes, pricing, first customers, tools).`)}
### Prompt 4 — 100 video ideas

${codeBlock(`You are a YouTube editor. Write 100 video ideas for ${title} for ${who}. Write 30 hero tutorial ideas and 70 sub-topic ideas (10 sub-topics × 7 angles: starter guide, cost breakdown, first week plan, mistakes, pricing, first customers, tools). Every video ends with one call to action: the free giveaway, then the $7 starter kit.`)}
### Prompt 5 — Blog post outline

${codeBlock(`Write a 1,500-word blog post titled "[pick a title from Step 5]". Main keyword: ${mainKw}. Buyer: ${who}. Use short sentences. Give 3 clear steps, one example and one checklist. End with a call to action to the free ${T} Quick-Start Kit.`)}
### Prompt 6 — Video script

${codeBlock(`Write a 5-minute video script titled "[pick an idea from Step 6]". Buyer: ${who}. Hook in the first 10 seconds. Teach 3 steps for ${t}. End with one call to action: download the free ${T} Quick-Start Kit.`)}
### Prompt 7 — Lead magnet

${codeBlock(`Create an 8-page PDF outline called "${T} Quick-Start Kit" for ${who}. Pages: 1 picker quiz, 2–3 10 offers ranked by cost and time, 4 a 7-day starter sprint, 5 the first-client DM script, 6 checklist, 7 common mistakes, 8 an offer for the $7 ${T} First Sale Starter Kit.`)}
### Prompt 8 — Sales page

${codeBlock(`Write a sales page for "${T} First Sale Starter Kit" at $7 for ${who}. Use these sections: promise, problem, what is inside, price, 5 questions and answers, and a clear call to action. Plain English. Short sentences.`)}
### Prompt 9 — DM scripts

${codeBlock(`Write 5 short DM scripts to start a friendly conversation with ${who} about ${t}. One question per message. No hype. No long paragraphs. Include one follow-up message for people who do not reply.`)}
### Prompt 10 — Welcome email sequence

${codeBlock(`Write a 5-email welcome sequence for the free ${T} Quick-Start Kit. Email 1 delivers the kit. Emails 2–4 teach one step each with one task. Email 5 sells the $7 ${T} First Sale Starter Kit. Write subject lines for each email.`)}
### Prompt 11 — Quiz questions

${codeBlock(`Write 8 questions for a ${tool} quiz. Each answer maps to a ${t} offer, a startup cost and a 7-day plan for ${who}. At the end, show a ranked top pick and a clear next step.`)}
### Prompt 12 — 30-day content calendar

${codeBlock(`Create a 30-day content calendar for ${title}. Use 2 blog titles from Step 5 and 1 video idea from Step 6 each week, plus 3 social posts a week. Each week ends with a post about the free ${T} Quick-Start Kit.`)}
### Prompt 13 — Product titles

${codeBlock(`Write 20 clear product titles for ${title}. Use these formats: starter kit, 7-day plan, playbook, pricing guide, client scripts, workbook, checklist pack, templates, monthly club, coaching, bundle. Keep each title under 8 words.`)}

## Outreach DM

Hi [Name] — I help ${who} with ${title}. I have a simple starter option: [one-line result] for [price]. Is that something you want to know more about?

## Email to a warm contact

Subject: A simple way to [result]

Hi [Name],

You mentioned [problem] a while ago. I now help ${who} with ${title}. The first step is small: [starter offer] for [price], done in [time].

Want me to send the details? A simple yes is enough.

[Your name]

## Follow-up message (send after 2–3 days)

Hi [Name] — just checking in about ${title}. I have one spot open this week. If it is not a good time, no problem. I can check back next month.

## Offer post for social media

For ${who}: I help you [result] with ${title}.
- What you get: [main result]
- How long it takes: [time]
- Price: [your price]

Send me a message with the word START and I will send the details.

## Partner message

Hi [Name] — you already work with ${who}. I run ${title}. I would like to send my clients your way and share a small thank-you when someone you send becomes a client. Want to try it for 30 days?

## Proposal outline

- **The problem:** [what the client told you]
- **The plan:** [3 steps]
- **What you deliver:** [result, files or service]
- **Price:** [price], 50% deposit
- **Dates:** start [date], finish [date]
- **Say yes:** reply "yes" and I will send the invoice.

## Invoice lines

- ${title} — [package name]: [price]
- Deposit (50%): [amount] · agreed on [date]
- Balance: [amount] · due on delivery

## Testimonial request

Hi [Name] — I am glad the [result] worked for you. Can you send me two lines I can share: what was hard before, and what changed after? I will not change your words.

## 15 social post ideas

1. The one mistake ${whoLower} make with [problem].
2. Before and after: a real result from a client.
3. My simple 3-step process for ${title}.
4. The price question: what is included, and what is not.
5. A 30-second tip your buyer can use today.
6. Why I started ${title}.
7. A question for ${whoLower}: what is the hardest part for you?
8. What ${tool} does for my clients.
9. A short client win, in the client's own words.
10. The starter option and who it is for.
11. One myth about [problem], and the truth.
12. Behind the scenes: how I plan a client project.
13. A call to action: one spot open this week.
14. A review or thank-you message you received.
15. "Send me the word START" — a clear offer post.`;

  return { overview, videoGuide, playbook, steps, articles, scripts };
}

/** All editable text with the generated content filled in. */
export function defaultEditable(base: BizBoxBase): BizBoxEditable {
  return {
    title: base.title,
    whoPays: base.whoPays,
    pricing: base.pricing,
    tool: base.tool,
    videoUrl: "",
    ...defaultContent(base),
  };
}

/** Base row plus admin overrides. An override key that exists (even empty) wins. */
export function mergeEditable(
  base: BizBoxBase,
  overrides: Record<string, unknown> | null | undefined
): BizBoxEditable {
  const merged = defaultEditable(base);
  if (!overrides) return merged;
  for (const key of EDITABLE_KEYS) {
    const value = overrides[key];
    if (typeof value === "string") merged[key] = value;
  }
  return merged;
}

/** Keeps only the editable keys from a request body, as strings. */
export function cleanFields(input: unknown): Partial<BizBoxEditable> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const out: Partial<BizBoxEditable> = {};
  const record = input as Record<string, unknown>;
  for (const key of EDITABLE_KEYS) {
    if (typeof record[key] === "string") out[key] = record[key] as string;
  }
  return out;
}

export type ToolLink = { label: string; href: string };

const HUB_WORDS: { word: RegExp; slug: string; label: string }[] = [
  { word: /\bbusiness\b/i, slug: "business", label: "Business hub" },
  { word: /\bmoney\b/i, slug: "money", label: "Money hub" },
  { word: /\bplanner\b/i, slug: "planner", label: "Planner hub" },
  { word: /\bimages?\b/i, slug: "images", label: "Image hub" },
  { word: /\bwriting\b/i, slug: "writing", label: "Writing hub" },
  { word: /\bvideo\b/i, slug: "video", label: "Video hub" },
  { word: /\bhome\b/i, slug: "home", label: "Home hub" },
  { word: /\bhabits?\b/i, slug: "habits", label: "Habits hub" },
  { word: /\bprint\b/i, slug: "print", label: "Print hub" },
  { word: /\bwedding\b/i, slug: "wedding", label: "Wedding hub" },
  { word: /\bhealth\b/i, slug: "health-body", label: "Health hub" },
  { word: /\bgames?\b/i, slug: "games", label: "Games hub" },
  { word: /\bdeveloper\b/i, slug: "developer", label: "Developer hub" },
  { word: /\beveryday\b/i, slug: "everyday", label: "Everyday hub" },
  { word: /\brituals?\b/i, slug: "rituals", label: "Rituals hub" },
];

const LIVE_TOOLS: { pattern: RegExp; href: string }[] = [
  {
    pattern: /^business picker quiz \+ startup (cost )?calculator$/i,
    href: "/tools/business-picker-quiz",
  },
];

/** The live TryTools page for a box tool, when one has been built. */
export function boxToolLink(
  d: Pick<BizBoxBase, "tool" | "slug">
): { name: string; href: string } | null {
  const name = clean(d.tool);
  const match = LIVE_TOOLS.find((item) => item.pattern.test(name));
  if (!match) return null;
  const example = /^day-1-side-hustles-for-beginners/.test(d.slug) ? "?example=side-hustles" : "";
  return { name, href: `${match.href}${example}` };
}

/** TryTools hub links that match the "Reuse from trytools.cloud" line. */
export function hubLinksFor(reuse: string): ToolLink[] {
  const links: ToolLink[] = [];
  for (const item of HUB_WORDS) {
    if (item.word.test(reuse)) links.push({ label: item.label, href: `/hubs/${item.slug}` });
  }
  return links;
}

/** The three file groups an admin can pick when uploading. */
export const FILE_SECTIONS = [
  "Training video",
  "Playbook and book",
  "Workbook and worksheets",
  "Templates and scripts",
  "Documentation",
  "Other",
] as const;
export type FileSection = (typeof FILE_SECTIONS)[number];
