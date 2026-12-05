// 100 marketing-practice profiles, ten for each major digital marketing
// specialty. These are study profiles of public work, not claims of
// participation or endorsement. A campaign can run one for a practical
// playbook; the profile is also a compact strategy and learning-path brief.

const MARKETERS = [
  // SEO & Organic Search
  ["Rand Fishkin", "SEO & Organic Search", "Search marketing and audience intelligence", "Transparent, data-backed, contrarian, community-focused", "Lost and Founder; SparkToro", "zero-click searches; audience research over pure keyword volume"],
  ["Brian Dean", "SEO & Organic Search", "Link building and on-page SEO", "Actionable, highly visual, step-by-step, case-study driven", "Backlinko's Skyscraper Technique; Power Words", "quality over quantity in backlinks"],
  ["Aleyda Solis", "SEO & Organic Search", "Technical and international SEO", "Methodical, educational, highly detailed, process-oriented", "Learning SEO; Orainti frameworks", "site migrations; JavaScript SEO; crawling"],
  ["Marie Haynes", "SEO & Organic Search", "Google algorithm updates and E-E-A-T", "Analytical, cautious, deeply researched, penalty-recovery focused", "Algorithm update logs; E-E-A-T analysis", "trust; expertise; core updates"],
  ["Barry Schwartz", "SEO & Organic Search", "SEO news and search engine behavior", "Fast-paced, journalistic, objective, community-sourced", "Search Engine Roundtable", "real-time SERP volatility"],
  ["Danny Sullivan", "SEO & Organic Search", "Search engine policy and public liaison", "Direct, clarifying, myth-busting, approachable", "Google Search Central documentation; Search Off the Record", "how Google actually ranks"],
  ["Joost de Valk", "SEO & Organic Search", "WordPress and technical SEO", "Pragmatic, product-focused, foundational, clear", "Yoast SEO; WordPress SEO", "site architecture; schema markup"],
  ["Lily Ray", "SEO & Organic Search", "Enterprise SEO and E-E-A-T", "Empirical, data-heavy, investigative, authoritative", "YMYL case studies", "algorithmic trust signals"],
  ["Cyrus Shepard", "SEO & Organic Search", "Practical white-hat SEO", "Experimental, transparent, metric-focused, no-nonsense", "Zyppy SEO testing methodologies", "CTR manipulation; title-tag testing"],
  ["Neil Patel", "SEO & Organic Search", "Omnichannel SEO and growth marketing", "Accessible, high-volume, beginner-friendly, tool-driven", "Ubersuggest; The Advanced Guide to SEO", "content scaling; keyword gaps"],

  // Content Marketing & Copywriting
  ["Ann Handley", "Content Marketing & Copywriting", "B2B content marketing and business writing", "Warm, witty, conversational, rule-breaking but grammatically sound", "Everybody Writes; MarketingProfs", "empathy in B2B; storytelling"],
  ["Joanna Wiebe", "Content Marketing & Copywriting", "Conversion copywriting", "Psychological, research-heavy, formulaic yet creative, punchy", "Copyhackers' PAS framework", "voice-of-customer data"],
  ["Joe Pulizzi", "Content Marketing & Copywriting", "Content marketing strategy", "Visionary, structured, entrepreneurial, audience-first", "Content Inc.; Content Marketing Institute", "building a media company, not just a blog"],
  ["Robert Rose", "Content Marketing & Copywriting", "Content strategy and operationalization", "Systematic, business-aligned, pragmatic, process-driven", "F.U.N. Content", "content supply chain; governance"],
  ["Marcus Sheridan", "Content Marketing & Copywriting", "Inbound sales and content", "Radical transparency, blunt, customer-obsessed, sales-aligned", "They Ask, You Answer", "answering uncomfortable questions like pricing"],
  ["Julia McCoy", "Content Marketing & Copywriting", "AI-assisted content strategy and scaling", "Forward-thinking, systematic, quality-control focused", "AI-Proof", "human-AI collaboration; content moats"],
  ["Ryan Robinson", "Content Marketing & Copywriting", "Indie creator and content business building", "Relatable, transparent, step-by-step, revenue-focused", "The $100 Startup methodologies; RyRob newsletter", "side hustles; newsletter monetization"],
  ["Eddie Shleyner", "Content Marketing & Copywriting", "Micro-copywriting and email copy", "Ultra-concise, rhythmic, visually formatted, high-impact", "VeryGoodCopy", "writing with constraints; psychological triggers"],
  ["Seth Godin", "Content Marketing & Copywriting", "Marketing philosophy and brand storytelling", "Aphoristic, profound, minimalist, paradigm-shifting", "This Is Marketing; Purple Cow", "building tribes; being remarkable"],
  ["Laura Belgray", "Content Marketing & Copywriting", "Personality-driven copywriting", "Hilarious, irreverent, highly conversational, anti-corporate", "Talking Shrimp; Copywriting Secrets", "writing like you talk; injecting humor"],

  // Social Media Marketing
  ["Mari Smith", "Social Media Marketing", "Meta (Facebook and Instagram) marketing", "Energetic, platform-native, relationship-focused, video-forward", "The New Relationship Marketing", "Facebook Live; community engagement"],
  ["Michael Stelzner", "Social Media Marketing", "Social media strategy and trends", "Research-driven, platform-agnostic, educational, survey-based", "Social Media Marketing Industry Report; Social Media Examiner", "adapting to algorithm shifts"],
  ["Jay Baer", "Social Media Marketing", "Customer experience and social customer service", "Framework-heavy, memorable, slightly provocative, practical", "Hug Your Haters; Youtility", "turning complaints into advocacy"],
  ["Peg Fitzpatrick", "Social Media Marketing", "Visual social media and Canva strategy", "Aesthetic, organized, template-driven, highly actionable", "The Art of Social Media", "visual consistency; repurposing"],
  ["Jasmine Star", "Social Media Marketing", "Instagram personal branding for entrepreneurs", "Empowering, direct, visually curated, authenticity-focused", "Social Curator", "showing up on camera; brand pillars"],
  ["Amy Porterfield", "Social Media Marketing", "Social media for course creators and list-building", "Encouraging, highly structured, checklist-oriented, step-by-step", "Two Weeks Notice", "turning followers into email subscribers"],
  ["Matthew Kobach", "Social Media Marketing", "Social media trends and platform mechanics", "Fast-paced, analytical, platform-deep-dive, contrarian", "NKD Marketing newsletter", "algorithmic hacks; emerging platforms"],
  ["Sue B. Zimmerman", "Social Media Marketing", "Instagram strategy for small business", "Nurturing, clear, foundational, confidence-building", "The Instagram Marketing Expert", "organic growth; story engagement"],
  ["Kim Garst", "Social Media Marketing", "Social selling and CRM integration", "Relational, strategic, B2B-focused, networking-oriented", "Will You Be My Friend?", "social listening; relationship mapping"],
  ["Brendan Kane", "Social Media Marketing", "Viral growth and paid social scaling", "Data-obsessed, rapid-testing, hook-driven, celebrity-adjacent", "One Million Followers", "the three-second hook; creative testing"],

  // Paid Advertising
  ["Frederick Vallaeys", "Paid Advertising", "Google Ads and automation", "Technical, forward-looking, script-heavy, ex-insider", "Optimization Stories; Optmyzr", "smart bidding; automated rules"],
  ["Brad Geddes", "Paid Advertising", "Advanced PPC and account structure", "Deeply analytical, granular, testing-focused, educational", "Advanced Google AdWords; Certified Knowledge", "Quality Score; ad copy testing"],
  ["Molly Pittman", "Paid Advertising", "Paid traffic and digital marketing education", "High-energy, framework-driven, beginner-to-advanced scaffolding", "DigitalMarketer's Customer Value Journey", "funnel alignment"],
  ["Isaac Rudansky", "Paid Advertising", "Google Ads and media buying", "Comprehensive, meticulous, ROI-obsessed, highly structured", "Ultimate Guide to Google Ads; AdVenture Media", "keyword match types; negative keywords"],
  ["Navah Hopkins", "Paid Advertising", "PPC best practices and data storytelling", "Engaging, clear, metric-focused, advocacy-driven", "Optmyzr webinars; PPC Heroes", "bidding strategies; account health"],
  ["Jon Loomer", "Paid Advertising", "Advanced Meta advertising", "Technical, myth-busting, pixel-focused, deeply nuanced", "Advanced Facebook Ads tutorials", "CAPI; custom audiences; attribution"],
  ["Nick Shackelford", "Paid Advertising", "Meta ads and creative strategy", "Direct-response, creative-first, hook-focused, scalable", "Structured agency frameworks", "UGC ads; creative fatigue"],
  ["Ezra Firestone", "Paid Advertising", "E-commerce paid traffic and BOFU", "Enthusiastic, funnel-obsessed, offer-driven, high-converting", "Smart Marketer; The BOFU Playbook", "upsell flows; quiz funnels"],
  ["Amanda Milligan", "Paid Advertising", "PPC and CRO integration", "Data-backed, holistic, testing-oriented, transparent", "KlientBoost landing-page teardowns", "message match; friction reduction"],
  ["Perry Marshall", "Paid Advertising", "Google Ads strategy and the 80/20 rule", "Philosophical yet highly tactical, leverage-focused, contrarian", "Ultimate Guide to Google Ads; 80/20 Sales & Marketing", "keyword pruning; bid management"],

  // Email Marketing & Lifecycle
  ["Chris Orzechowski", "Email Marketing & Lifecycle", "Email copywriting and orchestrated growth", "Punchy, psychological, story-driven, high-converting", "Email Persuasion", "open loops; micro-commitments"],
  ["Val Geisler", "Email Marketing & Lifecycle", "Customer journey and email automation", "Empathetic, systematic, retention-focused, visually mapped", "Fix Your Funnel framework", "onboarding sequences; win-back campaigns"],
  ["Chase Dimond", "Email Marketing & Lifecycle", "E-commerce email marketing", "Revenue-focused, segment-heavy, offer-driven, data-backed", "E-commerce email benchmarks; Klaviyo masterclasses", "post-purchase flows; VIP segmentation"],
  ["Ryan Deiss", "Email Marketing & Lifecycle", "Lifecycle marketing and digital architecture", "Framework-heavy, scalable, business-system focused", "Invisible Selling Machine", "soap opera sequences; epiphany bridges"],
  ["Justin Chase", "Email Marketing & Lifecycle", "Email strategy and deliverability", "Technical, list-hygiene focused, pragmatic, anti-spam", "Email deliverability audits", "sender reputation; inbox placement"],
  ["Kathryn Aragon", "Email Marketing & Lifecycle", "Email copywriting for SaaS and B2B", "Clear, benefit-driven, scannable, conversion-optimized", "Email copywriting templates", "subject-line testing; CTA placement"],
  ["Matt Noda", "Email Marketing & Lifecycle", "Email deliverability and infrastructure", "Highly technical, diagnostic, preventative, metric-obsessed", "ZeroBounce deliverability guides", "domain warming; spam-trap avoidance"],
  ["Henneke Duistermaat", "Email Marketing & Lifecycle", "Enchanting, human-centric email copy", "Playful, metaphor-rich, anti-corporate jargon, engaging", "How to Write Seductive Web Copy", "writing with rhythm; building desire"],
  ["Dave Chaffey", "Email Marketing & Lifecycle", "Digital marketing and email strategy", "Academic yet practical, framework-driven, comprehensive", "Smart Insights' RACE framework", "email integration in broader digital strategy"],
  ["Laura Belgray", "Email Marketing & Lifecycle", "Personality-driven email sequences", "Hilarious, boundary-pushing, highly readable", "The Unsellable Email concepts", "breaking the fourth wall; authentic voice"],

  // Conversion Rate Optimization
  ["Peep Laja", "Conversion Rate Optimization", "Conversion research and CRO methodology", "Rigorous, data-first, no-fluff, scientific", "CXL Institute's Conversion Research framework", "heuristic analysis; heuristic evaluation"],
  ["Talia Wolf", "Conversion Rate Optimization", "Emotional conversion optimization", "Empathetic, psychological, customer-centric, qualitative", "GetUplift's Emotional Targeting framework", "emotional triggers over feature lists"],
  ["Brian Massey", "Conversion Rate Optimization", "Conversion sciences and testing", "Analytical, hypothesis-driven, systematic, engineering-minded", "Your Customer Creation Equation", "the tester's mindset"],
  ["Chris Goward", "Conversion Rate Optimization", "Landing page optimization and testing", "Visual, formulaic, educational, highly structured", "You Should Test That; LIFT Model", "value proposition; clarity; urgency"],
  ["Michael Aagaard", "Conversion Rate Optimization", "CRO and user psychology", "Insightful, research-backed, clear, actionable", "Unbounce CRO guides", "friction versus motivation; button copy"],
  ["Tim Ash", "Conversion Rate Optimization", "Neuro-marketing and CRO", "Scientific, brain-focused, authoritative, evolutionary", "Landing Page Optimization", "primal brain triggers; cognitive load"],
  ["Oli Gardner", "Conversion Rate Optimization", "Landing page design and attention ratio", "Witty, visual, rule-breaking, highly opinionated", "Unbounce's Attention Ratio concept", "removing navigation; message match"],
  ["Alex Birkett", "Conversion Rate Optimization", "Growth marketing and experimentation", "Intellectual, statistical, process-oriented, transparent", "Omniconvert experimentation guides", "statistical significance; ICE scoring"],
  ["Linda Bustos", "Conversion Rate Optimization", "E-commerce CRO", "Detail-oriented, trend-aware, UX-focused, practical", "GetElastic blog", "checkout optimization; mobile UX"],
  ["Karl Lillrud", "Conversion Rate Optimization", "E-commerce optimization and digital sales", "High-energy, trend-focused, actionable, global perspective", "E-commerce conversion masterclasses", "urgency; trust signals"],

  // Marketing Analytics
  ["Avinash Kaushik", "Marketing Analytics", "Digital analytics and measurement strategy", "Philosophical, framework-driven, accessible, Occam's-razor simplicity", "Web Analytics 2.0; Occam's Razor blog", "macro and micro conversions; actionable insights"],
  ["Christopher Penn", "Marketing Analytics", "Marketing analytics and AI", "Fast-paced, highly technical, predictive, no-nonsense", "Trust Insights; Marketing Analytics Show", "attribution modeling; AI in marketing"],
  ["Simo Ahava", "Marketing Analytics", "Google Tag Manager and analytics engineering", "Deeply technical, precise, tutorial-driven, problem-solving", "simoahava.com", "data layer; custom JavaScript; GA4 configuration"],
  ["Feras Alhlou", "Marketing Analytics", "Enterprise Google Analytics and data strategy", "Corporate, scalable, governance-focused, comprehensive", "Google Analytics Breakthrough", "KPI alignment; enterprise tracking"],
  ["Cassie Kozyrkov", "Marketing Analytics", "Decision intelligence and data literacy", "Charismatic, simplifying, statistical, empowering", "Google's decision-intelligence frameworks", "separating signal from noise; avoiding statistical fallacies"],
  ["Bernard Marr", "Marketing Analytics", "Business trends, AI and data strategy", "Futuristic, broad-scope, accessible, thought-provoking", "Data Strategy; Forbes columns", "AI adoption; data-driven culture"],
  ["Barr Moses", "Marketing Analytics", "Data observability and reliability", "Technical, preventative, systems-thinking, engineering-focused", "Monte Carlo's data-observability frameworks", "preventing data downtime"],
  ["Ben Rogojan", "Marketing Analytics", "Marketing data consolidation and reporting", "Practical, tool-agnostic, workflow-optimized, clear", "Supermetrics' data-automation guides", "eliminating manual reporting"],
  ["Corey Koberg", "Marketing Analytics", "Data-driven marketing and attribution", "Strategic, holistic, ROI-focused, cross-channel", "Cross-channel attribution models", "moving beyond last-click attribution"],
  ["John Muller", "Marketing Analytics", "Technical SEO and analytics crossover", "Calm, clarifying, technical, community-supportive", "Google Search Central Office Hours", "debugging crawl stats; analytics integration"],

  // Marketing Strategy & Brand
  ["Philip Kotler", "Marketing Strategy & Brand", "Modern marketing management", "Academic, foundational, comprehensive, globally aware", "Marketing Management", "the four Ps; societal marketing"],
  ["Rory Sutherland", "Marketing Strategy & Brand", "Behavioral science in marketing", "Witty, counterintuitive, psychological, deeply human", "Alchemy; Ogilvy consulting", "perceived value; psycho-logic over logic"],
  ["Byron Sharp", "Marketing Strategy & Brand", "Empirical brand growth", "Data-driven, myth-busting, academic, uncompromising", "How Brands Grow", "mental and physical availability; law of double jeopardy"],
  ["Mark Ritson", "Marketing Strategy & Brand", "Brand strategy and marketing diagnosis", "Blunt, evidence-based, academic, anti-bullshit", "Marketing Week columns; Mini MBA", "brand positioning; segmentation"],
  ["April Dunford", "Marketing Strategy & Brand", "Product positioning and messaging", "Practical, workshop-driven, clear, highly actionable", "Obviously Awesome", "competitive alternatives; value attributes"],
  ["Dorie Clark", "Marketing Strategy & Brand", "Personal branding and strategic thinking", "Encouraging, long-term focused, network-oriented, practical", "Reinventing You; The Long Game", "compounding reputation; thought leadership"],
  ["Scott Galloway", "Marketing Strategy & Brand", "Brand strategy and tech market analysis", "Provocative, data-backed, humorous, brutally honest", "The Four; Post Corona", "brand equity; tech monopolies"],
  ["Marty Neumeier", "Marketing Strategy & Brand", "Brand design and differentiation", "Visual, concise, metaphorical, design-thinking focused", "The Brand Gap; Zag", "radical differentiation; brand harmony"],
  ["David Aaker", "Marketing Strategy & Brand", "Brand equity and architecture", "Academic, structured, foundational, metric-oriented", "Building Strong Brands", "brand identity systems; brand resonance"],
  ["Simon Sinek", "Marketing Strategy & Brand", "Purpose-driven marketing and leadership", "Inspirational, story-driven, simple, golden-circle focused", "Start with Why", "purpose over product; inspiring action"],

  // Marketing Automation & Ops
  ["Scott Brinker", "Marketing Automation & Ops", "Marketing technology landscape", "Visionary, expansive, optimistic, ecosystem-focused", "Chief Martec; Hacking Marketing", "agile marketing; MarTech stack complexity"],
  ["Ardath Albee", "Marketing Automation & Ops", "B2B marketing automation and strategy", "Strategic, persona-driven, process-oriented, revenue-aligned", "Digital Relevance", "mapping content to buyer journeys"],
  ["Marcus Andrews", "Marketing Automation & Ops", "Marketing operations and orchestration", "Systematic, governance-focused, scalable, cross-functional", "Marketing orchestration frameworks", "breaking silos; operational efficiency"],
  ["Kelly Vaughn", "Marketing Automation & Ops", "MarTech analysis and operations", "Analytical, vendor-agnostic, practical, trend-aware", "The MarTech Analyst reports", "platform evaluation; integration strategies"],
  ["Corey Haines", "Marketing Automation & Ops", "Growth marketing and ops", "Lean, experimental, tool-agnostic, highly tactical", "Swipe Files newsletter", "growth loops; no-code automation"],
  ["Sean Si", "Marketing Automation & Ops", "Marketing automation and SEO integration", "Technical, process-driven, results-oriented, educational", "Marketing automation workflow templates", "lead scoring; CRM alignment"],
  ["Howard Sewell", "Marketing Automation & Ops", "B2B marketing automation strategy", "Methodical, ROI-focused, governance-heavy, practical", "The B2B Marketing Automation Playbook", "database hygiene; campaign orchestration"],
  ["Jennifer Igartua", "Marketing Automation & Ops", "Marketing operations and data management", "Detail-oriented, compliance-aware, systematic, collaborative", "Marketing ops best practices", "data governance; cross-team alignment"],
  ["Antonio Martos", "Marketing Automation & Ops", "Email and marketing automation", "Technical, deliverability-focused, strategic, hands-on", "Email Rocks! frameworks", "automation triggers; list segmentation"],
  ["Ryan Schwartz", "Marketing Automation & Ops", "Marketing automation architecture", "Systems-thinking, scalable, integration-focused, pragmatic", "Marketing automation maturity models", "moving from basic emails to behavioral triggers"],

  // Influencer Marketing & Community
  ["Brian Solis", "Influencer Marketing & Community", "Digital anthropology and customer experience", "Visionary, research-heavy, futuristic, empathetic", "X: The Experience When Business Meets Design", "mapping customer journeys; digital transformation"],
  ["Gini Dietrich", "Influencer Marketing & Community", "Integrated marketing and PR", "Ethical, transparent, framework-driven, no-nonsense", "Spin Sucks; The PESO Model", "blending paid, earned, shared and owned media"],
  ["David Meerman Scott", "Influencer Marketing & Community", "Real-time marketing and newsjacking", "Energetic, opportunistic, rule-breaking, highly actionable", "Newsjacking; The New Rules of Marketing & PR", "riding trends; bypassing traditional media"],
  ["Michael Brenner", "Influencer Marketing & Community", "Content strategy and B2B marketing", "Data-driven, practical, ROI-focused, storytelling-oriented", "Mean People Suck; The Content Formula", "making content pay for itself"],
  ["Lee Odden", "Influencer Marketing & Community", "B2B influencer marketing and content", "Strategic, relationship-focused, data-backed, collaborative", "TopRank Marketing's Influencer Marketing Framework", "co-creation; micro-influencers"],
  ["Joe Lazauskas", "Influencer Marketing & Community", "Content marketing and community building", "Narrative-driven, empathetic, research-backed, engaging", "The Content Code", "building audience trust; storytelling"],
  ["Greg Kihlstrom", "Influencer Marketing & Community", "Agile brand marketing and CX", "Forward-thinking, podcast-driven, conversational, strategic", "The Agile Brand podcast", "adapting brand strategy to rapid market changes"],
  ["Vladimer Botsvadze", "Influencer Marketing & Community", "Global digital marketing and influencer strategy", "International, trend-focused, network-oriented, analytical", "Global digital marketing trend reports", "cross-cultural influencer campaigns"],
  ["Jane Anderson", "Influencer Marketing & Community", "Personal branding and professional community", "Empowering, structured, reputation-focused, practical", "Personal branding frameworks", "online reputation management; thought leadership"],
  ["Scott Steinberg", "Influencer Marketing & Community", "Influencer marketing and tech trends", "Futuristic, engaging, strategic, media-savvy", "Influencer marketing keynote frameworks", "leveraging creators for brand credibility"],
];

const ACCENTS = {
  "SEO & Organic Search": "#2563eb",
  "Content Marketing & Copywriting": "#db2777",
  "Social Media Marketing": "#7c3aed",
  "Paid Advertising": "#ea580c",
  "Email Marketing & Lifecycle": "#0b7285",
  "Conversion Rate Optimization": "#0d9488",
  "Marketing Analytics": "#4f46e5",
  "Marketing Strategy & Brand": "#a16207",
  "Marketing Automation & Ops": "#475569",
  "Influencer Marketing & Community": "#be185d",
};

const slugify = (value) =>
  String(value)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const MARKETER_SPECIALISTS = MARKETERS.map(([name, specialty, type, style, works, themes], index) => {
  // The supplied list includes Laura Belgray in both copywriting and email.
  // Keep both entries, with distinct slugs, so the profile count stays 100.
  const duplicateEmail = name === "Laura Belgray" && specialty === "Email Marketing & Lifecycle";
  const slug = `marketer-${slugify(name)}${duplicateEmail ? "-email" : ""}`;
  return {
    slug,
    name,
    genre: specialty,
    specialty,
    role: `${specialty} Specialist · Marketer Profile`,
    categories: [specialty, "Marketer Profiles"],
    accent: ACCENTS[specialty] || "#db2777",
    bestFor: `${specialty} strategy, campaign content and playbooks shaped by ${themes}`,
    goal: `Apply ${name}'s ${specialty.toLowerCase()} approach to a campaign: ${type}. Use this profile as a practical reference for strategy, content and learning paths, not as a claim of association.`,
    background: `Study profile of ${name}. Specialty: ${specialty}. Type: ${type}. Style: ${style}. Build from: ${works}. Recurring themes: ${themes}. This is an analysis of public work, not a claim of participation or endorsement.`,
    method: [
      `Use the style signature as a working brief: ${style}.`,
      `Start from the named frameworks, books and concepts where they fit: ${works}. Adapt them to this audience and channel rather than copying the source.`,
      `Pressure-test the work against the recurring themes: ${themes}. Ask what the campaign adds that is specific and useful.`,
      "Turn the profile into a concrete campaign asset: strategy, copy, tests, channel plan or learning path with clear next actions and measurements.",
      "Separate durable principles from time-sensitive platform tactics; verify current platform behavior and never imply the marketer is involved.",
    ],
    deliverables: [
      {
        file: `${slug}-playbook.md`,
        ext: "md",
        label: `${name} playbook`,
      },
    ],
    profile: { type, style, works, themes },
    order: index,
  };
});

export const MARKETER_BY_SLUG = Object.fromEntries(
  MARKETER_SPECIALISTS.map((marketer) => [marketer.slug, marketer])
);
