/* Content for the glossary index page: category intros, learning paths and goals. */

export const CATEGORY_INTROS: Record<string, string> = {
  "business-models":
    "How a business makes money online. Learn the main ways to sell, from courses and memberships to dropshipping and software.",
  "business-strategy":
    "Big-picture choices: who you serve, what you sell and how you grow past the first sale.",
  "growth-and-scaling":
    "How to grow after the first customers: launches, systems, partners, content reuse and an exit plan.",
  "marketing-strategies":
    "How to bring in the right visitors and turn them into buyers with search, content, email, social and ads.",
  "monetization-methods":
    "The many ways to earn: commissions, courses, coaching, ads, sponsors, licenses and more.",
  "platforms-and-channels":
    "The places people sell and publish, from Shopify and Etsy to YouTube, Substack and WordPress.",
  "revenue-and-metrics":
    "The numbers that show if the business works: profit, ROI, churn, lifetime value and customer cost.",
  "skills-and-concepts":
    "Core ideas every marketer and creator needs, explained in plain words with examples.",
  "tools-and-software":
    "The software that runs an online business, and what each tool is good for.",
  "health-and-wellness":
    "Everyday health topics in plain words. Learn how eating habits form, how they affect the body and how to change them with small steps.",
};

export type LearningPath = {
  title: string;
  summary: string;
  steps: { slug: string; note: string }[];
};

export const LEARNING_PATHS: LearningPath[] = [
  {
    title: "Start an online business",
    summary: "Choose what you will sell and learn how each model works. Start with the first step, then follow the list.",
    steps: [
      { slug: "digital-products", note: "Pick something you can make once and sell many times." },
      { slug: "online-courses", note: "Turn what you know into a paid course." },
      { slug: "affiliate-marketing", note: "Earn a commission from products you trust." },
      { slug: "dropshipping", note: "Sell physical products without holding stock." },
      { slug: "membership-sites", note: "Earn monthly income from a group." },
    ],
  },
  {
    title: "Get your first customers",
    summary: "Find the right people, then bring them in with search, content and email.",
    steps: [
      { slug: "niche-selection", note: "Choose a small group with a clear problem." },
      { slug: "customer-avatar", note: "Describe the one person you help." },
      { slug: "seo-search-engine-optimization", note: "Get free traffic from search." },
      { slug: "content-marketing", note: "Publish helpful content that builds trust." },
      { slug: "email-marketing-convertkit-mailerlite", note: "Turn visitors into a list you own." },
      { slug: "sales-funnel", note: "Turn visitors into paying buyers." },
    ],
  },
  {
    title: "Earn more from your audience",
    summary: "Make better offers to the people who already know you.",
    steps: [
      { slug: "lead-magnets", note: "Give a free resource that solves one small problem." },
      { slug: "email-funnels", note: "Send the right emails at the right time." },
      { slug: "value-ladder", note: "Offer a small product, a core product and a premium one." },
      { slug: "webinars", note: "Teach live and offer your paid product." },
      { slug: "product-launches", note: "Run a launch with a clear plan and deadline." },
    ],
  },
  {
    title: "Understand your numbers",
    summary: "Learn the few numbers that tell you if your business is working.",
    steps: [
      { slug: "break-even-point", note: "Find how many sales cover your costs." },
      { slug: "roi-return-on-investment", note: "Check if money spent brings more back." },
      { slug: "cac-customer-acquisition-cost", note: "See what one new customer costs." },
      { slug: "ltv-lifetime-value", note: "See what one customer brings over time." },
      { slug: "conversion-rate-optimization-cro", note: "Turn more visitors into buyers." },
    ],
  },
  {
    title: "Break bad eating habits",
    summary: "Understand common eating habits, pick one to change and follow a simple 21-day plan.",
    steps: [
      { slug: "bad-eating-habits", note: "Start with a clear definition and common examples." },
      { slug: "list-of-bad-eating-habits", note: "Find the habits you recognise and one fix for each." },
      { slug: "bad-eating-habits-effects-on-health", note: "See how habits affect the body over time." },
      { slug: "how-to-break-bad-eating-habits", note: "Use six steps and a 21-day plan to change one habit." },
      { slug: "bad-eating-habits-quiz", note: "Take the quiz and pick the first habit to work on." },
    ],
  },
];

export type BusinessGoal = {
  title: string;
  summary: string;
  categorySlug: string;
  categoryName: string;
  slugs: string[];
};

export const BUSINESS_GOALS: BusinessGoal[] = [
  {
    title: "Earn your first income",
    summary: "Pick one way to earn and learn the steps.",
    categorySlug: "monetization-methods",
    categoryName: "Monetization Methods",
    slugs: ["affiliate-marketing", "online-courses", "coaching-and-consulting", "sponsorships", "lead-generation"],
  },
  {
    title: "Create a product to sell",
    summary: "Compare the main product models and pick one that fits your time.",
    categorySlug: "business-models",
    categoryName: "Business Models",
    slugs: ["digital-products", "online-courses", "membership-sites", "print-on-demand-pod", "saas-software-as-a-service"],
  },
  {
    title: "Get visitors and buyers",
    summary: "Bring the right people to your page and help them buy.",
    categorySlug: "marketing-strategies",
    categoryName: "Marketing Strategies",
    slugs: ["seo-search-engine-optimization", "content-marketing", "email-marketing-convertkit-mailerlite", "paid-ads-meta-google-tiktok", "webinars"],
  },
  {
    title: "Pick the right tools",
    summary: "Know what each kind of software does before you pay for it.",
    categorySlug: "tools-and-software",
    categoryName: "Tools and Software",
    slugs: ["automation-tools-zapier-make", "email-marketing-convertkit-mailerlite", "keyword-research-tools", "landing-page-builders", "crm-systems"],
  },
  {
    title: "Read your numbers",
    summary: "Check profit, cost and return before you spend more.",
    categorySlug: "revenue-and-metrics",
    categoryName: "Revenue and Metrics",
    slugs: ["break-even-point", "roi-return-on-investment", "ltv-lifetime-value", "cac-customer-acquisition-cost", "churn-rate"],
  },
  {
    title: "Grow and scale",
    summary: "Repeat what works, add systems and reach more people.",
    categorySlug: "growth-and-scaling",
    categoryName: "Growth and Scaling",
    slugs: ["product-launches", "repurposing-content", "systems-and-sops", "joint-ventures", "exit-strategy-and-acquisition"],
  },
];
