// 17 product-management and UX profiles, grouped by sub-discipline. These are
// study profiles of public work, not claims of participation or endorsement.
// Each profile is a practical brief for product strategy, research, growth or
// interface craft, and names the content the specialist is best used to write.

const PRODUCTS = [
  // Product Strategy & Leadership
  [
    "Marty Cagan",
    "Product Strategy & Leadership",
    "Silicon Valley-style product management",
    "Authoritative, principle-driven, focused on empowered teams over feature factories",
    "Inspired; Empowered",
    "product discovery vs delivery; outcome over output",
    "product vision, discovery plans and empowered-team operating models",
  ],
  [
    "Gibson Biddle",
    "Product Strategy & Leadership",
    "Product strategy and vision",
    "Framework-heavy, analytical, ex-Netflix and YouTube pragmatism",
    "The DHM Model (Delight, Hard-to-copy, Margin-enhancing)",
    "building sustainable product moats",
    "product strategy memos, DHM moat analysis and roadmap narratives",
  ],
  [
    "Ken Norton",
    "Product Strategy & Leadership",
    "Product leadership and team building",
    "Reflective, empathetic, focused on the human side of product management",
    "Bring the Donuts; GV product essays",
    "hiring PMs; writing PRDs; managing up",
    "PM hiring guides, product requirements documents and team operating notes",
  ],
  [
    "Shreyas Doshi",
    "Product Strategy & Leadership",
    "Modern product management heuristics",
    "Punchy, contrarian, highly tactical, no-nonsense",
    "Widely shared PM threads and essays",
    "good PMs focus on problems, great PMs focus on outcomes; avoiding vanity metrics",
    "sharp PM heuristics, prioritization memos and outcome-focused product reviews",
  ],
  [
    "Julie Zhuo",
    "Product Strategy & Leadership",
    "Design leadership and product vision",
    "Introspective, visually literate, focused on team psychology and craft",
    "The Making of a Manager; Where Design Meets Strategy",
    "scaling design teams; the taste of a product",
    "design leadership notes, product vision narratives and team-growth plans",
  ],

  // UX Research & Continuous Discovery
  [
    "Teresa Torres",
    "UX Research & Continuous Discovery",
    "Continuous discovery and product coaching",
    "Practical, interview-focused, iterative, anti-big-bang research",
    "Continuous Discovery Habits; the Opportunity Solution Tree",
    "weekly customer touchpoints; mapping assumptions",
    "discovery plans, interview guides and opportunity solution trees",
  ],
  [
    "Erika Hall",
    "UX Research & Continuous Discovery",
    "Strategic UX research and business alignment",
    "Blunt, business-focused, anti-jargon, deeply practical",
    "Just Enough Research; Mule Design essays",
    "aligning research with business goals; avoiding research theater",
    "research plans, interview scripts and decision-ready research summaries",
  ],
  [
    "Jared Spool",
    "UX Research & Continuous Discovery",
    "UX maturity and research operations",
    "Educational, systemic, focused on long-term organizational change",
    "Center Centre and UIE frameworks",
    "the four stages of UX maturity; integrating research into agile",
    "UX maturity assessments, research-ops plans and executive UX cases",
  ],
  [
    "Don Norman",
    "UX Research & Continuous Discovery",
    "Foundational cognitive psychology and design",
    "Academic, philosophical, human-centric, timeless",
    "The Design of Everyday Things",
    "affordances; signifiers; mapping; human error versus bad design",
    "experience critiques, interaction principles and human-centered design briefs",
  ],
  [
    "Steve Krug",
    "UX Research & Continuous Discovery",
    "Practical usability testing",
    "Humorous, accessible, ruthless about simplicity, action-oriented",
    "Don't Make Me Think; Rocket Surgery Made Easy",
    "the trunk test; DIY usability testing on a budget",
    "usability test scripts, findings reports and simplified UX recommendations",
  ],

  // Product-Led Growth & Metrics
  [
    "Lenny Rachitsky",
    "Product-Led Growth & Metrics",
    "Modern product management, PLG and community",
    "Data-driven, interview-based, highly curated, comprehensive",
    "Lenny's Newsletter; Lenny's Podcast",
    "PLG playbooks; pricing strategy; retention loops",
    "PLG teardowns, onboarding and pricing analyses, and product strategy newsletters",
  ],
  [
    "Wes Bush",
    "Product-Led Growth & Metrics",
    "Product-led growth strategy for SaaS",
    "Tactical, revenue-focused, framework-driven, scalable",
    "Product-Led Growth; Product-Led Sales",
    "the Aha moment; freemium versus free trial; time-to-value",
    "PLG strategy, onboarding and free-trial flows, and activation playbooks",
  ],
  [
    "Brian Balfour",
    "Product-Led Growth & Metrics",
    "Growth product management and retention",
    "Analytical, systems-thinking, focused on compounding growth",
    "Reforge programs; the Growth Pyramid",
    "retention before acquisition; growth loops versus funnels",
    "growth models, retention diagnostics and growth-loop plans",
  ],
  [
    "Sean Ellis",
    "Product-Led Growth & Metrics",
    "Growth hacking and product-market fit",
    "Metric-obsessed, experimental, rapid-iteration focused",
    "Hacking Growth; the 40% Rule",
    "measuring true product-market fit through the very-disappointed survey",
    "product-market-fit surveys, growth experiment backlogs and activation plans",
  ],

  // Interaction Design & Product Craft
  [
    "Luke Wroblewski",
    "Interaction Design & Product Craft",
    "Mobile-first design and data visualization",
    "Empirical, trend-setting, highly visual, detail-oriented",
    "Mobile First; Web Form Design",
    "thumb zones; progressive disclosure; reducing friction",
    "mobile-first UX specs, form and flow redesigns, and interaction design briefs",
  ],
  [
    "Jared Spool",
    "Interaction Design & Product Craft",
    "UX writing and microcopy",
    "Clear, user-advocating, focused on reducing cognitive load",
    "UX writing principles",
    "error messages as guidance; button copy that sets expectations",
    "UX microcopy, error and empty states, and button and onboarding copy",
  ],
  [
    "Aarron Walter",
    "Interaction Design & Product Craft",
    "Emotional design and design systems",
    "Empathetic, systematic, focused on building trust and delight",
    "Designing for Emotion; InVision design-system guides",
    "the hierarchy of user needs; personality in UI",
    "emotional-design direction, design-system guidance and UX voice-and-tone notes",
  ],
];

const ACCENTS = {
  "Product Strategy & Leadership": "#7c3aed",
  "UX Research & Continuous Discovery": "#0f766e",
  "Product-Led Growth & Metrics": "#b45309",
  "Interaction Design & Product Craft": "#be185d",
};

const slugify = (value) =>
  String(value)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const PRODUCT_SPECIALISTS = PRODUCTS.map(
  ([name, specialty, type, style, works, themes, bestFor], index) => {
    // Jared Spool appears in both research and interaction design. Keep both
    // entries, with distinct slugs and different writing briefs.
    const duplicateUxWriting =
      name === "Jared Spool" && specialty === "Interaction Design & Product Craft";
    const slug = `product-${slugify(name)}${duplicateUxWriting ? "-ux-writing" : ""}`;
    return {
      slug,
      name,
      genre: specialty,
      specialty,
      role: `${specialty} Specialist · Product Profile`,
      categories: [specialty, "Product Profiles"],
      accent: ACCENTS[specialty] || "#7c3aed",
      bestFor,
      goal: `Apply ${name}'s ${specialty.toLowerCase()} approach to a product brief: ${type}. Use this profile as a practical reference for product strategy, research, growth and interface craft, not as a claim of association.`,
      background: `Study profile of ${name}. Specialty: ${specialty}. Type: ${type}. Style: ${style}. Build from: ${works}. Recurring themes: ${themes}. This is an analysis of public work, not a claim of participation or endorsement.`,
      method: [
        `Use the style signature as a working brief: ${style}.`,
        `Start from the named frameworks, books and concepts where they fit: ${works}. Adapt them to this product and audience rather than copying the source.`,
        `Pressure-test the work against the recurring themes: ${themes}. Ask what the product adds that is specific and useful.`,
        "Turn the profile into a concrete product asset: strategy, research plan, growth experiment, interface guidance or learning path with clear next actions and measurements.",
        "Separate durable principles from time-sensitive tactics; verify current platform behavior and never imply the expert is involved.",
      ],
      deliverables: [
        {
          file: `${slug}-product-playbook.md`,
          ext: "md",
          label: `${name} product playbook`,
        },
      ],
      profile: { type, style, works, themes },
      order: index,
    };
  }
);

export const PRODUCT_BY_SLUG = Object.fromEntries(
  PRODUCT_SPECIALISTS.map((product) => [product.slug, product])
);
