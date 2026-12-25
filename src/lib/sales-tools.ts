/**
 * Pure helpers for the sales tools: Sales Voice Check, Sales Conversation
 * Planner, Objection Rehearsal, Meeting Mirror and Customer Clarity Map.
 * Nothing here touches the DOM or React, so the same code runs in the browser
 * and in Node tests.
 */

/* ------------------------------------------------------------------ */
/* Shared                                                              */
/* ------------------------------------------------------------------ */

/** Lower-case ASCII slug used in download file names. */
export function salesFileSlug(value: string, fallback: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return slug || fallback;
}

function cleanField(value: unknown, max: number, multiline: boolean): string {
  let text = String(value ?? "").replace(/\r\n?/g, "\n");
  if (multiline) text = text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  else text = text.replace(/\s+/g, " ").trim();
  return text.slice(0, max);
}

export type SalesStageId = "launch" | "unlock" | "align" | "defuse" | "advance";

const SALES_STAGE_ORDER: SalesStageId[] = ["launch", "unlock", "align", "defuse", "advance"];

/* ------------------------------------------------------------------ */
/* 1. Sales Voice Check                                                */
/* ------------------------------------------------------------------ */

export type VoiceRoleId = "partner" | "supporter" | "driver" | "observer";

export type VoiceOption = {
  text: string;
  /** 0 to 3: how much this choice listens and cares. */
  empathy: number;
  /** 0 to 3: how much this choice moves the conversation forward. */
  assertiveness: number;
};

export type VoiceQuestion = {
  id: string;
  scenario: string;
  options: VoiceOption[];
};

export type VoiceRole = {
  name: string;
  tagline: string;
  summary: string;
  strengths: string[];
  watch: string[];
  practices: string[];
  /** One tip for each buyer style, from the view of this selling style. */
  adapt: Record<VoiceRoleId, string>;
};

export type VoiceResult = {
  role: VoiceRoleId;
  roleName: string;
  tagline: string;
  summary: string;
  empathy: number;
  assertiveness: number;
  balance: number;
  strengths: string[];
  watch: string[];
  practices: string[];
};

/**
 * Every question has four kinds of reply: listen and lead (both high), listen
 * without a next step (empathy-led), push without listening (assertive-led),
 * and hold back (both low). The order changes from question to question.
 */
export const VOICE_QUESTIONS: VoiceQuestion[] = [
  {
    id: "q1",
    scenario: "The first two minutes of a first meeting with a new buyer. What do you do first?",
    options: [
      {
        text: "Thank them for the time, mention one specific thing you read about their company, and ask what they want from the meeting.",
        empathy: 3,
        assertiveness: 3,
      },
      {
        text: "Ask how their week is going and listen closely, letting them set the direction.",
        empathy: 3,
        assertiveness: 1,
      },
      {
        text: "Open with a short overview of your offer and the results you have delivered.",
        empathy: 1,
        assertiveness: 3,
      },
      { text: "Say thank you and wait for them to start.", empathy: 1, assertiveness: 1 },
    ],
  },
  {
    id: "q2",
    scenario: "A buyer opens with: \"We already have a supplier and we are not looking to switch.\"",
    options: [
      { text: "I hear you. It makes sense to stay with a supplier who already works.", empathy: 3, assertiveness: 1 },
      {
        text: "Thank you for being direct. What made you agree to meet today?",
        empathy: 3,
        assertiveness: 3,
      },
      { text: "OK. I can send some information for you to read when you have time.", empathy: 1, assertiveness: 1 },
      {
        text: "We work with many companies who said the same thing before they saw our pricing.",
        empathy: 1,
        assertiveness: 3,
      },
    ],
  },
  {
    id: "q3",
    scenario: "The buyer has been talking for three minutes without a pause. You need a decision this week.",
    options: [
      { text: "Cut in politely and explain why your solution fits their situation.", empathy: 1, assertiveness: 3 },
      { text: "Let them finish and say nothing.", empathy: 1, assertiveness: 1 },
      {
        text: "Let them finish, recap their main point, then ask, \"Is there a date you need this in place?\"",
        empathy: 3,
        assertiveness: 3,
      },
      { text: "Let them finish and thank them for the detail, then wait for more.", empathy: 3, assertiveness: 1 },
    ],
  },
  {
    id: "q4",
    scenario: "The buyer asks: \"Why is your price higher than the other quote?\"",
    options: [
      { text: "That is a good question. I can send you the full price list.", empathy: 1, assertiveness: 1 },
      {
        text: "Because our product is better, and the other quote probably misses key features.",
        empathy: 1,
        assertiveness: 3,
      },
      {
        text: "Thanks for asking directly. What matters most to you in this choice, and what would make the extra cost worthwhile?",
        empathy: 3,
        assertiveness: 3,
      },
      { text: "I can see why price matters, with two quotes on the table.", empathy: 3, assertiveness: 1 },
    ],
  },
  {
    id: "q5",
    scenario: "A long-time customer leaves a short voicemail: \"Call me back. We need to talk about the service.\"",
    options: [
      { text: "Call back and listen for as long as they need.", empathy: 3, assertiveness: 1 },
      { text: "Call back and explain what your team did to fix the problem.", empathy: 1, assertiveness: 3 },
      { text: "Wait an hour to see if they call again.", empathy: 1, assertiveness: 1 },
      {
        text: "Call back right away, ask how this is affecting their work, and agree a time to put it right.",
        empathy: 3,
        assertiveness: 3,
      },
    ],
  },
  {
    id: "q6",
    scenario: "A buyer says: \"I like it, but I need to think about it.\"",
    options: [
      {
        text: "Of course. What part is still open for you, and what would help you decide?",
        empathy: 3,
        assertiveness: 3,
      },
      { text: "OK, I will check back next month.", empathy: 1, assertiveness: 1 },
      { text: "Take your time. I am here if you have any questions.", empathy: 3, assertiveness: 1 },
      { text: "What is there to think about? We already covered the main points.", empathy: 1, assertiveness: 3 },
    ],
  },
  {
    id: "q7",
    scenario: "You are presenting to a group. The head of finance looks at her phone and does not look up.",
    options: [
      { text: "Keep going and finish the slides quickly.", empathy: 1, assertiveness: 3 },
      { text: "Slow down and give the group more time to take it in.", empathy: 3, assertiveness: 1 },
      {
        text: "Pause, say you want this to be useful for her, and ask what she needs to see.",
        empathy: 3,
        assertiveness: 3,
      },
      { text: "Skip ahead to the final slides.", empathy: 1, assertiveness: 1 },
    ],
  },
  {
    id: "q8",
    scenario: "The customer says: \"Our last project with your company ran late.\"",
    options: [
      { text: "I was not involved in that project.", empathy: 1, assertiveness: 1 },
      {
        text: "I am sorry to hear that. May I ask how it affected your team, and what would give you confidence this time?",
        empathy: 3,
        assertiveness: 3,
      },
      { text: "That was a different team. Our delivery record is much better now.", empathy: 1, assertiveness: 3 },
      { text: "I can understand why that would make you careful about the next one.", empathy: 3, assertiveness: 1 },
    ],
  },
  {
    id: "q9",
    scenario: "You have just finished your recommendation. The room is quiet.",
    options: [
      { text: "Pause and give them space.", empathy: 3, assertiveness: 1 },
      { text: "Say, \"Take your time,\" and move to the next slide.", empathy: 1, assertiveness: 1 },
      { text: "Fill the silence with more details about the offer.", empathy: 1, assertiveness: 3 },
      {
        text: "Pause, then say, \"Based on what you told me, I recommend the pilot. What are your thoughts?\"",
        empathy: 3,
        assertiveness: 3,
      },
    ],
  },
  {
    id: "q10",
    scenario: "A customer you like has stopped replying to three follow-up emails.",
    options: [
      { text: "Forward the last email again and ask why you have not heard back.", empathy: 1, assertiveness: 3 },
      {
        text: "Send a short note that makes it easy to say no: \"Is this still a priority? If not, I will pause.\"",
        empathy: 3,
        assertiveness: 3,
      },
      { text: "Stop following up and wait for them to come back.", empathy: 1, assertiveness: 1 },
      { text: "Send a gentle check-in with no pressure and wait.", empathy: 3, assertiveness: 1 },
    ],
  },
  {
    id: "q11",
    scenario: "The buyer says: \"I do not think your company can support us globally.\"",
    options: [
      { text: "Thanks for raising it. What would global support need to look like for you?", empathy: 3, assertiveness: 3 },
      { text: "OK, I can pass you to our support team.", empathy: 1, assertiveness: 1 },
      { text: "I can see why that is a real concern.", empathy: 3, assertiveness: 1 },
      { text: "We do support global clients. I can send you a list.", empathy: 1, assertiveness: 3 },
    ],
  },
  {
    id: "q12",
    scenario:
      "The buyer says: \"I have read ten AI summaries about this category and now I am more confused than before.\"",
    options: [
      { text: "Maybe take a break from reading for a few days.", empathy: 1, assertiveness: 1 },
      { text: "That sounds exhausting. I am happy to listen.", empathy: 3, assertiveness: 1 },
      {
        text: "That is a lot to sort through. What did you find helpful, and what still feels unclear?",
        empathy: 3,
        assertiveness: 3,
      },
      { text: "Forget the summaries. Our product is the simplest choice.", empathy: 1, assertiveness: 3 },
    ],
  },
  {
    id: "q13",
    scenario: "You are about to ask for the business at the end of a strong meeting.",
    options: [
      { text: "Tell them the offer expires on Friday.", empathy: 1, assertiveness: 3 },
      {
        text: "Recap the goal they shared, then ask, \"Are you ready to move ahead?\"",
        empathy: 3,
        assertiveness: 3,
      },
      { text: "Thank them for a good meeting and say you will follow up.", empathy: 3, assertiveness: 1 },
      { text: "Ask them to email you when they have decided.", empathy: 1, assertiveness: 1 },
    ],
  },
  {
    id: "q14",
    scenario: "The buyer interrupts you mid-sentence: \"This is not for us.\"",
    options: [
      {
        text: "Stop, thank them for being direct, and ask, \"What would make a solution worth a second look?\"",
        empathy: 3,
        assertiveness: 3,
      },
      { text: "Close your notes and end the call.", empathy: 1, assertiveness: 1 },
      { text: "Finish your sentence and then ask them to reconsider.", empathy: 1, assertiveness: 3 },
      { text: "Stop and say, \"I hear you. I do not want to waste your time.\"", empathy: 3, assertiveness: 1 },
    ],
  },
  {
    id: "q15",
    scenario: "A customer asks for a 20% discount at the last minute.",
    options: [
      { text: "I can see why you want to bring the cost down.", empathy: 3, assertiveness: 1 },
      { text: "Our price is already a good deal.", empathy: 1, assertiveness: 3 },
      { text: "I will ask my manager and get back to you.", empathy: 1, assertiveness: 1 },
      {
        text: "That is a fair request to raise. What is behind the number, and what would make the current plan work for you?",
        empathy: 3,
        assertiveness: 3,
      },
    ],
  },
  {
    id: "q16",
    scenario: "A new buyer joins the call late. Your contact introduces you.",
    options: [
      { text: "Carry on with your presentation.", empathy: 1, assertiveness: 1 },
      {
        text: "Welcome them, learn their role in the decision, and check what they want from the meeting.",
        empathy: 3,
        assertiveness: 3,
      },
      { text: "Give them a fast summary so they can catch up.", empathy: 1, assertiveness: 3 },
      { text: "Welcome them warmly and ask about their day.", empathy: 3, assertiveness: 1 },
    ],
  },
];

export const VOICE_ROLES: Record<VoiceRoleId, VoiceRole> = {
  partner: {
    name: "Partner",
    tagline: "You listen first and still move things forward.",
    summary:
      "You balance empathy and assertiveness. You ask before you tell, check what the customer feels, and still ask for a clear next step. Your job is to keep that balance when a call gets tense or time runs short.",
    strengths: [
      "You make customers feel heard without losing the thread of the meeting.",
      "You ask questions that uncover what is really behind a decision.",
      "You can ask for the business in a calm, direct way.",
    ],
    watch: [
      "Under pressure you may slip into telling instead of asking.",
      "Do not use questions to hide your own point of view when the customer needs a clear answer.",
    ],
    practices: [
      "At the end of your next call, recap the customer's goal in one sentence, then ask for the next step.",
      "When you feel the urge to jump in, wait for the customer to finish and ask one more question.",
      "Ask a colleague to watch one call and count how often you check agreement before moving on.",
    ],
    adapt: {
      supporter: "They want warmth before facts. Ask how the change affects them, then offer one clear idea.",
      driver: "They want speed and options. Lead with your recommendation, then check what they think.",
      observer: "They hold back. Ask direct, friendly questions and give them time to answer.",
      partner: "You share this style. Watch for a call that feels smooth but ends without a clear step.",
    },
  },
  supporter: {
    name: "Supporter",
    tagline: "You build trust quickly, but you may hold back your own view or the ask.",
    summary:
      "You listen well, care about the customer, and avoid pushing. Customers may enjoy the conversation but leave unsure what you recommend or what happens next. Your growth edge is to state your view and ask for the step you want.",
    strengths: [
      "You notice how customers feel and make it safe to speak plainly.",
      "You listen without rushing to defend yourself.",
      "Customers trust that you have their interest at heart.",
    ],
    watch: [
      "You may agree too quickly or avoid a hard question.",
      "A meeting can end warmly but with no decision or date.",
    ],
    practices: [
      "Write down your ask before your next call and say it out loud at the end.",
      "After two listening questions, share one clear recommendation and check what they think.",
      "When you hear an objection, pause, then ask what is behind it instead of backing away.",
    ],
    adapt: {
      supporter: "You both value care. Add a clear recommendation and a date so the call ends with action.",
      driver: "They want the point fast. Give a short answer, then ask one question about their goal.",
      observer: "You may both wait for the other to lead. Name your recommendation early.",
      partner: "They balance care and drive. Borrow their habit of asking for the next step.",
    },
  },
  driver: {
    name: "Driver",
    tagline: "You move fast and get to the point. Slow down to hear what the customer feels.",
    summary:
      "You are direct, prepared and focused on action. Customers see your confidence, but they may also feel rushed or pitched at. Your growth edge is to show that you understand the concern before you answer it.",
    strengths: [
      "You keep meetings focused and do not avoid the hard ask.",
      "You bring energy and clear thinking when a decision stalls.",
      "You are comfortable stating a price and a recommendation.",
    ],
    watch: [
      "You may answer before the customer has finished explaining.",
      "Your facts can land as a defence rather than a help.",
    ],
    practices: [
      "Before you answer an objection, name the concern in your own words and ask if you have it right.",
      "Count to three after a customer stops talking before you reply.",
      "End your next two answers with a question about the customer's view, not a statement about your product.",
    ],
    adapt: {
      supporter: "Slow down and name their concern before you give facts.",
      driver: "You may both push. Pause, ask a question, and let them set the pace.",
      observer: "They need room to speak. Ask one open question and wait.",
      partner: "They listen, then ask. Match them: ask what matters before you present.",
    },
  },
  observer: {
    name: "Observer",
    tagline: "You stay calm and steady. Show more of what you think and care about.",
    summary:
      "You do not push or overreact, which keeps conversations calm. Customers may also find it hard to tell what you stand for or what you suggest. Your growth edge is to bring both warmth and a clear point of view into the room.",
    strengths: [
      "You stay level when a customer is upset or a meeting gets tense.",
      "You do not dominate the conversation or force a decision.",
      "You notice details that others miss.",
    ],
    watch: [
      "Customers may leave without a clear next step.",
      "You may keep quiet when your idea would help the customer.",
    ],
    practices: [
      "Share one recommendation and one reason for it in your next meeting, even if the customer does not ask.",
      "Before a call, write two questions that show you care about the people involved, not just the task.",
      "Close every call with a question that proposes the next step and a date.",
    ],
    adapt: {
      supporter: "They will not push either. Share one clear idea and ask for their view.",
      driver: "They want a clear position. Say what you recommend in one sentence.",
      observer: "You may both stay quiet. Ask a direct question and share your view.",
      partner: "They keep the call moving. Prepare one question and one clear ask.",
    },
  },
};

/** Every question has one option that scores 3 on each axis. */
const VOICE_MAX_AXIS = 3 * VOICE_QUESTIONS.length;

/** Scores the answers. Returns null until every question has a valid choice. */
export function scoreVoiceCheck(answers: (number | null | undefined)[]): VoiceResult | null {
  const total = VOICE_QUESTIONS.length;
  if (!Array.isArray(answers) || answers.length < total) return null;
  let empathySum = 0;
  let assertivenessSum = 0;
  for (let index = 0; index < total; index += 1) {
    const answer = answers[index];
    const options = VOICE_QUESTIONS[index].options;
    if (typeof answer !== "number" || !Number.isInteger(answer) || answer < 0 || answer >= options.length) return null;
    empathySum += options[answer].empathy;
    assertivenessSum += options[answer].assertiveness;
  }
  const empathy = Math.round((empathySum / VOICE_MAX_AXIS) * 100);
  const assertiveness = Math.round((assertivenessSum / VOICE_MAX_AXIS) * 100);
  const balance = Math.max(0, 100 - Math.abs(empathy - assertiveness));
  const role: VoiceRoleId =
    empathy >= 50 && assertiveness >= 50
      ? "partner"
      : empathy >= 50
        ? "supporter"
        : assertiveness >= 50
          ? "driver"
          : "observer";
  const details = VOICE_ROLES[role];
  return {
    role,
    roleName: details.name,
    tagline: details.tagline,
    summary: details.summary,
    empathy,
    assertiveness,
    balance,
    strengths: details.strengths,
    watch: details.watch,
    practices: details.practices,
  };
}

/** Plain-text summary of a result, for copying. */
export function voiceResultText(result: VoiceResult): string {
  return [
    `My selling style: ${result.roleName}`,
    result.tagline,
    `Empathy: ${result.empathy}/100 · Assertiveness: ${result.assertiveness}/100 · Balance: ${result.balance}/100`,
    "",
    result.summary,
    "",
    "What I already do well:",
    ...result.strengths.map((item) => `- ${item}`),
    "",
    "What to watch:",
    ...result.watch.map((item) => `- ${item}`),
    "",
    "Three practices for my next calls:",
    ...result.practices.map((item, index) => `${index + 1}. ${item}`),
    "",
    "How to adapt to other styles:",
    ...buyerAdaptTips(result.role).map((item) => `- ${item.name}: ${item.tip}`),
  ].join("\n");
}

const VOICE_ROLE_ORDER: VoiceRoleId[] = ["supporter", "partner", "observer", "driver"];

/** Tips for a seller of this style who meets a buyer of each style. */
export function buyerAdaptTips(role: VoiceRoleId): { role: VoiceRoleId; name: string; tip: string }[] {
  return VOICE_ROLE_ORDER.map((buyer) => ({
    role: buyer,
    name: VOICE_ROLES[buyer].name,
    tip: VOICE_ROLES[role].adapt[buyer],
  }));
}

/* Shared customer brief and saved plan (kept in the browser by the UI). */

export type SalesBrief = {
  customer: string;
  contact: string;
  businessGoals: string;
  personalStakes: string;
  nextQuestion: string;
};

/** The five key lines that other tools read from the Clarity Map. */
export function briefFromClarity(map: ClarityMap): SalesBrief {
  const clean = sanitizeClarityMap(map);
  return {
    customer: clean.customer,
    contact: clean.contact,
    businessGoals: clean.businessGoals,
    personalStakes: clean.personalStakes,
    nextQuestion: clean.nextQuestion,
  };
}

export function sanitizeBrief(input: unknown): SalesBrief {
  const raw = (input && typeof input === "object" ? input : {}) as Partial<Record<keyof SalesBrief, unknown>>;
  return {
    customer: cleanField(raw.customer, 120, false),
    contact: cleanField(raw.contact, 120, false),
    businessGoals: cleanField(raw.businessGoals, 600, true),
    personalStakes: cleanField(raw.personalStakes, 600, true),
    nextQuestion: cleanField(raw.nextQuestion, 300, false),
  };
}

/** Reads the saved brief. Returns null when it is missing or has no customer. */
export function parseSalesBrief(raw: string | null): SalesBrief | null {
  if (!raw) return null;
  try {
    const brief = sanitizeBrief(JSON.parse(raw));
    return brief.customer ? brief : null;
  } catch {
    return null;
  }
}

/** Reads a plan saved by the Planner. Returns null when it has no content. */
export function parseSavedPlan(raw: string | null): ConversationPlan | null {
  if (!raw) return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;
    const plan = sanitizePlan(data as ConversationPlan);
    const hasText = [plan.customer, plan.meetingGoal, plan.theirFocus, ...Object.values(plan.fields)].some(
      (value) => value.trim().length > 0
    );
    return hasText ? plan : null;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* 2. Sales Conversation Planner                                       */
/* ------------------------------------------------------------------ */

export type PlanField = {
  key: string;
  label: string;
  placeholder: string;
  multiline?: boolean;
  rows?: number;
  max: number;
};

export type PlanStage = {
  id: SalesStageId;
  title: string;
  aim: string;
  /** Share of the booked meeting time for this stage. */
  weight: number;
  fields: PlanField[];
};

export const PLAN_STAGES: PlanStage[] = [
  {
    id: "launch",
    title: "Launch",
    aim: "Open like a person, agree what the meeting is for, and check the time.",
    weight: 0.1,
    fields: [
      {
        key: "launch_humanize",
        label: "Opening line",
        placeholder: "Thanks for making the time, Maya. I read about your new depot and wanted to hear how it is going.",
        max: 300,
      },
      {
        key: "launch_focus",
        label: "Agenda sentence",
        placeholder: "I would like to understand what is slowing deliveries, then share one idea and get your view.",
        max: 300,
      },
      {
        key: "launch_time",
        label: "Time check question",
        placeholder: "You have 30 minutes booked. Is that still good, and is there anything you need to add to the agenda?",
        max: 300,
      },
    ],
  },
  {
    id: "unlock",
    title: "Unlock",
    aim: "Ask about the business goal, the human impact, and the research they have already done.",
    weight: 0.3,
    fields: [
      {
        key: "unlock_business",
        label: "Business questions (one per line)",
        placeholder: "What is slowing deliveries down?\nHow do you measure on-time delivery today?",
        multiline: true,
        rows: 4,
        max: 900,
      },
      {
        key: "unlock_you",
        label: "Feeling and impact questions (one per line)",
        placeholder: "What happens to your team when a delivery runs late?\nHow is that pressure showing up for you this quarter?",
        multiline: true,
        rows: 3,
        max: 700,
      },
      {
        key: "unlock_research",
        label: "Research check (one per line)",
        placeholder:
          "Have you looked into this already, with an AI tool or another source?\nWhat did you find that was useful?\nWhat is your own view so far?",
        multiline: true,
        rows: 3,
        max: 700,
      },
    ],
  },
  {
    id: "align",
    title: "Align",
    aim: "Frame your idea around their goal, label each benefit, and check agreement as you go.",
    weight: 0.25,
    fields: [
      {
        key: "align_frame",
        label: "Frame: their goal in their words",
        placeholder: "You told me you need late deliveries under control before the spring peak, without adding drivers.",
        multiline: true,
        rows: 3,
        max: 600,
      },
      {
        key: "align_labels",
        label: "Benefit labels and detail (Label: detail, one per line)",
        placeholder: "See delays early: a live map shows at-risk routes each morning.\nFewer calls: customers get an updated arrival time automatically.",
        multiline: true,
        rows: 4,
        max: 900,
      },
      {
        key: "align_proof",
        label: "Proof point",
        placeholder: "One result, case or number that supports it.",
        max: 300,
      },
      {
        key: "align_check",
        label: "Check question",
        placeholder: "How does that match what you need so far?",
        max: 250,
      },
    ],
  },
  {
    id: "defuse",
    title: "Defuse",
    aim: "Welcome the objection, explore what is behind it, answer with their goal in mind, then check again.",
    weight: 0.2,
    fields: [
      {
        key: "defuse_objection",
        label: "Objection you expect",
        placeholder: "We do not have the budget this quarter.",
        max: 250,
      },
      {
        key: "defuse_humanize",
        label: "Acknowledge it",
        placeholder: "That is a fair concern, and I would want the same answer in your position.",
        max: 300,
      },
      {
        key: "defuse_explore",
        label: "Explore question",
        placeholder: "What is behind the budget freeze, and what would have to be true to free it up?",
        max: 300,
      },
      {
        key: "defuse_align",
        label: "Tie your answer to their goal",
        placeholder: "If the pilot pays for itself in six weeks, it may fit inside the current budget.",
        multiline: true,
        rows: 3,
        max: 600,
      },
      {
        key: "defuse_check",
        label: "Check question",
        placeholder: "Does that answer the concern, or is there more to it?",
        max: 250,
      },
    ],
  },
  {
    id: "advance",
    title: "Advance",
    aim: "Thank them, recap the goal, ask clearly for the next step, and name the follow-up.",
    weight: 0.15,
    fields: [
      {
        key: "advance_recap",
        label: "Recap and thank you",
        placeholder: "Thank you for walking me through the depot delays. You want deliveries back on schedule by March.",
        multiline: true,
        rows: 3,
        max: 600,
      },
      {
        key: "advance_ask",
        label: "Ask for the next step",
        placeholder: "I am ready to start the pilot next week. Can we get it moving?",
        max: 300,
      },
      {
        key: "advance_next",
        label: "Follow-up already agreed",
        placeholder: "I will send the pilot plan today, ready for your review on Thursday.",
        max: 300,
      },
    ],
  },
];

export const PLAN_MINUTE_OPTIONS = [15, 20, 30, 45, 60, 90] as const;

export type ConversationPlan = {
  customer: string;
  meetingGoal: string;
  theirFocus: string;
  minutes: number;
  fields: Record<string, string>;
};

export const DEFAULT_PLAN: ConversationPlan = {
  customer: "Maya Chen, Northwind Logistics",
  meetingGoal: "Agree to a six-week pilot of the route-planning dashboard",
  theirFocus: "On-time deliveries during the spring peak",
  minutes: 30,
  fields: {
    launch_humanize:
      "Thanks for making the time, Maya. I read about your new depot and wanted to hear how the first weeks have gone.",
    launch_focus:
      "I would like to understand what is slowing deliveries, share one idea, and get your view on whether it is worth a pilot.",
    launch_time: "You have 30 minutes booked. Is that still good, and is there anything you need to add to the agenda?",
    unlock_business:
      "What is slowing deliveries down during the peak?\nHow do you measure on-time delivery today?\nWhere does the process break first when a route changes?",
    unlock_you:
      "What happens to your team and your drivers when a delivery runs late?\nHow is the pressure showing up for you this quarter?",
    unlock_research:
      "Have you looked into this already, with an AI tool or another source?\nWhat did you find that was useful?\nWhat is your own view so far?",
    align_frame:
      "You told me you need late deliveries under control before the spring peak, without adding drivers. You also want your team to stop firefighting every morning.",
    align_labels:
      "See delays early: a live map flags at-risk routes each morning.\nFewer calls: customers get an updated arrival time automatically.\nFaster handovers: drivers see route changes on their phones.",
    align_proof: "Two depots of similar size cut late deliveries by a third within their first six weeks.",
    align_check: "How does that match what you need so far?",
    defuse_objection: "We do not have the budget this quarter.",
    defuse_humanize: "That is a fair concern, and I would want the same answer in your position.",
    defuse_explore: "What is behind the budget freeze, and what would have to be true to free it up?",
    defuse_align:
      "If the pilot pays for itself in six weeks through fewer failed deliveries and fewer emergency hires, it may fit inside the current budget. We can start with one depot and review the numbers together.",
    defuse_check: "Does that answer the concern, or is there more to it?",
    advance_recap:
      "Thank you for walking me through the depot delays and what the peak means for your team. You want deliveries back on schedule by March, with a decision before 1 February.",
    advance_ask: "I am ready to start the pilot next week. Can we get it moving?",
    advance_next: "I will send the one-page pilot plan today, ready for your review on Thursday at 10:00.",
  },
};

export function sanitizeMinutes(value: unknown): number {
  if (value === "" || value === null || value === undefined) return 30;
  const number = Math.round(Number(value));
  if (!Number.isFinite(number)) return 30;
  return Math.max(5, Math.min(240, number));
}

/** A blank plan with the default time and no text, for a fresh start. */
export function blankPlan(): ConversationPlan {
  const fields: Record<string, string> = {};
  for (const stage of PLAN_STAGES) for (const field of stage.fields) fields[field.key] = "";
  return { customer: "", meetingGoal: "", theirFocus: "", minutes: 30, fields };
}

/** Trims every value and keeps each field within its limit. */
export function sanitizePlan(plan: ConversationPlan): ConversationPlan {
  const fields: Record<string, string> = {};
  for (const stage of PLAN_STAGES) {
    for (const field of stage.fields) {
      fields[field.key] = cleanField(plan?.fields?.[field.key], field.max, Boolean(field.multiline));
    }
  }
  return {
    customer: cleanField(plan?.customer, 120, false),
    meetingGoal: cleanField(plan?.meetingGoal, 200, false),
    theirFocus: cleanField(plan?.theirFocus, 200, false),
    minutes: sanitizeMinutes(plan?.minutes),
    fields,
  };
}

/**
 * Splits the booked minutes across the five stages by weight. Every stage gets
 * at least one minute and the total always equals the rounded input.
 */
export function stageTimeBudget(minutes: number): Record<SalesStageId, number> {
  const total = sanitizeMinutes(minutes);
  const weights: Record<SalesStageId, number> = { launch: 0.1, unlock: 0.3, align: 0.25, defuse: 0.2, advance: 0.15 };
  const parts = SALES_STAGE_ORDER.map((id) => {
    const exact = total * weights[id];
    const base = Math.floor(exact);
    return { id, base, frac: exact - base };
  });
  const result: Record<SalesStageId, number> = { launch: 0, unlock: 0, align: 0, defuse: 0, advance: 0 };
  for (const part of parts) result[part.id] = Math.max(1, part.base);
  // At 5 minutes or more the minimums fit within the total, so only spare minutes remain.
  let left = total - SALES_STAGE_ORDER.reduce((sum, id) => sum + result[id], 0);
  const order = [...parts].sort(
    (a, b) =>
      b.frac - a.frac || weights[b.id] - weights[a.id] || SALES_STAGE_ORDER.indexOf(a.id) - SALES_STAGE_ORDER.indexOf(b.id)
  );
  for (const part of order) {
    if (left <= 0) break;
    result[part.id] += 1;
    left -= 1;
  }
  return result;
}

/** Splits a field into clean lines, without a leading dash or bullet. */
export function planLines(value: string): string[] {
  return value
    .split(/\n+/)
    .map((line) => line.replace(/^\s*[-*•]\s*/, "").trim())
    .filter(Boolean);
}

function markdownField(label: string, value: string): string {
  const lines = planLines(value);
  if (lines.length === 0) return `**${label}:** _Not filled in yet._`;
  if (lines.length > 1) return `**${label}:**\n${lines.map((line) => `- ${line}`).join("\n")}`;
  return `**${label}:** ${lines[0]}`;
}

/** Builds a Markdown copy of the plan with stage time budgets. */
export function buildConversationPlanMarkdown(plan: ConversationPlan): string {
  const clean = sanitizePlan(plan);
  const budget = stageTimeBudget(clean.minutes);
  const lines: string[] = [];
  lines.push(`# Conversation plan: ${clean.customer || "New customer"}`);
  lines.push("");
  lines.push(`**Meeting goal:** ${clean.meetingGoal || "_Not filled in yet._"}`);
  lines.push(`**What matters to them:** ${clean.theirFocus || "_Not filled in yet._"}`);
  lines.push(`**Time booked:** ${clean.minutes} minutes`);
  PLAN_STAGES.forEach((stage, index) => {
    lines.push("");
    lines.push(`## ${index + 1}. ${stage.title} (about ${budget[stage.id]} min)`);
    lines.push(`_${stage.aim}_`);
    lines.push("");
    for (const field of stage.fields) {
      lines.push(markdownField(field.label, clean.fields[field.key] ?? ""));
      lines.push("");
    }
  });
  lines.push("---");
  lines.push("Ask before you tell. Check agreement before you move on. End every stage with a question.");
  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd()}\n`;
}

export function planFileName(plan: ConversationPlan): string {
  const customer = sanitizePlan(plan).customer.split(",")[0] ?? "";
  return `${salesFileSlug(customer, "conversation")}-plan.md`;
}

const PLAN_STAGE_FOCUS_KEYS: Record<SalesStageId, string> = {
  launch: "launch_humanize",
  unlock: "unlock_business",
  align: "align_frame",
  defuse: "defuse_check",
  advance: "advance_ask",
};

/** The first planned line for each stage, used to compare a plan with a review. */
export function planLinesByStage(plan: ConversationPlan): Record<SalesStageId, string> {
  const clean = sanitizePlan(plan);
  const result: Record<SalesStageId, string> = { launch: "", unlock: "", align: "", defuse: "", advance: "" };
  for (const id of Object.keys(PLAN_STAGE_FOCUS_KEYS) as SalesStageId[]) {
    result[id] = planLines(clean.fields[PLAN_STAGE_FOCUS_KEYS[id]] ?? "")[0] ?? "";
  }
  return result;
}

/** A short agenda for a calendar invite: goal, time and one focus line per stage. */
export function buildAgendaText(plan: ConversationPlan): string {
  const clean = sanitizePlan(plan);
  const budget = stageTimeBudget(clean.minutes);
  const focus = planLinesByStage(clean);
  const lines: string[] = [
    `Conversation plan: ${clean.meetingGoal || "Customer meeting"}`,
    `With: ${clean.customer || "New customer"}`,
    `Time: ${clean.minutes} minutes`,
  ];
  PLAN_STAGES.forEach((stage, index) => {
    lines.push(`${index + 1}. ${stage.title} (${budget[stage.id]} min)`);
    if (focus[stage.id]) lines.push(`   ${focus[stage.id]}`);
  });
  return `${lines.join("\n")}\n`;
}

/** Seconds as m:ss, such as 65 -> "1:05". */
export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

const PRACTICE_SCENARIO: Record<SalesStageId, ObjectionId> = {
  launch: "timing",
  unlock: "competitor",
  align: "fit",
  defuse: "trust",
  advance: "price",
};

/** The objection scenario that best matches a weak meeting stage. */
export function practiceScenarioForStage(stageId: SalesStageId): ObjectionId {
  return PRACTICE_SCENARIO[stageId];
}

/* ------------------------------------------------------------------ */
/* 3. Objection Rehearsal                                              */
/* ------------------------------------------------------------------ */

export type ObjectionId = "price" | "timing" | "fit" | "competitor" | "trust" | "politics" | "custom";

export type ObjectionScenario = {
  id: ObjectionId;
  label: string;
  customer: string;
  opener: string;
  /** What the customer says when your reply scores 60 or more. */
  softReply: string;
  /** What the customer says when your reply scores under 60. */
  hardReply: string;
  hint: string;
  modelReply: string;
  benefitWords: string[];
  tip: string;
};

export type ObjectionCheckId = "acknowledge" | "question" | "open" | "result" | "next";

export type ObjectionCheck = {
  id: ObjectionCheckId;
  label: string;
  pass: boolean;
  note: string;
  /** The exact words in the reply that passed the check, when it passed. */
  evidence: string | null;
};

export type ObjectionEvaluation = {
  /** 0 to 100, in steps of 20. */
  score: number;
  level: "strong" | "good" | "needs-work";
  checks: ObjectionCheck[];
  tips: string[];
};

export const OBJECTION_SCENARIOS: ObjectionScenario[] = [
  {
    id: "price",
    label: "Price",
    customer: "Jordan, budget owner",
    opener: "Your quote is higher than what we planned to spend.",
    softReply: "That is fair. If the first phase stays inside our budget, I can take it to finance.",
    hardReply: "Honestly, the number is the problem. I have a cheaper quote on my desk.",
    hint: "Name the concern, ask what would make the cost worthwhile, and end with a check question.",
    modelReply:
      "I hear you. Cost is a fair concern, and I want the numbers to make sense for your team. What would the extra spend need to return for this to feel like an easy yes? A six-week pilot usually saves about ten hours a week in planning time, which pays for itself before the end of the quarter. Would that be worth a closer look?",
    benefitWords: ["save", "pays for itself", "return", "hours", "budget", "cost", "quarter"],
    tip: "Tie the price to a result the customer already said they want.",
  },
  {
    id: "timing",
    label: "Timing",
    customer: "Sam, operations lead",
    opener: "We are not ready to start anything until next year.",
    softReply: "That makes sense. If a short planning call helps us start faster in January, I am open to it.",
    hardReply: "I do not see the point of talking more this year. Let us leave it until January.",
    hint: "Accept the timing, ask what would need to change, and offer one small next step.",
    modelReply:
      "I understand. Timing can make or break a project. What would need to change on your side for a start this quarter to be possible? Teams that begin now often free up budget for next year by getting ahead of the busy season. What are your thoughts on a short planning call before you commit?",
    benefitWords: ["free up budget", "avoid", "busy season", "next year", "this quarter", "planning"],
    tip: "Do not argue with the calendar. Ask what would make an earlier start useful.",
  },
  {
    id: "fit",
    label: "Fit",
    customer: "Priya, small business owner",
    opener: "Our team is too small for a tool like this.",
    softReply: "That helps. I did not want another tool that needs a full-time owner.",
    hardReply: "It sounds like a lot of work for a team our size. I am not sure it is for us.",
    hint: "Show that you heard the worry, ask what would make it simple, and name one concrete proof.",
    modelReply:
      "Thanks for being direct. You need something that fits a small team, not extra work. What would make this feel simple enough for your team to run on their own? The setup takes one afternoon, and most small teams are live in a week. Shall we look at a short walkthrough together?",
    benefitWords: ["small team", "one afternoon", "live in a week", "simple", "easy", "setup"],
    tip: "Replace big claims with one small, specific proof.",
  },
  {
    id: "competitor",
    label: "Competitor",
    customer: "Alex, head of sales",
    opener: "We already have a proposal from another vendor that looks better on paper.",
    softReply: "That is fair. A side-by-side would help me see what I am missing.",
    hardReply: "The other proposal already does what we need. I am not sure there is much to compare.",
    hint: "Respect their process, ask what matters most, then ask to compare side by side.",
    modelReply:
      "That makes sense. You should compare your options carefully. What matters most to you when you compare the two proposals? Customers who choose us often stay because setup is quicker and support answers within the hour. Would a side-by-side comparison help your team decide?",
    benefitWords: ["quicker", "support", "compare", "comparison", "setup", "within the hour"],
    tip: "Never put down the other vendor. Ask what the decision will be judged on.",
  },
  {
    id: "trust",
    label: "Trust",
    customer: "Dana, new prospect",
    opener: "We have never worked with you before, so I am not sure we can rely on your team.",
    softReply: "That is reasonable. A small pilot with clear checkpoints would help me feel better about it.",
    hardReply: "Trust is the issue. We have been burned before by a new supplier.",
    hint: "Name the risk, ask what would build confidence, and propose a small step with clear checkpoints.",
    modelReply:
      "I appreciate you saying that. Trust has to be earned, especially with a new partner. What would give you confidence that we can deliver? You could start with a small pilot with clear milestones and a review after two weeks. Would that help you feel confident enough to try it?",
    benefitWords: ["confidence", "deliver", "pilot", "milestones", "review", "trust"],
    tip: "Offer a small step that lowers the risk instead of asking for trust.",
  },
  {
    id: "politics",
    label: "Internal politics",
    customer: "Morgan, project lead",
    opener: "I think it is a strong idea, but I cannot get my boss to approve it.",
    softReply: "That would help. A one-page summary I can share with my boss would make the conversation easier.",
    hardReply: "My boss will not sign off on this. I cannot push it further.",
    hint: "Thank them for being open, ask what their boss needs, and offer help with that step.",
    modelReply:
      "Thank you for telling me that. Getting approval from your boss is a real step. What would your boss need to see or hear to feel good about this? If it helps, I can prepare a one-page summary with the costs and expected results for you to share. Can we set a time to review it before your next meeting with them?",
    benefitWords: ["summary", "results", "costs", "approval", "one-page", "review"],
    tip: "Make your champion's next conversation with their boss easier.",
  },
];

export function findObjectionScenario(id: ObjectionId): ObjectionScenario {
  return OBJECTION_SCENARIOS.find((scenario) => scenario.id === id) ?? OBJECTION_SCENARIOS[0];
}

export function nextObjectionId(id: ObjectionId): ObjectionId {
  const index = OBJECTION_SCENARIOS.findIndex((scenario) => scenario.id === id);
  return OBJECTION_SCENARIOS[(index + 1) % OBJECTION_SCENARIOS.length].id;
}

const OBJECTION_CHECK_LABELS: Record<ObjectionCheckId, string> = {
  acknowledge: "Acknowledge the concern",
  question: "Ask a question",
  open: "Ask an open question",
  result: "Link to a result",
  next: "End with a check or next step",
};

const ACK_RE =
  /\b(i (understand|hear|appreciate|get|see|know)|that(?:'s| is) (?:a )?(?:fair|understandable|valid|reasonable|real|tough|hard|big|good)|that makes sense|makes sense|i can see why|it sounds like|sounds like|thank(?:s| you) for (?:sharing|telling|being|raising)|i(?:'d| would) feel the same|fair (?:point|enough|question)|you(?:'re| are) right)\b/i;

const OPEN_RE =
  /^(?:(?:and|so|but|then)\s+)?(?:what|how|which|when|why|who|where|in what way|tell me|help me understand|walk me through|(?:can|could|would) you (?:tell|share|help|walk|describe|explain)|what if|where do|where would|who else|when would|why do|why would)\b/i;

const OUTCOME_RE =
  /\b(save|saves|saving|saved|cost|costs|faster|quick|quicker|revenue|risk|growth|deadline|goal|result|results|return|budget|support|simpl\w*|reduce|increase|easier|value|outcome|deliver\w*|payback|pay back|pays for itself|pay for itself|on time|hours|days|weeks|months|percent|%|\$|€|£)\b/i;

const NEXT_STEP_RE =
  /\b(what do you think|what are your thoughts|how does that (?:sound|look|work|land)|does that (?:work|make sense|address|answer|help|cover|match)|would that (?:work|help|address|be|make sense)|would (?:a|an|it|that) [^?]{0,60}\b(?:help|work|be useful)|what would (?:make|help|give)|shall we|can we|should we|could we|are you (?:ready|open|comfortable)|do you want to|ready to (?:start|move|proceed)|is that (?:fair|something|a good|okay|ok)|do i have your|next step|where do we go|can i (?:send|share|book|set up|count)|may i (?:send|share|book|set up))\b/i;

function splitSentences(text: string): string[] {
  return (
    text
      .replace(/\s+/g, " ")
      .trim()
      .match(/[^.!?]+[.!?]*/g)
      ?.map((part) => part.trim())
      .filter(Boolean) ?? []
  );
}

/**
 * Checks a reply against five habits: acknowledge, ask a question, make it an
 * open question, link the answer to a result, and end with a check or next
 * step. Rule-based, so the same reply always gets the same feedback.
 */
export function evaluateObjectionReply(reply: string, scenario: ObjectionScenario): ObjectionEvaluation {
  const text = String(reply ?? "").replace(/\s+/g, " ").trim();
  const sentences = splitSentences(text);
  const questions = sentences
    .filter((sentence) => sentence.endsWith("?"))
    .map((sentence) => sentence.replace(/\?+$/, "").trim())
    .filter((sentence) => sentence.split(/\s+/).length >= 2);
  const lastSentence = sentences[sentences.length - 1] ?? "";

  const ackMatch = text.match(ACK_RE);
  const acknowledged = Boolean(ackMatch);
  const askedQuestion = questions.length > 0;
  const openQuestion = questions.find((question) => OPEN_RE.test(question)) ?? null;
  const askedOpen = openQuestion !== null;
  const resultWords = scenario.benefitWords.filter((word) => text.toLowerCase().includes(word.toLowerCase()));
  const resultMatch = resultWords[0] ?? text.match(OUTCOME_RE)?.[0] ?? null;
  const linkedToResult = text.length >= 50 && resultMatch !== null;
  const endedWithCheck = lastSentence.endsWith("?") && NEXT_STEP_RE.test(lastSentence);

  const checks: ObjectionCheck[] = [
    {
      id: "acknowledge",
      label: OBJECTION_CHECK_LABELS.acknowledge,
      pass: acknowledged,
      evidence: ackMatch ? ackMatch[0] : null,
      note: acknowledged
        ? "You named their concern before you answered."
        : "Open by naming the concern, such as \"That is a fair concern.\"",
    },
    {
      id: "question",
      label: OBJECTION_CHECK_LABELS.question,
      pass: askedQuestion,
      evidence: askedQuestion ? `${questions[0]}?` : null,
      note: askedQuestion
        ? `You asked ${questions.length} question${questions.length === 1 ? "" : "s"}.`
        : "Information alone rarely settles an objection. Ask a question first.",
    },
    {
      id: "open",
      label: OBJECTION_CHECK_LABELS.open,
      pass: askedOpen,
      evidence: openQuestion ? `${openQuestion}?` : null,
      note: askedOpen
        ? "An open question invites the customer to explain."
        : "Ask what, how or what would help, not only a yes-or-no question.",
    },
    {
      id: "result",
      label: OBJECTION_CHECK_LABELS.result,
      pass: linkedToResult,
      evidence: linkedToResult ? resultMatch : null,
      note: linkedToResult
        ? "Your reply links to a result the customer cares about."
        : "Tie your answer to an outcome: time, cost, risk or their goal.",
    },
    {
      id: "next",
      label: OBJECTION_CHECK_LABELS.next,
      pass: endedWithCheck,
      evidence: endedWithCheck ? lastSentence : null,
      note: endedWithCheck
        ? "You ended on a question that checks agreement or the next step."
        : "End on a question mark: ask what they think or propose the next step.",
    },
  ];

  const passed = checks.filter((check) => check.pass).length;
  const score = passed * 20;
  const level: ObjectionEvaluation["level"] = score >= 100 ? "strong" : score >= 60 ? "good" : "needs-work";
  const tips: string[] = [scenario.tip];
  if (/\bbut\b/i.test(text)) tips.push("You used \"but\". Swap it for \"and\" so the first point is not cancelled.");
  const wordCount = text ? text.split(/\s+/).length : 0;
  if (wordCount > 110) tips.push("A shorter reply is easier to answer. Trim it to three or four sentences.");
  if (wordCount > 0 && wordCount < 10) tips.push("Give one clear point, a question and a check. Aim for 25 to 60 words.");

  return { score, level, checks, tips };
}

/** The customer's next line: softer when the reply scored 60 or more. */
export function customerFollowUp(scenario: ObjectionScenario, score: number): string {
  return score >= 60 ? scenario.softReply : scenario.hardReply;
}

/** Builds a practice case from the user's own objection and outcome. */
export function buildCustomObjectionScenario(input: {
  name?: string;
  objection: string;
  outcome?: string;
}): ObjectionScenario | null {
  const objection = cleanField(input?.objection, 300, false);
  if (!objection) return null;
  const name = cleanField(input?.name, 60, false);
  const outcome = cleanField(input?.outcome, 160, false);
  const benefitWords = outcome
    .split(/[,;]+/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 3)
    .slice(0, 8);
  return {
    id: "custom",
    label: "Your own",
    customer: name || "Your customer",
    opener: objection,
    softReply: "That helps. Tell me more about how that would work for us.",
    hardReply: "I am not sure that answers my concern. What would you do next?",
    hint: "Name the concern, link your answer to the result they care about, and end with a question.",
    modelReply: "",
    benefitWords,
    tip: outcome
      ? `Tie your answer to the result they named: ${outcome}.`
      : "Tie your answer to a result the customer cares about.",
  };
}

/** Plain-text feedback with the exact words that passed each check. */
export function objectionFeedbackText(evaluation: ObjectionEvaluation, scenario: ObjectionScenario): string {
  const levelText =
    evaluation.level === "strong" ? "Strong reply" : evaluation.level === "good" ? "Good reply" : "Keep going";
  const lines = [
    `Objection practice: ${scenario.label}`,
    `Customer: ${scenario.customer}`,
    `What they said: ${scenario.opener}`,
    "",
    `Score: ${evaluation.score}/100 (${levelText})`,
    "",
    "Checks:",
    ...evaluation.checks.map(
      (check) =>
        `${check.pass ? "[x]" : "[ ]"} ${check.label} — ${check.note}${
          check.pass && check.evidence ? ` ("${check.evidence}")` : ""
        }`
    ),
    "",
    "Coaching tips:",
    ...evaluation.tips.map((tip) => `- ${tip}`),
  ];
  return `${lines.join("\n")}\n`;
}

export type ObjectionRecord = { rounds: number; best: number; last: number };
export type ObjectionHistory = Record<string, ObjectionRecord>;
const OBJECTION_HISTORY_IDS: ObjectionId[] = ["price", "timing", "fit", "competitor", "trust", "politics", "custom"];

/** Reads saved practice records. Broken entries are dropped. */
export function parseObjectionHistory(raw: string | null): ObjectionHistory {
  if (!raw) return {};
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data)) return {};
    const source = data as Record<string, unknown>;
    const history: ObjectionHistory = {};
    for (const id of OBJECTION_HISTORY_IDS) {
      const item = source[id];
      if (!item || typeof item !== "object") continue;
      const record = item as Partial<ObjectionRecord>;
      const rounds = Number(record.rounds);
      if (!Number.isFinite(rounds) || rounds < 1) continue;
      history[id] = {
        rounds: Math.min(999, Math.round(rounds)),
        best: clampPercent(record.best),
        last: clampPercent(record.last),
      };
    }
    return history;
  } catch {
    return {};
  }
}

/** Adds one attempt and keeps the best score for that objection. */
export function recordObjectionResult(
  history: ObjectionHistory,
  id: ObjectionId,
  score: number
): ObjectionHistory {
  const safe = clampPercent(score);
  const previous = history[id];
  return {
    ...history,
    [id]: { rounds: (previous?.rounds ?? 0) + 1, best: Math.max(previous?.best ?? 0, safe), last: safe },
  };
}

/* ------------------------------------------------------------------ */
/* 4. Meeting Mirror                                                   */
/* ------------------------------------------------------------------ */

export type ReviewStage = {
  id: SalesStageId;
  title: string;
  items: string[];
  practices: string[];
};

export const REVIEW_SCALE: { value: number; label: string }[] = [
  { value: 0, label: "Not yet" },
  { value: 1, label: "A little" },
  { value: 2, label: "Partly" },
  { value: 3, label: "Mostly" },
  { value: 4, label: "Yes" },
];

export const REVIEW_STAGES: ReviewStage[] = [
  {
    id: "launch",
    title: "Launch",
    items: [
      "I opened with a real connection, not just surface small talk.",
      "I shared an agenda and checked it with them.",
      "I respected their time and kept to the point.",
    ],
    practices: [
      "Write one sincere opening line and one agenda question before your next call. Ask if anything needs to be added.",
      "Open your next meeting with a time check: \"You have 30 minutes. Does that still work?\"",
    ],
  },
  {
    id: "unlock",
    title: "Unlock",
    items: [
      "I asked about their business goals before I presented.",
      "I asked how the issue affects them or their team personally.",
      "I asked about the research they had already done, if any.",
    ],
    practices: [
      "Write three open questions before your next call: two about the business goal and one about the impact on the person.",
      "Ask \"What have you found so far, and what is your own view?\" before you share your view.",
    ],
  },
  {
    id: "align",
    title: "Align",
    items: [
      "I framed my idea around their goal, in their words.",
      "I tied each part of my idea to a clear benefit.",
      "I checked agreement before moving on.",
    ],
    practices: [
      "Write one sentence that frames their goal before you present. Start with \"You told me...\"",
      "After each main point, ask a check question: \"How does that match what you need?\"",
    ],
  },
  {
    id: "defuse",
    title: "Defuse",
    items: [
      "I stayed calm and let them finish.",
      "I asked what was behind the objection before I answered.",
      "I answered without \"but\" or blame, then checked again.",
    ],
    practices: [
      "When an objection comes, pause for two seconds and ask: \"What is behind that for you?\"",
      "Replace \"but\" with \"and\", then end your answer with \"Does that address the concern?\"",
    ],
  },
  {
    id: "advance",
    title: "Advance",
    items: [
      "I recapped their goal and my commitment.",
      "I clearly asked for the next step.",
      "I set a specific date and owner for what happens next.",
    ],
    practices: [
      "Write your ask line before the call: \"We are ready to start. Can we move ahead?\"",
      "End every meeting by naming the next step, the owner and the date out loud.",
    ],
  },
];

export const REVIEW_ITEM_COUNT = REVIEW_STAGES.reduce((sum, stage) => sum + stage.items.length, 0);

export type ReviewStageScore = { id: SalesStageId; title: string; score: number };

export type ReviewSummary = {
  overall: number;
  stages: ReviewStageScore[];
  strengths: ReviewStageScore[];
  gaps: ReviewStageScore[];
  focus: string;
  actions: string[];
};

/** Turns 15 ratings (0 to 4) into stage scores, strengths, gaps and actions. */
export function summarizeReview(ratings: (number | null | undefined)[]): ReviewSummary | null {
  if (!Array.isArray(ratings) || ratings.length < REVIEW_ITEM_COUNT) return null;
  let cursor = 0;
  let total = 0;
  const stages: ReviewStageScore[] = [];
  for (const stage of REVIEW_STAGES) {
    let sum = 0;
    for (let index = 0; index < stage.items.length; index += 1) {
      const value = ratings[cursor];
      if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 4) return null;
      sum += value;
      total += value;
      cursor += 1;
    }
    stages.push({ id: stage.id, title: stage.title, score: Math.round((sum / (stage.items.length * 4)) * 100) });
  }
  const overall = Math.round((total / (REVIEW_ITEM_COUNT * 4)) * 100);
  const strengths = [...stages].filter((stage) => stage.score >= 70).sort((a, b) => b.score - a.score);
  const ascending = [...stages].sort((a, b) => a.score - b.score);
  const gaps = ascending.filter((stage) => stage.score < 70);
  const focusStages = (gaps.length > 0 ? gaps : [ascending[0]]).slice(0, 2);
  const actions = focusStages.map((stage) => {
    const def = REVIEW_STAGES.find((item) => item.id === stage.id) ?? REVIEW_STAGES[0];
    return `${stage.title}: ${def.practices[0]}`;
  });
  const focus =
    gaps.length > 0
      ? `This week: practise ${ascending[0].title} in your next customer call.`
      : "Strong meeting. Keep the habits and pick one stage to sharpen with a teammate.";
  return { overall, stages, strengths, gaps, focus, actions };
}

/** Plain-text review for copying or download. */
export function reviewToText(summary: ReviewSummary, meta: { meeting?: string; note?: string } = {}): string {
  const meeting = (meta.meeting ?? "").trim() || "Untitled meeting";
  const note = (meta.note ?? "").trim();
  const lines: string[] = [
    "Meeting Mirror review",
    `Meeting: ${meeting}`,
    `Overall: ${summary.overall}/100`,
    "",
    "Stage scores:",
    ...summary.stages.map((stage) => `- ${stage.title}: ${stage.score}/100`),
    "",
    `What worked: ${summary.strengths.length > 0 ? summary.strengths.map((s) => `${s.title} (${s.score})`).join(", ") : "Nothing scored 70 or more yet."}`,
    `What to improve: ${summary.gaps.length > 0 ? summary.gaps.map((s) => `${s.title} (${s.score})`).join(", ") : "No stage under 70."}`,
    "",
    "Action plan:",
    ...summary.actions.map((action, index) => `${index + 1}. ${action}`),
    "",
    `Weekly focus: ${summary.focus}`,
    "",
    `One thing I will do differently: ${note || "Not written yet."}`,
  ];
  return `${lines.join("\n")}\n`;
}

export type ReviewHistoryEntry = {
  id: string;
  date: string;
  meeting: string;
  overall: number;
  scores: Record<SalesStageId, number>;
  focus: string;
};

function clampPercent(value: unknown): number {
  const number = Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(100, Math.round(number)));
}

/** Rebuilds one saved review from unknown data, or null when it is not valid. */
export function sanitizeHistoryEntry(input: unknown): ReviewHistoryEntry | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  const didString = ["id", "date", "meeting"].every((key) => typeof raw[key] === "string");
  if (!didString) return null;
  const rawScores = raw.scores && typeof raw.scores === "object" ? (raw.scores as Record<string, unknown>) : null;
  if (!rawScores) return null;
  const scores: Record<SalesStageId, number> = { launch: 0, unlock: 0, align: 0, defuse: 0, advance: 0 };
  for (const id of SALES_STAGE_ORDER) scores[id] = clampPercent(rawScores[id]);
  const date = String(raw.date).trim().slice(0, 10) || "1970-01-01";
  const id = String(raw.id).trim().slice(0, 60) || `entry-${date}`;
  return {
    id,
    date,
    meeting: String(raw.meeting).trim().slice(0, 120) || "Untitled meeting",
    overall: clampPercent(raw.overall),
    scores,
    focus: typeof raw.focus === "string" ? raw.focus.trim().slice(0, 400) : "",
  };
}

/** The number of saved reviews kept in the browser. */
export const MAX_REVIEW_HISTORY = 30;

export function parseReviewHistory(raw: string | null): ReviewHistoryEntry[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(sanitizeHistoryEntry)
      .filter((entry): entry is ReviewHistoryEntry => entry !== null)
      .slice(0, MAX_REVIEW_HISTORY);
  } catch {
    return [];
  }
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, "\"\"")}"` : text;
}

/** CSV export for saved reviews, newest first as stored. */
export function historyToCsv(entries: ReviewHistoryEntry[]): string {
  const header = ["Date", "Meeting", "Overall", "Launch", "Unlock", "Align", "Defuse", "Advance", "Focus"];
  const rows = entries.map((entry) =>
    [
      entry.date,
      entry.meeting,
      entry.overall,
      entry.scores.launch,
      entry.scores.unlock,
      entry.scores.align,
      entry.scores.defuse,
      entry.scores.advance,
      entry.focus,
    ]
      .map(csvCell)
      .join(",")
  );
  return `${[header.join(","), ...rows].join("\r\n")}\r\n`;
}

/* Transcript scan */

export type TranscriptScan = {
  words: number;
  questions: number;
  questionsPer100: number;
  youShare: number;
  butCount: number;
  empathyTotal: number;
  nextStepTotal: number;
  /** Share of words spoken by the seller, when lines carry speaker labels. */
  talkShare: number | null;
  score: number;
  tips: string[];
};

const EMPATHY_PHRASES = [
  "i understand",
  "i hear you",
  "i appreciate",
  "that makes sense",
  "how do you feel",
  "how is that impacting",
  "that sounds",
  "i can see why",
  "thank you for sharing",
  "thank you for telling",
  "i can imagine",
  "that must be",
];

const NEXT_STEP_PHRASES = [
  "next step",
  "what do you think",
  "what are your thoughts",
  "does that work",
  "does that make sense",
  "how does that sound",
  "shall we",
  "can we",
  "would that work",
  "are you ready",
  "ready to start",
  "move forward",
  "get started",
  "schedule a",
  "set up a time",
  "send the proposal",
  "go ahead",
  "do we have a deal",
];

function countPhrase(text: string, phrase: string): number {
  let count = 0;
  let from = 0;
  while (from < text.length) {
    const index = text.indexOf(phrase, from);
    if (index === -1) break;
    count += 1;
    from = index + phrase.length;
  }
  return count;
}

function countPhrases(text: string, phrases: string[]): number {
  return phrases.reduce((sum, phrase) => sum + countPhrase(text, phrase), 0);
}

const SELLER_LABELS = new Set(["seller", "salesperson", "sales rep", "sales", "rep", "consultant", "advisor", "me", "you"]);
const BUYER_LABELS = new Set(["customer", "buyer", "client", "prospect", "them"]);

/** Splits lines like "Seller: ..." and "Customer: ..." into two sides, when labels exist. */
function splitSpeakers(text: string): { seller: string; buyer: string; labeled: boolean } {
  const seller: string[] = [];
  const buyer: string[] = [];
  let current: "seller" | "buyer" | null = null;
  let labeled = false;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = line.match(/^([A-Za-z][A-Za-z .'/-]{0,24}?)\s*:\s*(.*)$/);
    const name = match?.[1]?.trim().toLowerCase() ?? "";
    if (match && SELLER_LABELS.has(name)) {
      current = "seller";
      labeled = true;
      if (match[2].trim()) seller.push(match[2].trim());
      continue;
    }
    if (match && BUYER_LABELS.has(name)) {
      current = "buyer";
      labeled = true;
      if (match[2].trim()) buyer.push(match[2].trim());
      continue;
    }
    if (current === "buyer") buyer.push(line);
    else seller.push(line);
  }
  if (!labeled) return { seller: text, buyer: "", labeled: false };
  return { seller: seller.join(" "), buyer: buyer.join(" "), labeled: true };
}

function countWords(text: string): number {
  return (text.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) ?? []).length;
}

/** Measures a sales transcript and returns simple tips based on writing rules. */
export function scanTranscript(text: string): TranscriptScan {
  const raw = String(text ?? "");
  const speakers = splitSpeakers(raw);
  const normalized = raw.replace(/\s+/g, " ").trim();
  const sellerText = speakers.labeled ? speakers.seller.replace(/\s+/g, " ").trim() : normalized;
  const buyerText = speakers.labeled ? speakers.buyer.replace(/\s+/g, " ").trim() : "";
  const lower = sellerText.toLowerCase();
  const sellerWords = countWords(sellerText);
  const words = speakers.labeled ? sellerWords + countWords(buyerText) : sellerWords;
  const questions = (sellerText.match(/\?/g) ?? []).length;
  const youWords = (sellerText.match(/\b(?:you|your|yours|yourself)\b/gi) ?? []).length;
  const iWords = (sellerText.match(/\b(?:i|we|our|us|my|me|ours)\b/gi) ?? []).length;
  const butCount = (sellerText.match(/\bbut\b/gi) ?? []).length;
  const empathyTotal = countPhrases(lower, EMPATHY_PHRASES);
  const nextStepTotal = countPhrases(lower, NEXT_STEP_PHRASES);
  const questionsPer100 = sellerWords > 0 ? Math.round((questions / sellerWords) * 1000) / 10 : 0;
  const youShare = youWords + iWords > 0 ? Math.round((youWords / (youWords + iWords)) * 100) : 0;
  const talkShare = speakers.labeled && words > 0 ? Math.round((sellerWords / words) * 100) : null;

  if (words < 20) {
    return {
      words,
      questions,
      questionsPer100,
      youShare,
      butCount,
      empathyTotal,
      nextStepTotal,
      talkShare,
      score: 0,
      tips: ["Paste at least 20 words of a conversation to get a useful scan."],
    };
  }

  let score = 0;
  score += questionsPer100 >= 2 ? 20 : questionsPer100 >= 1 ? 10 : 0;
  score += empathyTotal >= 2 ? 25 : empathyTotal === 1 ? 15 : 0;
  score += youShare >= 60 ? 20 : youShare >= 45 ? 10 : 0;
  score += nextStepTotal >= 2 ? 20 : nextStepTotal === 1 ? 12 : 0;
  score += butCount === 0 ? 15 : butCount <= 2 ? 7 : 0;

  const tips: string[] = [];
  if (questionsPer100 < 1.5) {
    tips.push("Ask more questions. Aim for about two questions per 100 words, before you present.");
  }
  if (empathyTotal === 0) {
    tips.push("Add an empathy line, such as \"That makes sense\" or \"How is that affecting you?\"");
  }
  if (youWords + iWords > 0 && iWords > youWords) {
    tips.push("\"I\" and \"we\" outnumber \"you\". Turn your answers back to their goals.");
  }
  if (butCount > 0) {
    tips.push(`"But" appears ${butCount} time${butCount === 1 ? "" : "s"}. Try "and" so your first point is not cancelled.`);
  }
  if (talkShare !== null && talkShare > 65) {
    tips.push(`You spoke about ${talkShare}% of the words. Aim for 40% to 50% so the customer talks more.`);
  }
  if (nextStepTotal === 0) {
    tips.push("No next-step phrase found. End with a check: \"What do you think?\" or \"Can we book the next call?\"");
  }
  if (tips.length === 0) {
    tips.push("Balanced call. Keep asking questions, naming feelings and checking the next step.");
  }

  return {
    words,
    questions,
    questionsPer100,
    youShare,
    butCount,
    empathyTotal,
    nextStepTotal,
    talkShare,
    score,
    tips,
  };
}

/* ------------------------------------------------------------------ */
/* 5. Customer Clarity Map                                             */
/* ------------------------------------------------------------------ */

export type ClarityMap = {
  customer: string;
  contact: string;
  decisionMakers: string;
  businessGoals: string;
  successLooksLike: string;
  personalStakes: string;
  deadlines: string;
  aiTools: string;
  aiFindings: string;
  doubts: string;
  unknowns: string;
  nextQuestion: string;
  nextStep: string;
};

export type ClaritySectionId = "people" | "goals" | "research" | "open";

export type ClarityFieldDef = {
  key: keyof ClarityMap;
  label: string;
  placeholder: string;
  section: ClaritySectionId;
  multiline?: boolean;
  rows?: number;
  max: number;
  essential?: boolean;
};

export const CLARITY_SECTIONS: { id: ClaritySectionId; title: string; blurb: string }[] = [
  { id: "people", title: "People", blurb: "Who you are meeting and who else has a say." },
  { id: "goals", title: "What they want", blurb: "Their goal in their words, and what is at stake for them." },
  { id: "research", title: "What they already know", blurb: "What they have read or tried, and what they believe." },
  { id: "open", title: "What is still open", blurb: "What you need to confirm and the very next step." },
];

export const CLARITY_FIELDS: ClarityFieldDef[] = [
  {
    key: "customer",
    label: "Customer or company",
    placeholder: "Northwind Logistics",
    section: "people",
    max: 120,
    essential: true,
  },
  { key: "contact", label: "Main contact and role", placeholder: "Maya Chen, Operations Director", section: "people", max: 160 },
  {
    key: "decisionMakers",
    label: "Who decides, and who else is involved",
    placeholder: "Maya recommends; the CFO and Head of Depots approve.",
    section: "people",
    max: 300,
  },
  {
    key: "businessGoals",
    label: "Business goals in their words",
    placeholder: "Cut late deliveries during the spring peak without adding drivers.",
    section: "goals",
    multiline: true,
    rows: 3,
    max: 700,
    essential: true,
  },
  {
    key: "successLooksLike",
    label: "What success looks like",
    placeholder: "On-time deliveries above 95% for six weeks.",
    section: "goals",
    max: 300,
  },
  {
    key: "personalStakes",
    label: "What is at stake for them personally",
    placeholder: "Maya promised the board the delivery fix. A failed peak would hurt her credibility.",
    section: "goals",
    multiline: true,
    rows: 3,
    max: 600,
    essential: true,
  },
  {
    key: "deadlines",
    label: "Deadlines or pressure points",
    placeholder: "Spring peak starts 15 March. A decision is needed by 1 February.",
    section: "goals",
    max: 300,
  },
  {
    key: "aiTools",
    label: "Where they have already looked",
    placeholder: "Compared three routing tools with an AI assistant and read two review sites.",
    section: "research",
    max: 400,
  },
  {
    key: "aiFindings",
    label: "What they found and believe",
    placeholder: "Thinks the cheapest option is enough; worried that bigger tools are complex.",
    section: "research",
    multiline: true,
    rows: 3,
    max: 700,
  },
  {
    key: "doubts",
    label: "Doubts or questions they raised",
    placeholder: "Not sure the data can be ready in time; asked about support during rollout.",
    section: "research",
    multiline: true,
    rows: 2,
    max: 600,
  },
  {
    key: "unknowns",
    label: "What I still need to confirm",
    placeholder: "Who owns the delivery data, and what the current late rate really is.",
    section: "open",
    multiline: true,
    rows: 2,
    max: 600,
  },
  {
    key: "nextQuestion",
    label: "The next question I will ask",
    placeholder: "What happens to your team if the late rate stays the same through the peak?",
    section: "open",
    max: 300,
    essential: true,
  },
  {
    key: "nextStep",
    label: "Next step and date",
    placeholder: "Send a one-page pilot plan by Thursday; call Friday at 10:00.",
    section: "open",
    max: 300,
  },
];

/** Three original questions to help a customer sort through their own research. */
export const RESEARCH_QUESTIONS = [
  "Have you looked into this already, with an AI tool or another source?",
  "What did you find that was useful?",
  "What is your own view so far?",
];

export const DEFAULT_CLARITY: ClarityMap = {
  customer: "Northwind Logistics",
  contact: "Maya Chen, Operations Director",
  decisionMakers: "Maya recommends; the CFO and Head of Depots approve.",
  businessGoals: "Cut late deliveries during the spring peak without adding drivers.",
  successLooksLike: "On-time deliveries above 95% for six weeks.",
  personalStakes:
    "Maya promised the board she would fix deliveries this year. A failed peak would hurt her credibility with the CEO.",
  deadlines: "Spring peak starts 15 March. A decision is needed by 1 February.",
  aiTools: "Compared three routing tools with an AI assistant and read two review sites.",
  aiFindings: "Believes the cheapest option is enough. Worried that bigger tools are complex and slow to set up.",
  doubts: "Not sure the delivery data can be ready in time. Asked about support during rollout.",
  unknowns: "Who owns the delivery data, and what the current late rate really is.",
  nextQuestion: "What happens to your team if the late rate stays the same through the peak?",
  nextStep: "Send a one-page pilot plan by Thursday; call Friday at 10:00.",
};

/** Trims each field and drops extra blank lines. */
export function sanitizeClarityMap(input?: Partial<ClarityMap> | null): ClarityMap {
  const out = {} as ClarityMap;
  for (const field of CLARITY_FIELDS) {
    out[field.key] = cleanField(input?.[field.key], field.max, Boolean(field.multiline));
  }
  return out;
}

/** How much of the map is filled, and which essential fields are still empty. */
export function clarityCompleteness(map: ClarityMap): {
  percent: number;
  filled: number;
  total: number;
  missing: string[];
} {
  const clean = sanitizeClarityMap(map);
  const total = CLARITY_FIELDS.length;
  const filled = CLARITY_FIELDS.filter((field) => clean[field.key].length > 0).length;
  const missing = CLARITY_FIELDS.filter((field) => field.essential && clean[field.key].length === 0).map(
    (field) => field.label
  );
  return { percent: Math.round((filled / total) * 100), filled, total, missing };
}

/** Builds a one-page Markdown brief, with the three research questions included. */
export function buildClarityMarkdown(map: ClarityMap): string {
  const clean = sanitizeClarityMap(map);
  const lines: string[] = [`# Customer clarity map: ${clean.customer || "New customer"}`, ""];
  for (const section of CLARITY_SECTIONS) {
    lines.push(`## ${section.title}`);
    lines.push("");
    const fields = CLARITY_FIELDS.filter((field) => field.section === section.id && clean[field.key].length > 0);
    if (fields.length === 0) {
      lines.push("_Nothing added yet._");
      lines.push("");
    }
    for (const field of fields) {
      lines.push(`**${field.label}:** ${clean[field.key].replace(/\n+/g, " ")}`);
    }
    if (fields.length > 0) lines.push("");
    if (section.id === "research") {
      lines.push("**Questions to ask about their research:**");
      lines.push("");
      RESEARCH_QUESTIONS.forEach((question, index) => lines.push(`${index + 1}. ${question}`));
      lines.push("");
      lines.push("If they have done a lot of research, help them narrow the choices instead of adding more.");
      lines.push("");
    }
  }
  lines.push("---");
  lines.push("Keep the next question in view. Ask it before you make your case.");
  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd()}\n`;
}

export function clarityFileName(map: ClarityMap): string {
  const clean = sanitizeClarityMap(map);
  return `${salesFileSlug(clean.customer, "customer")}-clarity-map.md`;
}

/* Print views: small standalone HTML pages for the browser print dialog. */

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const PRINT_STYLE = `@page{size:A4;margin:12mm}*{box-sizing:border-box}body{margin:0;font:11px/1.4 -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#0f172a}h1{margin:0 0 2mm;font-size:18px}h2{margin:0 0 .6mm;font-size:8.5px;letter-spacing:.07em;text-transform:uppercase;color:#475569}h3{margin:0 0 1mm;font-size:12px}.meta{margin:0 0 2.5mm;color:#475569}.grid{display:grid;grid-template-columns:1fr 1fr;gap:2mm 6mm}.section{break-inside:avoid;margin-bottom:2.5mm}.field{break-inside:avoid;margin-bottom:1.8mm}.field p{margin:0;white-space:pre-line}.field ol{margin:0;padding-left:4mm}.empty{color:#94a3b8}.grid.plan{grid-template-columns:1fr}.section h3 span{font-size:10px;font-weight:400;color:#64748b}.hint{margin-top:3mm;color:#64748b}@media screen{body{padding:16px;max-width:820px;margin:auto}}`;

function printShell(title: string, bodyClass: string, content: string): string {
  return `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(
    title
  )}</title><style>${PRINT_STYLE}</style></head><body class="${bodyClass}">${content}</body></html>`;
}

/** Standalone print page for the Customer Clarity Map brief. */
export function buildClarityPrintHtml(map: ClarityMap): string {
  const clean = sanitizeClarityMap(map);
  const progress = clarityCompleteness(clean);
  const sections = CLARITY_SECTIONS.map((section) => {
    const fields = CLARITY_FIELDS.filter((field) => field.section === section.id)
      .map((field) => {
        const value = clean[field.key];
        return `<div class="field"><h2>${escapeHtml(field.label)}</h2>${
          value ? `<p>${escapeHtml(value)}</p>` : `<p class="empty">Not added yet.</p>`
        }</div>`;
      })
      .join("");
    const questions =
      section.id === "research"
        ? `<div class="field"><h2>Questions to ask about their research</h2><ol>${RESEARCH_QUESTIONS.map(
            (question) => `<li>${escapeHtml(question)}</li>`
          ).join("")}</ol></div>`
        : "";
    return `<section class="section"><h3>${escapeHtml(section.title)}</h3>${fields}${questions}</section>`;
  }).join("");
  const customer = clean.customer || "New customer";
  const content = `<h1>${escapeHtml(customer)}</h1><p class="meta">Customer clarity map · ${progress.filled} of ${
    progress.total
  } fields filled</p><div class="grid">${sections}</div><p class="hint">Keep the next question in view. Ask it before you make your case.</p>`;
  return printShell(`${customer} — Customer clarity map`, "clarity", content);
}

/** Standalone print page for the Conversation Planner. */
export function buildConversationPlanPrintHtml(plan: ConversationPlan): string {
  const clean = sanitizePlan(plan);
  const budget = stageTimeBudget(clean.minutes);
  const stages = PLAN_STAGES.map((stage, index) => {
    const fields = stage.fields
      .map((field) => {
        const lines = planLines(clean.fields[field.key] ?? "");
        return `<div class="field"><h2>${escapeHtml(field.label)}</h2>${
          lines.length > 0 ? `<p>${escapeHtml(lines.join("\n"))}</p>` : `<p class="empty">Not filled in yet.</p>`
        }</div>`;
      })
      .join("");
    return `<section class="section"><h3>${index + 1}. ${escapeHtml(stage.title)} <span>about ${
      budget[stage.id]
    } min</span></h3><p class="meta">${escapeHtml(stage.aim)}</p>${fields}</section>`;
  }).join("");
  const title = clean.meetingGoal || "Conversation plan";
  const meta = [clean.customer || "New customer", clean.theirFocus, `${clean.minutes} min`].filter(Boolean).map(escapeHtml).join(" · ");
  const content = `<h1>${escapeHtml(title)}</h1><p class="meta">${meta}</p><div class="grid plan">${stages}</div>`;
  return printShell(`${clean.customer || "Conversation"} — Conversation plan`, "plan", content);
}
