/**
 * The default contents of each daily Business in a Box.
 * Every section is generated from the calendar row and stays fully editable
 * by an admin (see db.ts and the admin editor). Members read the merged text.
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
  overview: "Overview",
  videoGuide: "Training video lesson plan",
  playbook: "Playbook (book)",
  steps: "30-day step-by-step guide",
  articles: "Articles",
  scripts: "Templates, scripts and swipes",
};

function clean(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/** The default, editable text for one calendar day. */
export function defaultContent(d: BizBoxBase): BizBoxContent {
  const title = clean(d.title);
  const who = clean(d.whoPays);
  const tool = clean(d.tool);
  const pricing = clean(d.pricing);
  const kit = clean(d.kit);
  const reuse = clean(d.reuse);
  const theme = clean(d.theme);
  const guide = clean(d.guide);
  const video = clean(d.video);
  const category = clean(d.category ?? "");
  const workbook = clean(d.workbook ?? "");
  const retail = clean(d.retail ?? "");
  const market = category || theme;
  const plrNote = category
    ? `\n\n**PLR kit details.** Source list: ${category}.${workbook ? ` Workbook: ${workbook}.` : ""}${retail ? ` Suggested PLR retail: ${retail}.` : ""}`
    : "";

  const overview = `**${title}** is a business for ${who}. You sell a clear result, and you get paid like this: ${pricing}.

This box gives you the whole business, ready to use: the playbook, a 15-minute training lesson, a 30-day step-by-step launch plan, four short articles, and a pack of scripts, posts and templates (${kit}).

Everything here works as private label rights (PLR) material. Put your name on it, change the prices and the look, and make it fit the people you serve. You can follow the plan in any month, but it fits ${theme} best.${plrNote}`;

  const videoGuide = `## ${video}

**Goal:** teach one person how to start this business in 15 minutes.
**Length:** about 15 minutes.
**Format:** share your screen with your face in a corner, or record slides with a voice-over.

### Lesson outline

- **0:00–1:30 — The promise.** Say who this is for (${who}) and what they will have at the end: one clear offer and the first steps to get a client.
- **1:30–4:00 — The buyer.** Show the problem your buyer has now, and why they pay to fix it.
- **4:00–7:00 — The offer and the price.** Read the pricing line: ${pricing}. Show the starter, core and monthly options on one slide.
- **7:00–10:30 — Tool walkthrough.** Open ${tool} and build one real example on screen.
- **10:30–13:00 — The first client.** Walk through the outreach script and the follow-up. Show where to find your first 10 buyers.
- **13:00–15:00 — Homework.** Tell the viewer to send 10 messages today, post one offer, and book 15 minutes tomorrow to review the replies.

### Make your own version

1. Open ${tool} in a second tab with a real example.
2. Have the pricing line ready: ${pricing}.
3. Keep slides to one line each, and keep the whole lesson under 15 minutes.
4. Record it, then upload the file on this page (admin) or paste a YouTube, Vimeo or MP4 link.

### Do the task

- Watch or record the lesson once.
- Pick your own business name.
- Write your own price in the same shape: ${pricing}.`;

  const playbook = `## 1. The opportunity

**The business:** ${title}
**Who pays:** ${who}
**Why now:** ${market}. Your buyer has a problem they want to fix, and they want a simple path that does not take over their week.

Your buyer does not want a new hobby. They want a result. You give them that result with a simple process, a clear price and a date when it will be done.

**The promise you sell:** "I help ${who} get a clear result without a lot of extra work."

## 2. Your offer

Start with one clear promise. Then build three levels, so every buyer has a way in.

- **Starter ($19–$49):** a small paid first step. A plan, a checklist, a template or a short review. It proves you can help.
- **Core (your main price):** the full service. Use this first revenue line as your guide: ${pricing}.
- **Ongoing (monthly):** keep helping after the first result. A check-in, a refresh or a monthly plan. This is where steady money comes from.

Write your offer in three lines:

1. Who it is for: ${who}
2. What they get: the result, the timeline and what you hand over.
3. What it costs: your core price, and what is included.

## 3. What it costs to start

You do not need much to begin.

- A simple one-page site or a free page builder.
- A free email address with your business name.
- A booking link or a simple form.
- ${tool} to plan the work.
- A small test budget of $20–$50 for your first ads or printed flyers.

Most people start for under $150. Do not buy tools, stock or software until a buyer has paid you.

## 4. Your first 10 clients

1. **List 30 people you already know.** Friends, past co-workers, neighbors, people in groups you are in. They do not have to buy. They can point you to someone who will.
2. **Post one offer in 3 places where ${who} already gather.** A local group, a forum, a social group or a community board. Use the offer post in Templates and swipes.
3. **Send 10 personal messages a day.** Short, friendly, one question. Use the DM script. Personal beats a mass email every time.
4. **Ask 5 partners.** Who already serves ${who}? A shop, a coach, a teacher, a local business. Offer them a simple share or a referral fee.
5. **Give a small free first step.** A 15-minute call, a one-page plan or a quick check. End it with one clear offer.

Ask every happy client for two things: a short review and one name.

## 5. How to deliver

1. **Intake.** Ask 5 short questions by form or message. Learn the goal, the deadline and the budget.
2. **Plan.** Open ${tool} and build the plan for this client. Keep it to one page.
3. **Deliver.** Do the work in the order you planned. Send a short update at the halfway point.
4. **Wrap-up.** Hand over the result in one place. Tell the client what to do next.
5. **Follow up.** Message after 3 days, then after 30 days. Ask for a review and a referral.

## 6. Pricing and money

Your first revenue line from this box: ${pricing}.

- **Charge a deposit before you start.** 50% is normal.
- **Do not lower your price to win the first client.** Add a smaller starter option instead.
- **Raise your price after the first 5 clients.** Add a little each time, and keep it.
- **Sell the next step.** A starter buyer can move to the core service, then to the monthly plan.

## 7. Marketing that works every week

- **Monday:** post one tip for ${who}. One idea, one action, one line at the end.
- **Wednesday:** send 10 direct messages. Track the replies.
- **Friday:** ask one past client for a review or a referral.
- **Every month:** test one new place where your buyer gathers.

## 8. Systems and admin

- Send a one-page proposal: the problem, the plan, the price and the date.
- Invoice right away. A free invoice tool in TryTools can do it.
- Track every lead in one simple list: name, date, status and next step.
- Save every message that gets a reply. It becomes your best swipe file.
- Keep a simple folder for each client: intake, plan, work and delivery.

## 9. The 30-day sprint

- **Week 1:** choose your buyer, pick the offer, set the price and set up your page.
- **Week 2:** post the offer, send 10 messages a day and book calls.
- **Week 3:** deliver to your first clients and collect reviews.
- **Week 4:** raise your price, add the monthly option and ask for referrals.

The full day-by-day plan is in the 30-day step-by-step guide.

## 10. Scale it

- **Productize.** Turn your process into a template pack: ${kit}.
- **Add a monthly plan.** A small recurring fee makes income steady.
- **Raise prices.** Better results and more proof let you charge more.
- **License your version.** This box is PLR-style. Edit it, put your brand on it, and sell it as your own product or service.
- **Reuse TryTools.** ${reuse}. Use the tools you already have instead of building new ones.`;

  const steps = `## Week 1 — Build the foundation (Days 1–7)

- **Day 1:** Choose your business name and write your one-line promise for ${who}.
- **Day 2:** Pick your buyer: ${who}. Write down where they already spend time and money.
- **Day 3:** Write your three offers: starter, core and monthly.
- **Day 4:** Set your price: ${pricing}. Write down what is included and what is not.
- **Day 5:** Build one simple page with the offer, your name and a way to contact you.
- **Day 6:** Set up ${tool} with a first example.
- **Day 7:** Review the week. List 30 people you know and 5 places where your buyer gathers.

## Week 2 — Share the offer and find buyers (Days 8–14)

- **Day 8:** Post your offer in 3 places where ${who} gather.
- **Day 9:** Send 10 personal messages with the DM script. Track every reply.
- **Day 10:** Send 10 more messages and post one useful tip.
- **Day 11:** Contact 5 partners who already serve ${who}. Offer a simple share or referral fee.
- **Day 12:** Follow up with everyone who read your message and did not reply.
- **Day 13:** Offer a small free first step to 5 people: a 15-minute call or a one-page plan.
- **Day 14:** Review your numbers: messages sent, replies, calls booked. Do more of what worked.

## Week 3 — Deliver and collect proof (Days 15–21)

- **Day 15:** Send your first proposal: problem, plan, price, date.
- **Day 16:** Collect a 50% deposit and schedule the work.
- **Day 17:** Deliver the first client's plan using ${tool}.
- **Day 18:** Send a short update at the halfway point.
- **Day 19:** Hand over the result and tell the client what to do next.
- **Day 20:** Ask the client for a short review and one name.
- **Day 21:** Add the review to your page and your posts. Keep sending 10 messages a day.

## Week 4 — Raise the price and repeat (Days 22–30)

- **Day 22:** Raise your core price a little for new clients.
- **Day 23:** Build the monthly option: a check-in, a refresh or a monthly plan.
- **Day 24:** Create one template from the ${kit} pack that you will reuse for every client.
- **Day 25:** Post a before-and-after story from your first client.
- **Day 26:** Message past leads again with one clear offer and a deadline.
- **Day 27:** Ask every happy client for a referral.
- **Day 28:** Review your week and cut the one task that brought no buyers.
- **Day 29:** Write your simple process on one page so you can repeat it or hand it off.
- **Day 30:** Set your next-month goal: more clients at the higher price, or more monthly clients.`;

  const articles = `## Article 1: Who buys ${title}, and why

The buyer is simple to name: ${who}. They do not want more information. They want the result, a clear plan and someone to help them get it done.

Ask three questions to sharpen your buyer:

- What is the one problem they talk about most?
- What have they already tried, and why did it not stick?
- What would make them say "this was worth it" one week later?

Answer those questions in your own words. Then use those words in your posts, your messages and your page. When ${who} read their own words back, they trust you.

## Article 2: How to price ${title} without guessing

Price comes from the result and the effort, not from what you feel brave enough to ask.

- Look at the first revenue line for this business: ${pricing}.
- Charge a deposit before you start. 50% is normal.
- Offer a small starter price and a full core price. Let the buyer choose.
- Raise your price after the first 5 happy clients. Add a little each time.

Do not cut your price to win a client. Add less to the offer instead: fewer calls, fewer extras, same clear result. A low price with a clear promise beats a low price with a weak one.

## Article 3: The first 10 clients for ${title}

Your first 10 clients will not come from ads. They will come from people.

1. Start with 30 people you know. Ask for a name, not a sale.
2. Post one clear offer in 3 places where ${who} gather.
3. Send 10 short personal messages a day. Use the DM script.
4. Partner with 5 businesses or people who already serve your buyer.
5. Ask every happy client for a review and one name.

Do this for 14 days without stopping. Keep one list of every message, reply and call. Your list is the real asset you are building.

## Article 4: 7 mistakes to avoid when you start ${title}

- **Waiting for a perfect page.** Post the offer first. Fix the page later.
- **Talking about features.** Lead with the result for ${who}.
- **Lowering your price.** Add a smaller offer instead.
- **Talking to everyone.** Pick one buyer and speak only to them.
- **No deposit.** Take 50% before you start the work.
- **No follow-up.** Most buyers say yes after the second or third message.
- **No proof.** Ask for a review the same day you deliver a result.`;

  const scripts = `## Outreach DM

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

1. The one mistake ${who} make with [problem].
2. Before and after: a real result from a client.
3. My simple 3-step process for ${title}.
4. The price question: what is included, and what is not.
5. A 30-second tip your buyer can use today.
6. Why I started ${title}.
7. A question for ${who}: what is the hardest part for you?
8. What ${tool} does for my clients.
9. A short client win, in the client's own words.
10. The starter option and who it is for.
11. One myth about [problem], and the truth.
12. Behind the scenes: how I plan a client project.
13. A call to action: one spot open this week.
14. A review or thank-you message you received.
15. "Send me the word START" — a clear offer post.

## FAQ

**Do I need a website?** No. One simple page or a social profile is enough to start.

**How long until the first client?** Most people get a reply in the first week and a paid client in 2–4 weeks if they send messages every day.

**What if the buyer says the price is too high?** Offer the smaller starter option, not a lower price for the full service.

**Can I change this content?** Yes. It is PLR-style. Change the name, the look and the prices, then sell it as your own.

**What do I need from TryTools?** ${tool} and the other tools listed under "Tool stack" on this page.`;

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
