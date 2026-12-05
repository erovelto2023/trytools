// The story-bible taxonomy, taken from "World Building Bible" (Eric Rovelto,
// learnwitheric.com): premise, three-act structure, the fifteen story beats,
// the snowflake checklist, the world-building question set, cast, timeline and
// chapter/scene breakdown. The builder renders straight from this file, so the
// questions the author answers are the ones in the source document.

const slug = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/* ------------------------------------------------------------------ premise */

export const PREMISE_FIELDS = [
  { id: "place", label: "Setting — place", placeholder: "London, England", rows: 1 },
  { id: "time", label: "Setting — time", placeholder: "Christmas Eve, 1843", rows: 1 },
  { id: "protagonistName", label: "Main character — name", placeholder: "Ebenezer Scrooge", rows: 1 },
  {
    id: "protagonistBackground",
    label: "Main character — background",
    placeholder: "Who they are, what shaped them, what they have lost.",
    rows: 4,
  },
  { id: "protagonistWant", label: "What does the main character want?", placeholder: "To be remembered as a success.", rows: 3 },
  { id: "antagonistName", label: "Antagonist — name", placeholder: "The ghost of Jacob Marley", rows: 1 },
  {
    id: "antagonistRelationship",
    label: "Antagonist — relationship to the main character",
    placeholder: "Scrooge's business partner, dead seven years.",
    rows: 2,
  },
  {
    id: "antagonistBackground",
    label: "Antagonist — background",
    placeholder: "What made them this way, and what binds them.",
    rows: 3,
  },
  { id: "antagonistWant", label: "What does the antagonist want?", placeholder: "To redeem Scrooge.", rows: 2 },
  {
    id: "situation",
    label: "Situation — what is happening as the story opens?",
    placeholder: "The ordinary world and who it is hurting.",
    rows: 4,
  },
  {
    id: "inciting",
    label: "Inciting event — what upsets the situation?",
    placeholder: "The surprise that starts the main conflict.",
    rows: 3,
  },
  {
    id: "conflict",
    label: "Conflict — how do the characters react?",
    placeholder: "The refusal, the pursuit, the escalation.",
    rows: 3,
  },
  { id: "fuel", label: "What sustains the conflict?", placeholder: "What keeps the pressure on.", rows: 3 },
  { id: "stakes", label: "What are the stakes?", placeholder: "What is lost if the hero fails.", rows: 2 },
  {
    id: "choice",
    label: "What choice must the hero make?",
    placeholder: "Both roads, and what each one costs.",
    rows: 4,
  },
];

/* ------------------------------------------------------------- three-act keys */

export const ACT_BLOCKS = [
  {
    id: "act1",
    label: "Act I — The Beginning",
    items: [
      { id: "opening-scene", label: "Opening scene", hint: "Sets the tone and introduces the protagonist." },
      { id: "setup", label: "Setup", hint: "The world, the supporting cast, and the hint of change." },
      { id: "inciting-incident", label: "Inciting incident", hint: "The surprise that turns the protagonist's world upside down." },
      { id: "call-to-action", label: "Call to action", hint: "How the characters react, and the choice that follows." },
    ],
  },
  {
    id: "act2a",
    label: "Act II, part 1 — The Middle",
    items: [
      { id: "the-choice", label: "The choice", hint: "How the protagonist decides to deal with the problem." },
      { id: "rising-action", label: "Rising action / mounting problems", hint: "Trouble mounts; what keeps them going." },
      { id: "midpoint", label: "Midpoint / reversal", hint: "A surprise that wrecks the plan and raises the stakes." },
    ],
  },
  {
    id: "act2b",
    label: "Act II, part 2 — After the reversal",
    items: [
      { id: "more-troubles", label: "More troubles", hint: "Fallout from the midpoint, problems piling up." },
      { id: "disaster", label: "Disaster", hint: "Everything goes wrong; the goal looks impossible." },
      { id: "turning-point", label: "Turning point", hint: "Fresh hope that sets up the final act." },
    ],
  },
  {
    id: "act3",
    label: "Act III — Resolution",
    items: [
      { id: "plan-resolve", label: "Plan / resolve", hint: "Subplots tie together, stakes peak." },
      { id: "climax", label: "Climax", hint: "Face to face with the antagonist or the main obstacle." },
      { id: "denouement", label: "Denouement", hint: "What has changed, and the closing scene." },
    ],
  },
];

/* --------------------------------------------------------------- story beats */

export const STORY_BEATS = [
  { id: "opening-image", n: 1, label: "Opening image", hint: "The visual or scene that sets the tone." },
  { id: "theme-stated", n: 2, label: "Theme stated", hint: "Where the story teases its essential truth." },
  { id: "set-up", n: 3, label: "Set-up", hint: "World, cast, and the hint of what is coming." },
  { id: "catalyst", n: 4, label: "Catalyst / inciting incident", hint: "The surprise that kicks off the plot." },
  { id: "debate", n: 5, label: "Debate", hint: "Tension mounts; will they go?" },
  { id: "break-into-2", n: 6, label: "Break into Act II", hint: "The choice to act, into a new world." },
  { id: "b-story", n: 7, label: "B-story", hint: "The theme through a mentor, friend or love interest." },
  { id: "fun-and-games", n: 8, label: "Fun and games", hint: "The promise of the premise delivering." },
  { id: "midpoint", n: 9, label: "Midpoint", hint: "The goal is reached… and reversed." },
  { id: "bad-guys-close-in", n: 10, label: "Bad guys close in", hint: "Pressure from outside and from the hero's flaws." },
  { id: "crisis", n: 11, label: "Crisis / all is lost", hint: "The disaster that makes the goal look impossible." },
  { id: "dark-night", n: 12, label: "Dark night of the soul", hint: "Rock bottom, everything in pieces." },
  { id: "break-into-3", n: 13, label: "Break into Act III", hint: "The B-story returns with new insight." },
  { id: "finale", n: 14, label: "Finale", hint: "The last attempt, using what the theme taught." },
  { id: "final-image", n: 15, label: "Final image", hint: "The mirror of the opening image." },
];

/* -------------------------------------------------------- snowflake checklist */

export const SNOWFLAKE_STEPS = [
  { id: "step-1", label: "One-sentence synopsis", hint: "The whole story in one sentence." },
  { id: "step-2", label: "One-paragraph synopsis", hint: "Expand it to a full paragraph." },
  { id: "step-3", label: "Character summary sheets", hint: "One per major character." },
  { id: "step-4", label: "Multi-paragraph synopsis", hint: "Expand the paragraph to several." },
  { id: "step-5", label: "One page per character", hint: "Retell the story from each point of view." },
  { id: "step-6", label: "One page per synopsis paragraph", hint: "Grow each paragraph to a page." },
  { id: "step-7", label: "Expand the character sheets", hint: "As far as they will go." },
  { id: "step-8", label: "Scene list", hint: "Every scene needed to tell the story." },
  { id: "step-9", label: "Scene descriptions", hint: "A description of each scene." },
  { id: "step-10", label: "First draft", hint: "Write the draft from all of it." },
];

/* ------------------------------------------------------------ world building */

const q = (text) => ({ text });

export const WORLD_SECTIONS = [
  {
    id: "basics",
    label: "The basics",
    note: "The identity of the world in four lines.",
    groups: [
      {
        label: "The world",
        questions: [
          q("What is your world called?"),
          q("Is it set on Earth, an alternate Earth, or a world of its own? Say which, and what makes it different."),
          { text: "Roughly how many people live in it?", type: "short" },
          q("In one sentence, describe your world."),
        ],
      },
    ],
  },
  {
    id: "geography",
    label: "Geography",
    note: "The land, its creatures, its weather, its cities.",
    groups: [
      {
        label: "The natural world",
        questions: [
          q("How was the world created, and how long ago?"),
          q("How do the laws of physics work here — what differs from our world?"),
          q("How does the solar system move: days, years, moons, tides?"),
          q("What celestial bodies exist, and what do they mean to the people below?"),
        ],
      },
      {
        label: "Flora and fauna",
        questions: [
          q("How does plant life differ from region to region?"),
          q("Which plants have special or magical properties, and which are dangerous?"),
        ],
      },
      {
        label: "Creatures",
        questions: [
          q("What wildlife roams which parts of the world?"),
          q("How did the wildlife evolve, and where is it most commonly found?"),
          q("Do mythical creatures exist? How do they fit into the ecosystem?"),
        ],
      },
      {
        label: "Landscape",
        questions: [
          q("Where are the mountain ranges, rivers, forests, deserts and seas?"),
          q("How does the terrain shape how people live, build and travel?"),
          q("What natural wonders exist, and how were they formed?"),
        ],
      },
      {
        label: "Diseases",
        questions: [
          q("What natural diseases have evolved over time?"),
          q("How are they transmitted?"),
          q("How have they affected population growth and history?"),
        ],
      },
      {
        label: "Locations of significance",
        questions: [
          q("What are the major cities, ports and most populated places?"),
          q("Is the world split geographically — rural and urban, north and south, something else? How?"),
        ],
      },
      { label: "Capital city", questions: [q("What is the capital city, and why is it the capital?")] },
      {
        label: "Flags and symbols",
        questions: [q("How does each city or region represent itself — crests, flags, signature colours?")],
      },
      {
        label: "Weather",
        questions: [
          q("What processes drive the weather and ocean patterns?"),
          q("Which regions are most vulnerable to which weather?"),
        ],
      },
      {
        label: "Climate",
        questions: [q("How does the climate differ by region?"), q("How many seasons are there, and what are they like?")],
      },
    ],
  },
  {
    id: "people",
    label: "People",
    note: "Who lives here, how they behave, and how they live together.",
    groups: [
      {
        label: "Races and species",
        questions: [
          q("What intelligent species or races populate the world? How did they come to exist?"),
          q("How does each race or species perceive the others, and how do they coexist?"),
        ],
      },
      {
        label: "Physical build",
        questions: [
          q("What do the inhabitants look like? What distinguishes them?"),
          q("What is the standard of beauty, and how does it differ by region?"),
        ],
      },
      {
        label: "Mannerisms",
        questions: [
          q("What is the code of conduct between ranks, classes, regions and elders?"),
          q("How do people convey boredom, disbelief, happiness, impatience and respect without words?"),
          q("What gesture is universally insulting here?"),
        ],
      },
      {
        label: "Customs and rituals",
        questions: [
          q("What rites of passage exist? What age marks the move from child to adult?"),
          q("What traditions surround death and burial? Engagements and marriage?"),
        ],
      },
      { label: "Festivals", questions: [q("Which festivals matter, and why are they celebrated?")] },
      {
        label: "Languages",
        questions: [
          q("How many languages exist, and how did they originate?"),
          q("Which language is spoken most? Is there a common tongue?"),
          q("How do names differ from region to region?"),
        ],
      },
      {
        label: "Sayings",
        questions: [
          q("What common sayings and idioms do people use?"),
          q("What insults land hardest?"),
          q("Are there untranslatable words only one group understands?"),
        ],
      },
      {
        label: "Accents",
        questions: [
          q("How do accents vary with language and region?"),
          q("What does an accent tell you about a person — origin, class, education?"),
        ],
      },
      {
        label: "Greetings",
        questions: [
          q("How do people of the same species greet each other?"),
          q("How do different species greet one another?"),
          q("How does greeting change with familiarity — friends, elders, superiors?"),
          q("What are the proper forms of address?"),
        ],
      },
      {
        label: "Social frameworks",
        questions: [
          q("How do people see foreigners and non-humans?"),
          q("What are the taboos? What gets a person cast out of society?"),
        ],
      },
      {
        label: "Class and caste",
        questions: [
          q("Is there a class system? How much does it matter day to day?"),
          q("What are the tell-tale signs that someone belongs to a class?"),
          q("Can anyone rise — become a priest, a wizard, an officer — or is it restricted?"),
        ],
      },
      {
        label: "Family structure",
        questions: [
          q("What is the normal family unit?"),
          q("Who holds authority inside the family?"),
          q("What makes a good parent, a good child?"),
        ],
      },
      {
        label: "Marriage",
        questions: [q("How is marriage defined — civil, religious, both?"), q("Do people marry for love? If not, why?")],
      },
    ],
  },
  {
    id: "civilization",
    label: "Civilization",
    note: "History, culture, art, faith, food and dress.",
    groups: [
      {
        label: "History",
        questions: [
          q("How did civilization begin?"),
          q("Which wars have been fought on this world's soil, and how do they shape the present?"),
          q("When is the earliest known record of history?"),
          q("Can the history be divided into significant eras?"),
        ],
      },
      {
        label: "Myths",
        questions: [
          q("What myths explain the cosmos, and how did they shape religion?"),
          q("How were stories passed down through generations?"),
        ],
      },
      {
        label: "Culture",
        questions: [
          q("How is culture preserved?"),
          q("What defines each culture?"),
          q("What would a person from a given city or region be proudest of?"),
        ],
      },
      {
        label: "Literature, art and music",
        questions: [
          q("What is the role of the arts, and how is it perceived?"),
          q("Who are the celebrated artists of history, and for what?"),
          q("How have the arts changed through outside influence?"),
          q("Are any arts taboo? Why?"),
        ],
      },
      {
        label: "Clothing",
        questions: [
          q("What is the customary dress for men? For women?"),
          q("What fashion is trending, and how does it differ by region?"),
          q("How does clothing reflect status?"),
          q("What is the dress code for each profession, and how strictly is it followed?"),
        ],
      },
      {
        label: "Cuisine",
        questions: [
          q("What are the regional dishes, and how do climate and terrain shape them?"),
          q("What do the poor and the rich eat? What is luxurious, what is staple?"),
          q("How are mealtimes approached — set hours, traditions before or after?"),
        ],
      },
      {
        label: "Religion",
        questions: [q("How do people worship?"), q("When and where do people worship?")],
      },
      {
        label: "Gods and deities",
        questions: [q("Who are the major and minor gods?"), q("What function do the gods serve in society?")],
      },
      {
        label: "Holy texts",
        questions: [
          q("What holy texts exist?"),
          q("How well known are the scriptures?"),
          q("Could people of all ages recite them on the spot?"),
        ],
      },
      {
        label: "Significant prophets",
        questions: [q("Who are the important religious figures, and why do they matter?")],
      },
      {
        label: "Education",
        questions: [
          q("Does formal education exist? Who can access it?"),
          q("How is magic studied? Do schools train it?"),
          q("What are the literacy rates, and how does that affect information?"),
        ],
      },
      {
        label: "Leisure",
        questions: [
          q("How do people spend their leisure time? What entertainment is common?"),
          q("Are there organised sports? How do their rules compare to ours?"),
        ],
      },
    ],
  },
  {
    id: "power",
    label: "Magic, technology & weapons",
    note: "How power works, who may use it, and what it costs.",
    groups: [
      {
        label: "Magic systems",
        questions: [
          q("What is magic used for, and who can use it?"),
          q("What limits its power, and what are the consequences of using it?"),
          q("What is the history of magic and magicians?"),
          q("How does society view magic — positively, negatively, as the other?"),
        ],
      },
      {
        label: "Rules of magic",
        questions: [
          q("How does magic work? Where does it come from?"),
          q("Is a language needed to call it forth? What are its roots?"),
          q("Is magic regulated? What governs it?"),
        ],
      },
      {
        label: "Partitioning magicians",
        questions: [
          q("What is a magician's status — trusted advisor or charlatan on the road?"),
          q("How many magicians exist, and how do they see one another?"),
        ],
      },
      {
        label: "Technology",
        questions: [
          q("How advanced is the technology, and how does it work?"),
          q("How does it change transport, communication and medicine?"),
          q("How do magic and technology coexist — rivalry, cooperation, regulation?"),
        ],
      },
      {
        label: "Weaponry",
        questions: [
          q("Which weapons predominate, and why?"),
          q("Who makes them, how do they work, and how easy are they to obtain?"),
        ],
      },
      {
        label: "Signature weapons",
        questions: [q("What legendary weapons exist? How were they made, and how many are there?")],
      },
      {
        label: "Common weapons",
        questions: [
          q("Which weapons are so common that every household has one?"),
          q("Which professions require bearing arms?"),
          q("Do any religions require a weapon to be carried?"),
        ],
      },
    ],
  },
  {
    id: "economy",
    label: "Economy",
    note: "Trade, money, resources and the working day.",
    groups: [
      {
        label: "Trade and commerce",
        questions: [
          q("How is trade carried out — travelling merchants, guilds, auctions?"),
          q("Which regions are allies or trade partners, and how has that changed?"),
          q("How is a region's soft power determined?"),
        ],
      },
      {
        label: "Currency",
        questions: [
          q("Is there a universal currency? If not, what are the regional currencies and their values?"),
          q("How is currency circulated, and what are the denominations?"),
        ],
      },
      {
        label: "Major imports and exports",
        questions: [
          q("What are the major exports and imports, and how did that evolve?"),
          q("Does a region specialise in a trade, and why?"),
        ],
      },
      {
        label: "Natural resources",
        questions: [q("What resources are natural to each part of the world, and how does that shape trade?")],
      },
      {
        label: "Transportation",
        questions: [
          q("How easy is travel inside a city and between cities?"),
          q("What modes of transport exist?"),
          q("How is information carried across the world?"),
        ],
      },
      {
        label: "Business",
        questions: [
          q("Which crafts and trades are highly valued?"),
          q("Which professions are elite or respectable, and why?"),
          q("How do people advance — apprenticeships? How easy is social mobility?"),
          q("What is the normal work schedule and average income?"),
        ],
      },
    ],
  },
  {
    id: "politics",
    label: "Politics",
    note: "Government, law, justice and war.",
    groups: [
      {
        label: "Government",
        questions: [
          q("What is the form of government — monarchy, republic, empire, theocracy?"),
          q("What are its responsibilities, and how far does its influence reach?"),
          q("How is the government perceived — trusted, or is there tension?"),
        ],
      },
      {
        label: "Law",
        questions: [
          q("What is the rule of law, and what are the most important laws?"),
          q("What are the punishments for breaking the law?"),
        ],
      },
      {
        label: "Justice systems",
        questions: [
          q("What is the legal process? How are people tried?"),
          q("How does magic fit into the law — is it above it?"),
        ],
      },
      {
        label: "War systems",
        questions: [
          q("How is war declared? Is there a formal process?"),
          q("What is the command structure of the army?"),
          q("How large is the army, and who serves in it?"),
        ],
      },
    ],
  },
];

// Stable ids: section + group + position inside the group.
export const BIBLE_SCHEMA = WORLD_SECTIONS.map((section) => ({
  ...section,
  questions: section.groups.flatMap((group) =>
    group.questions.map((entry, index) => {
      const item = typeof entry === "string" ? { text: entry } : entry;
      return {
        id: `${section.id}-${slug(group.label)}-${index + 1}`,
        group: group.label,
        text: item.text,
        type: item.type || "long",
        options: item.options || null,
      };
    })
  ),
}));

export const QUESTION_INDEX = new Map(
  BIBLE_SCHEMA.flatMap((section) => section.questions.map((question) => [question.id, { ...question, section: section.id }]))
);

export const TOTAL_QUESTIONS = QUESTION_INDEX.size;

export const CAST_FIELDS = [
  { id: "name", label: "Name" },
  { id: "age", label: "Age" },
  { id: "role", label: "Role in the story" },
  { id: "want", label: "What they want" },
  { id: "flaw", label: "Flaw that causes damage" },
  { id: "secret", label: "Secret or cost" },
  { id: "arc", label: "Arc, from X to Y" },
];

export const BIBLE_TABS = [
  { id: "premise", label: "Premise" },
  { id: "world", label: "World" },
  { id: "cast", label: "Cast" },
  { id: "timeline", label: "Timeline" },
  { id: "structure", label: "Structure" },
  { id: "chapters", label: "Chapters" },
  { id: "voice", label: "Voice" },
];
