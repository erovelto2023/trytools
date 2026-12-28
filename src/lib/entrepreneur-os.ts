/**
 * Pure data and helpers for The Entrepreneur OS. Nothing here touches React
 * or the browser, so the same code runs in the page and in Node tests.
 */

/* ------------------------------------------------------------------ */
/* Brand brief                                                         */
/* ------------------------------------------------------------------ */

export type BrandBriefKey =
  | "businessName"
  | "offer"
  | "audience"
  | "problem"
  | "differentiator"
  | "brandVoice"
  | "wordsToAvoid"
  | "limits"
  | "disclaimer"
  | "cta";

export type BrandBrief = Record<BrandBriefKey, string>;

export type BrandBriefField = {
  key: BrandBriefKey;
  label: string;
  placeholder: string;
  hint?: string;
  max: number;
};

export const BRAND_BRIEF_FIELDS: readonly BrandBriefField[] = [
  { key: "businessName", label: "Business name", placeholder: "[BUSINESS NAME]", max: 120 },
  { key: "offer", label: "Product or service", placeholder: "[PRODUCT/SERVICE]", max: 200 },
  { key: "audience", label: "Ideal customer", placeholder: "[AUDIENCE]", max: 200 },
  { key: "problem", label: "Core customer problem", placeholder: "[PROBLEM]", max: 300 },
  {
    key: "differentiator",
    label: "What makes you different",
    placeholder: "[VERIFIABLE ADVANTAGE]",
    hint: "Use only facts you can prove.",
    max: 300,
  },
  {
    key: "brandVoice",
    label: "Brand voice",
    placeholder: "[THREE ADJECTIVES]",
    hint: "For example: clear, warm and practical.",
    max: 160,
  },
  { key: "wordsToAvoid", label: "Words to avoid", placeholder: "[WORDS]", max: 160 },
  { key: "limits", label: "Service or location limits", placeholder: "[LIMITS]", max: 200 },
  { key: "disclaimer", label: "Required disclaimer", placeholder: "[IF APPLICABLE]", max: 240 },
  { key: "cta", label: "Main call to action", placeholder: "[CTA]", max: 160 },
];

export function emptyBrandBrief(): BrandBrief {
  return {
    businessName: "",
    offer: "",
    audience: "",
    problem: "",
    differentiator: "",
    brandVoice: "",
    wordsToAvoid: "",
    limits: "",
    disclaimer: "",
    cta: "",
  };
}

export function brandBriefCompleteness(brief: BrandBrief): { filled: number; total: number } {
  const total = BRAND_BRIEF_FIELDS.length;
  const filled = BRAND_BRIEF_FIELDS.filter((field) => brief[field.key].trim().length > 0).length;
  return { filled, total };
}

export function brandBriefToText(brief: BrandBrief): string {
  return BRAND_BRIEF_FIELDS.map(
    (field) => `${field.label}: ${brief[field.key].trim() || field.placeholder}`
  ).join("\n");
}

/* ------------------------------------------------------------------ */
/* Brand intake (20 questions from the brand intake form)              */
/* ------------------------------------------------------------------ */

export type BrandIntakeQuestion = {
  id: string;
  number: number;
  group: string;
  question: string;
  hint?: string;
  briefKey?: BrandBriefKey;
};

export const BRAND_INTAKE_QUESTIONS: readonly BrandIntakeQuestion[] = [
  {
    id: "q1",
    number: 1,
    group: "Your story",
    question: "What was life like before you found your solution? List the pain points.",
  },
  {
    id: "q2",
    number: 2,
    group: "Your story",
    question: "What event led you to the idea that changed your life?",
  },
  {
    id: "q3",
    number: 3,
    group: "Your story",
    question: "What is life like today? What changed in your quality of life?",
  },
  { id: "q4", number: 4, group: "Motivation and goals", question: "Why did you start your business?" },
  { id: "q5", number: 5, group: "Motivation and goals", question: "What is the main goal for your brand?" },
  {
    id: "q6",
    number: 6,
    group: "Motivation and goals",
    question: "What do you love about your industry or niche?",
  },
  {
    id: "q7",
    number: 7,
    group: "Trust and offer",
    question: "What makes you a trusted and reliable expert in your field?",
  },
  {
    id: "q8",
    number: 8,
    group: "Trust and offer",
    question: "What products or services do you offer?",
    briefKey: "offer",
  },
  {
    id: "q9",
    number: 9,
    group: "Trust and offer",
    question: "What is your pricing for your products or services?",
  },
  {
    id: "q10",
    number: 10,
    group: "Market and audience",
    question: "Who is your target market? Give a simple answer, like \"accountants\".",
    briefKey: "audience",
  },
  {
    id: "q11",
    number: 11,
    group: "Market and audience",
    question:
      "Describe your ideal customer: age, gender, location, income, education, job, interests and technical skill.",
  },
  {
    id: "q12",
    number: 12,
    group: "Market and audience",
    question: "What problems do your customers face?",
    briefKey: "problem",
  },
  {
    id: "q13",
    number: 13,
    group: "Market and audience",
    question: "How does your business solve those problems?",
  },
  {
    id: "q14",
    number: 14,
    group: "Objections and outcomes",
    question: "What objections or concerns do customers raise most?",
  },
  {
    id: "q15",
    number: 15,
    group: "Objections and outcomes",
    question: "How do you answer those objections in your marketing?",
  },
  {
    id: "q16",
    number: 16,
    group: "Objections and outcomes",
    question: "What results can customers expect from your products or services?",
  },
  {
    id: "q17",
    number: 17,
    group: "Objections and outcomes",
    question: "List your product features as Feature, Advantage, Benefit and Benefit of the Benefit.",
    hint: "For each feature, say what it does, why it helps and what that means for the customer.",
  },
  {
    id: "q18",
    number: 18,
    group: "Competition and partners",
    question: "Who are your top three competitors?",
  },
  {
    id: "q19",
    number: 19,
    group: "Competition and partners",
    question: "What makes you different from competitors? (your unique selling point)",
    briefKey: "differentiator",
  },
  {
    id: "q20",
    number: 20,
    group: "Competition and partners",
    question: "Do you offer an affiliate program for promoters and partners? Describe it.",
  },
];

export type BrandIntake = Record<string, string>;

export function emptyBrandIntake(): BrandIntake {
  return {};
}

export function brandIntakeProgress(intake: BrandIntake): { answered: number; total: number } {
  const total = BRAND_INTAKE_QUESTIONS.length;
  const answered = BRAND_INTAKE_QUESTIONS.filter(
    (item) => (intake[item.id] ?? "").trim().length > 0
  ).length;
  return { answered, total };
}

export function brandIntakeToText(intake: BrandIntake): string {
  return BRAND_INTAKE_QUESTIONS.map((item) => {
    const answer = (intake[item.id] ?? "").trim();
    return `Q${item.number} — ${item.question}\n${answer || "[Not answered]"}`;
  }).join("\n\n");
}

/** Fills empty brand brief fields from matched intake answers. Manual brief values win. */
export function fillBriefFromIntake(
  brief: BrandBrief,
  intake: BrandIntake
): { brief: BrandBrief; filled: number } {
  const next = { ...brief };
  let filled = 0;
  for (const item of BRAND_INTAKE_QUESTIONS) {
    const key = item.briefKey;
    if (!key || next[key].trim()) continue;
    const answer = (intake[item.id] ?? "").replace(/\s+/g, " ").trim();
    if (!answer) continue;
    const field = BRAND_BRIEF_FIELDS.find((entry) => entry.key === key);
    next[key] = answer.slice(0, field?.max ?? 300);
    filled += 1;
  }
  return { brief: next, filled };
}

/* ------------------------------------------------------------------ */
/* Prompt library (150 prompts in 10 groups)                           */
/* ------------------------------------------------------------------ */

export type PromptCategory = { id: string; name: string; tasks: readonly string[] };

export const PROMPT_CATEGORIES: readonly PromptCategory[] = [
  {
    id: "marketing-strategy",
    name: "Marketing Strategy",
    tasks: [
      "customer persona",
      "buyer objections",
      "offer positioning",
      "content pillars",
      "competitor comparison",
      "value proposition",
      "FAQ themes",
      "customer journey",
      "campaign brief",
      "launch messaging",
      "seasonal promotion",
      "referral invitation",
      "audience survey",
      "benefit hierarchy",
      "marketing audit",
    ],
  },
  {
    id: "social-media",
    name: "Social Media",
    tasks: [
      "Instagram caption",
      "LinkedIn post",
      "short video hook",
      "video script",
      "carousel outline",
      "community poll",
      "educational thread",
      "behind-the-scenes post",
      "myth-versus-fact post",
      "product demonstration",
      "event announcement",
      "comment response",
      "monthly calendar",
      "content repurposing",
      "post performance review",
    ],
  },
  {
    id: "email-marketing",
    name: "Email Marketing",
    tasks: [
      "welcome email",
      "onboarding sequence",
      "newsletter",
      "product announcement",
      "cart reminder",
      "re-engagement email",
      "event invitation",
      "thank-you email",
      "customer education email",
      "follow-up email",
      "survey request",
      "renewal reminder",
      "post-purchase tips",
      "email subject lines",
      "email clarity audit",
    ],
  },
  {
    id: "sales-offers",
    name: "Sales and Offers",
    tasks: [
      "sales page headline",
      "sales page outline",
      "offer comparison",
      "discovery questions",
      "proposal outline",
      "quote follow-up",
      "objection response",
      "benefit bullets",
      "product description",
      "pricing presentation",
      "FAQ section",
      "upsell idea",
      "bundle description",
      "consultation script",
      "sales copy review",
    ],
  },
  {
    id: "customer-support",
    name: "Customer Support",
    tasks: [
      "order status reply",
      "shipping delay reply",
      "refund inquiry reply",
      "appointment reschedule",
      "technical issue reply",
      "product compatibility answer",
      "complaint acknowledgment",
      "policy explanation",
      "escalation summary",
      "customer satisfaction survey",
      "service recovery response",
      "knowledge base entry",
      "support macro",
      "support triage",
      "support quality review",
    ],
  },
  {
    id: "operations",
    name: "Operations",
    tasks: [
      "standard operating procedure",
      "meeting agenda",
      "meeting action items",
      "handoff checklist",
      "weekly review",
      "task prioritization",
      "project kickoff",
      "process map",
      "inventory checklist",
      "vendor questions",
      "training checklist",
      "quality assurance checklist",
      "risk register",
      "decision log",
      "workflow improvement",
    ],
  },
  {
    id: "local-business",
    name: "Local Business",
    tasks: [
      "service-area landing page",
      "appointment reminder",
      "review request",
      "local event promotion",
      "service menu",
      "estimate explanation",
      "seasonal checklist",
      "customer retention idea",
      "local partnership pitch",
      "community announcement",
      "service FAQ",
      "follow-up text",
      "business profile description",
      "opening hours announcement",
      "local marketing plan",
    ],
  },
  {
    id: "productivity",
    name: "Productivity",
    tasks: [
      "daily focus plan",
      "weekly plan",
      "time audit",
      "delegation brief",
      "goal breakdown",
      "habit tracker",
      "decision matrix",
      "idea prioritization",
      "note summary",
      "learning plan",
      "deadline review",
      "workload assessment",
      "calendar block plan",
      "reflection questions",
      "personal workflow reset",
    ],
  },
  {
    id: "content-education",
    name: "Content and Education",
    tasks: [
      "blog outline",
      "blog draft",
      "beginner tutorial",
      "glossary",
      "checklist",
      "worksheet",
      "lesson plan",
      "quiz",
      "case study framework",
      "webinar outline",
      "presentation structure",
      "podcast outline",
      "downloadable guide",
      "resource roundup",
      "content fact-check",
    ],
  },
  {
    id: "analytics-improvement",
    name: "Analytics and Improvement",
    tasks: [
      "KPI selection",
      "weekly metrics recap",
      "campaign comparison",
      "customer feedback themes",
      "conversion hypothesis",
      "A/B test plan",
      "funnel diagnosis",
      "survey analysis",
      "process bottleneck",
      "quality scorecard",
      "retention ideas",
      "churn interview guide",
      "report summary",
      "experiment retrospective",
      "next-month action plan",
    ],
  },
];

export type PromptItem = {
  id: string;
  categoryId: string;
  category: string;
  task: string;
  custom?: boolean;
  instructions?: string;
};

export type CustomPrompt = { id: string; task: string; instructions: string };
export type CustomTemplate = { id: string; name: string; instructions: string };

export function customPromptToItem(prompt: CustomPrompt): PromptItem {
  return {
    id: prompt.id,
    categoryId: "custom",
    category: "Custom",
    task: prompt.task,
    instructions: prompt.instructions,
    custom: true,
  };
}

export function customTemplateToItem(template: CustomTemplate): TemplateItem {
  return {
    id: template.id,
    categoryId: "custom",
    category: "Custom",
    name: template.name,
    instructions: template.instructions,
    custom: true,
  };
}

export const PROMPT_LIBRARY: readonly PromptItem[] = PROMPT_CATEGORIES.flatMap((category) =>
  category.tasks.map((task, index) => ({
    id: `${category.id}-${String(index + 1).padStart(2, "0")}`,
    categoryId: category.id,
    category: category.name,
    task,
  }))
);

export const MAX_RECENT_PROMPTS = 8;
const VALID_PROMPT_IDS = new Set(PROMPT_LIBRARY.map((item) => item.id));

export type PromptDraft = { goal: string; facts: string; channel: string; length: string };

export function emptyPromptDraft(): PromptDraft {
  return { goal: "", facts: "", channel: "", length: "" };
}

export function promptDraftIsEmpty(draft: PromptDraft): boolean {
  return !draft.goal.trim() && !draft.facts.trim() && !draft.channel.trim() && !draft.length.trim();
}

export function togglePromptFavorite(favorites: readonly string[], promptId: string): string[] {
  const id = promptId.trim();
  if (!id) return [...favorites];
  return favorites.includes(id)
    ? favorites.filter((item) => item !== id)
    : [...favorites, id];
}

export function addRecentPrompt(recent: readonly string[], promptId: string): string[] {
  const id = promptId.trim();
  if (!id) return [...recent];
  return [id, ...recent.filter((item) => item !== id)].slice(0, MAX_RECENT_PROMPTS);
}

function sentence(text: string): string {
  const trimmed = text.trim();
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

export function buildPrompt(item: PromptItem, brief: BrandBrief, draft: PromptDraft): string {
  const name = brief.businessName.trim() || "[BUSINESS NAME]";
  const offer = brief.offer.trim() || "[PRODUCT/SERVICE]";
  const audience = brief.audience.trim() || "[AUDIENCE]";
  const voice = brief.brandVoice.trim() || "[VOICE]";
  const rules: string[] = [];
  if (brief.problem.trim()) rules.push(sentence(`Customer problem: ${brief.problem.trim()}`));
  if (brief.differentiator.trim()) rules.push(sentence(`What sets us apart: ${brief.differentiator.trim()}`));
  if (brief.wordsToAvoid.trim()) rules.push(sentence(`Avoid these words: ${brief.wordsToAvoid.trim()}`));
  if (brief.limits.trim()) rules.push(sentence(`Service or location limits: ${brief.limits.trim()}`));
  if (brief.disclaimer.trim()) rules.push(sentence(`Required disclaimer: ${brief.disclaimer.trim()}`));
  if (brief.cta.trim()) rules.push(sentence(`Primary call to action: ${brief.cta.trim()}`));

  const lines = [
    `ROLE: Act as a careful small-business ${item.custom ? "copywriting and business" : item.category.toLowerCase()} assistant.`,
    `BUSINESS CONTEXT: ${name}, serving ${audience}, offering ${offer}. Our voice is ${voice}.`,
  ];
  if (rules.length > 0) lines.push(`BRAND RULES: ${rules.join(" ")}`);
  lines.push(
    item.custom
      ? `TASK: ${sentence(item.task)} ${sentence(item.instructions?.trim() || "Use the specific goal and verified inputs below.")} Specific goal: ${sentence(draft.goal || "[SPECIFIC GOAL]")}`
      : `TASK: Create a practical ${item.task} for ${sentence(draft.goal || "[SPECIFIC GOAL]")}`,
    `VERIFIED INPUTS: ${sentence(draft.facts || "[PASTE APPROVED FACTS, POLICIES, PRICES, OR SOURCE NOTES]")}`,
    `OUTPUT: Provide (1) a ready-to-edit draft, (2) three specific customization suggestions, and (3) a pre-publication review checklist. Make the output appropriate for ${draft.channel.trim() || "[CHANNEL]"} and ${draft.length.trim() || "[LENGTH]"}.`,
    "GUARDRAILS: Do not invent data, testimonials, customer stories, reviews, legal requirements, pricing, certifications, statistics, or results. Mark any missing facts as [VERIFY]. Avoid exaggerated promises. If inputs are insufficient, ask up to three targeted questions first."
  );
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* Template library (50 templates in 5 groups)                         */
/* ------------------------------------------------------------------ */

export type TemplateCategory = { id: string; name: string; names: readonly string[] };

export const TEMPLATE_CATEGORIES: readonly TemplateCategory[] = [
  {
    id: "brand-positioning",
    name: "Brand and Positioning",
    names: [
      "One-Sentence Positioning",
      "Audience Profile",
      "Brand Voice Card",
      "Offer Snapshot",
      "Value Proposition",
      "Customer Pain-Point Map",
      "Competitive Differentiator",
      "Brand FAQ",
      "Elevator Pitch",
      "Brand Claims Audit",
    ],
  },
  {
    id: "marketing-content",
    name: "Marketing and Content",
    names: [
      "Monthly Content Calendar",
      "Blog Post Brief",
      "Social Post Brief",
      "Short Video Script",
      "Carousel Script",
      "Promotional Campaign Brief",
      "Landing Page Wireframe",
      "Lead Magnet Outline",
      "Referral Request",
      "Campaign Debrief",
    ],
  },
  {
    id: "email-sales",
    name: "Email and Sales",
    names: [
      "Welcome Email",
      "Newsletter",
      "Product Launch Email",
      "Follow-Up Email",
      "Re-Engagement Email",
      "Sales Page",
      "Proposal Email",
      "Discovery Call Agenda",
      "Objection Response",
      "Post-Purchase Email",
    ],
  },
  {
    id: "service-operations",
    name: "Service and Operations",
    names: [
      "Support Reply",
      "Complaint Resolution",
      "Return Request Reply",
      "Appointment Reminder",
      "Meeting Notes",
      "Standard Operating Procedure",
      "Task Handoff",
      "Weekly Team Update",
      "Vendor Outreach",
      "Quality Checklist",
    ],
  },
  {
    id: "planning-measurement",
    name: "Planning and Measurement",
    names: [
      "30-Day Goal Plan",
      "Weekly Priority Plan",
      "KPI Scorecard",
      "Time-Savings Log",
      "Experiment Plan",
      "Customer Feedback Form",
      "Survey Questions",
      "Risk Review",
      "Monthly Review",
      "Next-Quarter Roadmap",
    ],
  },
];

export type TemplateItem = {
  id: string;
  categoryId: string;
  category: string;
  name: string;
  custom?: boolean;
  instructions?: string;
};

export const TEMPLATE_LIBRARY: readonly TemplateItem[] = TEMPLATE_CATEGORIES.flatMap((category) =>
  category.names.map((name, index) => ({
    id: `${category.id}-${String(index + 1).padStart(2, "0")}`,
    categoryId: category.id,
    category: category.name,
    name,
  }))
);

const VALID_TEMPLATE_IDS = new Set(TEMPLATE_LIBRARY.map((item) => item.id));

export type TemplateDraft = {
  audience: string;
  offer: string;
  objective: string;
  facts: string;
  opening: string;
  point1: string;
  point2: string;
  point3: string;
  nextStep: string;
  cta: string;
};

export type TemplateDraftField = {
  key: keyof TemplateDraft;
  label: string;
  placeholder: string;
  rows?: number;
};

export const TEMPLATE_DRAFT_FIELDS: readonly TemplateDraftField[] = [
  { key: "audience", label: "Audience or recipient", placeholder: "[AUDIENCE OR NAME]" },
  { key: "offer", label: "Offer or product", placeholder: "[PRODUCT/SERVICE]" },
  { key: "objective", label: "Objective", placeholder: "[ONE MEASURABLE GOAL]" },
  { key: "facts", label: "Relevant verified facts", placeholder: "[DETAILS / PRODUCT SPECS / POLICY]", rows: 3 },
  { key: "opening", label: "Opening", placeholder: "[ONE CLEAR SENTENCE THAT ADDRESSES THE AUDIENCE'S NEED]", rows: 2 },
  { key: "point1", label: "Main point 1", placeholder: "[POINT 1: SPECIFIC FACT OR ACTION]" },
  { key: "point2", label: "Main point 2", placeholder: "[POINT 2: SPECIFIC BENEFIT OR INSTRUCTION]" },
  { key: "point3", label: "Main point 3", placeholder: "[POINT 3: RELEVANT DETAIL OR EXAMPLE]" },
  { key: "nextStep", label: "Next step and owner", placeholder: "[CLEAR ACTION, RESPONSIBLE PERSON, AND DATE IF RELEVANT]" },
  { key: "cta", label: "Call to action (if customer-facing)", placeholder: "[ONE LOW-FRICTION NEXT STEP]" },
];

export function emptyTemplateDraft(): TemplateDraft {
  return {
    audience: "",
    offer: "",
    objective: "",
    facts: "",
    opening: "",
    point1: "",
    point2: "",
    point3: "",
    nextStep: "",
    cta: "",
  };
}

export function brandBriefFacts(brief: BrandBrief): string {
  const facts: string[] = [];
  if (brief.problem.trim()) facts.push(sentence(`Customer problem: ${brief.problem.trim()}`));
  if (brief.differentiator.trim()) facts.push(sentence(`What makes us different: ${brief.differentiator.trim()}`));
  if (brief.limits.trim()) facts.push(sentence(`Service or location limits: ${brief.limits.trim()}`));
  if (facts.length === 0 && brief.offer.trim()) facts.push(sentence(`Offer: ${brief.offer.trim()}`));
  return facts.join(" ");
}

/** Fills only empty fields from the saved brand brief. Manual draft values win. */
export function fillTemplateDraftFromBrief(brief: BrandBrief, draft: TemplateDraft): TemplateDraft {
  const facts = brandBriefFacts(brief);
  return {
    ...draft,
    audience: draft.audience.trim() ? draft.audience : brief.audience.trim(),
    offer: draft.offer.trim() ? draft.offer : brief.offer.trim(),
    facts: draft.facts.trim() ? draft.facts : facts,
    cta: draft.cta.trim() ? draft.cta : brief.cta.trim(),
  };
}

export function countAutoFilledTemplateFields(brief: BrandBrief, draft: TemplateDraft): number {
  let count = 0;
  if (!draft.audience.trim() && brief.audience.trim()) count += 1;
  if (!draft.offer.trim() && brief.offer.trim()) count += 1;
  if (!draft.facts.trim() && brandBriefFacts(brief)) count += 1;
  if (!draft.cta.trim() && brief.cta.trim()) count += 1;
  return count;
}

export function templateDraftIsEmpty(draft: TemplateDraft): boolean {
  return TEMPLATE_DRAFT_FIELDS.every((field) => draft[field.key].trim().length === 0);
}

export function buildTemplateMarkdown(template: TemplateItem, brief: BrandBrief, draft: TemplateDraft): string {
  const name = brief.businessName.trim() || "[BUSINESS NAME]";
  const value = (text: string, fallback: string) => text.trim() || fallback;
  const lines = [
    `# ${template.name}`,
    "",
    `Purpose: Use this editable document to build your ${template.name} for ${name}.`,
    `Audience/recipient: ${value(draft.audience, "[AUDIENCE OR NAME]")}`,
    `Offer or product: ${value(draft.offer, "[PRODUCT/SERVICE]")}`,
    `Objective: ${value(draft.objective, "[ONE MEASURABLE GOAL]")}`,
    `Relevant verified facts: ${value(draft.facts, "[DETAILS / PRODUCT SPECS / POLICY]")}`,
    `Opening: ${value(draft.opening, "[ONE CLEAR SENTENCE THAT ADDRESSES THE AUDIENCE'S NEED]")}`,
    "Main content:",
    `- ${value(draft.point1, "[POINT 1: SPECIFIC FACT OR ACTION]")}`,
    `- ${value(draft.point2, "[POINT 2: SPECIFIC BENEFIT OR INSTRUCTION]")}`,
    `- ${value(draft.point3, "[POINT 3: RELEVANT DETAIL OR EXAMPLE]")}`,
    `Next step / owner: ${value(draft.nextStep, "[CLEAR ACTION, RESPONSIBLE PERSON, AND DATE IF RELEVANT]")}`,
    `Call to action (if customer-facing): ${value(draft.cta, "[ONE LOW-FRICTION NEXT STEP]")}`,
    "",
    "Quality check: Confirm accuracy, privacy, tone, spelling, accessibility, and platform rules before use.",
    "Customization note: Replace the placeholders, delete irrelevant sections, and do not manufacture supporting evidence.",
  ];
  if (template.custom && template.instructions?.trim()) {
    lines.splice(3, 0, `Custom template instructions: ${template.instructions.trim()}`);
  }
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* 30-day plan                                                         */
/* ------------------------------------------------------------------ */

export type StepActionKind = "brief" | "intake" | "prompt" | "template" | "checklist" | "tracker";

export type StepAction = {
  kind: StepActionKind;
  targetId: string;
  label: string;
};

export type PlanDay = {
  day: number;
  title: string;
  guidance: string;
  actions: readonly StepAction[];
};

export const PLAN_30_DAYS: readonly PlanDay[] = [
  {
    day: 1,
    title: "List your five most repeated weekly tasks",
    guidance: "Use the Time audit prompt to list your five most repeated weekly tasks.",
    actions: [{ kind: "prompt", targetId: "productivity-03", label: "Open Time audit prompt" }],
  },
  {
    day: 2,
    title: "Record baseline time for two of those tasks",
    guidance: "Open the tracker and enter baseline minutes for two of those tasks.",
    actions: [{ kind: "tracker", targetId: "workflow", label: "Add baseline row in tracker" }],
  },
  {
    day: 3,
    title: "Complete the brand brief",
    guidance: "Answer the 20 Brand intake questions first, then fill all 10 brand brief fields so your prompts and templates use your real details.",
    actions: [
      { kind: "intake", targetId: "q1", label: "Open Brand intake questions" },
      { kind: "brief", targetId: "businessName", label: "Open brand brief" },
    ],
  },
  {
    day: 4,
    title: "Choose one low-risk drafting workflow",
    guidance: "Pick one low-risk workflow and plan a small test with the Experiment Plan template.",
    actions: [
      { kind: "template", targetId: "planning-measurement-05", label: "Open Experiment Plan template" },
    ],
  },
  {
    day: 5,
    title: "Run and revise your first prompt",
    guidance: "Open the Customer persona prompt, add your goal and facts, then copy it to your AI tool.",
    actions: [{ kind: "prompt", targetId: "marketing-strategy-01", label: "Open Customer persona prompt" }],
  },
  {
    day: 6,
    title: "Create an approval checklist",
    guidance: "Use the Approval checklist. Review it every time before work reaches a customer.",
    actions: [{ kind: "checklist", targetId: "approval", label: "Open Approval checklist" }],
  },
  {
    day: 7,
    title: "Document lessons from week one",
    guidance: "Use the Reflection questions prompt to note what worked and what to change.",
    actions: [{ kind: "prompt", targetId: "productivity-14", label: "Open Reflection questions prompt" }],
  },
  {
    day: 8,
    title: "Draft five real customer FAQs",
    guidance: "Fill the Brand FAQ template with five real customer questions and answers.",
    actions: [{ kind: "template", targetId: "brand-positioning-08", label: "Open Brand FAQ template" }],
  },
  {
    day: 9,
    title: "Create a support response template",
    guidance: "Fill the Support Reply template for your most common request.",
    actions: [{ kind: "template", targetId: "service-operations-01", label: "Open Support Reply template" }],
  },
  {
    day: 10,
    title: "Build an educational social post",
    guidance: "Fill the Social Post Brief template for one educational post.",
    actions: [{ kind: "template", targetId: "marketing-content-03", label: "Open Social Post Brief template" }],
  },
  {
    day: 11,
    title: "Adapt that post for a second channel",
    guidance: "Use the Content repurposing prompt to adapt the post for a second channel.",
    actions: [{ kind: "prompt", targetId: "social-media-14", label: "Open Content repurposing prompt" }],
  },
  {
    day: 12,
    title: "Draft a welcome email",
    guidance: "Fill the Welcome Email template for new customers.",
    actions: [{ kind: "template", targetId: "email-sales-01", label: "Open Welcome Email template" }],
  },
  {
    day: 13,
    title: "Fact-check and edit all five drafts",
    guidance: "Check facts, prices and names in all five drafts with the Content fact-check prompt.",
    actions: [{ kind: "prompt", targetId: "content-education-15", label: "Open Content fact-check prompt" }],
  },
  {
    day: 14,
    title: "Review week-two time savings",
    guidance: "Open the tracker table and compare baseline, AI-assisted time and net time saved.",
    actions: [{ kind: "tracker", targetId: "table", label: "Open tracker table" }],
  },
  {
    day: 15,
    title: "Outline a simple sales page",
    guidance: "Use the Sales page outline prompt to draft a simple page for one offer.",
    actions: [{ kind: "prompt", targetId: "sales-offers-02", label: "Open Sales page outline prompt" }],
  },
  {
    day: 16,
    title: "Write three verified benefit statements",
    guidance: "Use the Benefit bullets prompt and keep only claims you can prove.",
    actions: [{ kind: "prompt", targetId: "sales-offers-08", label: "Open Benefit bullets prompt" }],
  },
  {
    day: 17,
    title: "Create a product description",
    guidance: "Use the Product description prompt with your approved product facts.",
    actions: [{ kind: "prompt", targetId: "sales-offers-09", label: "Open Product description prompt" }],
  },
  {
    day: 18,
    title: "Prepare a customer objection FAQ",
    guidance: "Fill the Objection Response template for one common customer concern.",
    actions: [{ kind: "template", targetId: "email-sales-09", label: "Open Objection Response template" }],
  },
  {
    day: 19,
    title: "Draft a follow-up message",
    guidance: "Fill the Follow-Up Email template for a recent enquiry or purchase.",
    actions: [{ kind: "template", targetId: "email-sales-04", label: "Open Follow-Up Email template" }],
  },
  {
    day: 20,
    title: "Review tone and legal claims",
    guidance: "Review tone and claims with the Approval checklist, then update your required disclaimer field.",
    actions: [
      { kind: "checklist", targetId: "approval", label: "Open Approval checklist" },
      { kind: "brief", targetId: "disclaimer", label: "Open required disclaimer field" },
    ],
  },
  {
    day: 21,
    title: "Run a miniature campaign test",
    guidance: "Fill the Promotional Campaign Brief template for a small test.",
    actions: [
      { kind: "template", targetId: "marketing-content-06", label: "Open Promotional Campaign Brief template" },
    ],
  },
  {
    day: 22,
    title: "Write a standard operating procedure",
    guidance: "Fill the Standard Operating Procedure template for one repeated task.",
    actions: [
      { kind: "template", targetId: "service-operations-06", label: "Open Standard Operating Procedure template" },
    ],
  },
  {
    day: 23,
    title: "Create a meeting-summary workflow",
    guidance: "Use the Meeting action items prompt to turn notes into clear tasks.",
    actions: [{ kind: "prompt", targetId: "operations-03", label: "Open Meeting action items prompt" }],
  },
  {
    day: 24,
    title: "Make a weekly KPI scorecard",
    guidance: "Fill the KPI Scorecard template with a few weekly numbers you already track.",
    actions: [{ kind: "template", targetId: "planning-measurement-03", label: "Open KPI Scorecard template" }],
  },
  {
    day: 25,
    title: "Gather customer feedback with consent",
    guidance: "Fill the Customer Feedback Form template and ask for consent before use.",
    actions: [
      { kind: "template", targetId: "planning-measurement-06", label: "Open Customer Feedback Form template" },
    ],
  },
  {
    day: 26,
    title: "Identify one process bottleneck",
    guidance: "Use the Process bottleneck prompt to find one delay in your workflow.",
    actions: [{ kind: "prompt", targetId: "analytics-improvement-09", label: "Open Process bottleneck prompt" }],
  },
  {
    day: 27,
    title: "Improve your best-performing prompt",
    guidance: "Use the Workflow improvement prompt to make your best prompt clearer.",
    actions: [{ kind: "prompt", targetId: "operations-15", label: "Open Workflow improvement prompt" }],
  },
  {
    day: 28,
    title: "Retest and measure review time",
    guidance: "Open the tracker, log the new review time and compare it with your baseline.",
    actions: [{ kind: "tracker", targetId: "review", label: "Log review time in tracker" }],
  },
  {
    day: 29,
    title: "Choose three workflows to keep",
    guidance: "Use the Experiment retrospective prompt and the tracker to pick three workflows to keep.",
    actions: [
      { kind: "prompt", targetId: "analytics-improvement-14", label: "Open Experiment retrospective prompt" },
      { kind: "tracker", targetId: "table", label: "Open tracker table" },
    ],
  },
  {
    day: 30,
    title: "Write your next 30-day AI operating plan",
    guidance: "Use the Next-month action plan prompt to write your next 30 days.",
    actions: [
      { kind: "prompt", targetId: "analytics-improvement-15", label: "Open Next-month action plan prompt" },
    ],
  },
];

export function planProgress(completedDays: readonly number[]): { done: number; total: number } {
  const total = PLAN_30_DAYS.length;
  const valid = new Set(PLAN_30_DAYS.map((item) => item.day));
  const done = new Set(completedDays.filter((day) => valid.has(day))).size;
  return { done, total };
}

export function nextPlanDay(completedDays: readonly number[]): PlanDay | null {
  const done = new Set(completedDays);
  return PLAN_30_DAYS.find((item) => !done.has(item.day)) ?? null;
}

export function togglePlanDay(completedDays: readonly number[], day: number): number[] {
  if (!PLAN_30_DAYS.some((item) => item.day === day)) return [...completedDays];
  const next = completedDays.includes(day)
    ? completedDays.filter((item) => item !== day)
    : [...completedDays, day];
  return [...new Set(next)].sort((a, b) => a - b);
}

/** One `[x] Day NN — title` line per plan day, shared by the text copy and the PDF. */
export function planChecklistLines(completedDays: readonly number[]): string[] {
  const done = new Set(completedDays);
  return PLAN_30_DAYS.map(
    (item) => `[${done.has(item.day) ? "x" : " "}] Day ${String(item.day).padStart(2, "0")} — ${item.title}`
  );
}

export function planToText(completedDays: readonly number[]): string {
  return ["The Entrepreneur OS — 30-day AI operating plan", "", ...planChecklistLines(completedDays)].join("\n");
}

/* ------------------------------------------------------------------ */
/* Workflow time tracker                                               */
/* ------------------------------------------------------------------ */

export const MAX_TRACKER_ENTRIES = 200;
export const MAX_TRACKER_MINUTES = 10000;

export type TrackerEntry = {
  id: string;
  date: string;
  workflow: string;
  baseline: number;
  drafting: number;
  review: number;
  quality: number;
  notes: string;
};

export type TrackerInput = {
  date: string;
  workflow: string;
  baseline: number | string;
  drafting: number | string;
  review: number | string;
  quality: number | string;
  notes: string;
};

export type TrackerTotals = {
  count: number;
  baseline: number;
  drafting: number;
  review: number;
  assisted: number;
  saved: number;
  averageQuality: number | null;
};

export function localTodayIso(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function isIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const probe = new Date(year, month - 1, day);
  return (
    probe.getFullYear() === year && probe.getMonth() === month - 1 && probe.getDate() === day
  );
}

function parseTrackerMinutes(value: number | string): number | null {
  const number = typeof value === "string" ? Number(value.trim() || "0") : Number(value);
  if (!Number.isFinite(number) || number < 0 || number > MAX_TRACKER_MINUTES) return null;
  return Math.round(number * 10) / 10;
}

export function addTrackerEntry(
  entries: readonly TrackerEntry[],
  input: TrackerInput
): { entries: TrackerEntry[]; entry?: TrackerEntry; error?: string } {
  const workflow = String(input.workflow ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
  if (!workflow) return { entries: [...entries], error: "Add a workflow name." };
  const baseline = parseTrackerMinutes(input.baseline);
  const drafting = parseTrackerMinutes(input.drafting);
  const review = parseTrackerMinutes(input.review);
  if (baseline === null || drafting === null || review === null) {
    return {
      entries: [...entries],
      error: `Enter minutes from 0 to ${MAX_TRACKER_MINUTES.toLocaleString("en-US")}.`,
    };
  }
  if (entries.length >= MAX_TRACKER_ENTRIES) {
    return { entries: [...entries], error: `The tracker keeps up to ${MAX_TRACKER_ENTRIES} rows.` };
  }
  const rawQuality = Number(input.quality);
  const quality = Number.isFinite(rawQuality) ? Math.min(5, Math.max(1, Math.round(rawQuality))) : 3;
  const rawDate = String(input.date ?? "").trim();
  const date = isIsoDate(rawDate) ? rawDate : localTodayIso();
  const notes = String(input.notes ?? "").replace(/\s+/g, " ").trim().slice(0, 300);
  const entry: TrackerEntry = {
    id: `workflow-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    date,
    workflow,
    baseline,
    drafting,
    review,
    quality,
    notes,
  };
  return { entries: [...entries, entry], entry };
}

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

/** AI-assisted minutes and net minutes saved for one row, shared by the table, CSV and PDF. */
export function trackerRowMath(entry: TrackerEntry): { assisted: number; saved: number } {
  const assisted = roundOne(entry.drafting + entry.review);
  return { assisted, saved: roundOne(entry.baseline - assisted) };
}

export function trackerTotals(entries: readonly TrackerEntry[]): TrackerTotals {
  let baseline = 0;
  let drafting = 0;
  let review = 0;
  let quality = 0;
  for (const entry of entries) {
    baseline += entry.baseline;
    drafting += entry.drafting;
    review += entry.review;
    quality += entry.quality;
  }
  return {
    count: entries.length,
    baseline: roundOne(baseline),
    drafting: roundOne(drafting),
    review: roundOne(review),
    assisted: roundOne(drafting + review),
    saved: roundOne(baseline - drafting - review),
    averageQuality: entries.length > 0 ? roundOne(quality / entries.length) : null,
  };
}

export function formatMinutesLabel(minutes: number): string {
  const sign = minutes < 0 ? "-" : "";
  const total = Math.abs(Math.round(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${sign}${rest} min`;
  if (rest === 0) return `${sign}${hours} h`;
  return `${sign}${hours} h ${rest} min`;
}

function csvField(value: string | number): string {
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function trackerToCsv(entries: readonly TrackerEntry[]): string {
  const header = [
    "Date",
    "Workflow",
    "Baseline minutes",
    "AI drafting minutes",
    "Human review minutes",
    "Total AI-assisted minutes",
    "Net minutes saved",
    "Quality rating 1-5",
    "Notes",
  ];
  const rows = entries.map((entry) => {
    const { assisted, saved } = trackerRowMath(entry);
    return [
      entry.date,
      entry.workflow,
      entry.baseline,
      entry.drafting,
      entry.review,
      assisted,
      saved,
      entry.quality,
      entry.notes,
    ]
      .map(csvField)
      .join(",");
  });
  return [header.join(","), ...rows].join("\n");
}

/* ------------------------------------------------------------------ */
/* Checklists                                                          */
/* ------------------------------------------------------------------ */

export type ChecklistDef = { id: string; title: string; intro: string; items: readonly string[] };

export const CHECKLISTS: readonly ChecklistDef[] = [
  {
    id: "approval",
    title: "Approval checklist",
    intro: "Read this before AI output goes to a customer, a client or the public.",
    items: [
      "Verify names, numbers, prices, product specs and dates.",
      "Check every quotation and source, and remove invented citations.",
      "Remove claims you cannot prove, such as results, awards or certifications.",
      "Check tone, spelling, plain language and accessibility.",
      "Confirm you have permission to use any customer data or story.",
      "Mark missing facts as [VERIFY] instead of guessing.",
      "A person has read and approved the final version.",
      "Save the approved version with the prompt that produced it.",
    ],
  },
  {
    id: "privacy",
    title: "Privacy and accuracy checklist",
    intro: "Protect customer information and keep human judgement in charge.",
    items: [
      "Use only data you have permission to process.",
      "Do not enter passwords, secrets or financial account details.",
      "Do not enter regulated health data or confidential contracts without safeguards.",
      "Use anonymised examples for complaints, reviews and customer stories.",
      "Check output for invented facts, bias, copying and inaccessible formatting.",
      "Do not treat AI output as legal, medical or financial advice.",
      "Keep a human review step before publishing or sending.",
      "Stop a workflow if it causes more errors, confusion or rework.",
    ],
  },
  {
    id: "launch",
    title: "Launch checklist",
    intro: "Use this before you launch an offer, a toolkit or a campaign.",
    items: [
      "Choose your audience and write one clear promise.",
      "Set your price and check the numbers.",
      "Prepare and review the final customer files.",
      "Show a truthful preview and real screenshots.",
      "Test every download link and form.",
      "Publish the FAQ, refund terms and contact details.",
      "Send a helpful launch announcement.",
      "Respond to early feedback and fix one thing each week.",
    ],
  },
];

export function checklistKey(listId: string, index: number): string {
  return `${listId}:${index + 1}`;
}

const VALID_CHECK_KEYS = new Set(
  CHECKLISTS.flatMap((list) => list.items.map((_, index) => checklistKey(list.id, index)))
);

export function checklistProgress(
  list: ChecklistDef,
  checks: Readonly<Record<string, boolean>>
): { done: number; total: number } {
  const total = list.items.length;
  const done = list.items.filter((_, index) => checks[checklistKey(list.id, index)] === true).length;
  return { done, total };
}

/* ------------------------------------------------------------------ */
/* Saved workspace                                                     */
/* ------------------------------------------------------------------ */

export const WORKSPACE_KEY = "trytools-entrepreneur-os-v1";

export type EntrepreneurWorkspace = {
  brief: BrandBrief;
  intake: BrandIntake;
  promptDrafts: Record<string, PromptDraft>;
  favoritePrompts: string[];
  recentPrompts: string[];
  customPrompts: CustomPrompt[];
  customTemplates: CustomTemplate[];
  assets: ApprovedAsset[];
  timer: ActiveTimer | null;
  templateDrafts: Record<string, TemplateDraft>;
  completedDays: number[];
  tracker: TrackerEntry[];
  checks: Record<string, boolean>;
};

export function emptyWorkspace(): EntrepreneurWorkspace {
  return {
    brief: emptyBrandBrief(),
    intake: emptyBrandIntake(),
    promptDrafts: {},
    favoritePrompts: [],
    recentPrompts: [],
    customPrompts: [],
    customTemplates: [],
    assets: [],
    timer: null,
    templateDrafts: {},
    completedDays: [],
    tracker: [],
    checks: {},
  };
}

function cleanText(value: unknown, max: number, multiline = false): string {
  let text = String(value ?? "").replace(/\r\n?/g, "\n");
  if (multiline) {
    text = text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n");
  } else {
    text = text.replace(/\s+/g, " ");
  }
  return text.trim().slice(0, max);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function sanitizeBrief(value: unknown): BrandBrief {
  const source = asRecord(value);
  const brief = emptyBrandBrief();
  for (const field of BRAND_BRIEF_FIELDS) {
    brief[field.key] = cleanText(source[field.key], field.max);
  }
  return brief;
}

function sanitizeIntake(value: unknown): BrandIntake {
  const source = asRecord(value);
  const intake: BrandIntake = {};
  for (const item of BRAND_INTAKE_QUESTIONS) {
    const answer = cleanText(source[item.id], 2000, true);
    if (answer) intake[item.id] = answer;
  }
  return intake;
}

function sanitizePromptDraft(value: unknown): PromptDraft {
  const source = asRecord(value);
  return {
    goal: cleanText(source.goal, 300),
    facts: cleanText(source.facts, 4000, true),
    channel: cleanText(source.channel, 120),
    length: cleanText(source.length, 80),
  };
}

function sanitizePromptIds(
  value: unknown,
  max = 500,
  validIds: ReadonlySet<string> = VALID_PROMPT_IDS
): string[] {
  if (!Array.isArray(value)) return [];
  const ids: string[] = [];
  for (const raw of value) {
    const id = cleanText(raw, 80);
    if (!validIds.has(id) || ids.includes(id)) continue;
    ids.push(id);
    if (ids.length >= max) break;
  }
  return ids;
}

function sanitizePromptDrafts(
  value: unknown,
  legacyValue?: unknown,
  validIds: ReadonlySet<string> = VALID_PROMPT_IDS
): Record<string, PromptDraft> {
  const source = asRecord(value);
  const drafts: Record<string, PromptDraft> = {};
  for (const [id, raw] of Object.entries(source)) {
    if (!validIds.has(id)) continue;
    const draft = sanitizePromptDraft(raw);
    if (!promptDraftIsEmpty(draft)) drafts[id] = draft;
  }
  if (Object.keys(drafts).length === 0 && legacyValue !== undefined) {
    const legacy = sanitizePromptDraft(legacyValue);
    if (!promptDraftIsEmpty(legacy)) drafts[PROMPT_LIBRARY[0].id] = legacy;
  }
  return drafts;
}

function sanitizeTemplateDraft(value: unknown): TemplateDraft {
  const source = asRecord(value);
  const draft = emptyTemplateDraft();
  for (const field of TEMPLATE_DRAFT_FIELDS) {
    draft[field.key] = cleanText(source[field.key], field.rows ? 2000 : 600, Boolean(field.rows));
  }
  return draft;
}

function sanitizeTemplateDrafts(
  value: unknown,
  validIds: ReadonlySet<string> = VALID_TEMPLATE_IDS
): Record<string, TemplateDraft> {
  const source = asRecord(value);
  const drafts: Record<string, TemplateDraft> = {};
  for (const [id, raw] of Object.entries(source)) {
    if (!validIds.has(id)) continue;
    const draft = sanitizeTemplateDraft(raw);
    if (!templateDraftIsEmpty(draft)) drafts[id] = draft;
  }
  return drafts;
}

function sanitizeCustomPrompts(value: unknown): CustomPrompt[] {
  if (!Array.isArray(value)) return [];
  const prompts: CustomPrompt[] = [];
  const seen = new Set<string>();
  for (const raw of value.slice(0, 60)) {
    const row = asRecord(raw);
    const id = cleanText(row.id, 80);
    const task = cleanText(row.task, 120);
    const instructions = cleanText(row.instructions, 4000, true);
    if (!id.startsWith("custom-prompt-") || seen.has(id) || !task || !instructions) continue;
    seen.add(id);
    prompts.push({ id, task, instructions });
  }
  return prompts;
}

function sanitizeCustomTemplates(value: unknown): CustomTemplate[] {
  if (!Array.isArray(value)) return [];
  const templates: CustomTemplate[] = [];
  const seen = new Set<string>();
  for (const raw of value.slice(0, 60)) {
    const row = asRecord(raw);
    const id = cleanText(row.id, 80);
    const name = cleanText(row.name, 120);
    const instructions = cleanText(row.instructions, 6000, true);
    if (!id.startsWith("custom-template-") || seen.has(id) || !name || !instructions) continue;
    seen.add(id);
    templates.push({ id, name, instructions });
  }
  return templates;
}

function sanitizeReview(value: unknown): DraftReview {
  const source = asRecord(value);
  const list = (raw: unknown, max: number) =>
    Array.isArray(raw)
      ? raw
          .map((item) => cleanText(item, 120))
          .filter(Boolean)
          .slice(0, max)
      : [];
  const marks = Number(source.verifyMarks);
  return {
    avoidWords: list(source.avoidWords, 30),
    missingFacts: list(source.missingFacts, 30),
    verifyMarks: Number.isFinite(marks) ? Math.min(999, Math.max(0, Math.round(marks))) : 0,
    claims: list(source.claims, 30),
  };
}

function sanitizeAssets(value: unknown): ApprovedAsset[] {
  if (!Array.isArray(value)) return [];
  const assets: ApprovedAsset[] = [];
  for (const raw of value.slice(0, 100)) {
    const row = asRecord(raw);
    const title = cleanText(row.title, 120);
    const text = cleanText(row.text, 20000, true);
    if (!title || !text) continue;
    const rawId = cleanText(row.id, 80);
    assets.push({
      id: rawId.startsWith("asset-") ? rawId : `asset-${assets.length + 1}`,
      title,
      text,
      source: cleanText(row.source, 160),
      approvedAt: cleanText(row.approvedAt, 40) || new Date().toISOString(),
      review: sanitizeReview(row.review),
    });
  }
  return assets;
}

function sanitizeTimer(value: unknown): ActiveTimer | null {
  const source = asRecord(value);
  const workflow = cleanText(source.workflow, 120);
  const mode = cleanText(source.mode, 20);
  const startedAt = Number(source.startedAt);
  if (!workflow || (mode !== "baseline" && mode !== "drafting" && mode !== "review")) return null;
  if (!Number.isFinite(startedAt) || startedAt <= 0) return null;
  return { workflow, mode, startedAt };
}

function sanitizeCompletedDays(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  const valid = new Set(PLAN_30_DAYS.map((item) => item.day));
  const days = value
    .map((item) => Number(item))
    .filter((item) => Number.isInteger(item) && valid.has(item));
  return [...new Set(days)].sort((a, b) => a - b);
}

function sanitizeTrackerEntries(value: unknown): TrackerEntry[] {
  if (!Array.isArray(value)) return [];
  const entries: TrackerEntry[] = [];
  for (const raw of value.slice(0, MAX_TRACKER_ENTRIES)) {
    const row = asRecord(raw);
    const workflow = cleanText(row.workflow, 120);
    if (!workflow) continue;
    const baseline = parseTrackerMinutes(Number(row.baseline));
    const drafting = parseTrackerMinutes(Number(row.drafting));
    const review = parseTrackerMinutes(Number(row.review));
    if (baseline === null || drafting === null || review === null) continue;
    const rawQuality = Number(row.quality);
    const quality = Number.isFinite(rawQuality) ? Math.min(5, Math.max(1, Math.round(rawQuality))) : 3;
    const rawDate = cleanText(row.date, 10);
    entries.push({
      id: cleanText(row.id, 60) || `workflow-${entries.length + 1}`,
      date: isIsoDate(rawDate) ? rawDate : localTodayIso(),
      workflow,
      baseline,
      drafting,
      review,
      quality,
      notes: cleanText(row.notes, 300),
    });
  }
  return entries;
}

function sanitizeChecks(value: unknown): Record<string, boolean> {
  const source = asRecord(value);
  const checks: Record<string, boolean> = {};
  for (const [key, checked] of Object.entries(source)) {
    if (VALID_CHECK_KEYS.has(key) && checked === true) checks[key] = true;
  }
  return checks;
}

/** Reads a saved workspace and drops bad or unknown data. */
export function parseWorkspace(raw: string | null): EntrepreneurWorkspace {
  const base = emptyWorkspace();
  if (!raw) return base;
  try {
    const data = asRecord(JSON.parse(raw));
    const customPrompts = sanitizeCustomPrompts(data.customPrompts);
    const customTemplates = sanitizeCustomTemplates(data.customTemplates);
    const promptIds = new Set([...VALID_PROMPT_IDS, ...customPrompts.map((item) => item.id)]);
    const templateIds = new Set([...VALID_TEMPLATE_IDS, ...customTemplates.map((item) => item.id)]);
    return {
      brief: sanitizeBrief(data.brief),
      intake: sanitizeIntake(data.intake),
      promptDrafts: sanitizePromptDrafts(data.promptDrafts, data.promptDraft, promptIds),
      favoritePrompts: sanitizePromptIds(data.favoritePrompts, 500, promptIds),
      recentPrompts: sanitizePromptIds(data.recentPrompts, MAX_RECENT_PROMPTS, promptIds),
      customPrompts,
      customTemplates,
      assets: sanitizeAssets(data.assets),
      timer: sanitizeTimer(data.timer),
      templateDrafts: sanitizeTemplateDrafts(data.templateDrafts, templateIds),
      completedDays: sanitizeCompletedDays(data.completedDays),
      tracker: sanitizeTrackerEntries(data.tracker),
      checks: sanitizeChecks(data.checks),
    };
  } catch {
    return base;
  }
}

/* ------------------------------------------------------------------ */
/* Workspace backup and restore                                        */
/* ------------------------------------------------------------------ */

const WORKSPACE_BACKUP_FORMAT = "trytools-entrepreneur-os-backup";
const WORKSPACE_BACKUP_VERSION = 1;
export const WORKSPACE_COLLECTION_VERSION = 2;

export type WorkspaceBackupResult =
  | { ok: true; workspace: EntrepreneurWorkspace; collection: WorkspaceCollection }
  | { ok: false; error: string };

const KNOWN_WORKSPACE_KEYS = [
  "brief",
  "intake",
  "promptDraft",
  "promptDrafts",
  "favoritePrompts",
  "recentPrompts",
  "customPrompts",
  "customTemplates",
  "assets",
  "timer",
  "templateDrafts",
  "completedDays",
  "tracker",
  "checks",
];

export function buildWorkspaceBackup(workspace: EntrepreneurWorkspace, now: Date = new Date()): string {
  return JSON.stringify(
    {
      format: WORKSPACE_BACKUP_FORMAT,
      version: WORKSPACE_BACKUP_VERSION,
      exportedAt: now.toISOString(),
      workspace,
    },
    null,
    2
  );
}

export function buildCollectionBackup(collection: WorkspaceCollection, now: Date = new Date()): string {
  return JSON.stringify(
    {
      format: WORKSPACE_BACKUP_FORMAT,
      version: WORKSPACE_COLLECTION_VERSION,
      exportedAt: now.toISOString(),
      collection: { activeId: collection.activeId, profiles: collection.profiles },
    },
    null,
    2
  );
}

/** Reads a backup file and drops bad or unknown data. */
export function parseWorkspaceBackup(raw: string): WorkspaceBackupResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "This file is not valid JSON. Choose a backup file from The Entrepreneur OS." };
  }
  const data = asRecord(parsed);
  if (data.format !== WORKSPACE_BACKUP_FORMAT) {
    return { ok: false, error: "This file is not an Entrepreneur OS backup." };
  }
  if (data.version !== WORKSPACE_BACKUP_VERSION && data.version !== WORKSPACE_COLLECTION_VERSION) {
    return { ok: false, error: "This backup version is not supported. Download a new backup and try again." };
  }
  if (data.version === WORKSPACE_COLLECTION_VERSION) {
    const rawCollection = data.collection;
    if (!rawCollection || typeof rawCollection !== "object" || Array.isArray(rawCollection)) {
      return { ok: false, error: "This backup file has no workspace data." };
    }
    const collection = parseWorkspaceCollection(JSON.stringify(rawCollection));
    const active = collection.profiles.find((profile) => profile.id === collection.activeId) ?? collection.profiles[0];
    return { ok: true, workspace: active.workspace, collection };
  }
  const source = data.workspace;
  if (!source || typeof source !== "object" || Array.isArray(source)) {
    return { ok: false, error: "This backup file has no workspace data." };
  }
  const workspaceSource = source as Record<string, unknown>;
  if (!KNOWN_WORKSPACE_KEYS.some((key) => key in workspaceSource)) {
    return { ok: false, error: "This backup file has no workspace data." };
  }
  const workspace = parseWorkspace(JSON.stringify(workspaceSource));
  return {
    ok: true,
    workspace,
    collection: { activeId: "default", profiles: [{ id: "default", name: "", workspace }] },
  };
}

/* ------------------------------------------------------------------ */
/* Multiple business workspaces                                        */
/* ------------------------------------------------------------------ */

export const MAX_WORKSPACES = 12;

export type WorkspaceProfile = { id: string; name: string; workspace: EntrepreneurWorkspace };
export type WorkspaceCollection = { activeId: string; profiles: WorkspaceProfile[] };

export function emptyCollection(): WorkspaceCollection {
  return { activeId: "default", profiles: [{ id: "default", name: "", workspace: emptyWorkspace() }] };
}

export function profileLabel(profile: WorkspaceProfile): string {
  return profile.name.trim() || profile.workspace.brief.businessName.trim() || "My business";
}

export function parseWorkspaceCollection(raw: string | null): WorkspaceCollection {
  if (!raw) return emptyCollection();
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return emptyCollection();
  }
  const data = asRecord(parsed);
  if (Array.isArray(data.profiles)) {
    const seen = new Set<string>();
    const profiles: WorkspaceProfile[] = [];
    for (const item of data.profiles.slice(0, MAX_WORKSPACES)) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const row = asRecord(item);
      const id = cleanText(row.id, 60) || `business-${profiles.length + 1}`;
      if (seen.has(id)) continue;
      seen.add(id);
      profiles.push({
        id,
        name: cleanText(row.name, 100),
        workspace: parseWorkspace(JSON.stringify(row.workspace ?? {})),
      });
    }
    if (profiles.length > 0) {
      const requested = cleanText(data.activeId, 60);
      return {
        activeId: profiles.some((profile) => profile.id === requested) ? requested : profiles[0].id,
        profiles,
      };
    }
    return emptyCollection();
  }
  const workspace = parseWorkspace(raw);
  return { activeId: "default", profiles: [{ id: "default", name: "", workspace }] };
}

export type WorkspaceManageResult =
  | { ok: true; collection: WorkspaceCollection; profile: WorkspaceProfile; activeChanged: boolean }
  | { ok: false; error: string };

/** Changes the display name of one workspace. Its data stays the same. */
export function renameWorkspaceProfile(
  collection: WorkspaceCollection,
  profileId: string,
  rawName: string
): WorkspaceManageResult {
  const name = cleanText(rawName, 80);
  if (!name) return { ok: false, error: "Add a name for this workspace." };
  const profile = collection.profiles.find((item) => item.id === profileId);
  if (!profile) return { ok: false, error: "That workspace was not found." };
  const next = { ...profile, name };
  return {
    ok: true,
    activeChanged: false,
    profile: next,
    collection: {
      ...collection,
      profiles: collection.profiles.map((item) => (item.id === profileId ? next : item)),
    },
  };
}

/** Removes one workspace. Keeps at least one. When the active one goes, its neighbor becomes active. */
export function deleteWorkspaceProfile(
  collection: WorkspaceCollection,
  profileId: string
): WorkspaceManageResult {
  const index = collection.profiles.findIndex((item) => item.id === profileId);
  if (index < 0) return { ok: false, error: "That workspace was not found." };
  if (collection.profiles.length <= 1) {
    return { ok: false, error: "Keep at least one workspace. Create another one first." };
  }
  const removed = collection.profiles[index];
  const profiles = collection.profiles.filter((item) => item.id !== profileId);
  let activeId = collection.activeId;
  let activeChanged = false;
  if (activeId === profileId) {
    activeId = profiles[Math.min(index, profiles.length - 1)]?.id ?? profiles[0].id;
    activeChanged = true;
  } else if (!profiles.some((item) => item.id === activeId)) {
    activeId = profiles[0].id;
    activeChanged = true;
  }
  return { ok: true, activeChanged, profile: removed, collection: { activeId, profiles } };
}

/* ------------------------------------------------------------------ */
/* Workbook selections                                                 */
/* ------------------------------------------------------------------ */

/** Prompts in the workbook: favorites plus any prompt with saved inputs. */
export function chosenWorkbookPrompts(workspace: EntrepreneurWorkspace): PromptItem[] {
  const all = [...PROMPT_LIBRARY, ...workspace.customPrompts.map(customPromptToItem)];
  return all.filter(
    (item) => workspace.favoritePrompts.includes(item.id) || Boolean(workspace.promptDrafts[item.id])
  );
}

/** Templates in the workbook: drafts with at least one value saved. */
export function filledWorkbookTemplates(
  workspace: EntrepreneurWorkspace
): { template: TemplateItem; draft: TemplateDraft }[] {
  const all = [...TEMPLATE_LIBRARY, ...workspace.customTemplates.map(customTemplateToItem)];
  const filled: { template: TemplateItem; draft: TemplateDraft }[] = [];
  for (const template of all) {
    const draft = workspace.templateDrafts[template.id];
    if (draft && !templateDraftIsEmpty(draft)) filled.push({ template, draft });
  }
  return filled;
}

/* ------------------------------------------------------------------ */
/* Draft review and approved assets                                    */
/* ------------------------------------------------------------------ */

export type DraftReview = {
  avoidWords: string[];
  missingFacts: string[];
  verifyMarks: number;
  claims: string[];
};

export type ApprovedAsset = {
  id: string;
  title: string;
  text: string;
  source: string;
  approvedAt: string;
  review: DraftReview;
};

const PLACEHOLDER_FACT = /^(?:insert|fact|facts|price|cost|detail|details|source|date|name|number|link|stat|statistic|missing|tbd|todo|verify)/i;
const CLAIMS_PATTERN = /#1\b|\b100\s*%|\b(?:guaranteed?|number one|world[- ]class|risk[- ]free|cures?|miracle|proven|instantly?|never fails?|always works?|limited time|act now|cheapest|fastest|leading|best)\b/gi;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** True when the word or phrase appears as whole words, not inside a longer word. */
function hasWholePhrase(source: string, term: string): boolean {
  const body = term
    .trim()
    .split(/\s+/)
    .map(escapeRegExp)
    .join("\\s+");
  if (!body) return false;
  return new RegExp(`(?<![\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}])`, "iu").test(source);
}

export function reviewDraft(brief: BrandBrief, text: string): DraftReview {
  const source = text ?? "";
  const avoidWords: string[] = [];
  for (const raw of brief.wordsToAvoid.split(/[\n,;]+/)) {
    const term = raw.trim().replace(/\s+/g, " ");
    if (!term) continue;
    if (avoidWords.some((item) => item.toLowerCase() === term.toLowerCase())) continue;
    if (hasWholePhrase(source, term)) avoidWords.push(term);
  }

  const verifyMarks = (source.match(/\[\s*verify\s*\]/gi) ?? []).length;
  const missingSet = new Set<string>();
  for (const token of source.match(/\[[^\]]*\]/g) ?? []) {
    const inner = token.slice(1, -1).trim();
    if (!inner) {
      missingSet.add("[ ]");
      continue;
    }
    if (!/^verify$/i.test(inner) && PLACEHOLDER_FACT.test(inner)) missingSet.add(token);
  }
  for (const match of source.match(/\b(?:TBD|TODO|XXX+)\b/gi) ?? []) missingSet.add(match.toUpperCase());
  const claims = [...new Set((source.match(CLAIMS_PATTERN) ?? []).map((item) => item.toLowerCase()))];

  return { avoidWords, missingFacts: [...missingSet], verifyMarks, claims };
}

export function reviewDraftIsClean(review: DraftReview): boolean {
  return (
    review.avoidWords.length === 0 &&
    review.missingFacts.length === 0 &&
    review.verifyMarks === 0 &&
    review.claims.length === 0
  );
}

/* ------------------------------------------------------------------ */
/* Tracker insights and timer                                          */
/* ------------------------------------------------------------------ */

export type TimerMode = "baseline" | "drafting" | "review";
export type ActiveTimer = { workflow: string; mode: TimerMode; startedAt: number };

export const TIMER_MODE_LABELS: Record<TimerMode, string> = {
  baseline: "Baseline (before AI)",
  drafting: "AI drafting",
  review: "Human review",
};

export function timerElapsedSeconds(timer: ActiveTimer, now: number = Date.now()): number {
  return Math.max(0, Math.floor((now - timer.startedAt) / 1000));
}

export function formatTimerClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(rest)}` : `${pad(minutes)}:${pad(rest)}`;
}

export function timerMinutes(seconds: number): number {
  if (seconds <= 0) return 0.1;
  return Math.max(0.1, Math.round((seconds / 60) * 10) / 10);
}

export function timerToTrackerInput(timer: ActiveTimer, now: number = Date.now()): TrackerInput {
  const minutes = timerMinutes(timerElapsedSeconds(timer, now));
  return {
    date: localTodayIso(new Date(now)),
    workflow: timer.workflow,
    baseline: timer.mode === "baseline" ? minutes : 0,
    drafting: timer.mode === "drafting" ? minutes : 0,
    review: timer.mode === "review" ? minutes : 0,
    quality: 3,
    notes: `Timer session: ${TIMER_MODE_LABELS[timer.mode]}`,
  };
}

export type WorkflowInsight = {
  workflow: string;
  count: number;
  baseline: number;
  assisted: number;
  saved: number;
  averageSaved: number;
  averageQuality: number;
  advice: "Keep" | "Review quality" | "Check baseline" | "Stop or change";
  reason: string;
};

export function trackerInsights(entries: readonly TrackerEntry[]): WorkflowInsight[] {
  const groups = new Map<string, { workflow: string; rows: TrackerEntry[] }>();
  for (const entry of entries) {
    const key = entry.workflow.trim().toLowerCase();
    if (!key) continue;
    const group = groups.get(key);
    if (group) group.rows.push(entry);
    else groups.set(key, { workflow: entry.workflow.trim(), rows: [entry] });
  }
  const insights: WorkflowInsight[] = [];
  for (const group of groups.values()) {
    const count = group.rows.length;
    const baseline = roundOne(group.rows.reduce((sum, row) => sum + row.baseline, 0));
    const assisted = roundOne(group.rows.reduce((sum, row) => sum + row.drafting + row.review, 0));
    const saved = roundOne(baseline - assisted);
    const averageSaved = roundOne(saved / count);
    const averageQuality = roundOne(group.rows.reduce((sum, row) => sum + row.quality, 0) / count);
    let advice: WorkflowInsight["advice"];
    let reason: string;
    if (averageSaved > 0 && averageQuality >= 3.5) {
      advice = "Keep";
      reason = `Saves ${averageSaved} min per run on average with quality at ${averageQuality}/5.`;
    } else if (averageSaved > 0) {
      advice = "Review quality";
      reason = `Saves time, but quality averages ${averageQuality}/5. Check the output before you keep it.`;
    } else if (averageQuality >= 3.5) {
      advice = "Check baseline";
      reason = "Quality is strong, but it saves no time yet. Check the baseline minutes.";
    } else {
      advice = "Stop or change";
      reason = "It saves no time and quality is below 3.5/5. Stop it or change the workflow.";
    }
    insights.push({ workflow: group.workflow, count, baseline, assisted, saved, averageSaved, averageQuality, advice, reason });
  }
  return insights.sort(
    (a, b) =>
      b.saved - a.saved ||
      b.averageQuality - a.averageQuality ||
      b.count - a.count ||
      a.workflow.localeCompare(b.workflow)
  );
}
