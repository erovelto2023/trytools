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
  health: () => fetch("/campaignlane/api/health").then(json),
  agents: () => fetch("/campaignlane/api/agents").then(json),
  createAgent: (agent) => send("POST", "/campaignlane/api/agents", agent),
  updateAgent: (slug, agent) => send("PATCH", `/campaignlane/api/agents/${encodeURIComponent(slug)}`, agent),
  deleteAgent: (slug) => send("DELETE", `/campaignlane/api/agents/${encodeURIComponent(slug)}`),
  catalog: () => fetch("/campaignlane/api/catalog").then(json),
  createTask: (task) => send("POST", "/campaignlane/api/tasks", task),
  updateTask: (taskId, task) => send("PATCH", `/campaignlane/api/tasks/${encodeURIComponent(taskId)}`, task),
  deleteTask: (taskId) => send("DELETE", `/campaignlane/api/tasks/${encodeURIComponent(taskId)}`),
  extractDoc: (name, base64) => send("POST", "/campaignlane/api/extract", { name, base64 }),
  prompts: (campaignId) => fetch(`/campaignlane/api/prompts${campaignId ? `?campaignId=${encodeURIComponent(campaignId)}` : ""}`).then(json),
  savePrompt: (slug, payload) => send("PUT", `/campaignlane/api/prompts/${slug}`, payload),
  resetPrompt: (slug) => send("DELETE", `/campaignlane/api/prompts/${slug}`),
  pinterest: () => fetch("/campaignlane/api/pinterest").then(json),
  invoke: () => fetch("/campaignlane/api/invoke").then(json),
  audio: () => fetch("/campaignlane/api/audio").then(json),
  audioBook: (bookId) => fetch(`/campaignlane/api/audio/book/${encodeURIComponent(bookId)}`).then(json),
  createAudiobook: (payload) => send("POST", "/campaignlane/api/audio/projects", payload),
  updateAudiobook: (projectId, payload) =>
    send("PATCH", `/campaignlane/api/audio/projects/${encodeURIComponent(projectId)}`, payload),
  startAudiobook: (projectId) => send("POST", `/campaignlane/api/audio/projects/${encodeURIComponent(projectId)}/start`, {}),
  audiobook: (projectId) => fetch(`/campaignlane/api/audio/projects/${encodeURIComponent(projectId)}`).then(json),
  deleteAudiobook: (projectId) => send("DELETE", `/campaignlane/api/audio/projects/${encodeURIComponent(projectId)}`),
  audiobookZipUrl: (projectId) => `/campaignlane/api/audio/projects/${encodeURIComponent(projectId)}/zip`,
  regenerateClip: (projectId, chapterIndex, clipIndex, payload) =>
    send(
      "POST",
      `/campaignlane/api/audio/projects/${encodeURIComponent(projectId)}/chapters/${chapterIndex}/clips/${clipIndex}/regenerate`,
      payload || {}
    ),
  updateClip: (projectId, chapterIndex, clipIndex, payload) =>
    send(
      "PATCH",
      `/campaignlane/api/audio/projects/${encodeURIComponent(projectId)}/chapters/${chapterIndex}/clips/${clipIndex}`,
      payload || {}
    ),
  deleteClip: (projectId, chapterIndex, clipIndex) =>
    send(
      "DELETE",
      `/campaignlane/api/audio/projects/${encodeURIComponent(projectId)}/chapters/${chapterIndex}/clips/${clipIndex}`
    ),
  clipAudioUrl: (projectId, chapterIndex, clipIndex, format) =>
    `/campaignlane/api/audio/projects/${encodeURIComponent(projectId)}/chapters/${chapterIndex}/clips/${clipIndex}/audio/${format}`,
  invokeGenerate: (payload) => send("POST", "/campaignlane/api/invoke/generate", payload),
  startInvoke: () => send("POST", "/campaignlane/api/invoke/start", {}),
  saveInvokeSettings: (payload) => send("PUT", "/campaignlane/api/invoke/settings", payload),
  cancelInvokeJob: (jobId) => send("DELETE", `/campaignlane/api/invoke/jobs/${jobId}`),
  clearInvokeJobs: () => send("DELETE", "/campaignlane/api/invoke/jobs"),
  deleteInvokeAsset: (assetId) => send("DELETE", `/campaignlane/api/invoke/assets/${assetId}`),
  pinterestConnection: (refresh) => fetch(`/campaignlane/api/pinterest/connection${refresh ? "?refresh=1" : ""}`).then(json),
  pinterestBoards: (refresh) => fetch(`/campaignlane/api/pinterest/boards${refresh ? "?refresh=1" : ""}`).then(json),
  createPinterestBoard: (payload) => send("POST", "/campaignlane/api/pinterest/boards", payload),
  publishPin: (pinId, payload) => send("POST", `/campaignlane/api/pinterest/pins/${pinId}/publish`, payload || {}),
  pinAnalytics: (pinId) => fetch(`/campaignlane/api/pinterest/pins/${pinId}/analytics`).then(json),
  pinterestKeywords: (q) => fetch(`/campaignlane/api/pinterest/keywords?q=${encodeURIComponent(q)}`).then(json),
  createPin: (payload) => send("POST", "/campaignlane/api/pinterest/pins", payload),
  updatePin: (pinId, patch) => send("PATCH", `/campaignlane/api/pinterest/pins/${pinId}`, patch),
  deletePin: (pinId) => send("DELETE", `/campaignlane/api/pinterest/pins/${pinId}`),
  pinterestCopy: (payload) => send("POST", "/campaignlane/api/pinterest/copy", payload),
  importPinterest: (csv) => send("POST", "/campaignlane/api/pinterest/import", { csv }),
  clearPinterestResearch: () => send("DELETE", "/campaignlane/api/pinterest/research"),
  launchPinInspector: () => send("POST", "/campaignlane/api/pinterest/inspector/launch", {}),
  research: () => fetch("/campaignlane/api/research").then(json),
  createResearch: (payload) => send("POST", "/campaignlane/api/research", payload),
  researchNotebook: (id) => fetch(`/campaignlane/api/research/${id}`).then(json),
  updateResearch: (id, patch) => send("PATCH", `/campaignlane/api/research/${id}`, patch),
  deleteResearch: (id) => send("DELETE", `/campaignlane/api/research/${id}`),
  researchSearch: (q) => fetch(`/campaignlane/api/research/search?q=${encodeURIComponent(q)}`).then(json),
  researchKeywords: (q) => fetch(`/campaignlane/api/research/keywords?q=${encodeURIComponent(q)}`).then(json),
  keywordBrief: (payload) => send("POST", "/campaignlane/api/research/keywords/brief", payload),
  researchChat: (id, payload) => send("POST", `/campaignlane/api/research/${id}/chat`, payload),
  clearResearchChat: (id) => send("DELETE", `/campaignlane/api/research/${id}/chat`),
  researchQuestions: (id) => fetch(`/campaignlane/api/research/${id}/questions`).then(json),
  generateResearchNote: (id, payload) => send("POST", `/campaignlane/api/research/${id}/notes/generate`, payload),
  addResearchNote: (id, payload) => send("POST", `/campaignlane/api/research/${id}/notes`, payload),
  deleteResearchNote: (id, noteId) => send("DELETE", `/campaignlane/api/research/${id}/notes/${noteId}`),
  importResearch: (id, payload) => send("POST", `/campaignlane/api/research/${id}/import`, payload),
  importResearchResults: (id, results) => send("POST", `/campaignlane/api/research/${id}/import`, { results }),
  importResearchUrls: (id, urls) => send("POST", `/campaignlane/api/research/${id}/import`, { urls }),
  addResearchSource: (id, payload) => send("POST", `/campaignlane/api/research/${id}/sources`, payload),
  updateResearchSource: (id, sourceId, patch) =>
    send("PATCH", `/campaignlane/api/research/${id}/sources/${sourceId}`, patch),
  researchSource: (id, sourceId) => fetch(`/campaignlane/api/research/${id}/sources/${sourceId}`).then(json),
  deleteResearchSource: (id, sourceId) => send("DELETE", `/campaignlane/api/research/${id}/sources/${sourceId}`),
  researchContext: (id) => fetch(`/campaignlane/api/research/${id}/context`).then(json),
  buildResearchBrief: (id, payload) => send("POST", `/campaignlane/api/research/${id}/brief`, payload || {}),
  brands: () => fetch("/campaignlane/api/brands").then(json),
  brandTemplates: () => fetch("/campaignlane/api/brand-templates").then(json),
  preflight: (payload) => send("POST", "/campaignlane/api/preflight", payload),
  createBrand: (brand) => send("POST", "/campaignlane/api/brands", brand),
  deleteBrand: (id) => send("DELETE", `/campaignlane/api/brands/${id}`),
  campaigns: () => fetch("/campaignlane/api/campaigns").then(json),
  campaign: (id) => fetch(`/campaignlane/api/campaigns/${id}`).then(json),
  createCampaign: (payload) => send("POST", "/campaignlane/api/campaigns", payload),
  updateCampaign: (id, patch) => send("PATCH", `/campaignlane/api/campaigns/${id}`, patch),
  deleteCampaign: (id) => send("DELETE", `/campaignlane/api/campaigns/${id}`),
  run: (id, engine) => send("POST", `/campaignlane/api/campaigns/${id}/run`, { engine }),
  runAgent: (id, slug, message) => send("POST", `/campaignlane/api/campaigns/${id}/agents/${slug}/run`, { message }),
  cancel: (id) => send("POST", `/campaignlane/api/campaigns/${id}/cancel`),
  addNote: (id, message) => send("POST", `/campaignlane/api/campaigns/${id}/notes`, { message }),
  files: (id) => fetch(`/campaignlane/api/campaigns/${id}/files`).then(json),
  agentPrompt: (id, slug) => fetch(`/campaignlane/api/campaigns/${id}/agents/${encodeURIComponent(slug)}/prompt`).then(json),
  fileUrl: (id, path, download) =>
    `/campaignlane/api/campaigns/${id}/file?path=${encodeURIComponent(path)}${download ? "&download=1" : ""}`,
  fileText: (id, path) => fetch(`/campaignlane/api/campaigns/${id}/file?path=${encodeURIComponent(path)}`).then((r) => r.text()),
  saveFile: (id, filename, content) => send("POST", `/campaignlane/api/campaigns/${id}/file`, { filename, content }),
  docxUrl: (id, path) => `/campaignlane/api/campaigns/${id}/file.docx?path=${encodeURIComponent(path)}`,
  exportZipUrl: (id) => `/campaignlane/api/campaigns/${id}/export.zip`,
  versions: (id, path) =>
    fetch(`/campaignlane/api/campaigns/${id}/versions?path=${encodeURIComponent(path)}`).then(json),
  restoreVersion: (id, path, version) =>
    send("POST", `/campaignlane/api/campaigns/${id}/versions/restore`, { path, version }),

  // Bulk Article Builder
  articlesMeta: () => fetch("/campaignlane/api/articles/meta").then(json),
  articles: () => fetch("/campaignlane/api/articles").then(json),
  articleBatch: (id) => fetch(`/campaignlane/api/articles/${encodeURIComponent(id)}`).then(json),
  parseArticleSheet: (payload) => send("POST", "/campaignlane/api/articles/parse", payload),
  createArticleBatch: (payload) => send("POST", "/campaignlane/api/articles", payload),
  updateArticleBatch: (id, patch) => send("PATCH", `/campaignlane/api/articles/${encodeURIComponent(id)}`, patch),
  startArticleBatch: (id, payload) => send("POST", `/campaignlane/api/articles/${encodeURIComponent(id)}/start`, payload || {}),
  cancelArticleBatch: (id) => send("POST", `/campaignlane/api/articles/${encodeURIComponent(id)}/cancel`),
  deleteArticleBatch: (id) => send("DELETE", `/campaignlane/api/articles/${encodeURIComponent(id)}`),
  removeArticleRow: (id, rowId) =>
    send("DELETE", `/campaignlane/api/articles/${encodeURIComponent(id)}/rows/${encodeURIComponent(rowId)}`),
  articleFileUrl: (id, file, download) =>
    `/campaignlane/api/articles/${encodeURIComponent(id)}/file?path=${encodeURIComponent(file)}${download ? "&download=1" : ""}`,
  articleZipUrl: (id) => `/campaignlane/api/articles/${encodeURIComponent(id)}/export.zip`,
  reviseArticle: (id, rowId, instruction) =>
    send("POST", `/campaignlane/api/articles/${encodeURIComponent(id)}/rows/${encodeURIComponent(rowId)}/revise`, { instruction }),
  suggestArticleKeywords: (id, model) =>
    send("POST", `/campaignlane/api/articles/${encodeURIComponent(id)}/keywords`, { model }),
  articleVersions: (id, file) =>
    fetch(`/campaignlane/api/articles/${encodeURIComponent(id)}/versions?path=${encodeURIComponent(file)}`).then(json),
  restoreArticleVersion: (id, file, version) =>
    send("POST", `/campaignlane/api/articles/${encodeURIComponent(id)}/versions/restore`, { path: file, version }),
  articleDuplicates: (id) => send("POST", `/campaignlane/api/articles/${encodeURIComponent(id)}/duplicates`, {}),

  // KDP Book Studio
  books: () => fetch("/campaignlane/api/books").then(json),
  book: (id) => fetch(`/campaignlane/api/books/${id}`).then(json),
  createBook: (book) => send("POST", "/campaignlane/api/books", book),
  updateBook: (id, patch) => send("PATCH", `/campaignlane/api/books/${id}`, patch),
  deleteBook: (id) => send("DELETE", `/campaignlane/api/books/${id}`),
  runBook: (id, restart) => send("POST", `/campaignlane/api/books/${id}/run`, { restart: Boolean(restart) }),
  cancelBook: (id) => send("POST", `/campaignlane/api/books/${id}/cancel`),
  bookFiles: (id) => fetch(`/campaignlane/api/books/${id}/files`).then(json),
  bookFileUrl: (id, path, download) =>
    `/campaignlane/api/books/${id}/file?path=${encodeURIComponent(path)}${download ? "&download=1" : ""}`,
  bookFileText: (id, path) => fetch(`/campaignlane/api/books/${id}/file?path=${encodeURIComponent(path)}`).then((r) => r.text()),
  bookDocxUrl: (id, path) => `/campaignlane/api/books/${id}/file.docx?path=${encodeURIComponent(path)}`,
  bookZipUrl: (id) => `/campaignlane/api/books/${id}/export.zip`,
  bookStream: (id) => `/campaignlane/api/books/${id}/stream`,

  // Story Bible Builder
  bibleMeta: () => fetch("/campaignlane/api/bibles/meta").then(json),
  bibles: () => fetch("/campaignlane/api/bibles").then(json),
  bible: (id) => fetch(`/campaignlane/api/bibles/${id}`).then(json),
  createBible: (payload) => send("POST", "/campaignlane/api/bibles", payload),
  updateBible: (id, patch) => send("PATCH", `/campaignlane/api/bibles/${id}`, patch),
  deleteBible: (id) => send("DELETE", `/campaignlane/api/bibles/${id}`),
  draftBible: (id, payload) => send("POST", `/campaignlane/api/bibles/${id}/draft`, payload || {}),
  bibleToBook: (id, payload) => send("POST", `/campaignlane/api/bibles/${id}/to-book`, payload || {}),

  // Book Builder
  builderMeta: () => fetch("/campaignlane/api/builder/meta").then(json),
  builderProjects: () => fetch("/campaignlane/api/builder").then(json),
  builderProject: (id) => fetch(`/campaignlane/api/builder/${id}`).then(json),
  createBuilder: (payload) => send("POST", "/campaignlane/api/builder", payload),
  parseManuscript: (name, base64) => send("POST", "/campaignlane/api/builder/parse", { name, base64 }),
  builderFromBook: (bookId) => send("POST", `/campaignlane/api/builder/from-book/${bookId}`, {}),
  updateBuilder: (id, patch) => send("PATCH", `/campaignlane/api/builder/${id}`, patch),
  deleteBuilder: (id) => send("DELETE", `/campaignlane/api/builder/${id}`),
  builderPdfUrl: (id) => `/campaignlane/api/builder/${id}/export.pdf`,
  builderEpubUrl: (id) => `/campaignlane/api/builder/${id}/export.epub`,
  builderDocxUrl: (id) => `/campaignlane/api/builder/${id}/export.docx`,
  builderContinue: (id, payload) => send("POST", `/campaignlane/api/builder/${id}/continue`, payload || {}),
  builderReviewEndings: (id, payload) => send("POST", `/campaignlane/api/builder/${id}/review-endings`, payload || {}),
};
