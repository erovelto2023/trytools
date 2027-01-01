/**
 * Pure logic for the Business Picker Quiz + Startup Cost Calculator.
 * The tool page and the Day 1 box example both use these helpers.
 * Everything runs in the browser; no data leaves the page.
 */

export type PickerAnswers = {
  skill: string;
  time: string;
  budget: string;
  audience: string;
  style: string;
  income: string;
  kind: string;
  start: string;
};

export type PickerChoice = { value: string; label: string };

export type PickerQuestion = {
  id: keyof PickerAnswers;
  question: string;
  hint: string;
  options: PickerChoice[];
};

export const PICKER_QUESTIONS: PickerQuestion[] = [
  {
    id: "skill",
    question: "What can you do well today?",
    hint: "Pick the one you would trust yourself to do for a paying customer.",
    options: [
      { value: "writing", label: "Write and explain" },
      { value: "design", label: "Design and make things" },
      { value: "tech", label: "Fix or build tech" },
      { value: "people", label: "Help, teach or organise" },
    ],
  },
  {
    id: "time",
    question: "How many hours a week can you give?",
    hint: "Be honest. A small, steady block beats a big plan you cannot keep.",
    options: [
      { value: "low", label: "2–4 hours a week" },
      { value: "mid", label: "5–8 hours a week" },
      { value: "high", label: "10+ hours a week" },
    ],
  },
  {
    id: "budget",
    question: "How much can you spend to start?",
    hint: "This is money you can lose without harm. Do not use rent money.",
    options: [
      { value: "zero", label: "$0–$25" },
      { value: "small", label: "$25–$100" },
      { value: "medium", label: "$100–$300" },
      { value: "large", label: "$300+" },
    ],
  },
  {
    id: "audience",
    question: "Who do you like to help?",
    hint: "Pick the group you already know and can talk to with ease.",
    options: [
      { value: "local", label: "Local people and shops" },
      { value: "smallbiz", label: "Small business owners" },
      { value: "creators", label: "Creators and coaches" },
      { value: "everyday", label: "Busy families and workers" },
    ],
  },
  {
    id: "style",
    question: "How do you like to work?",
    hint: "Pick the work day that sounds best to you.",
    options: [
      { value: "inperson", label: "Face to face" },
      { value: "online", label: "Online, text and chat" },
      { value: "making", label: "With my hands" },
      { value: "behind", label: "Behind the scenes on a screen" },
    ],
  },
  {
    id: "income",
    question: "What is your first income goal?",
    hint: "A first sale is a real goal. Pick what you want most.",
    options: [
      { value: "first", label: "First sale fast" },
      { value: "monthly500", label: "$500 a month" },
      { value: "monthly1000", label: "$1,000 a month" },
      { value: "grow", label: "Build a real business" },
    ],
  },
  {
    id: "kind",
    question: "What kind of offer sounds best?",
    hint: "All four work. Pick the one you can start without delay.",
    options: [
      { value: "service", label: "Do a service" },
      { value: "product", label: "Make a digital product" },
      { value: "resell", label: "Sell a physical product" },
      { value: "teach", label: "Teach or coach" },
    ],
  },
  {
    id: "start",
    question: "When do you want to start?",
    hint: "Sooner is easier to plan. You can change this later.",
    options: [
      { value: "week", label: "This week" },
      { value: "twoweeks", label: "In two weeks" },
      { value: "month", label: "This month" },
      { value: "explore", label: "Just exploring" },
    ],
  },
];

export type CostItem = {
  name: string;
  low: number;
  high: number;
  note: string;
};

export type PickerOffer = {
  id: string;
  name: string;
  tagline: string;
  whoPays: string;
  outcome: string;
  skills: string[];
  styles: string[];
  audiences: string[];
  kinds: string[];
  /** Budget level needed: 0 = $0–$25, 1 = $25–$100, 2 = $100–$300, 3 = $300+. */
  minBudget: number;
  /** Hours a week the offer needs. */
  hours: number;
  price: number;
  priceNote: string;
  firstStep: string;
  week: string[];
  message: string;
  costs: CostItem[];
};

type RawOffer = Omit<PickerOffer, "week">;

function buildWeek(offer: Pick<RawOffer, "firstStep" | "price" | "priceNote">): string[] {
  return [
    offer.firstStep,
    `Set your first price at $${offer.price} ${offer.priceNote}. Write down what is included and what is not.`,
    "Make a one-page offer: who it is for, what they get and how to pay.",
    "Post the offer in 3 groups or places where your buyers spend time.",
    "Send the first-client message to 10 people. Track every reply.",
    "Follow up with everyone who did not reply. Offer a small free first step.",
    "Do the work for your first buyer. Ask for a short review and one name.",
  ];
}

function costs(...rows: [string, number, number, string][]): CostItem[] {
  return rows.map(([name, low, high, note]) => ({ name, low, high, note }));
}

const RAW_OFFERS: RawOffer[] = [
  {
    id: "pet-sitting",
    name: "Pet sitting or dog walking",
    tagline: "Walk, feed and check on pets while owners work or travel.",
    whoPays: "Neighbours who work long days or travel",
    outcome: "Walks, feeding and short photo updates while owners are away",
    skills: ["people"],
    styles: ["inperson"],
    audiences: ["local", "everyday"],
    kinds: ["service"],
    minBudget: 0,
    hours: 4,
    price: 25,
    priceNote: "per visit",
    firstStep: "Offer one free meet-and-greet to people on your street and hand out a simple price card.",
    message:
      "Hi [name] — I walk and sit pets in [area]. I have two open slots this week. Do you need a walk or a check-in while you work or travel?",
    costs: costs(
      ["Business cards", 0, 25, "Name, area and phone number or QR code."],
      ["Rate card and ID tag", 0, 20, "One clear price list and a tag for your keys."],
      ["Pet first-aid kit", 10, 30, "Basic kit for small cuts and upset stomach."],
      ["Simple insurance (optional)", 0, 60, "Cover if a pet is hurt or lost."],
      ["Ad test", 0, 40, "Boost one local post after your first paid visit."]
    ),
  },
  {
    id: "home-organising",
    name: "Home or garage organisation service",
    tagline: "Clear one busy room and set up simple zones.",
    whoPays: "Households with one messy room or garage",
    outcome: "One cleared room with labelled zones and a keep or donate list",
    skills: ["people"],
    styles: ["inperson", "making"],
    audiences: ["local", "everyday"],
    kinds: ["service"],
    minBudget: 0,
    hours: 5,
    price: 60,
    priceNote: "per hour",
    firstStep: "Reset one closet or shelf for a friend and take before-and-after photos.",
    message:
      "Hi [name] — I help people clear one room at a time and set up simple zones. I have a free 15-minute walk-through this week if you want a plan.",
    costs: costs(
      ["Bins and labels", 20, 60, "Boxes, labels and a few clear bins."],
      ["Cleaning supplies", 10, 25, "Cloths, spray and bin bags."],
      ["Flyers", 0, 30, "Local noticeboards and shop windows."],
      ["Transport", 0, 25, "Fuel or bus fare for local visits."],
      ["Ad test", 0, 30, "One small local post after your first job."]
    ),
  },
  {
    id: "tutoring",
    name: "Tutoring or lessons",
    tagline: "Teach one skill in short weekly lessons.",
    whoPays: "Parents and adults who want to learn a skill",
    outcome: "One-hour lessons with a simple progress sheet",
    skills: ["people"],
    styles: ["inperson", "online"],
    audiences: ["everyday", "local"],
    kinds: ["teach"],
    minBudget: 0,
    hours: 4,
    price: 35,
    priceNote: "per lesson",
    firstStep: "Offer two free 20-minute trial lessons to people you know and ask for a review.",
    message:
      "Hi [name] — I teach [subject] in short 1:1 lessons. I have room for two new students this month. Do you know someone who wants a free trial lesson?",
    costs: costs(
      ["Lesson materials", 10, 30, "Books, printouts or a simple workbook."],
      ["Booking form", 0, 10, "A free form or calendar link."],
      ["Flyers", 0, 30, "Local shops, schools and noticeboards."],
      ["Background check (optional)", 0, 40, "Some parents will ask for one."],
      ["Ad test", 0, 30, "One small local post after your first student."]
    ),
  },
  {
    id: "cleaning",
    name: "Home reset or cleaning service",
    tagline: "A top-to-bottom reset of one or two rooms.",
    whoPays: "Busy households that want a tidy home without the work",
    outcome: "A clean reset of one or two rooms on a set day",
    skills: ["people"],
    styles: ["inperson"],
    audiences: ["local", "everyday"],
    kinds: ["service"],
    minBudget: 1,
    hours: 8,
    price: 80,
    priceNote: "per visit",
    firstStep: "Do one test clean for a friend at half price and ask for a short review.",
    message:
      "Hi [name] — I do home resets in [area], one or two rooms at a time. I have one slot left this week. Do you want my simple price list?",
    costs: costs(
      ["Starter supplies", 30, 80, "Spray, cloths, mop, bucket and bags."],
      ["Gloves and cloths", 10, 25, "A clean set for each home."],
      ["Booking form", 0, 10, "A free form or calendar link."],
      ["Flyers", 10, 40, "Local noticeboards and shop windows."],
      ["Simple liability cover (optional)", 0, 80, "Check what your area asks for."]
    ),
  },
  {
    id: "social-content",
    name: "Social media content for local shops",
    tagline: "Write and plan short posts for one local shop.",
    whoPays: "Local shops and cafés with no time to post",
    outcome: "12 ready posts a month with captions and a simple plan",
    skills: ["writing", "design"],
    styles: ["online", "behind"],
    audiences: ["smallbiz", "local"],
    kinds: ["service"],
    minBudget: 0,
    hours: 5,
    price: 120,
    priceNote: "per month",
    firstStep: "Rewrite the last three posts for one local shop and send them as a free sample.",
    message:
      "Hi [name] — I write simple social posts for local shops. I made three sample posts for you this week. Do you want me to send them over?",
    costs: costs(
      ["Design tool", 0, 15, "Free tier or one paid plan per month."],
      ["Scheduling tool", 0, 20, "Free tier or one paid plan per month."],
      ["Domain and email", 10, 20, "A simple business email address."],
      ["Sample graphics", 0, 25, "Photos or stock images for the samples."],
      ["Ad test", 0, 40, "One small local post after your first client."]
    ),
  },
  {
    id: "virtual-assistant",
    name: "Virtual assistant or admin support",
    tagline: "Handle email, calendar and small tasks from home.",
    whoPays: "Solo business owners who drown in email and admin",
    outcome: "Inbox, calendar and small admin tasks handled each week",
    skills: ["people", "tech"],
    styles: ["online", "behind"],
    audiences: ["smallbiz", "creators"],
    kinds: ["service"],
    minBudget: 0,
    hours: 6,
    price: 25,
    priceNote: "per hour",
    firstStep: "Offer one free small task to a business owner you know and time how long it takes.",
    message:
      "Hi [name] — I help with email, calendar and small admin tasks from my desk. I have 4 hours open this week. Do you want a free 15-minute call to see if it fits?",
    costs: costs(
      ["Headset", 0, 40, "A simple headset with a microphone."],
      ["Email and calendar tools", 0, 20, "Free tools or one paid plan per month."],
      ["Time tracker", 0, 10, "A free timer or spreadsheet."],
      ["Simple site", 0, 20, "One page with your services and contact."],
      ["Ad test", 0, 40, "One small post after your first client."]
    ),
  },
  {
    id: "website-help",
    name: "Website or tech setup help",
    tagline: "Set up a simple site, email and tools for a small shop.",
    whoPays: "Small shops and solo owners with a broken or missing website",
    outcome: "A simple site, email setup and a short how-to sheet",
    skills: ["tech"],
    styles: ["online", "inperson"],
    audiences: ["smallbiz", "local"],
    kinds: ["service"],
    minBudget: 1,
    hours: 5,
    price: 150,
    priceNote: "per setup",
    firstStep: "Build one free one-page site for a local shop to show your work.",
    message:
      "Hi [name] — I set up simple websites and email for small shops. I built a sample page for you. Do you want to see it?",
    costs: costs(
      ["Domain and hosting", 15, 60, "One domain and the first year of hosting."],
      ["Design tool", 0, 25, "Free tier or one paid plan per month."],
      ["Test site", 0, 20, "A small space for sample pages."],
      ["Email", 0, 10, "A simple business email address."],
      ["Ad test", 0, 50, "One small local post after your first client."]
    ),
  },
  {
    id: "bookkeeping",
    name: "Bookkeeping and invoice help",
    tagline: "Keep invoices and simple records tidy each month.",
    whoPays: "Freelancers and small shops behind on paperwork",
    outcome: "Clean records, invoices sent on time and a monthly summary",
    skills: ["tech", "people"],
    styles: ["behind", "online"],
    audiences: ["smallbiz", "creators"],
    kinds: ["service"],
    minBudget: 0,
    hours: 5,
    price: 60,
    priceNote: "per hour",
    firstStep: "Offer a free 20-minute money tidy-up call and name the three numbers they should track.",
    message:
      "Hi [name] — I help freelancers keep invoices and records tidy each month. I have room for two new clients. Do you want a free 20-minute tidy-up call?",
    costs: costs(
      ["Spreadsheet template", 0, 15, "One simple sheet for invoices and costs."],
      ["Accounting tool", 0, 30, "Free tier or one paid plan per month."],
      ["Domain and email", 10, 20, "A simple business email address."],
      ["Training", 0, 60, "A short course or book in basic bookkeeping."],
      ["Ad test", 0, 40, "One small post after your first client."]
    ),
  },
  {
    id: "digital-planners",
    name: "Digital planner or template shop",
    tagline: "Make one useful template and sell it as a download.",
    whoPays: "Busy people who want a ready-made planner",
    outcome: "Printable or digital planner files ready to use",
    skills: ["design"],
    styles: ["behind", "online"],
    audiences: ["everyday", "creators"],
    kinds: ["product"],
    minBudget: 0,
    hours: 5,
    price: 9,
    priceNote: "per download",
    firstStep: "Make one planner page and give it away for free to collect 20 emails.",
    message:
      "Hi [name] — I make simple planners and trackers. My new [planner] is free this week. Do you want the link?",
    costs: costs(
      ["Design tool", 0, 15, "Free tier or one paid plan per month."],
      ["Fonts or images", 0, 30, "Only buy what the free tier does not cover."],
      ["Shop fees", 0, 20, "Listing fees or a small shop plan."],
      ["Email tool", 0, 15, "Free tier or one paid plan per month."],
      ["Ad test", 0, 30, "One small post after your first sale."]
    ),
  },
  {
    id: "niche-ebook",
    name: "Niche ebook or PLR kit",
    tagline: "Write a short guide that other creators can rebrand.",
    whoPays: "Creators who want ready content they can rebrand",
    outcome: "A short guide with checklists and prompts they can sell",
    skills: ["writing"],
    styles: ["behind", "online"],
    audiences: ["creators", "smallbiz"],
    kinds: ["product"],
    minBudget: 0,
    hours: 5,
    price: 27,
    priceNote: "per kit",
    firstStep: "Write a 10-page guide from what you already know and offer it to five creators.",
    message:
      "Hi [name] — I write ready-to-rebrand guides for creators. My new [topic] kit is out this week. Do you want a free sample page?",
    costs: costs(
      ["Editing tool", 0, 20, "Spelling, layout and a clean file export."],
      ["Cover design", 0, 25, "A simple cover made with a free tool."],
      ["Sales page", 0, 20, "One page that lists what is inside."],
      ["Email tool", 0, 15, "Free tier or one paid plan per month."],
      ["Ad test", 0, 30, "One small post after your first sale."]
    ),
  },
  {
    id: "pod-shop",
    name: "Print-on-demand or handmade shop",
    tagline: "Sell a small range of made-to-order or handmade items.",
    whoPays: "People who want gifts with a personal touch",
    outcome: "A small range of ready-to-ship or made-to-order items",
    skills: ["design"],
    styles: ["making", "behind"],
    audiences: ["everyday"],
    kinds: ["resell", "product"],
    minBudget: 1,
    hours: 6,
    price: 22,
    priceNote: "per item",
    firstStep: "Make one sample and show it to 10 people for honest feedback and pre-orders.",
    message:
      "Hi [name] — I made [item] by hand in small batches. I have a few ready this week. Do you want a photo and the price?",
    costs: costs(
      ["Samples or materials", 25, 100, "Enough to make your first small batch."],
      ["Shop setup", 0, 20, "Listing fees or a simple shop page."],
      ["Photos", 0, 25, "A plain backdrop and good light."],
      ["Shipping supplies", 10, 30, "Boxes, mailers and tape."],
      ["Ad test", 0, 50, "One small post after your first sale."]
    ),
  },
  {
    id: "second-hand-flipping",
    name: "Second-hand flipping",
    tagline: "Buy low-cost items, clean them and resell them.",
    whoPays: "Buyers who want quality items for less",
    outcome: "Clean, tested items listed with clear photos and a fair price",
    skills: ["people"],
    styles: ["making", "inperson"],
    audiences: ["local", "everyday"],
    kinds: ["resell"],
    minBudget: 1,
    hours: 6,
    price: 30,
    priceNote: "per item",
    firstStep: "Buy one cheap item you know well, clean it and list it with good photos.",
    message:
      "Hi [name] — I have [item] in good condition at a fair price. Do you want more photos or the pickup details?",
    costs: costs(
      ["First stock", 30, 100, "Two or three items you know well."],
      ["Cleaning supplies", 5, 20, "Cloths, spray and small repair tools."],
      ["Bags and packing", 0, 20, "Mailers or boxes for local pickup."],
      ["Listing tools", 0, 15, "A free listing app and good light."],
      ["Travel", 0, 30, "Fuel or bus fare to collect items."]
    ),
  },
  {
    id: "video-editing",
    name: "Photo or short video editing",
    tagline: "Cut short clips and edit photos for creators and shops.",
    whoPays: "Creators and shops with raw footage and no time",
    outcome: "Short clips with captions, clean cuts and a clear hook",
    skills: ["design", "tech"],
    styles: ["behind", "online"],
    audiences: ["creators", "smallbiz"],
    kinds: ["service"],
    minBudget: 0,
    hours: 5,
    price: 60,
    priceNote: "per clip",
    firstStep: "Edit one free 30-second clip from footage a creator already posted and send it.",
    message:
      "Hi [name] — I edit short clips with captions from raw footage. I made one sample from your last post. Do you want to see it?",
    costs: costs(
      ["Editing tool", 0, 25, "Free tier or one paid plan per month."],
      ["Stock music", 0, 20, "A small music pack with a clear licence."],
      ["Storage", 0, 15, "Cloud space or an extra drive for files."],
      ["Portfolio page", 0, 20, "One page with your sample clips."],
      ["Ad test", 0, 40, "One small post after your first client."]
    ),
  },
  {
    id: "freelance-writing",
    name: "Freelance writing service",
    tagline: "Write short posts, emails and pages for small businesses.",
    whoPays: "Small business owners who need regular content",
    outcome: "Four short blog posts or emails each month in their voice",
    skills: ["writing"],
    styles: ["online", "behind"],
    audiences: ["smallbiz", "creators"],
    kinds: ["service"],
    minBudget: 0,
    hours: 5,
    price: 150,
    priceNote: "per post",
    firstStep: "Write one sample post for a local business you like and offer a paid test post.",
    message:
      "Hi [name] — I write short blog posts and emails for small businesses. I wrote a sample for [shop] this week. Do you want a free test post?",
    costs: costs(
      ["Domain and email", 10, 20, "A simple business email address."],
      ["Writing tools", 0, 25, "Free tools or one paid plan per month."],
      ["One-page site", 0, 20, "Your offer, samples and contact."],
      ["Ad test", 0, 50, "One small post after your first client."]
    ),
  },
];

export const PICKER_OFFERS: PickerOffer[] = RAW_OFFERS.map((offer) => ({
  ...offer,
  week: buildWeek(offer),
}));

/** The worked example that the Day 1 box links to. */
export const EXAMPLE_ANSWERS: PickerAnswers = {
  skill: "people",
  time: "mid",
  budget: "small",
  audience: "local",
  style: "inperson",
  income: "monthly500",
  kind: "service",
  start: "twoweeks",
};

export const EXAMPLE_LABEL = "First example: Side hustles for beginners";

const TIME_HOURS: Record<string, number> = { low: 3, mid: 6, high: 12 };

export const BUDGET_LIMITS: Record<string, number> = {
  zero: 25,
  small: 100,
  medium: 300,
  large: 500,
};

export function defaultAnswers(): PickerAnswers {
  const out = {} as PickerAnswers;
  for (const question of PICKER_QUESTIONS) {
    out[question.id] = question.options[0].value;
  }
  return out;
}

/** Accept a partial set of answers and replace missing or unknown values with the defaults. */
export function normalizeAnswers(raw?: Partial<Record<keyof PickerAnswers, string>> | null): PickerAnswers {
  const out = defaultAnswers();
  if (!raw) return out;
  for (const question of PICKER_QUESTIONS) {
    const value = raw[question.id];
    if (value && question.options.some((option) => option.value === value)) {
      out[question.id] = value;
    }
  }
  return out;
}

/** Turn answers into a short code for a share link, e.g. 3-1-1-0-0-1-0-1. */
export function encodeAnswers(input: PickerAnswers): string {
  const answers = normalizeAnswers(input);
  return PICKER_QUESTIONS.map((question) =>
    Math.max(0, question.options.findIndex((option) => option.value === answers[question.id]))
  ).join("-");
}

/** Read a share code back. Bad or missing parts fall back to the default answer. */
export function decodeAnswers(code: string | null | undefined): PickerAnswers {
  const out = defaultAnswers();
  const parts = String(code ?? "").split("-");
  PICKER_QUESTIONS.forEach((question, index) => {
    const pick = Number(parts[index]);
    if (Number.isInteger(pick) && pick >= 0 && pick < question.options.length) {
      out[question.id] = question.options[pick].value;
    }
  });
  return out;
}

export function budgetLimitFor(budget: string): number {
  return BUDGET_LIMITS[budget] ?? BUDGET_LIMITS.zero;
}

export type RankedOffer = {
  offer: PickerOffer;
  score: number;
  reasons: string[];
};

/** Score every offer against the answers and return the full list, best first. */
export function rankOffers(input: PickerAnswers): RankedOffer[] {
  const answers = normalizeAnswers(input);
  const hours = TIME_HOURS[answers.time] ?? TIME_HOURS.low;
  const budget = ["zero", "small", "medium", "large"].indexOf(answers.budget);
  const budgetLevel = budget < 0 ? 0 : budget;

  return PICKER_OFFERS.map((offer, order) => {
    let score = 0;
    const reasons: string[] = [];

    if (offer.skills.includes(answers.skill)) {
      score += 3;
      reasons.push("Uses your skill");
    }
    if (offer.styles.includes(answers.style)) {
      score += 2;
      reasons.push("Fits how you like to work");
    }
    if (offer.audiences.includes(answers.audience)) {
      score += 2;
      reasons.push("Serves the people you picked");
    }
    if (offer.kinds.includes(answers.kind)) {
      score += 3;
      reasons.push("Matches the offer type you picked");
    }
    if (budgetLevel >= offer.minBudget) {
      score += 2;
      reasons.push("Fits your startup budget");
    } else {
      score -= 1;
      reasons.push("Needs a larger startup budget");
    }
    if (hours >= offer.hours) {
      score += 1;
      reasons.push("Fits the hours you have");
    } else {
      score -= 2;
    }
    if (answers.income === "first" && offer.price <= 60) {
      score += 1;
      reasons.push("Low first price is easy to sell");
    }
    return { offer, score, reasons, order };
  })
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map(({ offer, score, reasons }) => ({ offer, score, reasons }));
}

export type StartupEstimate = {
  items: CostItem[];
  low: number;
  high: number;
  midpoint: number;
  salesToCover: number;
};

/** Typical startup cost for one offer, plus the sales needed to cover the midpoint. */
export function startupEstimate(offer: PickerOffer): StartupEstimate {
  const low = offer.costs.reduce((sum, item) => sum + item.low, 0);
  const high = offer.costs.reduce((sum, item) => sum + item.high, 0);
  const midpoint = Math.round((low + high) / 2);
  return { items: offer.costs, low, high, midpoint, salesToCover: salesToCover(midpoint, offer.price) };
}

/** How many sales at the chosen price are needed to cover a startup cost. */
export function salesToCover(total: number, price: number): number {
  if (!Number.isFinite(total) || !Number.isFinite(price) || total <= 0 || price <= 0) return 0;
  return Math.ceil(total / price);
}

/** A plain-text copy of the full plan for one offer. */
export function planText(offer: PickerOffer, plannedTotal: number): string {
  const typical = startupEstimate(offer);
  return [
    `Business pick: ${offer.name}`,
    `Who pays: ${offer.whoPays}`,
    `What they get: ${offer.outcome}`,
    `First price: $${offer.price} ${offer.priceNote}`,
    `Startup cost: typical $${typical.low} to $${typical.high}. Your plan: $${Math.max(0, Math.round(plannedTotal))}.`,
    `Sales to cover your plan: ${salesToCover(plannedTotal, offer.price)}`,
    "",
    "7-day plan:",
    ...offer.week.map((step, index) => `Day ${index + 1}: ${step}`),
    "",
    `First client message: ${offer.message}`,
  ].join("\n");
}
