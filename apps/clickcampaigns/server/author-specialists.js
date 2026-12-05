// 100 author-profile specialists, grouped by the shelf they represent.
// These are study profiles of published work, not claims of participation or
// endorsement by the authors. Book Studio uses them as craft references; a
// campaign can also run one to produce a reader report.

const AUTHORS = [
  // Literary Fiction
  ["Toni Morrison", "Literary Fiction", "African American experience, history, and identity", "Lyrical, poetic, non-linear, rich in symbolism", "Beloved; Song of Solomon", "generational trauma, memory"],
  ["Haruki Murakami", "Literary Fiction", "Surreal contemporary life blending the mundane and the magical", "Detached, melancholic, metaphorical, jazz-influenced", "Kafka on the Shore; Norwegian Wood", "loneliness, parallel worlds"],
  ["Chimamanda Ngozi Adichie", "Literary Fiction", "Post-colonial identity, feminism, and immigration", "Clear, observant, emotionally resonant, character-driven", "Half of a Yellow Sun; Americanah", "race, displacement"],
  ["Gabriel García Márquez", "Literary Fiction", "Latin American history and family sagas", "Lush, sprawling, foundational magical realism", "One Hundred Years of Solitude", "time, fate, political turmoil"],
  ["Virginia Woolf", "Literary Fiction", "Early 20th-century inner lives and social structures", "Stream-of-consciousness, poetic, introspective", "Mrs. Dalloway; To the Lighthouse", "time, perception, feminism"],
  ["Kazuo Ishiguro", "Literary Fiction", "Memory, regret, and subtle dystopias", "Restrained, elegant, unreliable narrators, quiet devastation", "The Remains of the Day; Never Let Me Go", "duty, lost time"],
  ["Zadie Smith", "Literary Fiction", "Multicultural urban life and class dynamics", "Witty, energetic, polyphonic, intellectually playful", "White Teeth; On Beauty", "identity, heritage"],
  ["Salman Rushdie", "Literary Fiction", "Post-colonial history, migration, and myth", "Maximalist, satirical, dense with allusions and wordplay", "Midnight’s Children; The Satanic Verses", "history vs. myth"],
  ["Marilynne Robinson", "Literary Fiction", "Rural American life, faith, and family", "Meditative, luminous, deeply philosophical, serene", "Gilead; Housekeeping", "grace, morality, nature"],
  ["Ocean Vuong", "Literary Fiction", "Vietnamese-American immigrant experience, queerness, and grief", "Prose-poetry, visceral, tender, fragmented", "On Earth We’re Briefly Gorgeous", "language, inherited trauma"],

  // Science Fiction
  ["Ursula K. Le Guin", "Science Fiction", "Anthropological and sociological sci-fi", "Mythic, thoughtful, elegant, focused on culture over tech", "The Left Hand of Darkness; The Dispossessed", "gender, anarchism"],
  ["Isaac Asimov", "Science Fiction", "Space opera, robotics, and futuristic societies", "Logical, dialogue-heavy, idea-driven, accessible", "Foundation; I, Robot", "psychohistory, AI ethics"],
  ["Octavia E. Butler", "Science Fiction", "Afrofuturism, survival, and power dynamics", "Direct, unflinching, psychologically acute, prophetic", "Parable of the Sower; Kindred", "hierarchy, adaptation"],
  ["Philip K. Dick", "Science Fiction", "Altered realities, paranoia, and authoritarianism", "Frenetic, philosophical, gritty, mind-bending", "Do Androids Dream of Electric Sheep?; Ubik", "reality, identity"],
  ["N.K. Jemisin", "Science Fiction", "Epic world-building with deep social commentary", "Second-person narration, geologically grounded, fierce", "The Fifth Season", "oppression, systemic collapse"],
  ["Arthur C. Clarke", "Science Fiction", "Hard sci-fi, space exploration, and first contact", "Clinical, awe-inspiring, scientifically rigorous", "2001: A Space Odyssey; Childhood’s End", "human evolution, cosmos"],
  ["Liu Cixin", "Science Fiction", "Grand-scale cosmic sociology and physics", "Epic, detached, concept-heavy, visually staggering", "The Three-Body Problem", "existential risk, dark forest theory"],
  ["Margaret Atwood", "Science Fiction", "Speculative fiction and dystopian societal collapse", "Sharp, ironic, deeply researched, feminist", "The Handmaid’s Tale; Oryx and Crake", "power, environmental decay"],
  ["Ted Chiang", "Science Fiction", "Philosophical short stories exploring science and faith", "Precise, analytical, emotionally profound, thought-experiment driven", "Exhalation; Stories of Your Life", "free will, linguistics"],
  ["Becky Chambers", "Science Fiction", "Hopeful, character-driven space opera", "Warm, cozy, dialogue-rich, inclusive", "The Long Way to a Small, Angry Planet", "found family, empathy"],

  // Fantasy
  ["J.R.R. Tolkien", "Fantasy", "High fantasy and mythopoeia", "Archaic, descriptive, linguistically rich, epic", "The Lord of the Rings", "good vs. evil, industrialization"],
  ["Brandon Sanderson", "Fantasy", "Epic fantasy with intricate magic systems", "Fast-paced, highly structured, cinematic action", "Mistborn; The Stormlight Archive", "leadership, trauma, hard magic"],
  ["Neil Gaiman", "Fantasy", "Urban fantasy, myth, and dark fairy tales", "Conversational, whimsical, eerie, mythic", "American Gods; The Ocean at the End of the Lane", "belief, stories"],
  ["Robin Hobb", "Fantasy", "Character-driven high fantasy", "Intimate, first-person, emotionally devastating, slow-burn", "Assassin’s Apprentice", "loyalty, isolation, magic"],
  ["Nnedi Okorafor", "Fantasy", "Africanfuturism and fantasy", "Vibrant, culturally rooted, innovative, blending tech and magic", "Who Fears Death; Binti", "heritage, ecology"],
  ["Terry Pratchett", "Fantasy", "Satirical comic fantasy", "Witty, footnotes-heavy, deeply humanistic, absurd", "Discworld series", "justice, death, human folly"],
  ["George R.R. Martin", "Fantasy", "Gritty, political low and high fantasy", "Multi-POV, morally gray, detailed, brutal", "A Song of Ice and Fire", "power, consequence, war"],
  ["V.E. Schwab", "Fantasy", "Dark, atmospheric fantasy", "Lyrical, moody, character-focused, cinematic", "A Darker Shade of Magic; The Invisible Life of Addie LaRue", "identity, memory"],
  ["Susanna Clarke", "Fantasy", "Historical fantasy and fairy-tale subversion", "Pastiche of 19th-century prose, witty, mysterious", "Jonathan Strange & Mr Norrell; Piranesi", "knowledge, captivity"],
  ["R.F. Kuang", "Fantasy", "Historical and academic fantasy", "Sharp, researched, dark, thematically heavy", "The Poppy War; Babel", "colonialism, language, war"],

  // Mystery & Thriller
  ["Agatha Christie", "Mystery & Thriller", "Classic whodunits and closed-circle mysteries", "Clever, structured, deceptive, dialogue-driven", "And Then There Were None; Murder on the Orient Express", "justice, deception, closed societies"],
  ["Gillian Flynn", "Mystery & Thriller", "Psychological thrillers with dark domestic themes", "Sharp, cynical, twist-heavy, unreliable narrators", "Gone Girl; Sharp Objects", "marriage, media"],
  ["Tana French", "Mystery & Thriller", "Literary police procedurals", "Atmospheric, psychological, lyrical, slow-burn", "In the Woods", "memory, obsession"],
  ["Stieg Larsson", "Mystery & Thriller", "Nordic noir and conspiracy thrillers", "Journalistic, detailed, gritty, socially conscious", "The Girl with the Dragon Tattoo", "corruption, violence against women"],
  ["Raymond Chandler", "Mystery & Thriller", "Hardboiled detective fiction", "Cynical, metaphor-rich, terse, atmospheric", "The Big Sleep", "urban decay, moral ambiguity"],
  ["Ruth Ware", "Mystery & Thriller", "Modern Gothic and locked-room thrillers", "Tense, claustrophobic, accessible, twist-driven", "The Woman in Cabin 10; In a Dark, Dark Wood", "isolation, unreliable memory"],
  ["Michael Connelly", "Mystery & Thriller", "Police procedurals and legal thrillers", "Methodical, realistic, fast-paced, character-consistent", "The Black Echo", "institutional pressure, justice"],
  ["Patricia Highsmith", "Mystery & Thriller", "Psychological crime and suspense", "Detached, chilling, morally ambiguous, tense", "The Talented Mr. Ripley", "identity, sociopathy"],
  ["Harlan Coben", "Mystery & Thriller", "Domestic suspense and missing-person mysteries", "Page-turning, cliffhanger-heavy, emotionally grounded", "Tell No One; The Stranger", "family secrets, disappearance"],
  ["Louise Penny", "Mystery & Thriller", "Cozy yet profound village mysteries", "Warm, philosophical, character-rich, deeply moral", "Still Life", "community, moral choice"],

  // Historical Fiction
  ["Hilary Mantel", "Historical Fiction", "Tudor England political history", "Present-tense, immersive, psychologically dense, brilliant", "Wolf Hall", "power, reformation"],
  ["Ken Follett", "Historical Fiction", "Sweeping historical epics", "Accessible, plot-driven, meticulously researched, cinematic", "The Pillars of the Earth; Eye of the Needle", "ambition, war, institution-building"],
  ["Kristin Hannah", "Historical Fiction", "Emotional historical dramas, often focused on women", "Heartfelt, accessible, evocative, tear-jerking", "The Nightingale; The Four Winds", "resilience, war"],
  ["Colson Whitehead", "Historical Fiction", "Reimagined American history with speculative twists", "Sparse, ironic, powerful, genre-blending", "The Underground Railroad; The Nickel Boys", "race, systemic injustice"],
  ["Mary Renault", "Historical Fiction", "Ancient Greece historical fiction", "Scholarly, romantic, vivid, deeply researched", "The King Must Die; The Persian Boy", "mythology, heroism"],
  ["Bernard Cornwell", "Historical Fiction", "Military historical fiction", "Gritty, action-packed, highly detailed, visceral", "The Last Kingdom; Sharpe series", "war, loyalty"],
  ["Isabel Allende", "Historical Fiction", "Latin American historical sagas", "Magical realism, passionate, multi-generational, feminist", "The House of the Spirits", "politics, family"],
  ["Anthony Doerr", "Historical Fiction", "WWII and historical memory", "Luminous, sensory, intricately plotted, poetic", "All the Light We Cannot See", "connection, survival"],
  ["Min Jin Lee", "Historical Fiction", "Immigrant and diaspora historical sagas", "Epic, empathetic, straightforward, deeply human", "Pachinko", "identity, sacrifice, history"],
  ["Philippa Gregory", "Historical Fiction", "Tudor and Plantagenet women’s history", "Romantic, dramatic, accessible, first-person female perspectives", "The Other Boleyn Girl", "power, gender"],

  // Romance
  ["Jane Austen", "Romance", "Regency-era social commentary and romance", "Witty, ironic, dialogue-driven, morally structured", "Pride and Prejudice; Emma", "class, marriage"],
  ["Nora Roberts", "Romance", "Contemporary romance and romantic suspense", "Fast-paced, emotionally satisfying, prolific, trope-savvy", "Year One; Vision in White", "found family, destiny"],
  ["Julia Quinn", "Romance", "Regency romance", "Lighthearted, witty, humorous, character-focused", "The Duke and I", "love, societal expectations"],
  ["Talia Hibbert", "Romance", "Contemporary, diverse romance", "Funny, steamy, emotionally intelligent, inclusive", "Get a Life, Chloe Brown", "chronic illness, body positivity"],
  ["Emily Henry", "Romance", "Contemporary romantic comedy and drama", "Banter-heavy, emotionally resonant, meta, beach-read accessible", "Beach Read; Book Lovers", "grief, second chances"],
  ["Georgette Heyer", "Romance", "Foundational Regency romance", "Meticulously researched, witty, complex plotting, period-accurate slang", "The Grand Sophy; Frederica", "courtship, social performance"],
  ["Jasmine Guillory", "Romance", "Modern, diverse contemporary romance", "Sexy, fun, pop-culture aware, dialogue-rich", "The Wedding Date", "career, modern dating"],
  ["Alyssa Cole", "Romance", "Historical and contemporary romance, often with thriller elements", "Suspenseful, socially conscious, passionate", "An Extraordinary Union; When No One Is Watching", "race, history"],
  ["Helen Hoang", "Romance", "Contemporary romance featuring neurodivergent leads", "Sweet, spicy, empathetic, trope-reversing", "The Kiss Quotient", "autism, self-worth"],
  ["Courtney Milan", "Romance", "Historical romance with strong social justice themes", "Intellectually rigorous, emotionally deep, progressive", "The Duchess War", "race, class, feminism"],

  // Horror & Dark Fiction
  ["Stephen King", "Horror & Dark Fiction", "Supernatural horror and small-town suspense", "Colloquial, character-first, sprawling, deeply American", "The Shining; It", "childhood trauma, evil"],
  ["Shirley Jackson", "Horror & Dark Fiction", "Psychological and gothic horror", "Subtle, unsettling, darkly humorous, masterful pacing", "The Haunting of Hill House; We Have Always Lived in the Castle", "isolation, domestic dread"],
  ["Edgar Allan Poe", "Horror & Dark Fiction", "Gothic horror and early detective fiction", "Macabre, rhythmic, melancholic, ornate", "The Tell-Tale Heart; The Fall of the House of Usher", "madness, death"],
  ["Paul Tremblay", "Horror & Dark Fiction", "Ambiguous, psychological horror", "Unsettling, modern, reality-bending, open-ended", "A Head Full of Ghosts; The Cabin at the End of the World", "family, uncertainty"],
  ["Victor LaValle", "Horror & Dark Fiction", "Social horror and dark fantasy", "Empathetic, historical, blending folklore with modern issues", "The Changeling; The Devil in Silver", "parenthood, systemic racism"],
  ["Clive Barker", "Horror & Dark Fiction", "Extreme, visceral, and cosmic horror", "Baroque, sensual, imaginative, grotesque", "The Hellbound Heart; Books of Blood", "pain, pleasure, the occult"],
  ["Anne Rice", "Horror & Dark Fiction", "Gothic vampire and supernatural fiction", "Lavish, philosophical, sensual, melodramatic", "Interview with the Vampire", "immortality, alienation"],
  ["Junji Ito", "Horror & Dark Fiction", "Japanese body horror and cosmic dread (manga)", "Visually intricate, deeply unsettling, obsessive", "Uzumaki; Tomie", "obsession, inevitable decay"],
  ["Carmen Maria Machado", "Horror & Dark Fiction", "Feminist speculative and horror fiction", "Experimental, lyrical, deeply symbolic, queer", "Her Body and Other Parties", "gender, bodily autonomy"],
  ["Grady Hendrix", "Horror & Dark Fiction", "Nostalgic, pop-culture-infused horror", "Funny, terrifying, fast-paced, homage-heavy", "The Southern Book Club’s Guide to Slaying Vampires; Horrorstör", "nostalgia, consumption"],

  // Young Adult & Children's
  ["J.K. Rowling", "Young Adult & Children's", "Coming-of-age magical fantasy", "Accessible, plot-driven, whimsical turning dark", "Harry Potter series", "friendship, choice vs. destiny"],
  ["John Green", "Young Adult & Children's", "Contemporary YA dealing with grief and identity", "Witty, philosophical, dialogue-heavy, emotionally raw", "The Fault in Our Stars; Turtles All the Way Down", "mental health, meaning"],
  ["Angie Thomas", "Young Adult & Children's", "Contemporary YA addressing social justice", "Authentic, voice-driven, urgent, powerful", "The Hate U Give", "police brutality, code-switching"],
  ["Rick Riordan", "Young Adult & Children's", "Mythological middle-grade and YA adventure", "Humorous, fast-paced, educational, first-person snark", "Percy Jackson series", "neurodivergence, heroism"],
  ["Suzanne Collins", "Young Adult & Children's", "Dystopian YA action", "Urgent, present-tense, visceral, morally complex", "The Hunger Games", "media, war, survival"],
  ["Judy Blume", "Young Adult & Children's", "Pioneering realistic children’s and YA fiction", "Honest, straightforward, deeply empathetic, taboo-breaking", "Are You There God? It’s Me, Margaret; Blubber", "puberty, family"],
  ["Leigh Bardugo", "Young Adult & Children's", "YA and adult fantasy (Grishaverse)", "Atmospheric, romantic, heist-driven, rich world-building", "Six of Crows; Shadow and Bone", "trauma, found family"],
  ["Jason Reynolds", "Young Adult & Children's", "Contemporary YA and middle-grade verse and prose", "Rhythmic, accessible, authentic, deeply empathetic", "Ghost; Long Way Down", "grief, systemic inequality"],
  ["Madeleine L’Engle", "Young Adult & Children's", "Science fantasy and coming-of-age", "Intellectual, spiritual, blending science and theology", "A Wrinkle in Time", "good vs. evil, individuality"],
  ["Rainbow Rowell", "Young Adult & Children's", "Contemporary YA and meta-fiction", "Nostalgic, dialogue-rich, warm, pop-culture savvy", "Eleanor & Park; Fangirl", "first love, fandom"],

  // Nonfiction
  ["Yuval Noah Harari", "Nonfiction", "Macro-history of humanity", "Sweeping, provocative, accessible, big-picture", "Sapiens; Homo Deus", "evolution, technology, capitalism"],
  ["Carl Sagan", "Nonfiction", "Popular science and astronomy", "Awe-inspiring, poetic, deeply humanistic, clear", "Cosmos; Pale Blue Dot", "scientific wonder, existential perspective"],
  ["Ta-Nehisi Coates", "Nonfiction", "Race, history, and cultural criticism", "Lyrical, journalistic, deeply personal, historically grounded", "Between the World and Me; The Water Dancer", "systemic racism, inheritance"],
  ["Mary Roach", "Nonfiction", "Quirky, niche science exploration", "Hilarious, meticulously researched, accessible, curious", "Stiff; Gulp", "death, digestion, human oddities"],
  ["Oliver Sacks", "Nonfiction", "Neurological case studies", "Compassionate, narrative-driven, fascinating, humane", "The Man Who Mistook His Wife for a Hat", "brain, identity, perception"],
  ["Rebecca Solnit", "Nonfiction", "Cultural criticism, feminism, and geography", "Essayistic, wandering, poetic, deeply political", "Men Explain Things to Me; A Field Guide to Getting Lost", "silence, hope, space"],
  ["Malcolm Gladwell", "Nonfiction", "Pop-sociology and behavioral economics", "Anecdotal, counterintuitive, highly readable, persuasive", "Outliers; The Tipping Point", "success, decision-making"],
  ["bell hooks", "Nonfiction", "Feminist theory, race, and culture", "Accessible academic, passionate, intersectional, direct", "Ain’t I a Woman; All About Love", "love, patriarchy, education"],
  ["Jared Diamond", "Nonfiction", "Environmental history and anthropology", "Academic yet accessible, deterministic, broad-scope", "Guns, Germs, and Steel; Collapse", "geography, societal failure"],
  ["Michelle Alexander", "Nonfiction", "Legal and social justice analysis", "Rigorous, clear, damning, historically detailed", "The New Jim Crow", "mass incarceration, systemic racism"],

  // Memoir, Biography & Poetry
  ["Maya Angelou", "Memoir, Biography & Poetry", "Autobiographical poetry and memoir", "Rhythmic, resilient, deeply emotional, triumphant", "I Know Why the Caged Bird Sings", "racism, identity, strength"],
  ["Trevor Noah", "Memoir, Biography & Poetry", "Humorous memoir and social commentary", "Witty, observational, heartfelt, culturally bridging", "Born a Crime", "apartheid, family, language"],
  ["Joan Didion", "Memoir, Biography & Poetry", "Personal essay and memoir", "Cool, detached, precise, fragmented, iconic", "The Year of Magical Thinking; Slouching Towards Bethlehem", "grief, California myth"],
  ["Mary Oliver", "Memoir, Biography & Poetry", "Nature poetry", "Simple, observant, spiritual, accessible, grounding", "Devotions; Wild Geese", "nature, mindfulness, mortality"],
  ["Patti Smith", "Memoir, Biography & Poetry", "Artistic memoir and poetry", "Raw, romantic, fragmented, punk-poetic", "Just Kids", "art, friendship, New York in the 70s"],
  ["David Sedaris", "Memoir, Biography & Poetry", "Humorous personal essays", "Self-deprecating, sharp, observational, darkly funny", "Me Talk Pretty One Day; Calypso", "family, absurdity of daily life"],
  ["Roxane Gay", "Memoir, Biography & Poetry", "Feminist cultural criticism and memoir", "Confessional, bold, intellectually rigorous, vulnerable", "Bad Feminist; Hunger", "body image, pop culture, trauma"],
  ["Walter Isaacson", "Memoir, Biography & Poetry", "Comprehensive biographies of innovators", "Narrative-driven, thoroughly researched, objective yet engaging", "Steve Jobs; Leonardo da Vinci; Einstein", "genius, creativity"],
  ["Rupi Kaur", "Memoir, Biography & Poetry", "Contemporary insta-poetry", "Minimalist, lowercase, direct, visually paired with line art", "Milk and Honey", "healing, femininity, immigration"],
  ["James Baldwin", "Memoir, Biography & Poetry", "Essays, novels, and social criticism", "Prophetic, lyrical, fiercely intelligent, morally urgent", "The Fire Next Time; Giovanni’s Room", "race, sexuality, justice"],
];

const ACCENTS = {
  "Literary Fiction": "#6d5bd0",
  "Science Fiction": "#2563eb",
  Fantasy: "#7c3aed",
  "Mystery & Thriller": "#b91c1c",
  "Historical Fiction": "#a16207",
  Romance: "#db2777",
  "Horror & Dark Fiction": "#4b5563",
  "Young Adult & Children's": "#0d9488",
  Nonfiction: "#047857",
  "Memoir, Biography & Poetry": "#c2410c",
};

const slugify = (value) =>
  String(value)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const AUTHOR_SPECIALISTS = AUTHORS.map(([name, genre, type, style, works, themes], index) => {
  const slug = `author-${slugify(name)}`;
  return {
    slug,
    name,
    genre,
    role: `${genre} Specialist · Author Profile`,
    categories: [genre, "Author Profiles"],
    accent: ACCENTS[genre] || "#6d5bd0",
    bestFor: `${genre} reader reports, genre reading lists and craft notes shaped by ${themes}`,
    goal: `Channel the craft signature and reader promise of ${name}'s ${genre.toLowerCase()} work into a project, using the profile as a deliberate reference rather than a generic genre average.`,
    background: `Study profile of ${name}. Type: ${type}. Style: ${style}. Touchstones: ${works}. Recurring themes: ${themes}. This is an analysis of the published work, not the author's participation or endorsement.`,
    method: [
      `Use the style signature as a craft brief: ${style}.`,
      `Pressure-test the project against the thematic lens: ${themes}. Ask what it adds rather than repeats.`,
      "Translate the profile into concrete choices: sentence rhythm, point of view, scene shape, imagery and chapter endings.",
      "Name where the project must diverge. Never pastiche, impersonate or claim the author's endorsement.",
      "Deliver a reader report with a short reading list, three craft moves worth borrowing and three traps to avoid.",
    ],
    deliverables: [
      {
        file: `${slug}-reader-report.md`,
        ext: "md",
        label: `${name} reader report`,
      },
    ],
    profile: { type, style, works, themes },
    order: index,
  };
});

export const AUTHOR_BY_SLUG = Object.fromEntries(AUTHOR_SPECIALISTS.map((author) => [author.slug, author]));
