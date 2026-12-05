// What a campaign can be built from: funnel templates and task categories.
// Each option maps to the specialists who should work on it.

export const FUNNELS = [
  {
    slug: "discovery-call",
    name: "Discovery Call",
    blurb: "Book sales calls",
    pages: [
      "Landing Page / Opt-in",
      "Webinar Registration Page",
      "Webinar Registration Thank-you Page",
      "Webinar Replay Page",
      "VSL / Sales Page",
      "Long-form Sales Page",
      "Checkout Page",
      "Upsell (OTO) Page",
      "Downsell Page",
      "Thank-you Page",
    ],
    defaultPages: [
      "Landing Page / Opt-in",
      "Webinar Registration Page",
      "Webinar Registration Thank-you Page",
      "Webinar Replay Page",
      "Thank-you Page",
    ],
    agents: ["alex", "alexis", "ryan", "jordan", "cassidy", "tyler"],
  },
  {
    slug: "product-launch",
    name: "Product Launch",
    blurb: "A free video series that opens the sale",
    pages: ["Opt-in Page", "Video 1 Page", "Video 2 Page", "Video 3 Page", "Sales Page", "Checkout Page", "Thank-you Page"],
    agents: ["alex", "alexis", "ryan", "brianna", "paige", "chase"],
  },
  {
    slug: "shock-awe",
    name: "Shock & Awe Launch",
    blurb: "A big, attention-grabbing launch",
    pages: ["Teaser Page", "Waitlist Page", "Launch Page", "Sales Page", "Checkout Page", "Upsell Page", "Thank-you Page"],
    agents: ["alex", "ryan", "paige", "taylor", "lena"],
  },
  {
    slug: "book-funnel",
    name: "Book Funnel",
    blurb: "Lead with a free book offer",
    pages: ["Book Opt-in Page", "Download Thank-you Page", "Read Online Page", "Order Bump / Upsell Page", "Thank-you Page"],
    agents: ["kendall", "alexis", "ryan", "cassidy", "paige"],
  },
  {
    slug: "freemium",
    name: "Freemium / Free Trial",
    blurb: "Start people free, then upgrade them",
    pages: ["Signup Page", "Onboarding Page", "Activation Checklist Page", "Upgrade Page", "Checkout Page", "Thank-you Page"],
    agents: ["alex", "jordan", "devin", "paige", "cassidy"],
  },
  {
    slug: "membership",
    name: "Membership",
    blurb: "Sell a monthly membership",
    pages: ["Sales Page", "Checkout Page", "Welcome Page", "Member Hub Page", "Cancellation / Win-back Page"],
    agents: ["alexis", "ryan", "devin", "paige", "cassidy"],
  },
  {
    slug: "evergreen-launch",
    name: "Evergreen Launch",
    blurb: "A launch that runs all year",
    pages: ["Opt-in Page", "Video Series Page", "Evergreen Sales Page", "Checkout Page", "Thank-you Page"],
    agents: ["devin", "alexis", "ryan", "paige", "chase"],
  },
  {
    slug: "tripwire",
    name: "Tripwire / SLO",
    blurb: "A low-priced first offer",
    pages: ["Opt-in Page", "Tripwire Offer Page", "Checkout Page", "Upsell Page", "Thank-you Page"],
    agents: ["alexis", "ryan", "cole", "paige"],
  },
  {
    slug: "vsl-hybrid",
    name: "VSL / Sales Hybrid",
    blurb: "A sales video backed by a sales page",
    pages: ["VSL Page", "Long-form Sales Page", "Checkout Page", "Upsell Page", "Thank-you Page"],
    agents: ["brianna", "ryan", "cassidy", "alexis"],
  },
  {
    slug: "live-webinar",
    name: "Live Webinar",
    blurb: "Sell from a live online class",
    pages: ["Registration Page", "Confirmation Page", "Replay Page", "Sales Page", "Checkout Page", "Checkout Thank-you Page"],
    agents: ["tyler", "paige", "ryan", "chase", "brianna"],
  },
  {
    slug: "automated-webinar",
    name: "Automated Webinar",
    blurb: "A recorded webinar that runs itself",
    pages: ["Registration Page", "Confirmation Page", "Webinar Room Page", "Replay Page", "Sales Page", "Checkout Page"],
    agents: ["tyler", "devin", "ryan", "paige"],
  },
  {
    slug: "flash-offer",
    name: "Flash Offer",
    blurb: "A short deal on a timer",
    pages: ["Offer Page", "Checkout Page", "Upsell Page", "Thank-you Page"],
    agents: ["ryan", "cole", "paige", "lena"],
  },
  {
    slug: "book-funnel-paid",
    name: "Book Funnel (Paid)",
    blurb: "Sell your book directly",
    pages: ["Book Sales Page", "Checkout Page", "Order Bump Page", "Upsell Page", "Thank-you Page"],
    agents: ["kendall", "ryan", "cassidy", "alexis"],
  },
  {
    slug: "quiz",
    name: "Quiz / Assessment",
    blurb: "A quiz that leads to your offer",
    pages: ["Quiz Landing Page", "Quiz Question Pages", "Email Capture Page", "Results Page", "Offer Page", "Checkout Page"],
    agents: ["jordan", "devin", "ryan", "paige"],
  },
  {
    slug: "high-ticket",
    name: "High Ticket (VSL → Appointment)",
    blurb: "A video, then an application call",
    pages: ["VSL Page", "Application Page", "Application Thank-you Page", "Booking Page", "Booking Confirmation Page"],
    agents: ["alex", "brianna", "ryan", "alexis", "tyler"],
  },
  {
    slug: "challenge",
    name: "Challenge",
    blurb: "A multi-day challenge that sells",
    pages: ["Challenge Registration Page", "Challenge Hub Page", "Daily Lesson Pages", "Sales Page", "Checkout Page"],
    agents: ["alex", "devin", "paige", "ryan", "kayla"],
  },
  {
    slug: "case-study",
    name: "Case Study / Proof",
    blurb: "Let client results do the selling",
    pages: ["Case Study Page", "Proof Library Page", "Sales Page", "Checkout Page"],
    agents: ["ryan", "jordan", "cassidy", "taylor"],
  },
  {
    slug: "event-registration",
    name: "Event Registration",
    blurb: "Fill seats for an event",
    pages: ["Event Landing Page", "Registration Page", "Confirmation Page", "Agenda Page", "Thank-you Page"],
    agents: ["taylor", "paige", "lena", "alex"],
  },
  {
    slug: "waitlist",
    name: "Waitlist",
    blurb: "Collect sign-ups before you open",
    pages: ["Waitlist Landing Page", "Waitlist Thank-you Page", "Referral Page"],
    agents: ["ryan", "devin", "paige"],
  },
  {
    slug: "referral",
    name: "Referral Program",
    blurb: "Customers bring you customers",
    pages: ["Referral Landing Page", "Referral Dashboard Page", "Reward Page", "Invite Page"],
    agents: ["devin", "paige", "alexis"],
  },
  {
    slug: "affiliate-recruitment",
    name: "Affiliate Recruitment",
    blurb: "Sign up partners to promote you",
    pages: ["Affiliate Landing Page", "Application Page", "Thank-you Page", "Affiliate Toolkit Page", "Payout Terms Page"],
    agents: ["alex", "ryan", "taylor", "devin"],
  },
  {
    slug: "ecom-catalog",
    name: "Ecom (Catalog)",
    blurb: "A store with many products",
    pages: ["Home Page", "Category Page", "Product Page", "Cart Page", "Checkout Page", "Order Confirmation Page"],
    agents: ["cole", "chase", "cassidy", "lena", "paige"],
  },
  {
    slug: "ecom-one-page",
    name: "Ecom (One-Page)",
    blurb: "One product on one page",
    pages: ["Product Sales Page", "Checkout Page", "Upsell Page", "Thank-you Page"],
    agents: ["ryan", "cole", "cassidy", "brianna"],
  },
];

export const TASK_CATEGORIES = [
  {
    slug: "copywriting",
    name: "Copywriting",
    blurb: "VSL scripts & sales copy",
    options: [
      { id: "vsl-script", name: "VSL script", agents: ["brianna", "ryan"] },
      { id: "sales-page", name: "Long-form sales page", agents: ["ryan", "jordan"] },
      { id: "headline-bank", name: "Headline & hook bank", agents: ["ryan"] },
      { id: "ad-copy", name: "Ad copy variants", agents: ["cole", "chase"] },
    ],
  },
  {
    slug: "email-sms",
    name: "Email & SMS",
    blurb: "Sequences & broadcasts",
    options: [
      { id: "welcome-sequence", name: "Welcome sequence", agents: ["paige", "devin"] },
      { id: "launch-sequence", name: "Launch sequence", agents: ["paige", "alexis"] },
      { id: "nurture-sequence", name: "Nurture sequence", agents: ["paige", "devin"] },
      { id: "cart-abandon", name: "Cart abandonment flow", agents: ["devin", "paige"] },
      { id: "winback", name: "Win-back / re-engagement", agents: ["devin", "paige"] },
      { id: "webinar-followup", name: "Webinar follow-up", agents: ["tyler", "paige"] },
    ],
  },
  {
    slug: "lead-magnets",
    name: "Lead Magnets & Books",
    blurb: "PDFs, guides, assets",
    options: [
      { id: "lead-magnet", name: "Lead magnet outline + copy", agents: ["ryan", "lena"] },
      { id: "book-outline", name: "Book outline", agents: ["kendall"] },
      { id: "book-chapter", name: "Sample book chapter", agents: ["kendall"] },
      { id: "checklist", name: "Checklist / cheat sheet", agents: ["jordan", "lena"] },
    ],
  },
  {
    slug: "paid-ads",
    name: "Paid Ads",
    blurb: "Paid media setups",
    options: [
      { id: "meta-ads", name: "Meta / Facebook ads", agents: ["cole"] },
      { id: "tiktok-ads", name: "TikTok ads", agents: ["aubrey", "chase"] },
      { id: "google-ads", name: "Google / search ads", agents: ["chase", "dylan"] },
      { id: "media-plan", name: "Full media plan", agents: ["chase"] },
      { id: "retargeting", name: "Retargeting funnel", agents: ["cole", "chase"] },
    ],
  },
  {
    slug: "social",
    name: "Social & Community",
    blurb: "Social systems",
    options: [
      { id: "tiktok-plan", name: "TikTok content plan", agents: ["aubrey"] },
      { id: "instagram-plan", name: "Instagram content plan", agents: ["kayla"] },
      { id: "twitter-threads", name: "X / Twitter threads", agents: ["morgan"] },
      { id: "linkedin-plan", name: "LinkedIn content & outreach", agents: ["reid"] },
    ],
  },
  {
    slug: "seo-local",
    name: "SEO & Local",
    blurb: "SEO & local presence",
    options: [
      { id: "seo-audit", name: "SEO audit & strategy", agents: ["dylan"] },
      { id: "keyword-map", name: "Keyword cluster map", agents: ["dylan"] },
      { id: "content-plan", name: "Content cluster plan", agents: ["dylan", "morgan"] },
      { id: "local-seo", name: "Local SEO plan", agents: ["dylan", "jordan"] },
    ],
  },
  {
    slug: "content",
    name: "Content Production",
    blurb: "Blogs & content",
    options: [
      { id: "blog-post", name: "Blog post", agents: ["dylan", "morgan"] },
      { id: "video-scripts", name: "Video scripts", agents: ["brianna"] },
      { id: "email-newsletter", name: "Newsletter issue", agents: ["paige"] },
    ],
  },
  {
    slug: "webinars",
    name: "Webinars & Events",
    blurb: "Webinars & launches",
    options: [
      { id: "webinar-script", name: "Webinar script + slides", agents: ["tyler"] },
      { id: "webinar-funnel", name: "Webinar funnel pages", agents: ["tyler", "alexis"] },
      { id: "event-plan", name: "Event promotion plan", agents: ["taylor", "paige"] },
    ],
  },
  {
    slug: "crm",
    name: "CRM & Automation",
    blurb: "CRM calendars & flows",
    options: [
      { id: "automation-map", name: "Automation workflow map", agents: ["devin"] },
      { id: "lead-scoring", name: "Lead scoring model", agents: ["devin"] },
      { id: "nurture-ops", name: "Nurture operations plan", agents: ["devin", "paige"] },
    ],
  },
  {
    slug: "analytics",
    name: "Analytics & Tracking",
    blurb: "GTM, pixels, dashboards",
    options: [
      { id: "tracking-plan", name: "Tracking & pixel plan", agents: ["chase", "jordan"] },
      { id: "kpi-dashboard", name: "KPI dashboard spec", agents: ["jordan", "alex"] },
    ],
  },
  {
    slug: "design",
    name: "Design & Branding",
    blurb: "Brand kits, creatives",
    options: [
      { id: "brand-kit", name: "Brand kit & guidelines", agents: ["lena"] },
      { id: "ad-creatives", name: "Ad creative concepts", agents: ["lena", "miles"] },
    ],
  },
  {
    slug: "pr",
    name: "PR & Influencer",
    blurb: "PR & influencer",
    options: [
      { id: "press-release", name: "Press release", agents: ["taylor"] },
      { id: "media-pitch", name: "Media pitch angles", agents: ["taylor"] },
    ],
  },
  {
    slug: "courses",
    name: "Courses & Education",
    blurb: "Courses & education",
    options: [
      { id: "course-outline", name: "Course curriculum", agents: ["kendall", "tyler"] },
      { id: "lesson-scripts", name: "Lesson scripts", agents: ["brianna", "kendall"] },
      { id: "challenge-plan", name: "Challenge plan", agents: ["devin", "paige"] },
    ],
  },
  {
    slug: "creator",
    name: "Influencer / Creator",
    blurb: "Influencer / creator",
    options: [
      { id: "creator-brief", name: "Creator brief", agents: ["kayla", "aubrey"] },
      { id: "ugc-plan", name: "UGC content plan", agents: ["aubrey", "brianna"] },
      { id: "collab-pitch", name: "Collab pitch", agents: ["reid", "taylor"] },
    ],
  },
  {
    slug: "authors",
    name: "Authors & Speakers",
    blurb: "Authors & speakers",
    options: [
      { id: "author-platform", name: "Author platform plan", agents: ["kendall", "reid"] },
      { id: "speaking-one-sheet", name: "Speaking one-sheet", agents: ["kendall", "lena"] },
      { id: "book-launch", name: "Book launch plan", agents: ["taylor", "paige"] },
    ],
  },
  {
    slug: "saas",
    name: "SaaS & Developer Marketing",
    blurb: "SaaS & developer",
    options: [
      { id: "saas-launch", name: "Product launch plan", agents: ["alex", "morgan"] },
      { id: "devrel", name: "Developer content plan", agents: ["morgan", "dylan"] },
      { id: "pricing-page", name: "Pricing page", agents: ["jordan", "ryan"] },
      { id: "onboarding-emails", name: "Onboarding emails", agents: ["devin", "paige"] },
      { id: "docs-seo", name: "Docs & SEO plan", agents: ["dylan"] },
      { id: "changelog", name: "Changelog / feature posts", agents: ["morgan", "brianna"] },
    ],
  },
  {
    slug: "ecom-extra",
    name: "Ecommerce (Extras)",
    blurb: "Ecommerce extras",
    options: [
      { id: "product-descriptions", name: "Product descriptions", agents: ["ryan"] },
      { id: "abandoned-cart", name: "Abandoned cart sequence", agents: ["devin", "paige"] },
      { id: "ugc-ads", name: "UGC ad concepts", agents: ["aubrey", "lena"] },
    ],
  },
  {
    slug: "pro-services",
    name: "Professional Services & Local (Extras)",
    blurb: "Pro services & local",
    options: [
      { id: "service-pages", name: "Service page copy", agents: ["ryan", "jordan"] },
      { id: "local-listings", name: "Local listings plan", agents: ["dylan"] },
      { id: "booking-funnel", name: "Booking funnel", agents: ["alexis", "cassidy"] },
      { id: "reputation", name: "Reviews & reputation", agents: ["taylor", "jordan"] },
    ],
  },
  {
    slug: "product",
    name: "Product & Offer Design",
    blurb: "Offers, pricing, packaging",
    options: [
      { id: "offer-stack", name: "Offer stack & bonuses", agents: ["alexis", "ryan"] },
      { id: "pricing-strategy", name: "Pricing & packaging", agents: ["alex", "jordan"] },
      { id: "product-validation", name: "Product validation plan", agents: ["alex", "jordan"] },
      { id: "mvp-scope", name: "MVP scope & roadmap", agents: ["alex", "cassidy"] },
      { id: "guarantee-design", name: "Guarantee & risk reversal", agents: ["ryan", "alexis"] },
    ],
  },
  {
    slug: "research",
    name: "Research & Positioning",
    blurb: "Customer & market research",
    options: [
      { id: "customer-interviews", name: "Customer interview kit", agents: ["jordan", "kendall"] },
      { id: "competitor-teardown", name: "Competitor teardown", agents: ["alex", "chase"] },
      { id: "positioning", name: "Positioning & messaging house", agents: ["alex", "ryan"] },
      { id: "icp", name: "Ideal customer profile", agents: ["jordan", "alex"] },
      { id: "objection-map", name: "Objection & FAQ map", agents: ["ryan", "paige"] },
    ],
  },
  {
    slug: "launch-ops",
    name: "Launch & Go-to-Market",
    blurb: "GTM plans & runbooks",
    options: [
      { id: "gtm-plan", name: "Go-to-market plan", agents: ["alex", "chase"] },
      { id: "launch-runbook", name: "Launch week runbook", agents: ["alex", "devin"] },
      { id: "prelaunch-content", name: "Pre-launch content series", agents: ["paige", "brianna"] },
      { id: "launch-partners", name: "Launch partners & affiliates", agents: ["devin", "taylor"] },
      { id: "postlaunch-review", name: "Post-launch review", agents: ["jordan", "alex"] },
    ],
  },
  {
    slug: "sales-enablement",
    name: "Sales Enablement",
    blurb: "Decks, demos & proposals",
    options: [
      { id: "sales-deck", name: "Sales deck & pitch", agents: ["ryan", "cassidy"] },
      { id: "demo-script", name: "Demo / sales call script", agents: ["alex", "ryan"] },
      { id: "proposal-template", name: "Proposal template", agents: ["alex", "kendall"] },
      { id: "case-study-kit", name: "Case study kit", agents: ["taylor", "ryan"] },
    ],
  },
  {
    slug: "retention",
    name: "Retention & Lifecycle",
    blurb: "Onboarding, churn, loyalty",
    options: [
      { id: "onboarding-journey", name: "Onboarding journey", agents: ["devin", "paige"] },
      { id: "churn-save", name: "Churn save & win-back", agents: ["devin", "paige"] },
      { id: "loyalty-program", name: "Loyalty / VIP program", agents: ["alexis", "paige"] },
      { id: "nps-advocacy", name: "NPS & advocacy loop", agents: ["jordan", "taylor"] },
    ],
  },
  {
    slug: "experiments",
    name: "Growth Experiments",
    blurb: "Tests, CRO, diagnostics",
    options: [
      { id: "growth-experiments", name: "Growth experiment backlog", agents: ["jordan", "chase"] },
      { id: "ab-test-plan", name: "A/B test plan", agents: ["jordan", "devin"] },
      { id: "funnel-diagnostic", name: "Funnel diagnostic", agents: ["jordan", "alexis"] },
      { id: "offer-test", name: "Offer & price test", agents: ["ryan", "alexis"] },
    ],
  },
  {
    slug: "visuals",
    name: "Visuals & Images",
    blurb: "Art direction, image prompts, covers",
    options: [
      { id: "visual-direction", name: "Art direction & visual system", agents: ["vera", "alex"] },
      { id: "image-prompt-pack", name: "InvokeAI prompt pack", agents: ["milo", "vera"] },
      { id: "blog-hero-images", name: "Hero images for blog & content", agents: ["milo", "paige"] },
      { id: "cover-concepts", name: "Book cover concepts", agents: ["ines", "kendall", "visual-chip-kidd"] },
      { id: "pin-visuals", name: "Pinterest pin visuals", agents: ["ines", "brianna"] },
      {
        id: "social-template-pack",
        name: "Social template pack (feed, story, thumbnail)",
        description: "A reusable set of post, story and thumbnail layouts in one visual system.",
        agents: ["vera", "ines", "visual-ross-tran"],
      },
    ],
  },
  {
    slug: "book-publishing-design",
    name: "Book & Publishing Design",
    blurb: "Covers, interiors, series art",
    options: [
      {
        id: "bk-cover-wrap",
        name: "Front, back & spine layout",
        description: "Print and ebook cover wrap with a shelf-ready title hierarchy.",
        agents: ["visual-chip-kidd", "visual-oliver-munday", "ines"],
      },
      {
        id: "bk-typographic-cover",
        name: "Typographic cover with a visual pun",
        description: "Type-led cover built on a clever visual pun or negative space.",
        agents: ["visual-chip-kidd", "visual-javier-jaen", "visual-noma-bar"],
      },
      {
        id: "bk-interior-ornaments",
        name: "Chapter headers, drop caps & ornaments",
        description: "Interior page decorations that match the cover and genre.",
        agents: ["visual-ana-juan", "visual-kadir-nelson", "visual-gris-grimly"],
      },
      {
        id: "bk-series-branding",
        name: "Multi-book series visual system",
        description: "One recognisable system that scales across a series.",
        agents: ["visual-chip-kidd", "visual-oliver-munday", "ines"],
      },
      {
        id: "bk-launch-social",
        name: "Book launch social asset pack",
        description: "Coming-soon banners, quote cards and launch graphics.",
        agents: ["visual-lauren-peters-catherwood", "visual-cliff-nielsen", "visual-jessica-walsh"],
      },
      {
        id: "bk-dust-jacket",
        name: "Dust jacket illustration",
        description: "Symbolic or atmospheric jacket art that sells the promise.",
        agents: ["visual-michael-whelan", "visual-cliff-nielsen", "visual-ana-juan", "visual-darrel-k-sweet"],
      },
      {
        id: "bk-interior-typeset",
        name: "Interior manuscript typesetting",
        description: "Readable, genre-appropriate interior typesetting and front matter.",
        agents: ["visual-chip-kidd", "visual-oliver-munday", "kendall"],
      },
      {
        id: "bk-3d-mockups",
        name: "3D book mockups for store listings",
        description: "Realistic paperback, hardback and ebook renders for retail pages.",
        agents: ["visual-peter-tarka", "visual-vladimir-gruev", "ines"],
      },
    ],
  },
  {
    slug: "promo-design",
    name: "Marketing & Promotional Design",
    blurb: "Thumbnails, posters, campaigns",
    options: [
      {
        id: "pr-youtube-thumbnails",
        name: "High-CTR YouTube thumbnails",
        description: "High-contrast, dynamic thumbnails built to win the click.",
        agents: ["visual-ross-tran", "visual-jessica-walsh", "visual-beeple", "visual-lois-van-baarle"],
      },
      {
        id: "pr-synthwave-poster",
        name: "Retro-futuristic event poster",
        description: "Synthwave and retro-futurist posters for events and festivals.",
        agents: ["visual-james-white", "visual-olly-moss", "visual-mads-berg"],
      },
      {
        id: "pr-limited-palette-graphics",
        name: "Bold limited-palette ad graphics",
        description: "Rugged, high-impact graphics that survive feed and print.",
        agents: ["visual-aaron-draplin", "visual-malika-favre", "visual-von-glitschka"],
      },
      {
        id: "pr-email-banners",
        name: "Newsletter headers & promo banners",
        description: "Email-safe header and banner art that matches the campaign.",
        agents: ["visual-lisk-feng", "visual-christoph-niemann", "paige"],
      },
      {
        id: "pr-kinetic-type",
        name: "Kinetic typography for reels & stories",
        description: "Motion type treatments for short social video.",
        agents: ["visual-javi-aznarez", "visual-man-vs-machine", "brianna"],
      },
      {
        id: "pr-ooh-mockups",
        name: "Billboard & OOH mockups",
        description: "Out-of-home layouts and realistic placement mockups.",
        agents: ["visual-aaron-draplin", "visual-malika-favre", "visual-peter-tarka"],
      },
      {
        id: "pr-launch-visuals",
        name: "Product launch visual system",
        description: "One campaign look carried across every launch surface.",
        agents: ["visual-jessica-walsh", "visual-lisk-feng", "visual-aaron-draplin", "visual-bobby-chiu"],
      },
    ],
  },
  {
    slug: "ui-web-visuals",
    name: "UI/UX & Web Visuals",
    blurb: "Product illustration & UI art",
    options: [
      {
        id: "ui-empty-states",
        name: "Empty-state & onboarding illustrations",
        description: "Hand-drawn, approachable art for empty states and first-run flows.",
        agents: ["visual-pablo-stanley", "visual-katerina-limpitsouni", "visual-mike-kus"],
      },
      {
        id: "ui-icons-avatars",
        name: "Icon set & avatar system",
        description: "Modular, inclusive icons and avatars that stay consistent.",
        agents: ["visual-katerina-limpitsouni", "visual-vladimir-gruev", "visual-pablo-stanley"],
      },
      {
        id: "ui-isometric",
        name: "Isometric graphics for landing pages",
        description: "Structured isometric scenes and diagrams for SaaS pages.",
        agents: ["visual-saptarshi-prakash", "visual-peter-tarka", "visual-gleb-kuznetsov"],
      },
      {
        id: "ui-ambient-bg",
        name: "Mesh-gradient & glassmorphism backgrounds",
        description: "Ambient, modern backgrounds for web sections and heroes.",
        agents: ["visual-oleg-frolov", "visual-tobias-van-schneider", "visual-maria-gronlund"],
      },
      {
        id: "ui-3d-elements",
        name: "Claymorphism UI elements & buttons",
        description: "Soft-lit 3D buttons, cards and decorative UI pieces.",
        agents: ["visual-vladimir-gruev", "visual-peter-tarka", "visual-oleg-frolov"],
      },
      {
        id: "ui-dashboard",
        name: "Dashboard visual hierarchy",
        description: "Clean dashboards with clear whitespace and data hierarchy.",
        agents: ["visual-gleb-kuznetsov", "visual-maria-gronlund", "visual-tobias-van-schneider"],
      },
      {
        id: "ui-micro-interactions",
        name: "Interactive web experiments",
        description: "Micro-interactions and playful experiments that lift engagement.",
        agents: ["visual-ji-lee", "visual-mike-kus", "visual-saptarshi-prakash"],
      },
    ],
  },
  {
    slug: "brand-logo",
    name: "Brand Identity & Logo",
    blurb: "Marks, systems & guidelines",
    options: [
      {
        id: "br-logo-system",
        name: "Primary, secondary & favicon marks",
        description: "A timeless mark family reduced to its essential idea.",
        agents: ["visual-sagi-haviv", "visual-paula-scher", "visual-michael-bierut", "visual-matt-dent"],
      },
      {
        id: "br-wordmark",
        name: "Custom hand-lettered wordmark",
        description: "Ornate or expressive lettering built around the brand name.",
        agents: ["visual-jessica-hische", "visual-timothy-goodman", "visual-paula-scher"],
      },
      {
        id: "br-guidelines",
        name: "Brand guidelines & style guide",
        description: "Usage rules, type, color and layout for every touchpoint.",
        agents: ["visual-michael-bierut", "visual-natasha-jen", "lena"],
      },
      {
        id: "br-patterns",
        name: "Brand pattern & texture library",
        description: "Scalable patterns and textures that carry the identity.",
        agents: ["visual-anagrama", "visual-karolin-schnoor", "visual-luke-hayman"],
      },
      {
        id: "br-visual-audit",
        name: "Visual brand audit",
        description: "An honest audit of consistency across current materials.",
        agents: ["visual-natasha-jen", "visual-michael-bierut", "lena"],
      },
      {
        id: "br-tactile-identity",
        name: "Tactile print & material identity",
        description: "Paper stocks, embossing and sensory brand specifications.",
        agents: ["visual-anagrama", "visual-bureau-borsche", "visual-pearlfisher", "visual-stefan-sagmeister"],
      },
      {
        id: "br-stationery",
        name: "Stationery suite",
        description: "Business cards, letterheads and corporate stationery.",
        agents: ["visual-bureau-borsche", "visual-michael-bierut", "visual-jessica-hische"],
      },
    ],
  },
  {
    slug: "commercial-photography",
    name: "Commercial Photography",
    blurb: "Product, lifestyle & editorial",
    options: [
      {
        id: "ph-product-still-life",
        name: "Product & still-life shoot",
        description: "Styled, textured product photography for hero and detail shots.",
        agents: ["visual-gentl-and-hyers", "visual-mikael-jansson", "visual-jasper-doest"],
      },
      {
        id: "ph-documentary-lifestyle",
        name: "Documentary lifestyle shoot",
        description: "Authentic, natural-light brand storytelling imagery.",
        agents: ["visual-theron-humphrey", "visual-kevin-russ", "visual-jasper-doest"],
      },
      {
        id: "ph-fashion-beauty",
        name: "Fashion & beauty lighting",
        description: "Dramatic, high-contrast fashion and beauty setups.",
        agents: ["visual-mikael-jansson", "visual-lara-jade", "visual-brandon-woelfel"],
      },
      {
        id: "ph-travel-landscape",
        name: "Landscape & travel campaign",
        description: "Epic destination imagery for tourism and travel marketing.",
        agents: ["visual-daniel-kordan", "visual-kilian-schonberger", "visual-kevin-russ"],
      },
      {
        id: "ph-retouch-grade",
        name: "Retouching, grading & compositing",
        description: "Advanced retouching, color grading and digital compositing.",
        agents: ["visual-brandon-woelfel", "visual-lara-jade", "visual-mikko-lagerstedt"],
      },
      {
        id: "ph-architecture",
        name: "Architectural & interior photography",
        description: "Interiors and architecture with corrected perspective and light.",
        agents: ["visual-kilian-schonberger", "visual-ryan-schude", "visual-kevin-russ"],
      },
      {
        id: "ph-staged-narrative",
        name: "Staged narrative shoot",
        description: "Detailed, prop-heavy scenes with a story and hidden detail.",
        agents: ["visual-ryan-schude", "visual-mikael-jansson", "visual-lara-jade"],
      },
    ],
  },
  {
    slug: "motion-video",
    name: "Motion Graphics & Video Visuals",
    blurb: "Loops, VFX & animation",
    options: [
      {
        id: "mo-3d-loops",
        name: "Hypnotic 3D loops",
        description: "Seamless, satisfying loops for social and ambient screens.",
        agents: ["visual-andreas-wannerstedt", "visual-peter-tarka", "visual-maxim-zhestkov"],
      },
      {
        id: "mo-logo-reveal",
        name: "Animated logo reveal",
        description: "Brand intros and logo stings with a clear motion idea.",
        agents: ["visual-buck-studio", "visual-man-vs-machine", "visual-andreas-wannerstedt"],
      },
      {
        id: "mo-particle-fluid",
        name: "Particle & fluid 3D graphics",
        description: "High-end particle and fluid motion for commercials.",
        agents: ["visual-maxim-zhestkov", "visual-man-vs-machine", "visual-buck-studio"],
      },
      {
        id: "mo-pixel-art",
        name: "Pixel-art animation",
        description: "Retro 8-bit and 16-bit loops for games and web.",
        agents: ["visual-nixie-pixel", "visual-buck-studio", "visual-beeple"],
      },
      {
        id: "mo-vfx-composite",
        name: "Practical + digital VFX composite",
        description: "Seamless VFX that respects the plate and the edit.",
        agents: ["visual-corridor-digital", "visual-jordi-van-den-bussche", "visual-man-vs-machine"],
      },
      {
        id: "mo-data-explainer",
        name: "Animated data & explainer assets",
        description: "Data-driven motion graphics that stay accurate and readable.",
        agents: ["visual-nadieh-bremer", "visual-federica-fragapane", "visual-buck-studio"],
      },
      {
        id: "mo-concept-reels",
        name: "Daily motion art & concept reels",
        description: "High-output surreal concept art for reels and pitches.",
        agents: ["visual-beeple", "visual-maxim-zhestkov", "visual-ross-tran"],
      },
    ],
  },
  {
    slug: "ai-generative",
    name: "AI & Generative Art",
    blurb: "Prompting, LoRAs & systems",
    options: [
      {
        id: "ai-prompt-lab",
        name: "Prompt development & testing",
        description: "Write, test and refine model prompts until they are reliable.",
        agents: ["milo", "visual-claire-silver", "visual-justin-cone"],
      },
      {
        id: "ai-lora-brand",
        name: "Brand-style LoRA training",
        description: "Train a LoRA that reproduces a specific brand look.",
        agents: ["visual-claire-silver", "visual-mario-klingemann", "milo"],
      },
      {
        id: "ai-data-installation",
        name: "Data-driven fluid visuals",
        description: "Large-scale generative visuals for installations or web.",
        agents: ["visual-refik-anadol", "visual-dmitry-paranyushkin", "visual-golan-levin"],
      },
      {
        id: "ai-photo-composite",
        name: "Photo + AI surreal composite",
        description: "Blend real photography with generated elements seamlessly.",
        agents: ["visual-mikko-lagerstedt", "visual-mario-klingemann", "visual-claire-silver"],
      },
      {
        id: "ai-algorithmic-patterns",
        name: "Algorithmic pattern system",
        description: "Code-generated patterns with emergent, repeatable rules.",
        agents: ["visual-jared-tarbell", "visual-golan-levin", "visual-dmitry-paranyushkin"],
      },
      {
        id: "ai-speculative-organic",
        name: "Speculative organic forms",
        description: "Neural-network creatures and speculative biology.",
        agents: ["visual-sofia-crespo", "visual-mario-klingemann", "visual-refik-anadol"],
      },
      {
        id: "ai-ab-variations",
        name: "Batch variations for A/B tests",
        description: "Automated visual variants with tracked prompts and seeds.",
        agents: ["milo", "visual-pak", "visual-justin-cone"],
      },
    ],
  },
  {
    slug: "packaging-merch",
    name: "Packaging & Merchandise",
    blurb: "Structures, labels & merch",
    options: [
      {
        id: "pk-structures",
        name: "3D packaging & dielines",
        description: "Structural packaging concepts prepared as print-ready dielines.",
        agents: ["visual-nendo", "visual-kelli-anderson", "visual-hwang-doohee"],
      },
      {
        id: "pk-labels",
        name: "Label design",
        description: "Geometric, mid-century or typographic label systems.",
        agents: ["visual-mads-berg", "visual-abbott-miller", "visual-karolin-schnoor"],
      },
      {
        id: "pk-repeat-patterns",
        name: "Repeat patterns for textiles",
        description: "Seamless patterns for apparel, textiles and wrap.",
        agents: ["visual-karolin-schnoor", "visual-mads-berg", "visual-olly-moss"],
      },
      {
        id: "pk-unboxing",
        name: "Unboxing experience",
        description: "Interactive opens and layered reveals worth filming.",
        agents: ["visual-kelli-anderson", "visual-nendo", "visual-pearlfisher"],
      },
      {
        id: "pk-screen-print",
        name: "Screen-printed poster art",
        description: "Limited-palette, vector-heavy poster art for merch.",
        agents: ["visual-olly-moss", "visual-mads-berg", "visual-javier-mariscal"],
      },
      {
        id: "pk-merch-mockups",
        name: "3D merch mockups",
        description: "Shirts, mugs, totes and boxes rendered for presentations.",
        agents: ["visual-peter-tarka", "visual-vladimir-gruev", "visual-olly-moss"],
      },
      {
        id: "pk-sustainable",
        name: "Sustainable packaging system",
        description: "Eco-conscious materials and a visual system that proves it.",
        agents: ["visual-pearlfisher", "visual-hwang-doohee", "visual-anagrama"],
      },
    ],
  },
  {
    slug: "data-viz",
    name: "Data Visualization & Infographics",
    blurb: "Charts, maps & reports",
    options: [
      {
        id: "dv-interactive-d3",
        name: "Interactive D3 charts",
        description: "Custom, interactive charts built for the web.",
        agents: ["visual-nadieh-bremer", "visual-moritz-stefaner", "visual-amanda-cox"],
      },
      {
        id: "dv-hand-drawn",
        name: "Hand-drawn data portrait",
        description: "Humanized, analog-feeling data maps and portraits.",
        agents: ["visual-giorgia-lupi", "visual-stefanie-posavec", "visual-federica-fragapane"],
      },
      {
        id: "dv-accessible-report",
        name: "Accessible annual-report infographics",
        description: "Color-blind-safe, clearly labelled report graphics.",
        agents: ["visual-lisa-charlotte-rost", "visual-alberto-cairo", "visual-david-mccandless"],
      },
      {
        id: "dv-network-geo",
        name: "Network & geographic visualization",
        description: "Node, network and geographic views of complex data.",
        agents: ["visual-dmitry-paranyushkin", "visual-moritz-stefaner", "visual-nadieh-bremer"],
      },
      {
        id: "dv-simplify-dataset",
        name: "Dense dataset summary",
        description: "Turn a dense dataset into one bold, clear visual.",
        agents: ["visual-david-mccandless", "visual-alberto-cairo", "visual-lisa-charlotte-rost"],
      },
      {
        id: "dv-data-journalism",
        name: "Narrative data journalism",
        description: "Story-first graphics for articles and presentations.",
        agents: ["visual-amanda-cox", "visual-stefanie-posavec", "visual-giorgia-lupi"],
      },
      {
        id: "dv-personal-report",
        name: "Personal self-tracking report",
        description: "Grid-based, hyper-personal annual report aesthetics.",
        agents: ["visual-nicholas-felton", "visual-giorgia-lupi", "visual-federica-fragapane"],
      },
    ],
  },
  {
    slug: "editorial-illustration",
    name: "Editorial & Conceptual Illustration",
    blurb: "Covers, metaphors & commentary",
    options: [
      {
        id: "ed-magazine-cover",
        name: "Magazine & journal cover art",
        description: "Cover illustrations that earn a newsstand and a feed.",
        agents: ["visual-yuko-shimizu", "visual-michele-marconi", "visual-brian-stauffer"],
      },
      {
        id: "ed-negative-space",
        name: "Negative-space visual metaphor",
        description: "A single-image idea that reads as a double meaning.",
        agents: ["visual-noma-bar", "visual-javier-jaen", "visual-jon-klassen"],
      },
      {
        id: "ed-political",
        name: "Political & social commentary",
        description: "Gritty, expressive illustration with a point of view.",
        agents: ["visual-brian-stauffer", "visual-r-gregory-christie", "visual-yuko-shimizu"],
      },
      {
        id: "ed-hand-lettered-quotes",
        name: "Hand-lettered quote art",
        description: "Typographic art that turns a line into an image.",
        agents: ["visual-timothy-goodman", "visual-jessica-hische", "visual-javier-jaen"],
      },
      {
        id: "ed-journalistic",
        name: "Observational journalistic illustration",
        description: "Warm, reported illustration that shows the scene.",
        agents: ["visual-wendy-macnaughton", "visual-karlotta-freier", "visual-yuko-shimizu"],
      },
      {
        id: "ed-fashion-lifestyle",
        name: "Minimalist fashion illustration",
        description: "Chic, fluid lifestyle illustration that captures essence.",
        agents: ["visual-karlotta-freier", "visual-malika-favre", "visual-wendy-macnaughton"],
      },
      {
        id: "ed-deadpan-humor",
        name: "Deadpan conceptual graphics",
        description: "Quiet, geometric visual humour that lands without shouting.",
        agents: ["visual-jon-klassen", "visual-noma-bar", "visual-christoph-niemann"],
      },
    ],
  },
  {
    slug: "distribution",
    name: "Content Repurposing",
    blurb: "Atomize & distribute",
    options: [
      { id: "repurpose-plan", name: "Repurposing plan", agents: ["morgan", "brianna"] },
      { id: "content-atomization", name: "One asset → 10 posts", agents: ["morgan", "kayla"] },
      { id: "newsletter-growth", name: "Newsletter growth plan", agents: ["paige", "morgan"] },
    ],
  },
];

export const CUSTOM_TASK_CATEGORY_SLUG = "custom-tasks";

// Custom tasks live in one category the user adds to from the wizard or the
// Specialists page. Registration is idempotent so boot can replay the file.
export function registerCustomTask(task) {
  let category = TASK_CATEGORIES.find((c) => c.slug === CUSTOM_TASK_CATEGORY_SLUG);
  if (!category) {
    category = {
      slug: CUSTOM_TASK_CATEGORY_SLUG,
      name: "Your custom tasks",
      blurb: "Tasks you added",
      options: [],
    };
    TASK_CATEGORIES.push(category);
  }
  const option = {
    id: task.id,
    name: task.name,
    description: task.description || "",
    agents: task.agents || [],
    deliverables: task.deliverables || [],
    custom: true,
  };
  const index = category.options.findIndex((o) => o.id === task.id);
  if (index === -1) category.options.push(option);
  else category.options[index] = option;
}

export function unregisterCustomTask(taskId) {
  const index = TASK_CATEGORIES.findIndex((c) => c.slug === CUSTOM_TASK_CATEGORY_SLUG);
  if (index === -1) return false;
  const category = TASK_CATEGORIES[index];
  const before = category.options.length;
  category.options = category.options.filter((o) => o.id !== taskId);
  if (!category.options.length) TASK_CATEGORIES.splice(index, 1);
  return category.options.length !== before;
}

export function resolveAgents({ funnels = [], tasks = [] }) {
  const picked = new Set(["alex"]);
  for (const f of funnels) {
    const tpl = FUNNELS.find((x) => x.slug === f.slug);
    (tpl?.agents || []).forEach((a) => picked.add(a));
  }
  for (const t of tasks) {
    const cat = TASK_CATEGORIES.find((c) => c.slug === t.category);
    const opt = cat?.options.find((o) => o.id === t.option);
    (opt?.agents || []).forEach((a) => picked.add(a));
  }
  return [...picked];
}
