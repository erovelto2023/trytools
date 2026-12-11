// TryTools passes a short-lived token in the frame URL. It lets this app's
// server read the signed-in user's saved ElevenLabs key. The key itself never
// reaches this page.
const frameParams = new URLSearchParams(window.location.search);
let appToken = frameParams.get("tt") || "";
try {
  if (appToken) sessionStorage.setItem("trytools-app-token", appToken);
  else appToken = sessionStorage.getItem("trytools-app-token") || "";
} catch {
  // Private mode can block sessionStorage; the URL token still works.
}
if (appToken) {
  const baseFetch = window.fetch.bind(window);
  window.fetch = (input, init = {}) => {
    const headers = new Headers(init.headers || {});
    headers.set("x-tt-token", appToken);
    return baseFetch(input, { ...init, headers });
  };
}

const json = async (res) => {
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text };
  }
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
};

const send = (method, url, body) =>
  fetch(url, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  }).then(json);

export const api = {
  health: () => fetch("/api/health").then(json),
  agents: () => fetch("/api/agents").then(json),
  createAgent: (agent) => send("POST", "/api/agents", agent),
  updateAgent: (slug, agent) => send("PATCH", `/api/agents/${encodeURIComponent(slug)}`, agent),
  deleteAgent: (slug) => send("DELETE", `/api/agents/${encodeURIComponent(slug)}`),
  catalog: () => fetch("/api/catalog").then(json),
  createTask: (task) => send("POST", "/api/tasks", task),
  updateTask: (taskId, task) => send("PATCH", `/api/tasks/${encodeURIComponent(taskId)}`, task),
  deleteTask: (taskId) => send("DELETE", `/api/tasks/${encodeURIComponent(taskId)}`),
  extractDoc: (name, base64) => send("POST", "/api/extract", { name, base64 }),
  prompts: (campaignId) => fetch(`/api/prompts${campaignId ? `?campaignId=${encodeURIComponent(campaignId)}` : ""}`).then(json),
  savePrompt: (slug, payload) => send("PUT", `/api/prompts/${slug}`, payload),
  resetPrompt: (slug) => send("DELETE", `/api/prompts/${slug}`),
  pinterest: () => fetch("/api/pinterest").then(json),
  invoke: () => fetch("/api/invoke").then(json),
  audio: () => fetch("/api/audio").then(json),
  audioBook: (bookId) => fetch(`/api/audio/book/${encodeURIComponent(bookId)}`).then(json),
  createAudiobook: (payload) => send("POST", "/api/audio/projects", payload),
  updateAudiobook: (projectId, payload) =>
    send("PATCH", `/api/audio/projects/${encodeURIComponent(projectId)}`, payload),
  startAudiobook: (projectId) => send("POST", `/api/audio/projects/${encodeURIComponent(projectId)}/start`, {}),
  audiobook: (projectId) => fetch(`/api/audio/projects/${encodeURIComponent(projectId)}`).then(json),
  deleteAudiobook: (projectId) => send("DELETE", `/api/audio/projects/${encodeURIComponent(projectId)}`),
  audiobookZipUrl: (projectId) => `/api/audio/projects/${encodeURIComponent(projectId)}/zip`,
  regenerateClip: (projectId, chapterIndex, clipIndex, payload) =>
    send(
      "POST",
      `/api/audio/projects/${encodeURIComponent(projectId)}/chapters/${chapterIndex}/clips/${clipIndex}/regenerate`,
      payload || {}
    ),
  updateClip: (projectId, chapterIndex, clipIndex, payload) =>
    send(
      "PATCH",
      `/api/audio/projects/${encodeURIComponent(projectId)}/chapters/${chapterIndex}/clips/${clipIndex}`,
      payload || {}
    ),
  deleteClip: (projectId, chapterIndex, clipIndex) =>
    send(
      "DELETE",
      `/api/audio/projects/${encodeURIComponent(projectId)}/chapters/${chapterIndex}/clips/${clipIndex}`
    ),
  clipAudioUrl: (projectId, chapterIndex, clipIndex, format) =>
    `/api/audio/projects/${encodeURIComponent(projectId)}/chapters/${chapterIndex}/clips/${clipIndex}/audio/${format}`,
  invokeGenerate: (payload) => send("POST", "/api/invoke/generate", payload),
  startInvoke: () => send("POST", "/api/invoke/start", {}),
  saveInvokeSettings: (payload) => send("PUT", "/api/invoke/settings", payload),
  cancelInvokeJob: (jobId) => send("DELETE", `/api/invoke/jobs/${jobId}`),
  clearInvokeJobs: () => send("DELETE", "/api/invoke/jobs"),
  deleteInvokeAsset: (assetId) => send("DELETE", `/api/invoke/assets/${assetId}`),
  pinterestConnection: (refresh) => fetch(`/api/pinterest/connection${refresh ? "?refresh=1" : ""}`).then(json),
  pinterestBoards: (refresh) => fetch(`/api/pinterest/boards${refresh ? "?refresh=1" : ""}`).then(json),
  createPinterestBoard: (payload) => send("POST", "/api/pinterest/boards", payload),
  publishPin: (pinId, payload) => send("POST", `/api/pinterest/pins/${pinId}/publish`, payload || {}),
  pinAnalytics: (pinId) => fetch(`/api/pinterest/pins/${pinId}/analytics`).then(json),
  pinterestKeywords: (q) => fetch(`/api/pinterest/keywords?q=${encodeURIComponent(q)}`).then(json),
  createPin: (payload) => send("POST", "/api/pinterest/pins", payload),
  updatePin: (pinId, patch) => send("PATCH", `/api/pinterest/pins/${pinId}`, patch),
  deletePin: (pinId) => send("DELETE", `/api/pinterest/pins/${pinId}`),
  pinterestCopy: (payload) => send("POST", "/api/pinterest/copy", payload),
  importPinterest: (csv) => send("POST", "/api/pinterest/import", { csv }),
  clearPinterestResearch: () => send("DELETE", "/api/pinterest/research"),
  launchPinInspector: () => send("POST", "/api/pinterest/inspector/launch", {}),
  research: () => fetch("/api/research").then(json),
  createResearch: (payload) => send("POST", "/api/research", payload),
  researchNotebook: (id) => fetch(`/api/research/${id}`).then(json),
  updateResearch: (id, patch) => send("PATCH", `/api/research/${id}`, patch),
  deleteResearch: (id) => send("DELETE", `/api/research/${id}`),
  researchSearch: (q) => fetch(`/api/research/search?q=${encodeURIComponent(q)}`).then(json),
  researchKeywords: (q) => fetch(`/api/research/keywords?q=${encodeURIComponent(q)}`).then(json),
  keywordBrief: (payload) => send("POST", "/api/research/keywords/brief", payload),
  researchChat: (id, payload) => send("POST", `/api/research/${id}/chat`, payload),
  clearResearchChat: (id) => send("DELETE", `/api/research/${id}/chat`),
  researchQuestions: (id) => fetch(`/api/research/${id}/questions`).then(json),
  generateResearchNote: (id, payload) => send("POST", `/api/research/${id}/notes/generate`, payload),
  addResearchNote: (id, payload) => send("POST", `/api/research/${id}/notes`, payload),
  deleteResearchNote: (id, noteId) => send("DELETE", `/api/research/${id}/notes/${noteId}`),
  importResearch: (id, payload) => send("POST", `/api/research/${id}/import`, payload),
  importResearchResults: (id, results) => send("POST", `/api/research/${id}/import`, { results }),
  importResearchUrls: (id, urls) => send("POST", `/api/research/${id}/import`, { urls }),
  addResearchSource: (id, payload) => send("POST", `/api/research/${id}/sources`, payload),
  updateResearchSource: (id, sourceId, patch) =>
    send("PATCH", `/api/research/${id}/sources/${sourceId}`, patch),
  researchSource: (id, sourceId) => fetch(`/api/research/${id}/sources/${sourceId}`).then(json),
  deleteResearchSource: (id, sourceId) => send("DELETE", `/api/research/${id}/sources/${sourceId}`),
  researchContext: (id) => fetch(`/api/research/${id}/context`).then(json),
  buildResearchBrief: (id, payload) => send("POST", `/api/research/${id}/brief`, payload || {}),
  brands: () => fetch("/api/brands").then(json),
  brandTemplates: () => fetch("/api/brand-templates").then(json),
  preflight: (payload) => send("POST", "/api/preflight", payload),
  createBrand: (brand) => send("POST", "/api/brands", brand),
  deleteBrand: (id) => send("DELETE", `/api/brands/${id}`),
  campaigns: () => fetch("/api/campaigns").then(json),
  campaign: (id) => fetch(`/api/campaigns/${id}`).then(json),
  createCampaign: (payload) => send("POST", "/api/campaigns", payload),
  updateCampaign: (id, patch) => send("PATCH", `/api/campaigns/${id}`, patch),
  deleteCampaign: (id) => send("DELETE", `/api/campaigns/${id}`),
  run: (id, engine) => send("POST", `/api/campaigns/${id}/run`, { engine }),
  runAgent: (id, slug, message) => send("POST", `/api/campaigns/${id}/agents/${slug}/run`, { message }),
  cancel: (id) => send("POST", `/api/campaigns/${id}/cancel`),
  addNote: (id, message) => send("POST", `/api/campaigns/${id}/notes`, { message }),
  files: (id) => fetch(`/api/campaigns/${id}/files`).then(json),
  agentPrompt: (id, slug) => fetch(`/api/campaigns/${id}/agents/${encodeURIComponent(slug)}/prompt`).then(json),
  fileUrl: (id, path, download) =>
    `/api/campaigns/${id}/file?path=${encodeURIComponent(path)}${download ? "&download=1" : ""}`,
  fileText: (id, path) => fetch(`/api/campaigns/${id}/file?path=${encodeURIComponent(path)}`).then((r) => r.text()),
  saveFile: (id, filename, content) => send("POST", `/api/campaigns/${id}/file`, { filename, content }),
  docxUrl: (id, path) => `/api/campaigns/${id}/file.docx?path=${encodeURIComponent(path)}`,
  exportZipUrl: (id) => `/api/campaigns/${id}/export.zip`,
  versions: (id, path) =>
    fetch(`/api/campaigns/${id}/versions?path=${encodeURIComponent(path)}`).then(json),
  restoreVersion: (id, path, version) =>
    send("POST", `/api/campaigns/${id}/versions/restore`, { path, version }),

  // Bulk Article Builder
  articlesMeta: () => fetch("/api/articles/meta").then(json),
  articles: () => fetch("/api/articles").then(json),
  articleBatch: (id) => fetch(`/api/articles/${encodeURIComponent(id)}`).then(json),
  parseArticleSheet: (payload) => send("POST", "/api/articles/parse", payload),
  createArticleBatch: (payload) => send("POST", "/api/articles", payload),
  updateArticleBatch: (id, patch) => send("PATCH", `/api/articles/${encodeURIComponent(id)}`, patch),
  startArticleBatch: (id, payload) => send("POST", `/api/articles/${encodeURIComponent(id)}/start`, payload || {}),
  cancelArticleBatch: (id) => send("POST", `/api/articles/${encodeURIComponent(id)}/cancel`),
  deleteArticleBatch: (id) => send("DELETE", `/api/articles/${encodeURIComponent(id)}`),
  removeArticleRow: (id, rowId) =>
    send("DELETE", `/api/articles/${encodeURIComponent(id)}/rows/${encodeURIComponent(rowId)}`),
  articleFileUrl: (id, file, download) =>
    `/api/articles/${encodeURIComponent(id)}/file?path=${encodeURIComponent(file)}${download ? "&download=1" : ""}`,
  articleZipUrl: (id) => `/api/articles/${encodeURIComponent(id)}/export.zip`,
  reviseArticle: (id, rowId, instruction) =>
    send("POST", `/api/articles/${encodeURIComponent(id)}/rows/${encodeURIComponent(rowId)}/revise`, { instruction }),
  suggestArticleKeywords: (id, model) =>
    send("POST", `/api/articles/${encodeURIComponent(id)}/keywords`, { model }),
  articleVersions: (id, file) =>
    fetch(`/api/articles/${encodeURIComponent(id)}/versions?path=${encodeURIComponent(file)}`).then(json),
  restoreArticleVersion: (id, file, version) =>
    send("POST", `/api/articles/${encodeURIComponent(id)}/versions/restore`, { path: file, version }),
  articleDuplicates: (id) => send("POST", `/api/articles/${encodeURIComponent(id)}/duplicates`, {}),

  // KDP Book Studio
  books: () => fetch("/api/books").then(json),
  book: (id) => fetch(`/api/books/${id}`).then(json),
  createBook: (book) => send("POST", "/api/books", book),
  updateBook: (id, patch) => send("PATCH", `/api/books/${id}`, patch),
  deleteBook: (id) => send("DELETE", `/api/books/${id}`),
  runBook: (id, restart) => send("POST", `/api/books/${id}/run`, { restart: Boolean(restart) }),
  cancelBook: (id) => send("POST", `/api/books/${id}/cancel`),
  bookFiles: (id) => fetch(`/api/books/${id}/files`).then(json),
  bookFileUrl: (id, path, download) =>
    `/api/books/${id}/file?path=${encodeURIComponent(path)}${download ? "&download=1" : ""}`,
  bookFileText: (id, path) => fetch(`/api/books/${id}/file?path=${encodeURIComponent(path)}`).then((r) => r.text()),
  bookDocxUrl: (id, path) => `/api/books/${id}/file.docx?path=${encodeURIComponent(path)}`,
  bookZipUrl: (id) => `/api/books/${id}/export.zip`,
  bookStream: (id) => `/api/books/${id}/stream`,

  // Story Bible Builder
  bibleMeta: () => fetch("/api/bibles/meta").then(json),
  bibles: () => fetch("/api/bibles").then(json),
  bible: (id) => fetch(`/api/bibles/${id}`).then(json),
  createBible: (payload) => send("POST", "/api/bibles", payload),
  updateBible: (id, patch) => send("PATCH", `/api/bibles/${id}`, patch),
  deleteBible: (id) => send("DELETE", `/api/bibles/${id}`),
  draftBible: (id, payload) => send("POST", `/api/bibles/${id}/draft`, payload || {}),
  bibleToBook: (id, payload) => send("POST", `/api/bibles/${id}/to-book`, payload || {}),

  // Book Builder
  builderMeta: () => fetch("/api/builder/meta").then(json),
  builderProjects: () => fetch("/api/builder").then(json),
  builderProject: (id) => fetch(`/api/builder/${id}`).then(json),
  createBuilder: (payload) => send("POST", "/api/builder", payload),
  parseManuscript: (name, base64) => send("POST", "/api/builder/parse", { name, base64 }),
  builderFromBook: (bookId) => send("POST", `/api/builder/from-book/${bookId}`, {}),
  updateBuilder: (id, patch) => send("PATCH", `/api/builder/${id}`, patch),
  deleteBuilder: (id) => send("DELETE", `/api/builder/${id}`),
  builderPdfUrl: (id) => `/api/builder/${id}/export.pdf`,
  builderEpubUrl: (id) => `/api/builder/${id}/export.epub`,
  builderDocxUrl: (id) => `/api/builder/${id}/export.docx`,
  builderContinue: (id, payload) => send("POST", `/api/builder/${id}/continue`, payload || {}),
  builderReviewEndings: (id, payload) => send("POST", `/api/builder/${id}/review-endings`, payload || {}),
};
