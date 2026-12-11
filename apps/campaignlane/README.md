# CampaignLane Local

A local campaign studio. Twenty built-in marketing specialists
(Strategy, Funnels, Copy, Social, Ads, Email, SEO, PR, Webinars, Design), 100 author profiles, 100
marketer profiles and 17 product & UX profiles plan and produce a complete campaign from one brief.
AI generation runs through OpenRouter, so the app needs no local model server; n8n is optional for
orchestration, and the deliverables are plain files on disk.

## What you get

- **A campaign wizard** — 7 steps: Tasks → Brand Kit → Funnel Design → Details → Settings → Customize → Review.
  Pick funnel templates with individual pages, add task bundles, or brief a single specialist. The task
  library covers copy, funnels, ads, email, social, SEO, PR, webinars, courses, product/offer design,
  research and positioning, go-to-market, sales enablement, retention, growth experiments and repurposing.
- **Brand kits** — upload a logo and the palette is extracted in the browser; colours, fonts, voice and a
  pasted knowledge doc are passed to every specialist.
- **Prompts page** — read the exact system prompt and generated task prompt for each specialist, copy them,
  add extra rules or replace the standing prompt. Overrides live in `data/prompts.json` and reset any time.
- **Your own team** — duplicate any specialist and edit the copy, or add one from scratch: name, role,
  goal, background, method and deliverable files. Custom specialists live in `data/agents.json` and run
  exactly like the built-ins.
- **Your own tasks** — add task types with the specialists who handle them and optional extra deliverable
  files. Stored in `data/tasks.json` and shown under *Your custom tasks*.
- **Live workspace** — every specialist's progress streams in over SSE. Chat with one specialist to
  re-run only their files, or leave direction for the whole team.
- **Deliverables on disk** — markdown, HTML, CSS, CSV, JSON and text, in `outputs/<campaign-id>/`,
  previewable (rendered markdown, live HTML iframe, CSV tables), editable in the app, downloadable as
  Word, versioned before every overwrite, and exportable as one ZIP with the brief.
- **Two engines** — built-in runner (no setup) or the bundled n8n workflow.
- **KDP Book Studio** — a separate pipeline for Amazon books: four market analyses, research, an original
  outline with beginning/middle/end beats for every chapter, each chapter written to your word target, plus
  a 4,000-character description, 7 backend keywords, 3 current category paths and 5 front/back cover prompts.
- **Book Builder** — import a text, Markdown or Word manuscript, or a finished Book Studio project, into an
  Atticus-style typesetter. Edit every chapter and front/back matter page, choose a theme, trim size and type
  treatment, review the assembled book, and download a PDF at your trim size or a reflowable EPUB. No extra
  dependencies and no cloud upload.

## Run it

```bash
npm install
cp .env.example .env        # Windows: copy .env.example .env
npm start
```

Open http://127.0.0.1:4000.

## Desktop app (Windows)

Double-click **CampaignLane.bat** (or the **CampaignLane** shortcut, which carries the app icon).
The app opens in its own window — no terminal to keep open and no browser tab. The window starts the same
local server in the background, picks the next free port if 4000 is taken, and stops the server when you
close it. File → *Restart local server* is there if a run gets stuck, and every launch appends to
`logs/desktop.log`.

`npm run app` does the same thing from a terminal. The desktop window needs the `electron` dev dependency
(installed by `npm install`); `npm start` still runs the plain web version.

### Standalone build (no Node, no npm)

```bash
npm run dist
```

This produces **`dist/CampaignLane.exe`**, one portable file that starts the same window on any 64-bit
Windows machine without Node, npm or this folder. The packaged app keeps its own writable folder —
`%APPDATA%\CampaignLane` — holding `data\`, `outputs\` and `logs\desktop.log`; point `CAMPAIGNLANE_DATA`
at another folder to move it. Copy this folder's `data\` and `outputs\` there if you want the campaigns,
books and audiobook projects you already have to show up in the packaged app. `dist\win-unpacked\` is the
same app unpacked, useful for quick launches while developing.

Requirements: Node 20+, and an OpenRouter API key in `.env`:

```bash
OPENROUTER_API_KEY=sk-or-...
OPENROUTER_MODEL=openai/gpt-4o-mini
# Optional: hosted narration for the audiobook builder. Without it, the local
# Voicebox voices still work.
ELEVENLABS_API_KEY=
# Where the TryTools site runs. A signed-in user's saved ElevenLabs key is read
# from there through a short-lived token, so no key is copied into this file.
TRYTOOLS_URL=http://127.0.0.1:3000
```

The Settings step lists every model the key can use. Long book chapters want a model with a large output
limit — `anthropic/claude-3.5-sonnet` and `openai/gpt-4o` are good choices.

## The roster

| Specialist | Role | Files produced |
| --- | --- | --- |
| Alex | Campaign Manager | `campaign-plan.md`, `task-board.csv` |
| Alexis | Funnel Marketing Expert | `funnel-strategy.md`, `funnel-emails.md` |
| Aubrey | TikTok Marketing Specialist | `tiktok-content-plan.md`, `tiktok-hooks.txt` |
| Brianna | Video Marketing Expert | `video-scripts.md`, `shot-list.csv` |
| Cassidy | Website Design Expert | `website.html`, `website.css`, `design-notes.md` |
| Chase | Media Buyer & Paid Ads | `media-plan.csv`, `media-buying-brief.md` |
| Cole | Facebook Ads Expert | `facebook-ads.md`, `facebook-ad-copy.txt` |
| Devin | Marketing Automation | `automation-workflows.json`, `automation-playbook.md` |
| Dylan | SEO & Search | `seo-strategy.md`, `keyword-map.csv` |
| Jordan | Website Marketing | `website-marketing-plan.md`, `website-copy.md` |
| Kayla | Instagram Specialist | `instagram-plan.md`, `instagram-captions.txt` |
| Kendall | Book Ghostwriter | `book-outline.md`, `book-sample-chapter.md` |
| Lena | Graphic Design | `brand-guidelines.md`, `brand-tokens.css` |
| Miles | Illustrator | `illustration-brief.md`, `illustration-prompts.txt` |
| Morgan | X / Twitter Marketing | `twitter-threads.md`, `twitter-calendar.csv` |
| Paige | Email Marketing | `email-sequence.md`, `email-subject-lines.txt` |
| Reid | LinkedIn Marketing | `linkedin-posts.md`, `linkedin-outreach.md` |
| Ryan | Direct Response Copywriter | `sales-page.md`, `headlines.txt` |
| Taylor | Public Relations | `press-release.md`, `media-pitch.md` |
| Tyler | Webinar Marketing | `webinar-script.md`, `webinar-slides.csv` |

Each built-in agent definition lives in `server/agents.js` (goal, background, method, deliverables). Custom
specialists from `data/agents.json` are registered on top of them at boot, so every consumer — prompts,
UI, local runner and n8n — treats them identically.

### Author-profile specialists

The shipped roster also includes **100 author profiles**, ten for each shelf: Literary Fiction, Science
Fiction, Fantasy, Mystery & Thriller, Historical Fiction, Romance, Horror & Dark Fiction, Young Adult &
Children's, Nonfiction, and Memoir, Biography & Poetry. Each profile captures the author's type of work,
style signature, touchstone titles and recurring themes in `server/author-specialists.js`.

These are study profiles of published work, not claims of participation or endorsement. They are built-in
and read-only like the other shipped specialists; duplicate one if you want to edit it. Running one in a
campaign produces a reader report with a short reading list, three craft moves and three traps. In **Book
Studio**, selected profiles are passed into the research, outline and chapter prompts as craft lineage —
the pipeline is explicitly told to use them for voice and theme without pastiche. The funnel and task catalogs live in
`server/catalog.js`; custom tasks from `data/tasks.json` are merged into them.

### Marketer-profile specialists

The roster also includes **100 marketer profiles**, ten for each of ten specialties: SEO & Organic Search,
Content Marketing & Copywriting, Social Media Marketing, Paid Advertising, Email Marketing & Lifecycle,
Conversion Rate Optimization, Marketing Analytics, Marketing Strategy & Brand, Marketing Automation & Ops,
and Influencer Marketing & Community. Each profile captures the marketer's type of work, style signature,
notable frameworks, books or concepts to build from, and recurring themes in
`server/marketer-specialists.js`.

These are study profiles of public work, not claims of participation or endorsement. They are built-in and
read-only like the other shipped specialists; duplicate one if you want to edit it. Running one in a campaign
produces a practical playbook that adapts their approach to the brief instead of imitating them. On the
Specialists page, filter by **Marketer Profiles** to see the whole set, or by a specialty to compare ten
approaches at once. The profiles are deliberately not offered as author specialists in Book Studio.

Laura Belgray appears twice in the supplied list, once for copywriting and once for email, so both entries
are kept with distinct slugs.

### Product & UX profile specialists

The roster adds **17 product-management and UX profiles** across Product Strategy & Leadership (5),
UX Research & Continuous Discovery (5), Product-Led Growth & Metrics (4) and Interaction Design &
Product Craft (3). Each profile captures the expert's type of work, style signature, frameworks, books or
concepts to build from, recurring themes and a short **Best for** content brief in
`server/product-specialists.js`.

These are study profiles of public work, not claims of participation or endorsement. They are built-in and
read-only; duplicate one if you want to edit it. Running one produces a practical product playbook adapted
to the brief. Jared Spool appears in both research and interaction design, so both entries are kept with
distinct research-ops and UX-writing slugs.

## KDP Book Studio

**Book Studio** in the sidebar builds a publishable book, and every book is also a campaign record in the
overall system. It is local-only and runs one stage at a time so a small model never has to hold the whole
book at once. The linked campaign appears in the dashboard with a **Book** chip; opening it returns to the
Book Studio workspace, and the campaign run button starts the same book pipeline. The campaign carries the
book's selected author-profile specialists on its roster.

1. **Setup** — a working title, premise, genre, reader, the comparable title and its description, chapter
   count, words per chapter, POV/tense, style, must-include, must-avoid, and up to eight author-profile
   specialists whose craft signatures should pressure the book.
2. **Your research** — paste your Book Strengths & Weaknesses, Discourse, Thematic and Structural analyses.
   Each is written to its own file exactly as supplied. Leave any of them blank and the AI writes that
   analysis from the comparable title and description first.
3. **Build** — the pipeline writes the analyses, a research brief, an outline (acts, cast, world, style
   guide and a beginning / middle / end beat for every chapter), each chapter, the listing copy and the
   cover concepts. Progress streams into the workspace; you can close the page.
4. **Start over** rebuilds everything from the setup. **Resume build** fills in whatever is missing without
   overwriting chapters you already have. **Setup** lets you change the chapter count, style or pasted
   analyses later.

### Files it produces

Everything lands in `outputs/books/<book-id>/`. Download individual files, each as Word, or the whole book
as one ZIP.

| File | What it is |
| --- | --- |
| `book-strength.txt` | Strengths, weaknesses, why readers bought / did not buy, and 7-10 critical elements a competing book must include |
| `discourse-analysis.txt` | Language, diction, syntax, rhythm, dialogue and chapter-opening analysis |
| `thematic-analysis.txt` | Key themes, evidence and a theme map for the new book |
| `structural-analysis.txt` | Act structure, chapter shape, pacing, and the structure the new book should use |
| `research-brief.md` | Reader profile, the shelf today, the gap, originality plan and positioning |
| `book-outline.md` | Premise, themes, cast table, world, voice guide and every chapter's beats |
| `title-page.txt` | Title, subtitle and author, ready to open in Book Builder |
| `copyright.txt` | Copyright line, rights notice, fiction disclaimer and edition line |
| `dedication.txt` | A short dedication drawn from the book's emotional territory |
| `also-by.txt` | The author's backlist page: the titles you enter, or this title if none |
| `chapter-one.txt` … | One file per chapter, titled `CHAPTER ONE`, ready to import into Book Builder in order |
| `author-note.txt` | A first-person author's note for the back of the book |
| `book-description.txt` | Amazon description, hard-capped at 4,000 characters |
| `backend-keywords.txt` | Exactly 7 keyword phrases, one per line, 50 characters max |
| `book-categories.txt` | 3 full Amazon browse paths |
| `cover-prompts.txt` | 5 concepts, each with a front prompt, back prompt, spine, typography and shelf signal |
| `publishing-checklist.md` | Current KDP rules, copy-paste metadata and the upload order |

The research stage is model-based: it reasons from your inputs, the comparable title and the model's genre
knowledge. It does not fetch live Amazon, Goodreads or sales data, so treat its market claims as analysis
rather than scraped statistics. Everything stays on this machine.

## Book Builder

**Book Builder** in the sidebar is the typesetting half of the workflow. Bring in a manuscript from a
`.txt`, `.md` or Word `.docx` file with **Import manuscript**, or open a finished Book Studio project and
choose **Book Builder**. Both routes create an editable edition; nothing is rewritten.

- **Manuscript import** — choose a text, Markdown or Word file. The importer detects `Chapter One`,
  `Chapter 1`, `Part I`, `Prologue`/`Epilogue`, Markdown headings and Word Heading 1 styles, and recognises
  front/back matter such as Copyright, Dedication, Epigraph, Foreword, Acknowledgements, Author's Note,
  About the Author and Also By. It shows the detected structure and word counts before creating the edition,
  then all sections remain editable. Old binary `.doc` files need to be saved as `.docx` first; `.txt`, `.md`
  and `.docx` files up to 8 MB are accepted.
- **Book Studio import** — the **Import book** option copies the existing chapter files, copyright,
  dedication, author's note and also-by page from a finished project.
- **Writing** — a chapter tree with front matter, chapters and back matter, plus a focused editor for the
  selected section. Add, reorder and delete sections; blank lines separate paragraphs and `* * *` is a scene
  break. Edits autosave locally, and the word count updates as you type.
- **Formatting** — six starting themes, five trim sizes, serif/sans body and heading fonts, body size, line
  spacing, paragraph style, drop caps, chapter numbers, scene-break style, running heads and page numbers.
  The paper preview updates with the chosen geometry.
- **Review** — the assembled book in reading order: title page, contents, front matter, chapters and back
  matter. Edit any section from the review without losing your place.
- **Export** — **PDF** lays out the book at the selected trim size with a title page, contents with page
  numbers, running heads, folios, chapter openings, drop caps and scene breaks. **EPUB** packages the same
  content as reflowable XHTML with a navigation document and stylesheet.

The PDF uses the PDF-standard Times and Helvetica families so the export needs no font installation or
native library. That also means the print PDF does not embed images or a cover, and unsupported non-Latin
glyphs are replaced with `?`; the EPUB keeps full UTF-8 text and reflows to the reader's device. Use the
Book Studio cover prompts to make a cover separately if you need one.

Front and back matter are separate plain-text files generated from the finished book: the title page, copyright
page and also-by page come from the final title, subtitle, author and backlist; the dedication and author note
are written from the outline's themes and premise. All five are editable in Book Builder, and the ZIP export keeps them in
reading order.

The chapter writer is briefed with the style guide, the cast, the previous chapter's ending and the opening
lines already used. It is required to give every chapter a different opening, to avoid stock characters
(chosen one, amnesia, secret heir, filler love triangle, sassy sidekick, motiveless villain) and to end each
chapter on a turn. Chapter text is plain prose: no markdown, no repeated chapter heading.

### Amazon metadata, current rules

The listing stage follows the rules Amazon uses today, not the pre-2023 workflow:

- **3 categories per format** (ebook, paperback and hardcover are separate listings, each with its own 3).
  You pick them directly from Amazon's live store tree. BISAC codes and emailing KDP support for extra
  categories were retired in 2023.
- **7 backend keyword fields, 50 characters each**, written in shopper order, without quotes, competitor
  titles or claims like "free" or "bestseller".
- Category availability differs by marketplace and format, and a new choice can take **up to 72 hours** to
  display. Categories are chosen from a verified current reference compiled in `server/book-categories.js`,
  not recalled by the model; the pipeline rejects invented paths and falls back to the nearest current shelf.
  Always enter the paths in the KDP dashboard and check where the book actually lands.

A one-chapter, 400-word test book still needs eight model calls (research, outline, chapter, front/back matter,
three listing calls and cover concepts), plus one per blank analysis. Give a full build time. The model chosen in Settings is used for every stage;
a larger model produces a better outline and cleaner chapter continuity. If a chapter comes in under 80% of
the target, the pipeline asks for one continuation and appends it; every file keeps the words it actually got.

## Prompts

Open **Prompts** in the sidebar. Pick a campaign (or the sample brief) to preview the task prompt a
specialist would receive, including the brief, brand kit, language/tone/reading level and the work
already delivered by teammates. Edits save automatically to `data/prompts.json`:

- **System prompt** — replaces the specialist's standing instructions. Keep the
  `===FILE: filename===` / `===END FILE===` format or files will not be captured.
- **Extra rules** — appended to that specialist's task prompt in every campaign.

**Reset to default** removes the override and restores the shipped prompt.

## Custom specialists and tasks

Open **Specialists**. Built-ins are read-only: **Duplicate & edit** creates an editable copy with its own
slug, standing prompt and deliverable files; **New specialist** starts from a blank form. Custom
specialists can be edited or deleted at any time, and deleting one also clears its prompt override.
Campaigns that already ran keep their files; later runs simply no longer include that specialist.

New specialists are listed in the wizard's **Customize** step for every campaign, so you can add one even
when no task references it. They start unticked; the selections only suggest a roster.

In the wizard's **Tasks** step, **+ New task** adds a task type: name, description, who handles it, and up
to three extra deliverable files. The task description is added to every specialist's brief, and the
extra files are requested from the first assigned specialist who actually runs in that campaign, so two
teammates never write the same filename. Custom tasks appear under **Your custom tasks**; delete one with
the ✕ inside that task list.

## Exports and versions

In the Deliverables view:

- **Word** downloads the current file as `.docx` (headings, lists, tables and code are preserved as text).
- **Download all (.zip)** packages the campaign brief, `campaign.json` and every deliverable into one file.
- **Edit** changes a file in the app; **History** lists the last 10 saved versions and can restore any of
  them. A version is saved automatically whenever a file is overwritten by a re-run, an edit or a restore.

Context documents accept TXT, MD, CSV, JSON, HTML and Word `.docx`; `.docx` is unzipped and read locally.
PDFs, `.xls/.xlsx`, PowerPoint and images are not parsed — paste their key points into Campaign instructions.
Campaign deliverables do not generate PDF; export the Word file and use Word's *Save as PDF*. Book
Builder is the exception for books: it exports both PDF and EPUB.

## Using n8n

1. Start n8n and open it (http://localhost:5678).
2. **Import** `n8n/campaignlane-workflow.json` (Workflows → ⋯ → Import from File) and switch it **Active**.
3. Put its production webhook URL in `.env` as `N8N_WEBHOOK_URL=http://localhost:5678/webhook/campaignlane-run`
   and restart the app.
4. On the campaign Settings step, choose **n8n workflow** as the execution engine.

Without the UI, the same import through the CLI (works while n8n is running):

```bash
NODE="C:/pinokio/bin/miniforge/node.exe"
N8N="C:/pinokio/bin/npm/node_modules/n8n/bin/n8n"
cd "C:/pinokio/api/N8N-Pinokio.git/app"
"$NODE" "$N8N" import:workflow --input="<path>/n8n/campaignlane-workflow.json"
"$NODE" "$N8N" update:workflow --id=<workflow id> --active=true
"$NODE" "$N8N" publish:workflow --id=<workflow id>
```

How it works: the app hands n8n **one specialist per execution** and waits for the callback before
sending the next one, so every specialist's prompt carries Alex's plan and the files already delivered —
the same collaboration the built-in runner gets. Inside each execution n8n calls OpenRouter's
`/chat/completions` with the key the app passes it, parses the `===FILE: …===` blocks, and
posts the files to `POST /api/n8n/ingest`; the app writes them to disk and streams the events to the UI.
`POST /api/n8n/complete` acknowledges each execution and the app closes the run itself. If an execution
never calls back, the specialist fails after `N8N_AGENT_TIMEOUT_MS` (default 20 minutes) instead of
leaving the campaign stuck on "running".

Localhost caveat: if n8n runs in Docker, `127.0.0.1` inside the container is not your machine. Set
`APP_URL` in `.env` to an address n8n can reach (`host.docker.internal` on Docker Desktop) and use the
same host in n8n's HTTP nodes.

Without n8n, everything still works: the built-in runner calls OpenRouter directly from the app.

## Layout

```
server/
  index.js          Express API + static app + SSE
  agents.js         the 20 built-in marketing specialists
  author-specialists.js  the 100 author-profile specialists
  registry.js       custom specialists and custom tasks (data/*.json)
  catalog.js        funnel templates and task bundles
  orchestrator.js   job prompts, file parsing, local + n8n runners
  ai.js             OpenRouter client
  store.js          JSON store, deliverable files and version history
  export.js         ZIP bundles and Word (.docx) export
  zip.js            dependency-free ZIP reader/writer
  extract.js        context-document text extraction, including .docx
  events.js         persisted campaign event log
  books.js          KDP book records, chapter pipeline and book campaign
  book-prompts.js   book pipeline prompts and formatting
  book-builder.js   editable editions imported from finished books
  manuscript.js     text/Word manuscript splitting into book sections
  book-pdf.js       dependency-free print PDF layout
  book-epub.js      EPUB 3 package writer
public/             the UI (no build step)
n8n/                the importable workflow
outputs/            generated campaign files
```

## Notes

- The run is sequential on both engines: Alex's plan is passed to every later specialist, and each
  specialist sees the most recent teammates' output, so the campaign stays coherent.
- Files are ordinary text — edit them in place (or in the app) and re-run a single specialist to regenerate
  just theirs. Overwriting a file snapshots it first, so History can bring it back.
- Runs are retried once automatically when a specialist fails; a later failure is reported in the workspace.
- Cancelling a run also ignores any late n8n callbacks for that campaign.
- Nothing is uploaded anywhere. Prompts, images and outputs stay local.
