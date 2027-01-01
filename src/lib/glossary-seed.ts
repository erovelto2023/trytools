import type { GlossaryContentLevel } from "./glossary-models";

/* Seed terms from the platform6 glossary (detailed terms plus the starter list). */

type SeedTerm = {
  term: string;
  category: string;
  shortDefinition: string;
  definition: string;
  skillRequired?: GlossaryContentLevel;
  startupCost?: string;
  timeToFirstDollar?: string;
  [key: string]: unknown;
};

export const DETAILED_GLOSSARY_SEED: SeedTerm[] = [
  {
    term: "Acquisition Deals",
    slug: "acquisition-deals",
    shortDefinition:
      "The strategic process where one company purchases another to gain control, expand market share, or acquire talent and technology.",
    definition:
      "Acquisition deals are a common path for corporate growth and expansion. In these transactions, an acquiring company purchases a target company's assets or stock. This can range from small strategic hires of talented teams to multi-billion dollar mergers that reshape whole industries. Unlike mergers where companies combine as equals, acquisitions have a clear buyer and seller. The transition can be friendly or hostile, depending on board approval.",
    expandedExplanation:
      "In the modern economy, acquisitions are often driven by a buy-versus-build choice. Large tech companies often buy smaller startups because it is faster and more reliable than building the same technology inside the company. These deals use valuation models such as discounted cash flow, comparable company analysis, and precedent transactions. The deal lifecycle often runs from 3 to 18 months, from the first letter of intent to the final integration.",
    category: "Business Strategy",
    status: "Published",
    origin:
      "Rooted in early 20th-century industrial consolidations, the modern acquisition era began in the 1980s with the rise of leveraged buyouts and private equity firms.",
    traditionalMeaning:
      "Historically, acquisitions were used mainly for horizontal integration, such as buying competitors to gain scale in manufacturing.",
    whyItMatters:
      "For founders, an acquisition is a common exit path. It gives liquidity to founders and investors. For the economy, it moves capital and talent toward efficient management.",
    modernUsage:
      "Large tech companies use fast acquisitions to remove competitors and to hire strong teams.",
    scientificPerspective:
      "Studies show that many merger and acquisition deals fail to meet their first financial targets.",
    culturalNotes:
      "In high-trust markets, acquisitions can start as handshake deals. In low-trust markets, they need long legal documents.",
    howItWorks:
      "The process starts with a clear reason for the deal. The buyer does financial due diligence to check the numbers and legal due diligence to check for liabilities. Then the parties sign a purchase agreement. Payment can be cash, stock, or a mix with earn-outs.",
    bestFor:
      "Serial entrepreneurs, CEOs of scaling startups, and investors who want to expand a portfolio.",
    whoUsesIt:
      "Venture capitalists, investment bankers, serial entrepreneurs, and corporate development teams.",
    useCases:
      "A software company buys a smaller tool with a loyal user base to enter a new market quickly.",
    commonPractices:
      "Using escrow accounts to hold funds during the transition, hiring advisors, and setting clear non-compete terms for founders who leave.",
    realExamples:
      "WhatsApp bought by Facebook, LinkedIn bought by Microsoft, and Beats by Dre bought by Apple.",
    beginnerExplanation:
      "Imagine you own a lemonade stand and you buy your neighbor's stand so you own the whole block. That is an acquisition.",
    advancedPerspective:
      "Strategic buyers must weigh the cost of capital against the expected return, and must avoid deals that destroy value.",
    sources: "Harvard Business Review, Investopedia, SEC filings.",
    warningsOrNotes:
      "Antitrust laws can block large acquisitions if they create a monopoly.",
    misconceptions:
      "People often think all acquisitions are hostile. In reality, most are friendly deals negotiated between boards.",
    commonMistakes:
      "Overestimating synergies, ignoring cultural fit, and doing weak due diligence on hidden liabilities.",
    skillRequired: "Advanced",
    startupCost: "$100+",
    timeToFirstDollar: "6-18 Months",
    platformPreference: "LinkedIn, PitchBook, or Flippa for smaller deals",
    gettingStartedChecklist: [
      "Define your investment thesis: what is your goal?",
      "Assemble a deal team: lawyer, accountant, broker",
      "Secure financing: debt, equity, or cash reserves",
      "Do due diligence: financial, legal, and technical",
      "Draft and sign the letter of intent",
      "Complete the purchase agreement and close the deal",
      "Start post-merger integration to align the teams",
    ],
    takeaways: [
      "Acquisitions are faster than organic growth.",
      "Due diligence is not optional.",
      "Culture decides the long-term success of the deal.",
      "Cash is simple, but stock swaps can reduce taxes.",
    ],
    metaTitle: "Acquisition Deals: How M&A Growth Works",
    metaDescription:
      "Learn how acquisition deals work, how the due diligence process runs, and see real M&A examples.",
    keywords: ["M&A", "Acquisition", "Corporate Finance", "Exit Strategy"],
    tags: ["M&A", "exit strategy", "finance"],
    contentLevel: "Intermediate",
    faqs: [
      {
        question: "What is the difference between a merger and an acquisition?",
        answer:
          "A merger joins two companies as equals into a new entity. An acquisition is one company taking over another.",
      },
      {
        question: "How long does a typical deal take?",
        answer: "Mid-market deals often take 6-12 months from first meeting to closing.",
      },
    ],
    imagePrompt:
      "High-end corporate boardroom, cinematic lighting, indigo color palette, 8k, professional M&A atmosphere.",
    productPrompt: "Create a 5-step M&A Due Diligence Checklist Template for Notion.",
    socialPrompt: "Write a viral LinkedIn thread about the failure of the AOL-Time Warner merger.",
    relatedTermIds: ["term_002"],
    synonyms: ["M&A", "Buyout", "Takeover", "Corporate Merger"],
    niche: "Business Strategy",
  },
  {
    term: "Affiliate Marketing",
    slug: "affiliate-marketing",
    shortDefinition:
      "A performance-based marketing method where a business pays partners a commission for each customer they bring.",
    definition:
      "Affiliate marketing is the process where an affiliate earns a commission for marketing another person's or company's products. The affiliate finds a product they like, promotes it, and earns a share of the profit from each sale. Sales are tracked with affiliate links from one website to another.",
    category: "Business Strategy",
    status: "Published",
    lastUpdated: new Date(),
    expandedExplanation:
      "This is a core part of the modern internet economy. Brands can grow their marketing without upfront cost because they pay only for results. Creators can earn money from the audience they already have.",
    bestFor: "Content creators, bloggers, and influencers.",
    whoUsesIt: "Amazon Associates members, niche site owners, and software companies.",
    howItMakesMoney:
      "The affiliate earns a commission, a fixed fee, or a share of recurring revenue when a referred visitor buys.",
    beginnerExplanation:
      "You recommend a product you trust with a special link. When someone buys through your link, you get a small payment.",
    whyItMatters:
      "It lets small creators earn income without building their own product or support team.",
    howItWorks:
      "You join an affiliate program, get a tracking link, and share useful content around the product. The program tracks clicks and sales and pays you on a set schedule.",
    commonMistakes:
      "Promoting products you have not tried, hiding that you earn a commission, and picking programs with low payouts.",
    skillRequired: "Beginner",
    startupCost: "$0",
    timeToFirstDollar: "1-3 Months",
    tags: ["affiliate", "marketing", "income"],
    contentLevel: "Beginner",
    synonyms: ["Affiliate Program", "Referral Marketing"],
    faqs: [
      {
        question: "Is affiliate marketing free to start?",
        answer: "Usually yes. Most affiliate programs are free to join.",
      },
    ],
    relatedTermIds: ["term_001"],
    takeaways: [
      "You earn only when a sale or action happens.",
      "Trust and useful content drive results.",
      "Always say clearly that your link earns a commission.",
    ],
    gettingStartedChecklist: [
      "Pick one topic you know well",
      "Choose two or three products you trust",
      "Join the affiliate programs",
      "Publish helpful content with your links",
      "Track clicks and sales each week",
    ],
    metaTitle: "Affiliate Marketing: How It Works",
    metaDescription:
      "Affiliate marketing explained in simple words: how it works, how you get paid, and how to start.",
    keywords: ["Affiliate Marketing", "Affiliate Program", "Commission"],
  },
];

/* Starter term names from platform6, grouped by category. */
export const STARTER_GLOSSARY_GROUPS: { category: string; terms: string[] }[] = [
  {
    category: "Business Models",
    terms: [
      "Dropshipping",
      "Print on Demand (POD)",
      "Digital Products",
      "Online Courses",
      "Membership Sites",
      "Coaching and Consulting",
      "Freelancing",
      "SaaS (Software as a Service)",
      "Blogging",
      "YouTube Channel",
      "Podcasting",
      "Newsletter and Monetized Email",
      "Stock Photography and Digital Assets",
      "App Development",
    ],
  },
  {
    category: "Monetization Methods",
    terms: [
      "Ad Revenue (AdSense, Mediavine)",
      "Sponsorships",
      "Brand Deals",
      "Commission-Based Sales",
      "Recurring Revenue and Subscriptions",
      "One-Time Product Sales",
      "Lead Generation",
      "CPA (Cost Per Action)",
      "CPL (Cost Per Lead)",
      "Revenue Sharing",
      "Licensing Content",
      "White Labeling",
      "Reselling Rights (PLR and MRR)",
      "Donations and Tips (Ko-fi, Patreon)",
      "Crowdfunding",
    ],
  },
  {
    category: "Platforms and Channels",
    terms: [
      "Shopify",
      "WordPress",
      "Etsy",
      "Amazon FBA",
      "eBay",
      "TikTok Shop",
      "Instagram Shopping",
      "Pinterest Affiliate",
      "LinkedIn Consulting",
      "Substack",
      "Teachable and Thinkific",
      "Kajabi",
      "Gumroad",
      "ClickFunnels",
      "Stan Store",
    ],
  },
  {
    category: "Tools and Software",
    terms: [
      "Email Marketing (ConvertKit, MailerLite)",
      "SEO Tools (Ahrefs, SEMrush)",
      "Keyword Research Tools",
      "Social Media Schedulers (Buffer, Later)",
      "Canva and Design Tools",
      "Landing Page Builders",
      "Analytics Platforms (Google Analytics, Hotjar)",
      "Payment Processors (Stripe, PayPal)",
      "CRM Systems",
      "AI Content Tools",
      "Automation Tools (Zapier, Make)",
      "Webinar Platforms",
      "Community Platforms (Circle, Discord)",
      "Link-in-Bio Tools",
      "Tracking and Attribution Software",
    ],
  },
  {
    category: "Marketing Strategies",
    terms: [
      "Content Marketing",
      "SEO (Search Engine Optimization)",
      "Pinterest Marketing",
      "TikTok Growth Strategy",
      "Email Funnels",
      "Lead Magnets",
      "Webinars",
      "Retargeting Ads",
      "Influencer Collaborations",
      "Community Building",
      "Viral Loops and Referral Marketing",
      "Organic Social Growth",
      "Paid Ads (Meta, Google, TikTok)",
      "Copywriting Frameworks (AIDA, PAS)",
      "Storytelling for Conversion",
    ],
  },
  {
    category: "Skills and Concepts",
    terms: [
      "Niche Selection",
      "Audience Research",
      "Customer Avatar",
      "Value Ladder",
      "Sales Funnel",
      "Conversion Rate Optimization (CRO)",
      "A/B Testing",
      "Evergreen Content",
      "Trend-Jacking",
      "Personal Branding",
    ],
  },
  {
    category: "Revenue and Metrics",
    terms: [
      "RPM and CPM (Revenue Per Mille)",
      "LTV (Lifetime Value)",
      "CAC (Customer Acquisition Cost)",
      "ROI (Return on Investment)",
      "Break-Even Point",
      "Passive Income Ratio",
      "Churn Rate",
    ],
  },
  {
    category: "Growth and Scaling",
    terms: [
      "Outsourcing and Virtual Assistants",
      "Systems and SOPs",
      "Repurposing Content",
      "Cross-Promotion",
      "Joint Ventures",
      "Product Launches",
      "Evergreen Funnels",
      "Exit Strategy and Acquisition",
    ],
  },
];

export function buildStarterSeedTerms(): SeedTerm[] {
  const out: SeedTerm[] = [];
  for (const group of STARTER_GLOSSARY_GROUPS) {
    for (const termName of group.terms) {
      out.push({
        term: termName,
        category: group.category,
        shortDefinition: `Learn the basics of ${termName} and how it fits into an online business.`,
        definition: `A short guide for ${termName} is being written. Add the full details in the admin glossary editor.`,
        status: "Published",
        skillRequired: "Beginner",
        startupCost: "$0",
        timeToFirstDollar: "1-3 Months",
        tags: [group.category],
        contentLevel: "Beginner",
      });
    }
  }
  return out;
}
