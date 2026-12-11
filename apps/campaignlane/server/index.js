import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadEnv } from "./env.js";

loadEnv();
await initPrompts();
await initRegistry();
await initBooks();
await initBibles();
await initBookBuilder();
await initResearch();
await initPinterest();
await initInvoke();
await initAudio();
await initArticles();
import { AGENTS, AGENT_BY_SLUG, publicAgent } from "./agents.js";
import { FUNNELS, TASK_CATEGORIES, resolveAgents } from "./catalog.js";
import { BRAND_TEMPLATES, BRAND_TEMPLATE_CATEGORIES } from "./brand-templates.js";
import { runPreflight } from "./preflight.js";
import {
  initResearch,
  listNotebooks,
  createNotebook,
  readNotebook,
  updateNotebook,
  deleteNotebook,
  addSource,
  readSource,
  removeSource,
  searchWeb,
  importUrl,
  importSearchResult,
  importResults,
  keywordResearch,
  keywordBrief,
  setSourceIncluded,
  chatNotebook,
  clearChat,
  suggestQuestions,
  generateNote,
  addNote,
  removeNote,
  notebookContext,
  buildBrief as buildResearchBrief,
} from "./research.js";
import {
  initPinterest,
  listPinterest,
  createPin,
  updatePin,
  deletePin,
  generatePinCopy,
  importCsv as importPinterestCsv,
  clearResearch as clearPinterestResearch,
  pinsCsv,
  researchCsv,
  launchInspector,
  listBoards,
  createBoard,
  publishPin,
  pinAnalytics,
  pinKeywords,
  connectionStatus,
} from "./pinterest.js";
import {
  initInvoke,
  library as invokeLibrary,
  generate as invokeGenerate,
  cancelJob as invokeCancelJob,
  deleteAsset as invokeDeleteAsset,
  startServer as invokeStartServer,
  saveSettings as invokeSaveSettings,
  clearJobs as invokeClearJobs,
  MEDIA_DIR as INVOKE_MEDIA_DIR,
} from "./invoke.js";
// Registers the handler that files finished generations into campaigns, books
// and pins. Imported for its side effect, before any route can queue a job.
import "./invoke-targets.js";
import {
  initAudio,
  audioLibrary,
  bookChapters,
  createAudiobook,
  updateAudiobook,
  startAudiobook,
  getAudiobook,
  deleteAudiobook,
  audiobookZip,
  regenerateClip,
  deleteClip,
  setClipPause,
  clipAudio,
  AUDIO_DIR,
} from "./audio.js";
import { listModels, health as aiHealth, providerInfo, DEFAULT_MODEL } from "./ai.js";
import {
  initArticles,
  listBatches as listArticleBatches,
  readBatch as readArticleBatch,
  createBatch as createArticleBatch,
  updateBatch as updateArticleBatch,
  deleteBatch as deleteArticleBatch,
  removeRow as removeArticleRow,
  parseSheet as parseArticleSheet,
  startBatch as startArticleBatch,
  cancelBatch as cancelArticleBatch,
  readArticle,
  batchZip as articleBatchZip,
  reviseRow as reviseArticleRow,
  listArticleVersions,
  restoreArticleVersion,
  suggestKeywords as suggestArticleKeywords,
  refreshDuplicates as refreshArticleDuplicates,
  TEMPLATES as ARTICLE_TEMPLATES,
} from "./articles.js";
import { continueChapter, reviewEndings } from "./builder-continue.js";
import {
  BIBLE_META,
  bibleClient,
  bibleToBook,
  createBible,
  deleteBible,
  draftBible,
  getBible,
  initBibles,
  listBibles,
  updateBible,
} from "./bible.js";
import {
  listCampaigns,
  getCampaign,
  saveCampaign,
  updateCampaign,
  deleteCampaign,
  listBrands,
  saveBrand,
  deleteBrand,
  readPromptSnapshot,
  listDeliverables,
  readDeliverable,
  writeDeliverable,
  listVersions,
  restoreVersion,
  removeCampaignDir,
  id,
} from "./store.js";
import { subscribe, emit } from "./events.js";
import {
  startRun,
  startAgentRun,
  cancelRun,
  isRunning,
  n8nProgress,
  n8nIngest,
  n8nComplete,
  buildAgentJob,
  outputsBefore,
  teamWorkNames,
  defaultSystemPrompt,
} from "./orchestrator.js";
import { initPrompts, promptOverride, savePromptOverride } from "./prompts.js";
import {
  initRegistry,
  createAgent,
  updateAgent,
  deleteAgent,
  createTask,
  updateTask,
  deleteTask,
} from "./registry.js";
import { campaignBundle, bundleName, markdownToDocx } from "./export.js";
import { docxToManuscript, extractDocument } from "./extract.js";
import { parseManuscript } from "./manuscript.js";
import {
  initBooks,
  listBooks,
  getBook,
  createBook,
  updateBook,
  deleteBook,
  startBook,
  cancelBook,
  isBuilding,
  subscribeBook,
  listBookFiles,
  readBookFile,
  bookBundle,
} from "./books.js";
import {
  initBookBuilder,
  listBuilderProjects,
  getBuilderProject,
  createBuilderProject,
  createBuilderFromBook,
  updateBuilderProject,
  deleteBuilderProject,
  builderPdf,
  builderEpub,
  builderDocx,
  publicProject,
  BUILDER_THEMES,
  BUILDER_TRIMS,
  BUILDER_FONTS,
} from "./book-builder.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
// Some shells export PORT=0 for their own use; fall back to 4000 unless a real port is given.
const requestedPort = Number(process.env.PORT);
const PORT = Number.isInteger(requestedPort) && requestedPort > 0 ? requestedPort : 4000;
// A hosted proxy connects from outside this computer, so bind every interface
// there. A local run stays on loopback.
const HOST =
  process.env.HOST || (process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1");

app.use(express.json({ limit: "12mb" }));
app.use(express.static(path.join(__dirname, "..", "public"), { extensions: ["html"] }));
app.use("/media/invoke", express.static(INVOKE_MEDIA_DIR, { maxAge: "1h" }));
app.use("/media/audio", express.static(AUDIO_DIR, { maxAge: "1h" }));

const asyncRoute = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/* -------------------------------------------------------------------- system */

app.get(
  "/api/health",
  asyncRoute(async (_req, res) => {
    const models = await listModels();
    const provider = providerInfo();
    const ready = await aiHealth();
    res.json({
      ok: true,
      // `ollama` is kept so older views keep working; it now reports OpenRouter.
      ollama: ready,
      aiReady: ready,
      apiKeySet: provider.apiKeySet,
      provider: provider.provider,
      aiUrl: provider.url,
      defaultModel: DEFAULT_MODEL,
      models,
      n8nConfigured: Boolean(process.env.N8N_WEBHOOK_URL),
      n8nWebhook: process.env.N8N_WEBHOOK_URL || null,
      specialists: AGENTS.length,
    });
  })
);

app.get("/api/agents", (_req, res) => res.json(AGENTS.map(publicAgent)));
app.get("/api/catalog", (_req, res) => res.json({ funnels: FUNNELS, tasks: TASK_CATEGORIES }));

app.post(
  "/api/agents",
  asyncRoute(async (req, res) => res.json(publicAgent(await createAgent(req.body || {}))))
);

app.patch(
  "/api/agents/:slug",
  asyncRoute(async (req, res) => res.json(publicAgent(await updateAgent(req.params.slug, req.body || {}))))
);

app.delete(
  "/api/agents/:slug",
  asyncRoute(async (req, res) => res.json({ deleted: await deleteAgent(req.params.slug) }))
);

app.post(
  "/api/tasks",
  asyncRoute(async (req, res) => res.json(await createTask(req.body || {})))
);

app.patch(
  "/api/tasks/:taskId",
  asyncRoute(async (req, res) => res.json(await updateTask(req.params.taskId, req.body || {})))
);

app.delete(
  "/api/tasks/:taskId",
  asyncRoute(async (req, res) => res.json({ deleted: await deleteTask(req.params.taskId) }))
);

app.post(
  "/api/extract",
  asyncRoute(async (req, res) => {
    const name = String(req.body?.name || "document");
    const base64 = String(req.body?.base64 || "").replace(/^data:[^;]+;base64,/, "");
    const buffer = base64 ? Buffer.from(base64, "base64") : Buffer.alloc(0);
    if (!buffer.length) return res.status(400).json({ error: "No file data received" });
    if (buffer.length > 8 * 1024 * 1024) return res.status(413).json({ error: "Keep documents under 8 MB" });
    const text = extractDocument(name, buffer);
    if (!text.trim()) return res.status(400).json({ error: "That document had no readable text" });
    res.json({ name, chars: text.length, text: text.slice(0, 60000), truncated: text.length > 60000 });
  })
);

/* ----------------------------------------------------------------- research */

app.get(
  "/api/research",
  asyncRoute(async (_req, res) => res.json(await listNotebooks()))
);

app.get(
  "/api/research/search",
  asyncRoute(async (req, res) => res.json(await searchWeb(req.query.q)))
);

app.get(
  "/api/research/keywords",
  asyncRoute(async (req, res) => res.json(await keywordResearch(req.query.q)))
);

app.post(
  "/api/research/keywords/brief",
  asyncRoute(async (req, res) => res.json(await keywordBrief(req.body || {})))
);

app.post(
  "/api/research",
  asyncRoute(async (req, res) => res.json(await createNotebook(req.body || {})))
);

app.get(
  "/api/research/:notebookId",
  asyncRoute(async (req, res) => {
    const notebook = await readNotebook(req.params.notebookId);
    if (!notebook) return res.status(404).json({ error: "Notebook not found." });
    res.json(notebook);
  })
);

app.patch(
  "/api/research/:notebookId",
  asyncRoute(async (req, res) => res.json(await updateNotebook(req.params.notebookId, req.body || {})))
);

app.delete(
  "/api/research/:notebookId",
  asyncRoute(async (req, res) => res.json({ deleted: await deleteNotebook(req.params.notebookId) }))
);

app.post(
  "/api/research/:notebookId/sources",
  asyncRoute(async (req, res) => res.json(await addSource(req.params.notebookId, req.body || {})))
);

app.get(
  "/api/research/:notebookId/sources/:sourceId",
  asyncRoute(async (req, res) => res.json(await readSource(req.params.notebookId, req.params.sourceId)))
);

app.patch(
  "/api/research/:notebookId/sources/:sourceId",
  asyncRoute(async (req, res) =>
    res.json(
      await setSourceIncluded(req.params.notebookId, req.params.sourceId, (req.body || {}).included !== false)
    )
  )
);

app.delete(
  "/api/research/:notebookId/sources/:sourceId",
  asyncRoute(async (req, res) =>
    res.json({ deleted: await removeSource(req.params.notebookId, req.params.sourceId) })
  )
);

app.post(
  "/api/research/:notebookId/import",
  asyncRoute(async (req, res) => {
    const body = req.body || {};
    if (Array.isArray(body.urls)) {
      return res.json(await importResults(req.params.notebookId, body.urls.map((url) => ({ url }))));
    }
    if (Array.isArray(body.results)) return res.json(await importResults(req.params.notebookId, body.results));
    if (body.pageid || body.key) return res.json(await importSearchResult(req.params.notebookId, body));
    return res.json(await importUrl(req.params.notebookId, body.url));
  })
);

app.get(
  "/api/research/:notebookId/context",
  asyncRoute(async (req, res) => res.json(await notebookContext(req.params.notebookId)))
);

app.post(
  "/api/research/:notebookId/chat",
  asyncRoute(async (req, res) => res.json(await chatNotebook(req.params.notebookId, req.body || {})))
);

app.delete(
  "/api/research/:notebookId/chat",
  asyncRoute(async (req, res) => res.json(await clearChat(req.params.notebookId)))
);

app.get(
  "/api/research/:notebookId/questions",
  asyncRoute(async (req, res) => res.json(await suggestQuestions(req.params.notebookId)))
);

app.post(
  "/api/research/:notebookId/notes",
  asyncRoute(async (req, res) => res.json(await addNote(req.params.notebookId, req.body || {})))
);

app.post(
  "/api/research/:notebookId/notes/generate",
  asyncRoute(async (req, res) => res.json(await generateNote(req.params.notebookId, req.body || {})))
);

app.delete(
  "/api/research/:notebookId/notes/:noteId",
  asyncRoute(async (req, res) =>
    res.json({ deleted: await removeNote(req.params.notebookId, req.params.noteId) })
  )
);

app.post(
  "/api/research/:notebookId/brief",
  asyncRoute(async (req, res) => res.json(await buildResearchBrief(req.params.notebookId, req.body || {})))
);

/* ---------------------------------------------------------------- pinterest */

app.get(
  "/api/pinterest",
  asyncRoute(async (_req, res) => res.json(await listPinterest()))
);

app.post(
  "/api/pinterest/pins",
  asyncRoute(async (req, res) => res.json(await createPin(req.body || {})))
);

app.patch(
  "/api/pinterest/pins/:pinId",
  asyncRoute(async (req, res) => res.json(await updatePin(req.params.pinId, req.body || {})))
);

app.delete(
  "/api/pinterest/pins/:pinId",
  asyncRoute(async (req, res) =>
    res.json({ deleted: await deletePin(req.params.pinId, { remote: req.query.remote !== "0" }) })
  )
);

app.get(
  "/api/pinterest/connection",
  asyncRoute(async (req, res) => res.json(await connectionStatus(req.query.refresh === "1")))
);

app.get(
  "/api/pinterest/boards",
  asyncRoute(async (req, res) => res.json(await listBoards(req.query.refresh === "1")))
);

app.post(
  "/api/pinterest/boards",
  asyncRoute(async (req, res) => res.json(await createBoard(req.body || {})))
);

app.post(
  "/api/pinterest/pins/:pinId/publish",
  asyncRoute(async (req, res) => res.json(await publishPin(req.params.pinId, req.body || {})))
);

app.get(
  "/api/pinterest/pins/:pinId/analytics",
  asyncRoute(async (req, res) => res.json(await pinAnalytics(req.params.pinId)))
);

app.get(
  "/api/pinterest/keywords",
  asyncRoute(async (req, res) => res.json(await pinKeywords(req.query.q)))
);

app.post(
  "/api/pinterest/copy",
  asyncRoute(async (req, res) => res.json(await generatePinCopy(req.body || {})))
);

app.post(
  "/api/pinterest/import",
  asyncRoute(async (req, res) => res.json(await importPinterestCsv((req.body || {}).csv || "")))
);

app.delete(
  "/api/pinterest/research",
  asyncRoute(async (_req, res) => res.json({ cleared: await clearPinterestResearch() }))
);

app.get(
  "/api/pinterest/export.csv",
  asyncRoute(async (req, res) => {
    const data = await listPinterest();
    const pins = req.query.scheduled ? data.pins.filter((pin) => pin.scheduledAt) : data.pins;
    res.setHeader("content-type", "text/csv; charset=utf-8");
    res.setHeader("content-disposition", 'attachment; filename="pinterest-pins.csv"');
    res.send(pinsCsv(pins));
  })
);

app.get(
  "/api/pinterest/research.csv",
  asyncRoute(async (_req, res) => {
    res.setHeader("content-type", "text/csv; charset=utf-8");
    res.setHeader("content-disposition", 'attachment; filename="pinterest-keywords.csv"');
    res.send(researchCsv());
  })
);

app.post(
  "/api/pinterest/inspector/launch",
  asyncRoute(async (_req, res) => res.json(await launchInspector()))
);

/* -------------------------------------------------------------------- invoke */

app.get(
  "/api/invoke",
  asyncRoute(async (req, res) => res.json(await invokeLibrary(req.get("x-tt-token"))))
);

app.post(
  "/api/invoke/generate",
  asyncRoute(async (req, res) =>
    res.status(201).json(await invokeGenerate(req.body || {}, req.get("x-tt-token")))
  )
);

app.post(
  "/api/invoke/start",
  asyncRoute(async (_req, res) => res.json(await invokeStartServer()))
);

app.put(
  "/api/invoke/settings",
  asyncRoute(async (req, res) => res.json(await invokeSaveSettings(req.body || {})))
);

app.delete(
  "/api/invoke/jobs",
  asyncRoute(async (_req, res) => res.json(await invokeClearJobs()))
);

app.delete(
  "/api/invoke/jobs/:jobId",
  asyncRoute(async (req, res) => res.json({ cancelled: await invokeCancelJob(req.params.jobId) }))
);

app.delete(
  "/api/invoke/assets/:assetId",
  asyncRoute(async (req, res) => res.json({ deleted: await invokeDeleteAsset(req.params.assetId) }))
);

/* ------------------------------------------------------------------- audio */

app.get(
  "/api/audio",
  asyncRoute(async (req, res) => res.json(await audioLibrary(req.get("x-tt-token"))))
);

app.get(
  "/api/audio/book/:bookId",
  asyncRoute(async (req, res) => res.json(await bookChapters(req.params.bookId)))
);

app.post(
  "/api/audio/projects",
  asyncRoute(async (req, res) =>
    res.status(201).json(await createAudiobook(req.body || {}, req.get("x-tt-token")))
  )
);

app.get(
  "/api/audio/projects/:projectId",
  asyncRoute(async (req, res) => res.json(getAudiobook(req.params.projectId)))
);

// Drafts: saved chapters that have not been narrated yet.
app.patch(
  "/api/audio/projects/:projectId",
  asyncRoute(async (req, res) => res.json(await updateAudiobook(req.params.projectId, req.body || {})))
);

app.post(
  "/api/audio/projects/:projectId/start",
  asyncRoute(async (req, res) =>
    res.json(await startAudiobook(req.params.projectId, req.get("x-tt-token")))
  )
);

app.delete(
  "/api/audio/projects/:projectId",
  asyncRoute(async (req, res) => res.json({ deleted: await deleteAudiobook(req.params.projectId) }))
);

app.post(
  "/api/audio/projects/:projectId/chapters/:chapterIndex/clips/:clipIndex/regenerate",
  asyncRoute(async (req, res) =>
    res.json(
      await regenerateClip(
        req.params.projectId,
        req.params.chapterIndex,
        req.params.clipIndex,
        req.body || {},
        req.get("x-tt-token")
      )
    )
  )
);

app.patch(
  "/api/audio/projects/:projectId/chapters/:chapterIndex/clips/:clipIndex",
  asyncRoute(async (req, res) =>
    res.json(
      await setClipPause(req.params.projectId, req.params.chapterIndex, req.params.clipIndex, req.body || {})
    )
  )
);

app.delete(
  "/api/audio/projects/:projectId/chapters/:chapterIndex/clips/:clipIndex",
  asyncRoute(async (req, res) =>
    res.json(await deleteClip(req.params.projectId, req.params.chapterIndex, req.params.clipIndex))
  )
);

app.get(
  "/api/audio/projects/:projectId/chapters/:chapterIndex/clips/:clipIndex/audio/:format",
  asyncRoute(async (req, res) => {
    const { buffer, contentType, filename } = await clipAudio(
      req.params.projectId,
      req.params.chapterIndex,
      req.params.clipIndex,
      req.params.format
    );
    res.setHeader("content-type", contentType);
    res.setHeader("content-length", buffer.length);
    res.setHeader("content-disposition", `attachment; filename="${filename}"`);
    res.setHeader("cache-control", "no-store");
    res.end(buffer);
  })
);

app.get(
  "/api/audio/projects/:projectId/zip",
  asyncRoute(async (req, res) => {
    const { zip, name } = await audiobookZip(req.params.projectId);
    res.setHeader("content-type", "application/zip");
    res.setHeader("content-disposition", `attachment; filename="${name}.zip"`);
    res.setHeader("content-length", zip.length);
    res.send(zip);
  })
);

/* ------------------------------------------------------------------- brands */

app.get(
  "/api/brands",
  asyncRoute(async (_req, res) => res.json(await listBrands()))
);

app.post(
  "/api/preflight",
  asyncRoute(async (req, res) => {
    const body = req.body || {};
    res.json(
      runPreflight({
        brief: body.brief || {},
        brand: body.brand || null,
        selections: body.selections || {},
        agents: Array.isArray(body.agents) ? body.agents : [],
        settings: body.settings || {},
      })
    );
  })
);

app.get(
  "/api/brand-templates",
  asyncRoute(async (_req, res) =>
    res.json({ categories: BRAND_TEMPLATE_CATEGORIES, templates: BRAND_TEMPLATES })
  )
);

app.post(
  "/api/brands",
  asyncRoute(async (req, res) => {
    const brand = {
      id: req.body.id || id(),
      name: String(req.body.name || "Untitled brand").slice(0, 120),
      colors: Array.isArray(req.body.colors) ? req.body.colors.slice(0, 10) : [],
      fonts: {
        heading: String(req.body.fonts?.heading || ""),
        body: String(req.body.fonts?.body || ""),
        mono: String(req.body.fonts?.mono || ""),
      },
      voice: String(req.body.voice || ""),
      description: String(req.body.description || ""),
      knowledge: String(req.body.knowledge || ""),
      logo: String(req.body.logo || ""),
      createdAt: new Date().toISOString(),
    };
    await saveBrand(brand);
    res.json(brand);
  })
);

app.delete(
  "/api/brands/:brandId",
  asyncRoute(async (req, res) => {
    res.json({ deleted: await deleteBrand(req.params.brandId) });
  })
);

/* ---------------------------------------------------------------- campaigns */

app.get(
  "/api/campaigns",
  asyncRoute(async (_req, res) => {
    const campaigns = await listCampaigns();
    res.json(
      await Promise.all(
        campaigns.map(async (c) => {
          const book = c.bookId ? getBook(c.bookId) : null;
          const bookFiles = book ? await listBookFiles(book.id) : null;
          return {
            ...c,
            kind: c.kind || "marketing",
            bookId: c.bookId || null,
            status: book?.status || c.status,
            running: isRunning(c.id) || (book ? isBuilding(book.id) : false),
            deliverables: bookFiles
              ? bookFiles.length
              : (c.outputs || []).flatMap((o) => o.files || []).length,
            agentCount: (c.agents || []).length,
          };
        })
      )
    );
  })
);

app.post(
  "/api/campaigns",
  asyncRoute(async (req, res) => {
    const body = req.body || {};
    const selections = {
      funnels: Array.isArray(body.selections?.funnels) ? body.selections.funnels : [],
      tasks: Array.isArray(body.selections?.tasks) ? body.selections.tasks : [],
    };
    const derived = resolveAgents(selections);
    const requested = Array.isArray(body.agents) ? body.agents.filter((s) => AGENT_BY_SLUG[s]) : [];
    // An explicit roster from the wizard wins (it carries the user's exclusions).
    const agents = requested.length ? [...new Set(requested)] : derived;

    const campaign = {
      id: id(),
      name: String(body.name || "Untitled campaign").slice(0, 160),
      createdAt: new Date().toISOString(),
      status: "draft",
      brief: body.brief || {},
      brand: body.brand || null,
      brandId: body.brandId || null,
      selections,
      agentNotes: body.agentNotes || {},
      notes: [],
      agents,
      settings: {
        model: body.settings?.model || process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
        temperature: Number(body.settings?.temperature ?? 0.7),
        maxTokens: Number(body.settings?.maxTokens ?? 4096),
        engine: body.settings?.engine === "n8n" ? "n8n" : "local",
        funnelStyle: body.settings?.funnelStyle || "template",
      },
      outputs: [],
      events: [],
    };
    await saveCampaign(campaign);
    res.json(campaign);
  })
);

app.get(
  "/api/campaigns/:campaignId",
  asyncRoute(async (req, res) => {
    const campaign = await getCampaign(req.params.campaignId);
    if (!campaign) return res.status(404).json({ error: "Campaign not found" });
    const book = campaign.bookId ? getBook(campaign.bookId) : null;
    res.json({
      ...campaign,
      kind: campaign.kind || "marketing",
      bookId: campaign.bookId || null,
      bookStatus: book?.status || null,
      running: isRunning(campaign.id) || (book ? isBuilding(book.id) : false),
    });
  })
);

app.patch(
  "/api/campaigns/:campaignId",
  asyncRoute(async (req, res) => {
    const allowed = ["name", "brief", "brand", "brandId", "selections", "agentNotes", "settings", "images"];
    const patch = {};
    for (const key of allowed) if (key in req.body) patch[key] = req.body[key];
    const updated = await updateCampaign(req.params.campaignId, patch);
    if (!updated) return res.status(404).json({ error: "Campaign not found" });
    res.json(updated);
  })
);

app.delete(
  "/api/campaigns/:campaignId",
  asyncRoute(async (req, res) => {
    const { campaignId } = req.params;
    const campaign = await getCampaign(campaignId);
    if (!campaign) return res.json({ deleted: false });
    if (campaign.bookId) {
      return res
        .status(409)
        .json({ error: "This campaign is a Book Studio project. Delete it from Book Studio." });
    }
    if (isRunning(campaignId)) return res.status(409).json({ error: "Cancel the run first" });
    const deleted = await deleteCampaign(campaignId);
    if (deleted) await removeCampaignDir(campaignId);
    res.json({ deleted });
  })
);

app.post(
  "/api/campaigns/:campaignId/run",
  asyncRoute(async (req, res) => {
    const campaign = await getCampaign(req.params.campaignId);
    if (!campaign) return res.status(404).json({ error: "Campaign not found" });
    if (campaign.bookId) {
      if (isBuilding(campaign.bookId)) return res.status(409).json({ error: "The book is already building" });
      await startBook(campaign.bookId);
      return res.json({ ok: true, book: true, bookId: campaign.bookId });
    }
    if (isRunning(campaign.id)) return res.status(409).json({ error: "Already running" });
    const started = await startRun(campaign, { engine: req.body?.engine });
    res.json({ ok: true, ...started });
  })
);

app.post(
  "/api/campaigns/:campaignId/cancel",
  asyncRoute(async (req, res) => {
    const campaign = await getCampaign(req.params.campaignId);
    const ok = campaign?.bookId ? await cancelBook(campaign.bookId) : await cancelRun(req.params.campaignId);
    res.json({ cancelled: ok });
  })
);

app.post(
  "/api/campaigns/:campaignId/agents/:slug/run",
  asyncRoute(async (req, res) => {
    const campaign = await getCampaign(req.params.campaignId);
    if (!campaign) return res.status(404).json({ error: "Campaign not found" });
    if (campaign.bookId) {
      return res
        .status(409)
        .json({ error: "Book campaigns build through Book Studio. Open the book to run it there." });
    }
    const agent = AGENT_BY_SLUG[req.params.slug];
    if (!agent) return res.status(404).json({ error: "Unknown specialist" });
    if (isRunning(campaign.id)) return res.status(409).json({ error: "A run is already in progress" });
    const note = String(req.body?.message || "").trim();
    if (note) {
      const notes = [...(campaign.notes || []), `@${agent.name}: ${note}`].slice(-25);
      await updateCampaign(campaign.id, { notes });
    }
    const fresh = await getCampaign(campaign.id);
    await startAgentRun(fresh, agent.slug);
    res.json({ ok: true, agent: agent.slug });
  })
);

app.post(
  "/api/campaigns/:campaignId/notes",
  asyncRoute(async (req, res) => {
    const campaign = await getCampaign(req.params.campaignId);
    if (!campaign) return res.status(404).json({ error: "Campaign not found" });
    const message = String(req.body?.message || "").trim().slice(0, 2000);
    if (!message) return res.status(400).json({ error: "Empty note" });
    const notes = [...(campaign.notes || []), message].slice(-25);
    await updateCampaign(campaign.id, { notes });
    await emit(campaign.id, { type: "note", message, name: "You" });
    res.json({ ok: true });
  })
);

/* ------------------------------------------------------------------ prompts */

function sampleCampaign() {
  return {
    id: "sample",
    name: "Sample campaign (preview)",
    brief: {
      description:
        "A launch campaign for a premium strength-coaching program, aimed at busy fathers who want to feel capable again.",
      product:
        "A 12-week strength coaching program for busy fathers over 40, delivered in a private app with weekly live calls.",
      offer: "12-week program + app access + 12 live calls + a printed training journal",
      price: "$1,200 one-time; target $2,400 LTV with a $79/month alumni membership",
      audience:
        "Men 38-55, desk jobs, two or more kids, 30 minutes to train, tried generic gym plans and quit",
      goal: "40 booked calls in 30 days at under $60 per call",
      budget: "$3,000 ad budget + $500 creative",
      timeline: "Launch in 30 days, first cohort starts in 6 weeks",
      tone: "Direct, warm, no hype. Plain English. Never shame the reader.",
      channels: ["Email", "Facebook Ads", "Instagram", "Webinars"],
      differentiators: "17 years coaching, 900+ clients, 30-minute sessions, programming adjusts weekly",
      notes: "Avoid before/after photos without permission; no medical claims.",
      instructions:
        "The reader is skeptical of fitness marketing. Lead with capability, not appearance. Every claim needs a concrete detail.",
      language: "English (US)",
      tonePreset: "Direct & no-hype",
      readingLevel: "Grade 7-8 (plain)",
    },
    brand: {
      name: "Riverstone Strength",
      colors: ["#1f2a44", "#e0653a", "#f4f1ea", "#8a9a7b"],
      fonts: { heading: "Sora", body: "Inter" },
      voice: "Calm authority. Coach, not hype man. Short sentences, concrete numbers.",
      description: "Strength coaching for busy fathers who want to feel capable again.",
      knowledge:
        "Always lead with capability, not appearance. Sessions are 30 minutes, three days a week. Never promise a specific number of pounds lost.",
    },
    selections: {
      funnels: [
        {
          slug: "discovery-call",
          pages: ["Landing Page / Opt-in", "Webinar Registration Page", "VSL / Sales Page"],
        },
      ],
      tasks: [
        { category: "copywriting", option: "sales-page" },
        { category: "email-sms", option: "welcome-sequence" },
        { category: "product", option: "offer-stack" },
      ],
    },
    settings: {
      model: process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
      temperature: 0.7,
      maxTokens: 4096,
    },
    notes: [],
    agentNotes: {},
    outputs: [],
  };
}

app.get(
  "/api/prompts",
  asyncRoute(async (req, res) => {
    const requested = String(req.query.campaignId || "");
    let campaign = null;
    if (requested === "sample") campaign = sampleCampaign();
    else if (requested) campaign = await getCampaign(requested);
    else campaign = (await listCampaigns())[0];
    const isSample = !campaign || campaign.id === "sample";
    if (!campaign) campaign = sampleCampaign();

    res.json({
      campaign: {
        id: campaign.id || "sample",
        name: campaign.name || "Sample brief",
        sample: isSample,
      },
      agents: AGENTS.map((agent) => {
        const outputs = outputsBefore(campaign, agent);
        const job = buildAgentJob(campaign, agent, outputs);
        return {
          ...publicAgent(agent),
          system: job.system,
          user: job.user,
          teamWork: teamWorkNames(agent.slug, outputs),
          defaultSystem: defaultSystemPrompt(agent),
          override: promptOverride(agent.slug),
        };
      }),
    });
  })
);

app.put(
  "/api/prompts/:slug",
  asyncRoute(async (req, res) => {
    const agent = AGENT_BY_SLUG[req.params.slug];
    if (!agent) return res.status(404).json({ error: "Unknown specialist" });
    const saved = await savePromptOverride(agent.slug, {
      system: String(req.body?.system ?? ""),
      instructions: String(req.body?.instructions ?? ""),
    });
    res.json({ ok: true, override: saved || {} });
  })
);

app.delete(
  "/api/prompts/:slug",
  asyncRoute(async (req, res) => {
    const agent = AGENT_BY_SLUG[req.params.slug];
    if (!agent) return res.status(404).json({ error: "Unknown specialist" });
    await savePromptOverride(agent.slug, {});
    res.json({ ok: true, override: {} });
  })
);

app.get(
  "/api/campaigns/:campaignId/agents/:slug/prompt",
  asyncRoute(async (req, res) => {
    const campaign = await getCampaign(req.params.campaignId);
    if (!campaign) return res.status(404).json({ error: "Campaign not found" });
    const output = [...(campaign.outputs || [])].reverse().find((o) => o.agentSlug === req.params.slug);
    if (!output?.promptFile) {
      return res.status(404).json({ error: "No prompt snapshot for this specialist yet — it is recorded on the next run." });
    }
    try {
      const snapshot = await readPromptSnapshot(campaign.id, output.promptFile);
      res.json({ snapshot, files: output.files || [] });
    } catch {
      res.status(404).json({ error: "That prompt snapshot is no longer on disk." });
    }
  })
);

/* ------------------------------------------------------------------- stream */

app.get("/api/campaigns/:campaignId/stream", async (req, res) => {
  const campaign = await getCampaign(req.params.campaignId);
  if (!campaign) return res.status(404).end();
  res.writeHead(200, {
    "content-type": "text/event-stream",
    "cache-control": "no-cache, no-transform",
    connection: "keep-alive",
    "x-accel-buffering": "no",
  });
  res.write(`event: hello\ndata: ${JSON.stringify({ status: campaign.status, running: isRunning(campaign.id) })}\n\n`);
  const unsubscribe = subscribe(campaign.id, (event) => {
    res.write(`event: update\ndata: ${JSON.stringify(event)}\n\n`);
  });
  const ping = setInterval(() => res.write(": ping\n\n"), 15000);
  req.on("close", () => {
    clearInterval(ping);
    unsubscribe();
  });
});

/* -------------------------------------------------------------------- files */

app.get(
  "/api/campaigns/:campaignId/files",
  asyncRoute(async (req, res) => {
    res.json(await listDeliverables(req.params.campaignId));
  })
);

app.get(
  "/api/campaigns/:campaignId/file",
  asyncRoute(async (req, res) => {
    const filename = String(req.query.path || "");
    if (!filename) return res.status(400).json({ error: "path required" });
    const content = await readDeliverable(req.params.campaignId, filename);
    const download = req.query.download === "1";
    if (download) {
      res.setHeader("content-disposition", `attachment; filename="${path.basename(filename)}"`);
      res.type("application/octet-stream");
    } else if (filename.endsWith(".html")) {
      res.type("text/html; charset=utf-8");
    } else if (filename.endsWith(".css")) {
      res.type("text/css; charset=utf-8");
    } else {
      res.type("text/plain; charset=utf-8");
    }
    res.send(content);
  })
);

app.post(
  "/api/campaigns/:campaignId/file",
  asyncRoute(async (req, res) => {
    const { filename, content } = req.body || {};
    if (!filename) return res.status(400).json({ error: "filename required" });
    const saved = await writeDeliverable(req.params.campaignId, filename, String(content ?? ""));
    await emit(req.params.campaignId, {
      type: "agent.file",
      file: saved.filename,
      bytes: saved.bytes,
      message: `Saved ${saved.filename}`,
      name: "You",
    });
    res.json(saved);
  })
);

/* ---------------------------------------------------------------- n8n hooks */

app.post(
  "/api/n8n/progress",
  asyncRoute(async (req, res) => {
    await n8nProgress(req.body || {});
    res.json({ ok: true });
  })
);

app.post(
  "/api/n8n/ingest",
  asyncRoute(async (req, res) => {
    const written = await n8nIngest(req.body || {});
    res.json({ ok: true, files: written });
  })
);

app.post(
  "/api/n8n/complete",
  asyncRoute(async (req, res) => {
    await n8nComplete(req.body || {});
    res.json({ ok: true });
  })
);

/* ------------------------------------------------------- exports & versions */

app.get(
  "/api/campaigns/:campaignId/export.zip",
  asyncRoute(async (req, res) => {
    const campaign = await getCampaign(req.params.campaignId);
    if (!campaign) return res.status(404).json({ error: "Campaign not found" });
    const zip = await campaignBundle(campaign);
    res.setHeader("content-type", "application/zip");
    res.setHeader("content-disposition", `attachment; filename="${bundleName(campaign)}.zip"`);
    res.send(zip);
  })
);

app.get(
  "/api/campaigns/:campaignId/file.docx",
  asyncRoute(async (req, res) => {
    const filename = String(req.query.path || "");
    if (!filename) return res.status(400).json({ error: "path required" });
    const content = await readDeliverable(req.params.campaignId, filename).catch(() => null);
    if (content === null) return res.status(404).json({ error: "File not found" });
    const base = path.basename(filename).replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "-") || "document";
    res.setHeader("content-type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    res.setHeader("content-disposition", `attachment; filename="${base}.docx"`);
    res.send(markdownToDocx(content, base));
  })
);

app.get(
  "/api/campaigns/:campaignId/versions",
  asyncRoute(async (req, res) => {
    const filename = String(req.query.path || "");
    if (!filename) return res.status(400).json({ error: "path required" });
    res.json(await listVersions(req.params.campaignId, filename));
  })
);

app.post(
  "/api/campaigns/:campaignId/versions/restore",
  asyncRoute(async (req, res) => {
    const campaign = await getCampaign(req.params.campaignId);
    if (!campaign) return res.status(404).json({ error: "Campaign not found" });
    const { path: filename, version } = req.body || {};
    if (!filename || !version) return res.status(400).json({ error: "path and version required" });
    const saved = await restoreVersion(campaign.id, String(filename), String(version));
    await emit(campaign.id, {
      type: "agent.file",
      file: saved.filename,
      bytes: saved.bytes,
      message: `Restored an earlier version of ${saved.filename}`,
      name: "You",
    });
    res.json(saved);
  })
);

/* --------------------------------------------------------------- book studio */

app.get(
  "/api/books",
  asyncRoute(async (_req, res) => res.json(await listBooks()))
);

app.post(
  "/api/books",
  asyncRoute(async (req, res) => res.json(await createBook(req.body || {})))
);

app.get(
  "/api/books/:bookId",
  asyncRoute(async (req, res) => {
    const book = getBook(req.params.bookId);
    if (!book) return res.status(404).json({ error: "Book not found" });
    res.json({ ...book, building: isBuilding(book.id) });
  })
);

app.patch(
  "/api/books/:bookId",
  asyncRoute(async (req, res) => res.json(await updateBook(req.params.bookId, req.body || {})))
);

app.delete(
  "/api/books/:bookId",
  asyncRoute(async (req, res) => res.json({ deleted: await deleteBook(req.params.bookId) }))
);

app.post(
  "/api/books/:bookId/run",
  asyncRoute(async (req, res) => {
    const started = await startBook(req.params.bookId, { restart: Boolean(req.body?.restart) });
    res.json(started);
  })
);

app.post(
  "/api/books/:bookId/cancel",
  asyncRoute(async (req, res) => res.json({ cancelled: await cancelBook(req.params.bookId) }))
);

app.get("/api/books/:bookId/stream", async (req, res) => {
  const book = getBook(req.params.bookId);
  if (!book) return res.status(404).end();
  res.writeHead(200, {
    "content-type": "text/event-stream",
    "cache-control": "no-cache, no-transform",
    connection: "keep-alive",
    "x-accel-buffering": "no",
  });
  res.write(
    `event: hello\ndata: ${JSON.stringify({ status: book.status, building: isBuilding(book.id), progress: book.progress })}\n\n`
  );
  const unsubscribe = subscribeBook(book.id, (event) => {
    res.write(`event: update\ndata: ${JSON.stringify(event)}\n\n`);
  });
  const ping = setInterval(() => res.write(": ping\n\n"), 15000);
  req.on("close", () => {
    clearInterval(ping);
    unsubscribe();
  });
});

app.get(
  "/api/books/:bookId/files",
  asyncRoute(async (req, res) => res.json(await listBookFiles(req.params.bookId)))
);

app.get(
  "/api/books/:bookId/file",
  asyncRoute(async (req, res) => {
    const filename = String(req.query.path || "");
    if (!filename) return res.status(400).json({ error: "path required" });
    const content = await readBookFile(req.params.bookId, filename);
    if (req.query.download === "1") {
      res.setHeader("content-disposition", `attachment; filename="${path.basename(filename)}"`);
      res.type("application/octet-stream");
    } else if (filename.endsWith(".md")) {
      res.type("text/markdown; charset=utf-8");
    } else {
      res.type("text/plain; charset=utf-8");
    }
    res.send(content);
  })
);

app.get(
  "/api/books/:bookId/file.docx",
  asyncRoute(async (req, res) => {
    const filename = String(req.query.path || "");
    if (!filename) return res.status(400).json({ error: "path required" });
    const content = await readBookFile(req.params.bookId, filename).catch(() => null);
    if (content === null) return res.status(404).json({ error: "File not found" });
    const base = path.basename(filename).replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "-") || "document";
    res.setHeader("content-type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    res.setHeader("content-disposition", `attachment; filename="${base}.docx"`);
    res.send(markdownToDocx(content, base));
  })
);

app.get(
  "/api/books/:bookId/export.zip",
  asyncRoute(async (req, res) => {
    const book = getBook(req.params.bookId);
    if (!book) return res.status(404).json({ error: "Book not found" });
    const bundle = await bookBundle(book);
    res.setHeader("content-type", "application/zip");
    res.setHeader("content-disposition", `attachment; filename="${bundle.name}.zip"`);
    res.send(bundle.zip);
  })
);

/* --------------------------------------------------------------- book builder */

app.get(
  "/api/builder/meta",
  asyncRoute(async (_req, res) => {
    const models = await listModels();
    res.json({
      themes: BUILDER_THEMES,
      trims: BUILDER_TRIMS,
      fonts: BUILDER_FONTS,
      models: Array.isArray(models) ? models.map((model) => model.name).filter(Boolean) : [],
      defaultModel: process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
    });
  })
);

app.get(
  "/api/builder",
  asyncRoute(async (_req, res) => res.json(await listBuilderProjects()))
);

app.post(
  "/api/builder",
  asyncRoute(async (req, res) => res.json(await createBuilderProject(req.body || {})))
);

const MANUSCRIPT_EXTENSIONS = new Set(["txt", "text", "md", "markdown", "docx"]);

app.post(
  "/api/builder/parse",
  asyncRoute(async (req, res) => {
    const name = String(req.body?.name || "manuscript");
    const ext = path.extname(name).slice(1).toLowerCase();
    if (ext === "doc") {
      return res.status(400).json({
        error: "Old .doc files can't be read locally. Open the file in Word and save it as .docx, then try again.",
      });
    }
    if (ext === "pdf") {
      return res.status(400).json({
        error: "PDFs can't be imported directly. Save the manuscript as .docx, or paste it into a .txt file.",
      });
    }
    if (!MANUSCRIPT_EXTENSIONS.has(ext)) {
      return res.status(400).json({ error: "Use a .txt, .md or Word .docx manuscript." });
    }

    const base64 = String(req.body?.base64 || "").replace(/^data:[^;]+;base64,/, "");
    const buffer = base64 ? Buffer.from(base64, "base64") : Buffer.alloc(0);
    if (!buffer.length) return res.status(400).json({ error: "No file data received." });
    if (buffer.length > 8 * 1024 * 1024) return res.status(413).json({ error: "Keep manuscripts under 8 MB." });

    let text;
    try {
      text = ext === "docx" ? docxToManuscript(buffer) : extractDocument(name, buffer);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
    if (!text.trim()) return res.status(400).json({ error: "That manuscript had no readable text." });

    const parsed = parseManuscript(text, { name });
    if (!parsed.sections.length) {
      return res.status(400).json({ error: "That manuscript had no sections to import." });
    }
    res.json({ name, chars: text.length, ...parsed });
  })
);

app.post(
  "/api/builder/from-book/:bookId",
  asyncRoute(async (req, res) => res.json(await createBuilderFromBook(req.params.bookId)))
);

app.get(
  "/api/builder/:projectId",
  asyncRoute(async (req, res) => {
    const project = getBuilderProject(req.params.projectId);
    if (!project) return res.status(404).json({ error: "Book builder project not found" });
    res.json(publicProject(project));
  })
);

app.patch(
  "/api/builder/:projectId",
  asyncRoute(async (req, res) => res.json(await updateBuilderProject(req.params.projectId, req.body || {})))
);

// Drafts the rest of an unfinished chapter. Returns prose only; the project is
// saved by the editor once the user keeps the text.
app.post(
  "/api/builder/:projectId/continue",
  asyncRoute(async (req, res) => {
    const body = req.body || {};
    res.json(await continueChapter(req.params.projectId, String(body.sectionId || ""), body));
  })
);

// Lets the model read every chapter ending and report the ones that break off
// even when they happen to end on a full stop. Read-only.
app.post(
  "/api/builder/:projectId/review-endings",
  asyncRoute(async (req, res) => {
    res.json(await reviewEndings(req.params.projectId, req.body || {}));
  })
);

app.delete(
  "/api/builder/:projectId",
  asyncRoute(async (req, res) => res.json({ deleted: await deleteBuilderProject(req.params.projectId) }))
);

app.get(
  "/api/builder/:projectId/export.pdf",
  asyncRoute(async (req, res) => {
    const { buffer, name } = await builderPdf(req.params.projectId);
    res.setHeader("content-type", "application/pdf");
    res.setHeader("content-disposition", `attachment; filename="${name}"`);
    res.setHeader("content-length", buffer.length);
    res.send(buffer);
  })
);

app.get(
  "/api/builder/:projectId/export.epub",
  asyncRoute(async (req, res) => {
    const { buffer, name } = await builderEpub(req.params.projectId);
    res.setHeader("content-type", "application/epub+zip");
    res.setHeader("content-disposition", `attachment; filename="${name}"`);
    res.setHeader("content-length", buffer.length);
    res.send(buffer);
  })
);

app.get(
  "/api/builder/:projectId/export.docx",
  asyncRoute(async (req, res) => {
    const { buffer, name } = await builderDocx(req.params.projectId);
    res.setHeader(
      "content-type",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );
    res.setHeader("content-disposition", `attachment; filename="${name}"`);
    res.setHeader("content-length", buffer.length);
    res.send(buffer);
  })
);

/* --------------------------------------------------------------- story bible */

app.get("/api/bibles/meta", (_req, res) => res.json(BIBLE_META));

app.get(
  "/api/bibles",
  asyncRoute(async (_req, res) => res.json(listBibles()))
);

app.post(
  "/api/bibles",
  asyncRoute(async (req, res) => res.json(await createBible(req.body || {})))
);

app.get(
  "/api/bibles/:bibleId",
  asyncRoute(async (req, res) => {
    const bible = getBible(req.params.bibleId);
    if (!bible) return res.status(404).json({ error: "Bible not found" });
    res.json(bibleClient(bible));
  })
);

app.patch(
  "/api/bibles/:bibleId",
  asyncRoute(async (req, res) => res.json(await updateBible(req.params.bibleId, req.body || {})))
);

app.delete(
  "/api/bibles/:bibleId",
  asyncRoute(async (req, res) => res.json({ deleted: await deleteBible(req.params.bibleId) }))
);

// Drafts one section of the bible with the local model. Returns suggestions;
// the editor merges them and saves, so nothing is overwritten silently.
app.post(
  "/api/bibles/:bibleId/draft",
  asyncRoute(async (req, res) => res.json(await draftBible(req.params.bibleId, req.body || {})))
);

// Hands the finished bible to Book Studio as a book's canon.
app.post(
  "/api/bibles/:bibleId/to-book",
  asyncRoute(async (req, res) => res.json(await bibleToBook(req.params.bibleId, req.body || {})))
);

/* --------------------------------------------------------- bulk articles */

// The "Bulk SEO Article Writer" workflow, inside the app: a spreadsheet
// of rows becomes one Markdown article per row, written by the local model.
app.get(
  "/api/articles/meta",
  asyncRoute(async (_req, res) => {
    const models = await listModels();
    res.json({
      models: Array.isArray(models) ? models.map((model) => model.name).filter(Boolean) : [],
      defaultModel: process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
      templates: ARTICLE_TEMPLATES,
    });
  })
);

app.get(
  "/api/articles",
  asyncRoute(async (_req, res) => res.json(await listArticleBatches()))
);

app.post(
  "/api/articles/parse",
  asyncRoute(async (req, res) => res.json(parseArticleSheet(req.body || {})))
);

app.post(
  "/api/articles",
  asyncRoute(async (req, res) => res.json(await createArticleBatch(req.body || {})))
);

app.get(
  "/api/articles/:batchId",
  asyncRoute(async (req, res) => {
    const batch = await readArticleBatch(req.params.batchId);
    if (!batch) return res.status(404).json({ error: "Batch not found." });
    res.json(batch);
  })
);

app.patch(
  "/api/articles/:batchId",
  asyncRoute(async (req, res) => res.json(await updateArticleBatch(req.params.batchId, req.body || {})))
);

app.delete(
  "/api/articles/:batchId",
  asyncRoute(async (req, res) => res.json({ deleted: await deleteArticleBatch(req.params.batchId) }))
);

app.delete(
  "/api/articles/:batchId/rows/:rowId",
  asyncRoute(async (req, res) => res.json(await removeArticleRow(req.params.batchId, req.params.rowId)))
);

app.post(
  "/api/articles/:batchId/start",
  asyncRoute(async (req, res) =>
    res.json(await startArticleBatch(req.params.batchId, { restart: Boolean((req.body || {}).restart) }))
  )
);

app.post(
  "/api/articles/:batchId/cancel",
  asyncRoute(async (req, res) => res.json({ cancelled: cancelArticleBatch(req.params.batchId) }))
);

app.get(
  "/api/articles/:batchId/file",
  asyncRoute(async (req, res) => {
    const filename = String(req.query.path || "");
    if (!filename) return res.status(400).json({ error: "path required" });
    const content = await readArticle(req.params.batchId, filename).catch(() => null);
    if (content === null) return res.status(404).json({ error: "File not found" });
    const name = path.basename(filename).replace(/[^\w.-]+/g, "-") || "article.md";
    res.setHeader("content-type", "text/markdown; charset=utf-8");
    if (req.query.download === "1") res.setHeader("content-disposition", `attachment; filename="${name}"`);
    res.send(content);
  })
);

app.get(
  "/api/articles/:batchId/export.zip",
  asyncRoute(async (req, res) => {
    const bundle = await articleBatchZip(req.params.batchId);
    res.setHeader("content-type", "application/zip");
    res.setHeader("content-disposition", `attachment; filename="${bundle.name}"`);
    res.send(bundle.buffer);
  })
);

app.post(
  "/api/articles/:batchId/keywords",
  asyncRoute(async (req, res) => {
    const result = await suggestArticleKeywords(req.params.batchId, { model: (req.body || {}).model });
    res.json(result);
  })
);

app.post(
  "/api/articles/:batchId/rows/:rowId/revise",
  asyncRoute(async (req, res) =>
    res.json(await reviseArticleRow(req.params.batchId, req.params.rowId, req.body || {}))
  )
);

app.get(
  "/api/articles/:batchId/versions",
  asyncRoute(async (req, res) =>
    res.json(await listArticleVersions(req.params.batchId, String(req.query.path || "")))
  )
);

app.post(
  "/api/articles/:batchId/versions/restore",
  asyncRoute(async (req, res) => {
    const body = req.body || {};
    res.json(await restoreArticleVersion(req.params.batchId, String(body.path || ""), String(body.version || "")));
  })
);

app.post(
  "/api/articles/:batchId/duplicates",
  asyncRoute(async (req, res) => res.json(await refreshArticleDuplicates(req.params.batchId)))
);

/* ------------------------------------------------------------------- errors */

app.use((err, _req, res, _next) => {
  console.error("[error]", err.message);
  if (res.headersSent) return res.end();
  res.status(err.status || 500).json({ error: err.message || "Server error" });
});

export { app };

/** Starts CampaignLane on its own port. Used when it runs as a separate app. */
export function listen(port = PORT, host = HOST) {
  const server = app.listen(port, host, () => {
    const address = server.address();
    const actualPort = typeof address === "object" && address ? address.port : port;
    console.log(`\n  CampaignLane Local running at http://${host}:${actualPort}`);
    const ai = providerInfo();
    console.log(
      `  ${AGENTS.length} specialists · OpenRouter ${ai.url} · ${ai.defaultModel}${
        ai.apiKeySet ? "" : " (OPENROUTER_API_KEY is not set)"
      }`
    );
    console.log(`  n8n: ${process.env.N8N_WEBHOOK_URL || "not configured (local engine will be used)"}\n`);
  });
  return server;
}

/* Inside the TryTools server, CampaignLane is mounted, so it never listens alone. */
if (!process.env.CAMPAIGNLANE_EMBEDDED) listen();
