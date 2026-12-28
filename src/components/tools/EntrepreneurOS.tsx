"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Check,
  ClipboardCheck,
  Download,
  FileDown,
  FileText,
  LayoutDashboard,
  Loader2,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
  Star,
  Timer,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import {
  BRAND_BRIEF_FIELDS,
  BRAND_INTAKE_QUESTIONS,
  CHECKLISTS,
  MAX_WORKSPACES,
  PLAN_30_DAYS,
  PROMPT_CATEGORIES,
  PROMPT_LIBRARY,
  TEMPLATE_CATEGORIES,
  TEMPLATE_DRAFT_FIELDS,
  TEMPLATE_LIBRARY,
  TIMER_MODE_LABELS,
  addRecentPrompt,
  addTrackerEntry,
  brandBriefCompleteness,
  brandBriefToText,
  brandIntakeProgress,
  brandIntakeToText,
  buildCollectionBackup,
  buildPrompt,
  buildTemplateMarkdown,
  checklistKey,
  checklistProgress,
  chosenWorkbookPrompts,
  countAutoFilledTemplateFields,
  customPromptToItem,
  customTemplateToItem,
  deleteWorkspaceProfile,
  emptyCollection,
  emptyPromptDraft,
  emptyTemplateDraft,
  emptyWorkspace,
  fillBriefFromIntake,
  fillTemplateDraftFromBrief,
  filledWorkbookTemplates,
  formatMinutesLabel,
  formatTimerClock,
  localTodayIso,
  nextPlanDay,
  parseWorkspaceBackup,
  planProgress,
  planToText,
  profileLabel,
  promptDraftIsEmpty,
  renameWorkspaceProfile,
  reviewDraft,
  reviewDraftIsClean,
  templateDraftIsEmpty,
  timerElapsedSeconds,
  timerToTrackerInput,
  togglePlanDay,
  togglePromptFavorite,
  trackerInsights,
  trackerRowMath,
  trackerToCsv,
  trackerTotals,
  type ApprovedAsset,
  type BrandBriefKey,
  type BrandIntakeQuestion,
  type DraftReview,
  type EntrepreneurWorkspace,
  type PromptDraft,
  type StepAction,
  type TemplateDraft,
  type TimerMode,
  type TrackerEntry,
} from "@/lib/entrepreneur-os";
import { downloadWorkbookPdf } from "@/lib/entrepreneur-os-pdf";
import { useEntrepreneurSync } from "@/lib/use-entrepreneur-sync";
import { CopyButton, ErrorNote, Hint, Input, Segmented, Select, Stat, TextArea, ToolPanel } from "./ui";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "brief", label: "Brand brief" },
  { id: "intake", label: "Brand intake" },
  { id: "prompts", label: "AI prompts" },
  { id: "review", label: "Draft review" },
  { id: "templates", label: "Templates" },
  { id: "plan", label: "30-day plan" },
  { id: "tracker", label: "Time tracker" },
  { id: "checklists", label: "Checklists" },
  { id: "workbook", label: "Workbook PDF" },
] as const;

type TabId = (typeof TABS)[number]["id"];

function SuccessNote({ text }: { text: string }) {
  return (
    <p
      role="status"
      className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[12px] leading-5 text-emerald-800"
    >
      {text}
    </p>
  );
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function ProgressBar({ value, total }: { value: number; total: number }) {
  const percent = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={value}
    >
      <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${percent}%` }} />
    </div>
  );
}

function CheckRow({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: React.ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm leading-6 text-slate-700 transition hover:border-slate-300">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="mt-1 h-4 w-4 shrink-0 accent-brand-600"
      />
      <span className="min-w-0 flex-1">{label}</span>
    </label>
  );
}

function ReviewFindings({ review }: { review: DraftReview }) {
  const clean = reviewDraftIsClean(review);
  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12px] font-semibold text-slate-700">Review findings</p>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
            clean ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"
          }`}
        >
          {clean ? "No issues found" : "Check the items below"}
        </span>
      </div>
      <dl className="grid gap-2 text-[12px] leading-5 sm:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-2.5">
          <dt className="font-semibold text-slate-700">Words to avoid</dt>
          <dd className={review.avoidWords.length ? "text-amber-800" : "text-slate-500"}>
            {review.avoidWords.length ? review.avoidWords.join(", ") : "None found from your brief."}
          </dd>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-2.5">
          <dt className="font-semibold text-slate-700">Missing facts</dt>
          <dd className={review.missingFacts.length ? "text-amber-800" : "text-slate-500"}>
            {review.missingFacts.length ? review.missingFacts.join(", ") : "No fact placeholders found."}
          </dd>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-2.5">
          <dt className="font-semibold text-slate-700">[VERIFY] marks</dt>
          <dd className={review.verifyMarks > 0 ? "text-amber-800" : "text-slate-500"}>
            {review.verifyMarks > 0
              ? `${review.verifyMarks} mark${review.verifyMarks === 1 ? " needs" : "s need"} a checked source.`
              : "No [VERIFY] marks found."}
          </dd>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-2.5">
          <dt className="font-semibold text-slate-700">Claims to check</dt>
          <dd className={review.claims.length ? "text-amber-800" : "text-slate-500"}>
            {review.claims.length ? review.claims.join(", ") : "No risky claim words found."}
          </dd>
        </div>
      </dl>
    </div>
  );
}

function blankTrackerForm() {
  return {
    date: localTodayIso(),
    workflow: "",
    baseline: "",
    drafting: "",
    review: "",
    quality: "3",
    notes: "",
  };
}

export default function EntrepreneurOS() {
  const {
    collection,
    setCollection,
    loaded,
    savedTime,
    localError,
    accountState,
    syncState,
    syncError,
    retrySync,
  } = useEntrepreneurSync();
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [backupNotice, setBackupNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<TabId>("overview");

  const [workspacePanel, setWorkspacePanel] = useState<"new" | "rename" | "delete" | null>(null);
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [renameWorkspaceName, setRenameWorkspaceName] = useState("");
  const [workspaceError, setWorkspaceError] = useState("");

  const [promptCategory, setPromptCategory] = useState("all");
  const [promptSearch, setPromptSearch] = useState("");
  const [promptScope, setPromptScope] = useState<"all" | "favorites" | "recent">("all");
  const [selectedPromptId, setSelectedPromptId] = useState(PROMPT_LIBRARY[0]?.id ?? "");
  const [showCustomPrompt, setShowCustomPrompt] = useState(false);
  const [customPromptName, setCustomPromptName] = useState("");
  const [customPromptBody, setCustomPromptBody] = useState("");
  const [customPromptError, setCustomPromptError] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiDraft, setAiDraft] = useState<{ promptId: string; text: string; label: string } | null>(null);
  const [aiApproved, setAiApproved] = useState(false);

  const [templateCategory, setTemplateCategory] = useState("all");
  const [templateSearch, setTemplateSearch] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState(TEMPLATE_LIBRARY[0]?.id ?? "");
  const [showCustomTemplate, setShowCustomTemplate] = useState(false);
  const [customTemplateName, setCustomTemplateName] = useState("");
  const [customTemplateBody, setCustomTemplateBody] = useState("");
  const [customTemplateError, setCustomTemplateError] = useState("");

  const [intakeNotice, setIntakeNotice] = useState("");

  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewText, setReviewText] = useState("");
  const [reviewSource, setReviewSource] = useState("");
  const [reviewConfirmed, setReviewConfirmed] = useState(false);
  const [assetNotice, setAssetNotice] = useState("");

  const [trackerForm, setTrackerForm] = useState(blankTrackerForm);
  const [trackerError, setTrackerError] = useState("");
  const [timerWorkflow, setTimerWorkflow] = useState("");
  const [timerMode, setTimerMode] = useState<TimerMode>("drafting");
  const [timerError, setTimerError] = useState("");
  const [timerTick, setTimerTick] = useState(() => Date.now());

  const [whiteLabel, setWhiteLabel] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const [guidedFocus, setGuidedFocus] = useState<{
    targetId: string;
    highlightId: string;
    nonce: number;
  } | null>(null);

  const activeProfile = collection.profiles.find((profile) => profile.id === collection.activeId) ?? collection.profiles[0];
  const workspace = activeProfile.workspace;

  function setWorkspace(action: React.SetStateAction<EntrepreneurWorkspace>) {
    setCollection((current) => {
      const active = current.profiles.find((profile) => profile.id === current.activeId) ?? current.profiles[0];
      const next =
        typeof action === "function"
          ? (action as (value: EntrepreneurWorkspace) => EntrepreneurWorkspace)(active.workspace)
          : action;
      return {
        ...current,
        profiles: current.profiles.map((profile) =>
          profile.id === active.id ? { ...profile, workspace: next } : profile
        ),
      };
    });
  }

  useEffect(() => {
    if (!workspace.timer) return;
    setTimerTick(Date.now());
    const id = window.setInterval(() => setTimerTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [workspace.timer]);

  useEffect(() => {
    if (!guidedFocus) return;
    const { targetId, highlightId } = guidedFocus;
    const focusTimer = window.setTimeout(() => {
      const element = document.getElementById(targetId);
      if (!element) return;
      const scrollTarget = document.getElementById(highlightId) ?? element;
      const top = scrollTarget.getBoundingClientRect().top + window.scrollY - 96;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      element.focus({ preventScroll: true });
    }, 80);
    return () => window.clearTimeout(focusTimer);
  }, [guidedFocus]);

  const briefStats = brandBriefCompleteness(workspace.brief);
  const intakeStats = brandIntakeProgress(workspace.intake);
  const planStats = planProgress(workspace.completedDays);
  const totals = trackerTotals(workspace.tracker);
  const nextDay = nextPlanDay(workspace.completedDays);
  const highlight = guidedFocus?.highlightId ?? null;
  const checklistDone = CHECKLISTS.reduce(
    (sum, list) => sum + checklistProgress(list, workspace.checks).done,
    0
  );
  const checklistTotal = CHECKLISTS.reduce((sum, list) => sum + list.items.length, 0);

  const allPrompts = useMemo(
    () => [...PROMPT_LIBRARY, ...workspace.customPrompts.map(customPromptToItem)],
    [workspace.customPrompts]
  );
  const allTemplates = useMemo(
    () => [...TEMPLATE_LIBRARY, ...workspace.customTemplates.map(customTemplateToItem)],
    [workspace.customTemplates]
  );

  const filteredPrompts = useMemo(() => {
    const query = promptSearch.trim().toLowerCase();
    const scopedPrompts =
      promptScope === "favorites"
        ? allPrompts.filter((item) => workspace.favoritePrompts.includes(item.id))
        : promptScope === "recent"
          ? workspace.recentPrompts.flatMap((id) => {
              const item = allPrompts.find((entry) => entry.id === id);
              return item ? [item] : [];
            })
          : allPrompts;
    return scopedPrompts.filter((item) => {
      if (promptCategory !== "all" && item.categoryId !== promptCategory) return false;
      if (!query) return true;
      return `${item.category} ${item.task}`.toLowerCase().includes(query);
    });
  }, [allPrompts, promptScope, promptCategory, promptSearch, workspace.favoritePrompts, workspace.recentPrompts]);

  const promptScopeTotal =
    promptScope === "favorites"
      ? workspace.favoritePrompts.length
      : promptScope === "recent"
        ? workspace.recentPrompts.length
        : allPrompts.length;

  const selectedPrompt = allPrompts.find((item) => item.id === selectedPromptId) ?? PROMPT_LIBRARY[0];
  const selectedPromptDraft = workspace.promptDrafts[selectedPrompt.id] ?? emptyPromptDraft();
  const selectedPromptIsFavorite = workspace.favoritePrompts.includes(selectedPrompt.id);
  const selectedPromptHasDraft = Boolean(workspace.promptDrafts[selectedPrompt.id]);
  const promptText = buildPrompt(selectedPrompt, workspace.brief, selectedPromptDraft);
  const aiReview = useMemo(
    () => (aiDraft ? reviewDraft(workspace.brief, aiDraft.text) : null),
    [aiDraft, workspace.brief]
  );
  const review = useMemo(() => reviewDraft(workspace.brief, reviewText), [workspace.brief, reviewText]);

  const filteredTemplates = useMemo(() => {
    const query = templateSearch.trim().toLowerCase();
    return allTemplates.filter((item) => {
      if (templateCategory !== "all" && item.categoryId !== templateCategory) return false;
      if (!query) return true;
      return `${item.category} ${item.name}`.toLowerCase().includes(query);
    });
  }, [allTemplates, templateCategory, templateSearch]);

  const selectedTemplate =
    allTemplates.find((item) => item.id === selectedTemplateId) ?? TEMPLATE_LIBRARY[0];
  const storedTemplateDraft = workspace.templateDrafts[selectedTemplate.id];
  const emptyDraft = emptyTemplateDraft();
  const effectiveTemplateDraft =
    storedTemplateDraft ?? fillTemplateDraftFromBrief(workspace.brief, emptyDraft);
  const autoFilledTemplateFields = storedTemplateDraft
    ? 0
    : countAutoFilledTemplateFields(workspace.brief, emptyDraft);
  const templateMarkdown = buildTemplateMarkdown(
    selectedTemplate,
    workspace.brief,
    effectiveTemplateDraft
  );

  const trackerCsv = trackerToCsv(workspace.tracker);
  const insights = useMemo(() => trackerInsights(workspace.tracker), [workspace.tracker]);
  const chosenPromptCount = useMemo(() => chosenWorkbookPrompts(workspace).length, [workspace]);
  const filledTemplateCount = useMemo(() => filledWorkbookTemplates(workspace).length, [workspace]);
  const intakeGroups = useMemo(() => {
    const groups: { name: string; items: BrandIntakeQuestion[] }[] = [];
    for (const item of BRAND_INTAKE_QUESTIONS) {
      const last = groups[groups.length - 1];
      if (last && last.name === item.group) last.items.push(item);
      else groups.push({ name: item.group, items: [item] });
    }
    return groups;
  }, []);

  const accountSyncing = accountState === "signed-in" && syncState === "saving";
  const accountSynced = accountState === "signed-in" && syncState === "saved";
  const accountSyncFailed = accountState === "signed-in" && syncState === "error";
  const accountUnavailable = accountState === "error";
  const saveLabel = !loaded
    ? "Loading saved workspace…"
    : localError && accountState !== "signed-in"
      ? "Could not save in this browser"
      : accountSyncing
        ? "Saving to your account…"
        : accountSynced
          ? "Saved to your account and this browser"
          : accountSyncFailed
            ? "Saved in this browser. Account sync failed."
            : localError
              ? "Saved to your account only"
              : "Saved in this browser";
  const saveDot = !loaded
    ? "bg-slate-300"
    : localError && !accountSynced && accountState !== "signed-in"
      ? "bg-rose-500"
      : accountSyncing || accountSyncFailed || accountUnavailable || accountState === "checking"
        ? "bg-amber-500"
        : "bg-emerald-500";

  function setBriefField(key: BrandBriefKey, value: string) {
    setWorkspace((current) => ({ ...current, brief: { ...current.brief, [key]: value } }));
  }

  function setIntakeAnswer(id: string, value: string) {
    setWorkspace((current) => {
      const intake = { ...current.intake };
      if (value.length > 0) intake[id] = value;
      else delete intake[id];
      return { ...current, intake };
    });
    setIntakeNotice("");
  }

  function applyIntakeToBrief() {
    const result = fillBriefFromIntake(workspace.brief, workspace.intake);
    if (result.filled === 0) {
      setIntakeNotice(
        intakeStats.answered === 0
          ? "Answer some questions first. Then use this button to fill your brand brief."
          : "No empty brand brief fields match your intake answers. Edit them in the Brand brief tab."
      );
      return;
    }
    setWorkspace((current) => ({ ...current, brief: result.brief }));
    setIntakeNotice(
      `Filled ${result.filled} empty brand brief ${result.filled === 1 ? "field" : "fields"}. Open the Brand brief tab to check and edit them.`
    );
  }

  function recordRecentPrompt(promptId: string) {
    setWorkspace((current) => ({
      ...current,
      recentPrompts: addRecentPrompt(current.recentPrompts, promptId),
    }));
  }

  function selectPrompt(promptId: string) {
    setSelectedPromptId(promptId);
    recordRecentPrompt(promptId);
    setAiDraft(null);
    setAiError("");
    setAiApproved(false);
  }

  function togglePromptFavoriteFor(promptId: string) {
    setWorkspace((current) => ({
      ...current,
      favoritePrompts: togglePromptFavorite(current.favoritePrompts, promptId),
    }));
  }

  function setPromptField(key: keyof PromptDraft, value: string) {
    setWorkspace((current) => {
      const promptId = selectedPrompt.id;
      const existing = current.promptDrafts[promptId] ?? emptyPromptDraft();
      const nextDraft = { ...existing, [key]: value };
      const promptDrafts = { ...current.promptDrafts };
      if (promptDraftIsEmpty(nextDraft)) delete promptDrafts[promptId];
      else promptDrafts[promptId] = nextDraft;
      return {
        ...current,
        promptDrafts,
        recentPrompts: addRecentPrompt(current.recentPrompts, promptId),
      };
    });
  }

  function clearPromptDraft() {
    setWorkspace((current) => {
      const promptDrafts = { ...current.promptDrafts };
      delete promptDrafts[selectedPrompt.id];
      return { ...current, promptDrafts };
    });
  }

  function addCustomPrompt() {
    const task = customPromptName.trim().slice(0, 120);
    const instructions = customPromptBody.trim().slice(0, 4000);
    if (!task || !instructions) {
      setCustomPromptError("Add a name and prompt instructions.");
      return;
    }
    const id = `custom-prompt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    setWorkspace((current) => ({
      ...current,
      customPrompts: [...current.customPrompts, { id, task, instructions }],
      recentPrompts: addRecentPrompt(current.recentPrompts, id),
    }));
    setSelectedPromptId(id);
    setPromptScope("all");
    setPromptCategory("all");
    setPromptSearch("");
    setShowCustomPrompt(false);
    setCustomPromptName("");
    setCustomPromptBody("");
    setCustomPromptError("");
    setAiDraft(null);
    setAiError("");
  }

  function deleteCustomPrompt(promptId: string) {
    setWorkspace((current) => {
      const promptDrafts = { ...current.promptDrafts };
      delete promptDrafts[promptId];
      return {
        ...current,
        customPrompts: current.customPrompts.filter((item) => item.id !== promptId),
        promptDrafts,
        favoritePrompts: current.favoritePrompts.filter((id) => id !== promptId),
        recentPrompts: current.recentPrompts.filter((id) => id !== promptId),
      };
    });
    if (selectedPromptId === promptId) setSelectedPromptId(PROMPT_LIBRARY[0]?.id ?? "");
    if (promptCategory === "custom") setPromptCategory("all");
    setAiDraft(null);
    setAiError("");
  }

  function choosePromptCategory(value: string) {
    setPromptCategory(value);
    setPromptScope("all");
    const first = allPrompts.find((item) => value === "all" || item.categoryId === value);
    if (first) setSelectedPromptId(first.id);
  }

  function choosePromptScope(value: string) {
    setPromptScope(value === "favorites" || value === "recent" ? value : "all");
    setPromptCategory("all");
    setPromptSearch("");
  }

  function setTemplateField(key: keyof TemplateDraft, value: string) {
    setWorkspace((current) => {
      const templateId = selectedTemplate.id;
      const existing =
        current.templateDrafts[templateId] ??
        fillTemplateDraftFromBrief(current.brief, emptyTemplateDraft());
      const nextDraft = { ...existing, [key]: value };
      const templateDrafts = { ...current.templateDrafts };
      if (templateDraftIsEmpty(nextDraft)) delete templateDrafts[templateId];
      else templateDrafts[templateId] = nextDraft;
      return { ...current, templateDrafts };
    });
  }

  function clearTemplateDraft() {
    setWorkspace((current) => {
      const next = { ...current.templateDrafts };
      delete next[selectedTemplate.id];
      return { ...current, templateDrafts: next };
    });
  }

  function addCustomTemplate() {
    const name = customTemplateName.trim().slice(0, 120);
    const instructions = customTemplateBody.trim().slice(0, 6000);
    if (!name || !instructions) {
      setCustomTemplateError("Add a name and template instructions.");
      return;
    }
    const id = `custom-template-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    setWorkspace((current) => ({
      ...current,
      customTemplates: [...current.customTemplates, { id, name, instructions }],
    }));
    setSelectedTemplateId(id);
    setTemplateCategory("all");
    setTemplateSearch("");
    setShowCustomTemplate(false);
    setCustomTemplateName("");
    setCustomTemplateBody("");
    setCustomTemplateError("");
  }

  function deleteCustomTemplate(templateId: string) {
    setWorkspace((current) => {
      const templateDrafts = { ...current.templateDrafts };
      delete templateDrafts[templateId];
      return {
        ...current,
        customTemplates: current.customTemplates.filter((item) => item.id !== templateId),
        templateDrafts,
      };
    });
    if (selectedTemplateId === templateId) setSelectedTemplateId(TEMPLATE_LIBRARY[0]?.id ?? "");
    if (templateCategory === "custom") setTemplateCategory("all");
  }

  function openGuidedAction(action: StepAction) {
    const nonce = Date.now();
    if (action.kind === "intake") {
      const targetId = `intake-${action.targetId}`;
      setTab("intake");
      setGuidedFocus({ targetId, highlightId: targetId, nonce });
      return;
    }
    if (action.kind === "brief") {
      const targetId = `brief-${action.targetId}`;
      setTab("brief");
      setGuidedFocus({ targetId, highlightId: targetId, nonce });
      return;
    }
    if (action.kind === "prompt") {
      const item = allPrompts.find((entry) => entry.id === action.targetId);
      if (item) {
        selectPrompt(item.id);
        setPromptScope("all");
        setPromptCategory(item.categoryId);
        setPromptSearch("");
      }
      setTab("prompts");
      setGuidedFocus({ targetId: "prompt-detail", highlightId: "prompt-detail", nonce });
      return;
    }
    if (action.kind === "template") {
      const item = allTemplates.find((entry) => entry.id === action.targetId);
      if (item) {
        setTemplateCategory(item.categoryId);
        setTemplateSearch("");
        setSelectedTemplateId(item.id);
      }
      setTab("templates");
      setGuidedFocus({ targetId: "template-detail", highlightId: "template-detail", nonce });
      return;
    }
    if (action.kind === "checklist") {
      const targetId = `checklist-${action.targetId}`;
      setTab("checklists");
      setGuidedFocus({ targetId, highlightId: targetId, nonce });
      return;
    }
    const useTable = action.targetId === "table" && workspace.tracker.length > 0;
    const targetId = useTable
      ? "tracker-table"
      : action.targetId === "review"
        ? "tracker-review"
        : "tracker-workflow";
    setTab("tracker");
    setGuidedFocus({
      targetId,
      highlightId: targetId === "tracker-table" ? "tracker-table" : "tracker-form",
      nonce,
    });
  }

  function chooseTemplateCategory(value: string) {
    setTemplateCategory(value);
    const first = allTemplates.find((item) => value === "all" || item.categoryId === value);
    if (first) setSelectedTemplateId(first.id);
  }

  function downloadTemplate() {
    saveBlob(
      new Blob([templateMarkdown], { type: "text/markdown;charset=utf-8" }),
      `${selectedTemplate.id}.md`
    );
  }

  function toggleDay(day: number) {
    setWorkspace((current) => ({
      ...current,
      completedDays: togglePlanDay(current.completedDays, day),
    }));
  }

  function resetPlan() {
    if (workspace.completedDays.length === 0) return;
    if (window.confirm("Clear all ticks from the 30-day plan?")) {
      setWorkspace((current) => ({ ...current, completedDays: [] }));
    }
  }

  function toggleCheck(key: string) {
    setWorkspace((current) => {
      const next = { ...current.checks };
      if (next[key]) delete next[key];
      else next[key] = true;
      return { ...current, checks: next };
    });
  }

  function submitTracker(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = addTrackerEntry(workspace.tracker, {
      date: trackerForm.date,
      workflow: trackerForm.workflow,
      baseline: trackerForm.baseline,
      drafting: trackerForm.drafting,
      review: trackerForm.review,
      quality: trackerForm.quality,
      notes: trackerForm.notes,
    });
    if (result.error || !result.entry) {
      setTrackerError(result.error ?? "Could not add that row.");
      return;
    }
    setWorkspace((current) => ({ ...current, tracker: result.entries }));
    setTrackerError("");
    setTrackerForm((current) => ({
      date: current.date,
      workflow: "",
      baseline: "",
      drafting: "",
      review: "",
      quality: current.quality,
      notes: "",
    }));
  }

  function removeTrackerEntry(id: string) {
    setWorkspace((current) => ({
      ...current,
      tracker: current.tracker.filter((entry) => entry.id !== id),
    }));
  }

  function downloadCsv() {
    saveBlob(
      new Blob([trackerCsv], { type: "text/csv;charset=utf-8" }),
      "workflow-time-tracker.csv"
    );
  }

  function resetViewsForWorkspaceChange() {
    setGuidedFocus(null);
    setTrackerError("");
    setTrackerForm(blankTrackerForm());
    setTimerWorkflow("");
    setTimerError("");
    setTimerTick(Date.now());
    setPromptCategory("all");
    setPromptScope("all");
    setPromptSearch("");
    setSelectedPromptId(PROMPT_LIBRARY[0]?.id ?? "");
    setShowCustomPrompt(false);
    setCustomPromptName("");
    setCustomPromptBody("");
    setCustomPromptError("");
    setTemplateCategory("all");
    setTemplateSearch("");
    setSelectedTemplateId(TEMPLATE_LIBRARY[0]?.id ?? "");
    setShowCustomTemplate(false);
    setCustomTemplateName("");
    setCustomTemplateBody("");
    setCustomTemplateError("");
    setAiDraft(null);
    setAiError("");
    setAiApproved(false);
    setAiBusy(false);
    setReviewTitle("");
    setReviewText("");
    setReviewSource("");
    setReviewConfirmed(false);
    setAssetNotice("");
    setPdfNotice(null);
    setPdfBusy(false);
    setConfirmClearAll(false);
    setWorkspacePanel(null);
    setNewWorkspaceName("");
    setRenameWorkspaceName("");
    setWorkspaceError("");
  }

  function switchWorkspace(workspaceId: string) {
    if (workspaceId === collection.activeId) return;
    if (!collection.profiles.some((profile) => profile.id === workspaceId)) return;
    setCollection((current) => ({ ...current, activeId: workspaceId }));
    resetViewsForWorkspaceChange();
    setBackupNotice(null);
  }

  function createWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = newWorkspaceName.trim().slice(0, 80);
    if (!name) {
      setWorkspaceError("Add a name for this workspace.");
      return;
    }
    if (collection.profiles.length >= MAX_WORKSPACES) {
      setWorkspaceError(`You can keep up to ${MAX_WORKSPACES} workspaces.`);
      return;
    }
    const id = `workspace-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    setCollection((current) => ({
      ...current,
      activeId: id,
      profiles: [...current.profiles, { id, name, workspace: emptyWorkspace() }],
    }));
    resetViewsForWorkspaceChange();
    setBackupNotice(null);
    setTab("overview");
  }

  function openWorkspacePanel(panel: "new" | "rename" | "delete" | null) {
    setWorkspacePanel(panel);
    if (panel === "rename") setRenameWorkspaceName(profileLabel(activeProfile));
    setWorkspaceError("");
    setBackupNotice(null);
    setConfirmClearAll(false);
  }

  function renameWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = renameWorkspaceProfile(collection, activeProfile.id, renameWorkspaceName);
    if (!result.ok) {
      setWorkspaceError(result.error);
      return;
    }
    setCollection(result.collection);
    setWorkspacePanel(null);
    setRenameWorkspaceName("");
    setWorkspaceError("");
    setBackupNotice({ kind: "success", text: `Workspace renamed to ${profileLabel(result.profile)}.` });
  }

  function deleteActiveWorkspace() {
    const result = deleteWorkspaceProfile(collection, activeProfile.id);
    if (!result.ok) {
      setWorkspacePanel(null);
      setWorkspaceError(result.error);
      return;
    }
    setCollection(result.collection);
    const nextActive =
      result.collection.profiles.find((profile) => profile.id === result.collection.activeId) ??
      result.collection.profiles[0];
    if (result.activeChanged) {
      resetViewsForWorkspaceChange();
      setTab("overview");
    } else {
      setWorkspacePanel(null);
      setWorkspaceError("");
    }
    setBackupNotice({
      kind: "success",
      text: `Workspace “${profileLabel(result.profile)}” deleted.${
        result.activeChanged && nextActive ? ` Now editing “${profileLabel(nextActive)}”.` : ""
      }`,
    });
  }

  function addApprovedAsset(asset: ApprovedAsset) {
    setWorkspace((current) => ({ ...current, assets: [asset, ...current.assets] }));
  }

  function makeApprovedAsset(rawTitle: string, rawText: string, rawSource: string): ApprovedAsset {
    const title = rawTitle.trim().slice(0, 120);
    const text = rawText.trim().slice(0, 20000);
    const source = rawSource.trim().slice(0, 160);
    return {
      id: `asset-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      text,
      source,
      approvedAt: new Date().toISOString(),
      review: reviewDraft(workspace.brief, text),
    };
  }

  function saveReviewedAsset() {
    const title = reviewTitle.trim().slice(0, 120);
    const text = reviewText.trim().slice(0, 20000);
    if (!title || !text) return;
    addApprovedAsset(makeApprovedAsset(title, text, reviewSource));
    setReviewTitle("");
    setReviewText("");
    setReviewSource("");
    setReviewConfirmed(false);
    setAssetNotice(`Approved asset saved: ${title}.`);
  }

  function deleteAsset(assetId: string) {
    setWorkspace((current) => ({
      ...current,
      assets: current.assets.filter((asset) => asset.id !== assetId),
    }));
  }

  async function draftWithAi() {
    if (aiBusy) return;
    setAiBusy(true);
    setAiError("");
    setAiApproved(false);
    try {
      const response = await fetch("/api/entrepreneur-os/draft", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt: promptText }),
      });
      const body = (await response.json().catch(() => null)) as
        | { text?: string; label?: string; error?: string }
        | null;
      if (!response.ok || !body?.text) {
        setAiDraft(null);
        setAiError(body?.error ?? "The AI call failed. Try again.");
        return;
      }
      setAiDraft({ promptId: selectedPrompt.id, text: body.text, label: body.label ?? "AI" });
      setAiApproved(false);
    } catch {
      setAiDraft(null);
      setAiError("Could not reach the server. Check your connection and try again.");
    } finally {
      setAiBusy(false);
    }
  }

  function updateAiDraftText(text: string) {
    setAiDraft((current) => (current ? { ...current, text } : current));
    setAiApproved(false);
  }

  function openAiDraftInReview() {
    if (!aiDraft) return;
    setReviewTitle(`${selectedPrompt.task} — ${aiDraft.label} draft`.slice(0, 120));
    setReviewText(aiDraft.text);
    setReviewSource(`AI draft: ${selectedPrompt.task}`.slice(0, 160));
    setReviewConfirmed(false);
    setAssetNotice("");
    setTab("review");
    setGuidedFocus(null);
  }

  function saveAiAsset() {
    if (!aiDraft || aiDraft.promptId !== selectedPrompt.id || !aiDraft.text.trim()) return;
    const asset = makeApprovedAsset(
      `${selectedPrompt.task} — ${aiDraft.label} draft`,
      aiDraft.text,
      `AI draft: ${selectedPrompt.task}`
    );
    addApprovedAsset(asset);
    setAiDraft(null);
    setAiApproved(false);
    setAiError("");
    setTab("review");
    setGuidedFocus(null);
    setAssetNotice(`Approved asset saved from AI draft: ${asset.title}.`);
  }

  function startTimer() {
    const workflow = timerWorkflow.trim().slice(0, 120);
    if (!workflow) {
      setTimerError("Add a workflow name to start the timer.");
      return;
    }
    setTimerError("");
    setTimerTick(Date.now());
    setWorkspace((current) => ({
      ...current,
      timer: { workflow, mode: timerMode, startedAt: Date.now() },
    }));
  }

  function stopTimer() {
    if (!workspace.timer) return;
    const result = addTrackerEntry(workspace.tracker, timerToTrackerInput(workspace.timer, Date.now()));
    if (result.error || !result.entry) {
      setTimerError(result.error ?? "Could not add the timer row.");
      return;
    }
    setWorkspace((current) => ({ ...current, tracker: result.entries, timer: null }));
    setTimerError("");
    setTimerWorkflow("");
    setTimerTick(Date.now());
  }

  function cancelTimer() {
    setWorkspace((current) => ({ ...current, timer: null }));
    setTimerError("");
    setTimerTick(Date.now());
  }

  async function exportWorkbook() {
    if (pdfBusy) return;
    setPdfBusy(true);
    setPdfNotice(null);
    try {
      await downloadWorkbookPdf(workspace, { whiteLabel });
      setPdfNotice({
        kind: "success",
        text: whiteLabel
          ? `White-label workbook PDF downloaded for ${workspace.brief.businessName.trim() || "this business"}.`
          : "Workbook PDF downloaded.",
      });
    } catch (cause) {
      setPdfNotice({
        kind: "error",
        text: cause instanceof Error ? `Could not make the PDF. ${cause.message}` : "Could not make the PDF. Try again.",
      });
    } finally {
      setPdfBusy(false);
    }
  }

  function downloadWorkspaceBackup() {
    const filename = `entrepreneur-os-backup-${localTodayIso()}.json`;
    saveBlob(
      new Blob([buildCollectionBackup(collection)], { type: "application/json;charset=utf-8" }),
      filename
    );
    setConfirmClearAll(false);
    setBackupNotice({ kind: "success", text: `Backup file downloaded: ${filename}. It has all ${collection.profiles.length} business workspace${collection.profiles.length === 1 ? "" : "s"}. Keep it somewhere safe.` });
  }

  async function restoreWorkspaceBackup(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    setConfirmClearAll(false);
    setBackupNotice(null);
    let raw = "";
    try {
      raw = await file.text();
    } catch {
      setBackupNotice({ kind: "error", text: "Could not read that file. Try again." });
      return;
    }
    const result = parseWorkspaceBackup(raw);
    if (!result.ok) {
      setBackupNotice({ kind: "error", text: result.error });
      return;
    }
    setCollection(result.collection);
    resetViewsForWorkspaceChange();
    setBackupNotice({
      kind: "success",
      text: `Backup restored from ${file.name}. Your ${result.collection.profiles.length === 1 ? "workspace was" : `${result.collection.profiles.length} workspaces were`} replaced.`,
    });
    setTab("overview");
  }

  function confirmClearAllData() {
    setCollection(emptyCollection());
    resetViewsForWorkspaceChange();
    setWhiteLabel(false);
    setBackupNotice({
      kind: "success",
      text:
        accountState === "signed-in"
          ? "All workspace data cleared from this browser and your account."
          : "All workspace data cleared from this browser.",
    });
    setTab("overview");
  }

  return (
    <div className="space-y-4">
      <section aria-label="Workspace backup and status" className="rounded-2xl border border-slate-200 bg-white p-3.5 sm:p-4">
        <div className="space-y-3">
          <div className="min-w-0">
            <p role="status" aria-live="polite" className="flex items-center gap-2 text-[13px] font-medium text-slate-800">
              <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${saveDot}`} />
              {saveLabel}
            </p>
            <p className="mt-0.5 text-[11px] leading-5 text-slate-500">
              {!loaded
                ? "Loading your saved work…"
                : localError
                  ? accountState === "signed-in"
                    ? "Browser storage is full or blocked. Your work saves to your account."
                    : "Browser storage is full or blocked. Download a backup before you close this page."
                  : accountState === "guest"
                    ? `${savedTime ? `Last saved at ${savedTime}. ` : ""}Sign in to sync this workspace across devices, or download a backup for an extra copy.`
                    : accountState === "checking"
                      ? `${savedTime ? `Last saved at ${savedTime}. ` : ""}Checking your account for a synced copy…`
                      : accountState === "error"
                        ? `${syncError ?? "Account sync is not available right now."} Your work still saves in this browser.`
                        : accountSyncFailed
                          ? `${syncError ?? "Account sync failed."} Your work still saves in this browser.`
                          : `${savedTime ? `Last saved at ${savedTime}. ` : ""}Saved to your account and this browser. Download a backup for an extra copy.`}
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <div className="w-full min-w-0 sm:w-64">
              <Select
                label="Business workspace"
                value={activeProfile.id}
                onChange={(event) => switchWorkspace(event.target.value)}
                options={collection.profiles.map((profile) => ({
                  value: profile.id,
                  label: profileLabel(profile),
                }))}
              />
            </div>
            <button
              type="button"
              className="btn-secondary !px-4 !py-2 text-[13px]"
              onClick={() => openWorkspacePanel(workspacePanel === "new" ? null : "new")}
            >
              {workspacePanel === "new" ? <Square className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {workspacePanel === "new" ? "Close new workspace" : "New workspace"}
            </button>
            <button
              type="button"
              className="btn-secondary !px-4 !py-2 text-[13px]"
              onClick={() => openWorkspacePanel(workspacePanel === "rename" ? null : "rename")}
            >
              <Pencil className="h-4 w-4" /> Rename workspace
            </button>
            <button
              type="button"
              onClick={() => openWorkspacePanel(workspacePanel === "delete" ? null : "delete")}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-rose-200 bg-white px-4 py-2 text-[13px] font-semibold text-rose-700 shadow-xs transition hover:bg-rose-50 focus-visible:ring-4 focus-visible:ring-rose-100 focus-visible:outline-none"
            >
              <Trash2 className="h-4 w-4" /> Delete workspace
            </button>
            {accountState === "guest" && (
              <Link href="/login?next=%2Ftools%2Fentrepreneur-os" className="btn-secondary !px-4 !py-2 text-[13px]">
                Sign in to sync
              </Link>
            )}
            {(accountSyncFailed || accountUnavailable) && (
              <button type="button" className="btn-secondary !px-4 !py-2 text-[13px]" onClick={retrySync}>
                <RotateCcw className="h-4 w-4" /> Retry sync
              </button>
            )}
          </div>

          {workspacePanel === "new" && (
            <form
              onSubmit={createWorkspace}
              className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
            >
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <Input
                  label="New workspace name"
                  value={newWorkspaceName}
                  onChange={(event) => {
                    setNewWorkspaceName(event.target.value);
                    setWorkspaceError("");
                  }}
                  placeholder="For example: River Bakery or Client B"
                  maxLength={80}
                />
                <div className="flex flex-wrap gap-2">
                  <button type="submit" className="btn-primary">
                    <Plus className="h-4 w-4" /> Create workspace
                  </button>
                  <button
                    type="button"
                    className="btn-secondary !px-4 !py-2 text-[13px]"
                    onClick={() => {
                      setWorkspacePanel(null);
                      setNewWorkspaceName("");
                      setWorkspaceError("");
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
              <Hint>
                Each business workspace keeps its own brief, prompts, templates, drafts, favorites, custom items, plan,
                tracker, timer, checklists and approved assets.
              </Hint>
            </form>
          )}

          {workspacePanel === "rename" && (
            <form
              onSubmit={renameWorkspace}
              className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
            >
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <Input
                  label="Workspace name"
                  value={renameWorkspaceName}
                  onChange={(event) => {
                    setRenameWorkspaceName(event.target.value);
                    setWorkspaceError("");
                  }}
                  placeholder="For example: River Bakery or Client B"
                  maxLength={80}
                />
                <div className="flex flex-wrap gap-2">
                  <button type="submit" className="btn-primary">
                    <Pencil className="h-4 w-4" /> Save name
                  </button>
                  <button
                    type="button"
                    className="btn-secondary !px-4 !py-2 text-[13px]"
                    onClick={() => {
                      setWorkspacePanel(null);
                      setRenameWorkspaceName("");
                      setWorkspaceError("");
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
              <Hint>
                Only the workspace name changes. Its brief, drafts, plan, tracker, checklists and approved assets stay the
                same.
              </Hint>
            </form>
          )}

          {workspacePanel === "delete" && (
            <div
              role="group"
              aria-label="Confirm delete workspace"
              className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[13px] leading-5 text-amber-900 sm:flex-row sm:items-center sm:justify-between"
            >
              {collection.profiles.length <= 1 ? (
                <>
                  <p className="min-w-0 flex-1">
                    Keep at least one workspace. Create another workspace first, then delete this one.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="btn-secondary !px-4 !py-2 text-[13px]"
                      onClick={() => setWorkspacePanel(null)}
                    >
                      Close
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="min-w-0 flex-1">
                    Delete “{profileLabel(activeProfile)}”? This removes its brief, prompt and template drafts, favorite
                    and recent prompts, custom prompts and templates, approved assets, 30-day ticks, tracker rows, timer
                    and checklists. You cannot undo this.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={deleteActiveWorkspace}
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-rose-600 px-4 py-2 text-[13px] font-semibold text-white shadow-xs transition hover:bg-rose-700 focus-visible:ring-4 focus-visible:ring-rose-200 focus-visible:outline-none"
                    >
                      <Trash2 className="h-4 w-4" /> Yes, delete workspace
                    </button>
                    <button
                      type="button"
                      className="btn-secondary !px-4 !py-2 text-[13px]"
                      onClick={() => setWorkspacePanel(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
          {workspaceError && <ErrorNote message={workspaceError} />}

          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-secondary !px-4 !py-2 text-[13px]" onClick={downloadWorkspaceBackup}>
              <Download className="h-4 w-4" /> Download backup
            </button>
            <button
              type="button"
              className="btn-secondary !px-4 !py-2 text-[13px]"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" /> Restore backup
            </button>
            <input
              ref={fileInputRef}
              id="workspace-backup-file"
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={restoreWorkspaceBackup}
              aria-label="Choose an Entrepreneur OS backup file"
            />
            <button
              type="button"
              onClick={() => {
                setBackupNotice(null);
                setConfirmClearAll(true);
                setWorkspacePanel(null);
                setWorkspaceError("");
              }}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-rose-200 bg-white px-4 py-2 text-[13px] font-semibold text-rose-700 shadow-xs transition hover:bg-rose-50 focus-visible:ring-4 focus-visible:ring-rose-100 focus-visible:outline-none"
            >
              <Trash2 className="h-4 w-4" /> Clear all data
            </button>
          </div>
        </div>

        {confirmClearAll && (
          <div
            role="group"
            aria-label="Confirm clear all data"
            className="mt-3 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[13px] leading-5 text-amber-900 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="min-w-0 flex-1">
              Clear all saved data? This deletes all business workspaces, including briefs, prompt and template drafts,
              favorite and recent prompts, custom prompts and templates, brand intake answers, approved assets,
              30-day ticks, tracker rows and checklists. You cannot undo this.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={confirmClearAllData}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-rose-600 px-4 py-2 text-[13px] font-semibold text-white shadow-xs transition hover:bg-rose-700 focus-visible:ring-4 focus-visible:ring-rose-200 focus-visible:outline-none"
              >
                <Trash2 className="h-4 w-4" /> Yes, clear all data
              </button>
              <button type="button" className="btn-secondary !px-4 !py-2 text-[13px]" onClick={() => setConfirmClearAll(false)}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {backupNotice && (
          <div className="mt-3">
            {backupNotice.kind === "error" ? (
              <ErrorNote message={backupNotice.text} />
            ) : (
              <SuccessNote text={backupNotice.text} />
            )}
          </div>
        )}
      </section>

      <nav aria-label="Entrepreneur OS sections" className="flex flex-wrap gap-1 rounded-2xl border border-slate-200 bg-white p-1.5">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-current={tab === item.id ? "page" : undefined}
            onClick={() => {
              setTab(item.id);
              setGuidedFocus(null);
            }}
            className={`rounded-xl px-3 py-2 text-[13px] font-medium transition ${
              tab === item.id
                ? "bg-slate-900 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {tab === "overview" && (
        <ToolPanel>
          <div className="space-y-5">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                <LayoutDashboard className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">Your business operating system</h2>
                <p className="mt-1 text-sm leading-6 text-slate-500">
                  Write your brand once, then use it to fill prompts and templates, follow a 30-day plan, log your
                  saved time and check work before it reaches customers.
                </p>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Brand brief" value={`${briefStats.filled} / ${briefStats.total} fields`} />
              <Stat label="30-day plan" value={`${planStats.done} / ${planStats.total} done`} />
              <Stat label="Net time saved" value={formatMinutesLabel(totals.saved)} />
              <Stat label="Workflows logged" value={totals.count} />
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{"Do today's step"}</p>
                  {nextDay ? (
                    <>
                      <p className="mt-1 text-sm font-medium text-slate-900">
                        Day {String(nextDay.day).padStart(2, "0")} — {nextDay.title}
                      </p>
                      <p className="mt-1 max-w-2xl text-[12px] leading-5 text-slate-500">{nextDay.guidance}</p>
                    </>
                  ) : (
                    <p className="mt-1 text-sm font-medium text-slate-900">All 30 days are ticked. Write your next 30-day plan and keep improving.</p>
                  )}
                </div>
                {nextDay && (
                  <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                    Day {nextDay.day} of 30
                  </span>
                )}
              </div>
              {nextDay ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {nextDay.actions.map((action, index) => (
                    <button
                      key={`${action.kind}-${action.targetId}`}
                      type="button"
                      onClick={() => openGuidedAction(action)}
                      className={index === 0 ? "btn-primary" : "btn-secondary"}
                    >
                      <ArrowRight className="h-4 w-4" /> {action.label}
                    </button>
                  ))}
                  <button type="button" onClick={() => toggleDay(nextDay.day)} className="btn-secondary">
                    <Check className="h-4 w-4" /> Tick day as done
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab("plan")}
                    className="text-[12px] font-medium text-slate-500 underline-offset-2 transition hover:text-slate-800 hover:underline"
                  >
                    Open 30-day plan
                  </button>
                </div>
              ) : (
                <div className="mt-3">
                  <button type="button" onClick={() => setTab("plan")} className="btn-secondary">
                    <CalendarDays className="h-4 w-4" /> Review 30-day plan
                  </button>
                </div>
              )}
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900">The four-part workflow</h3>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { title: "1. Define", body: "Fill your brand brief and collect the facts you can verify." },
                  { title: "2. Draft", body: "Pick a prompt or template. Copy it into your own AI tool or edit it by hand." },
                  { title: "3. Review", body: "Check facts, tone, privacy and claims with the Approval checklist." },
                  { title: "4. Deploy and learn", body: "Publish approved work, log the time and keep what works." },
                ].map((step) => (
                  <div key={step.title} className="rounded-xl border border-slate-200 bg-white p-3.5">
                    <p className="text-[13px] font-semibold text-slate-900">{step.title}</p>
                    <p className="mt-1 text-[12px] leading-5 text-slate-500">{step.body}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900">What is inside</h3>
              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  { id: "brief" as TabId, label: "Brand brief", detail: `${briefStats.filled} of ${briefStats.total} fields filled`, icon: FileText },
                  { id: "intake" as TabId, label: "Brand intake", detail: `${intakeStats.answered} of ${intakeStats.total} questions answered`, icon: Pencil },
                  { id: "prompts" as TabId, label: "AI prompt library", detail: `${allPrompts.length} prompts in ${PROMPT_CATEGORIES.length} groups plus your custom prompts`, icon: Sparkles },
                  { id: "review" as TabId, label: "Draft review and approved assets", detail: `${workspace.assets.length} approved ${workspace.assets.length === 1 ? "asset" : "assets"} saved`, icon: ShieldCheck },
                  { id: "templates" as TabId, label: "Business templates", detail: `${allTemplates.length} fill-in documents`, icon: Wand2 },
                  { id: "plan" as TabId, label: "30-day plan", detail: `${planStats.done} of ${planStats.total} steps done`, icon: CalendarDays },
                  { id: "tracker" as TabId, label: "Workflow time tracker", detail: `${totals.count} ${totals.count === 1 ? "row" : "rows"}, ${formatMinutesLabel(totals.saved)} net saved`, icon: Timer },
                  { id: "checklists" as TabId, label: "Approval and launch checklists", detail: `${checklistDone} of ${checklistTotal} checks ticked`, icon: ClipboardCheck },
                  { id: "workbook" as TabId, label: "Workbook PDF", detail: "Export your brief, intake answers, chosen prompts, templates, plan, tracker and approved assets", icon: FileDown },
                ].map((entry) => {
                  const Icon = entry.icon;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => setTab(entry.id)}
                      className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-slate-300 hover:bg-slate-50"
                    >
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                      <span>
                        <span className="block text-[13px] font-semibold text-slate-900">{entry.label}</span>
                        <span className="mt-0.5 block text-[12px] text-slate-500">{entry.detail}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <Link
              href="/tools/social-media-content-machine"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-brand-300 hover:bg-slate-50"
            >
              <span>
                <span className="block text-[13px] font-semibold text-slate-900">
                  Plan your social media
                </span>
                <span className="mt-0.5 block text-[12px] leading-5 text-slate-500">
                  Open the Social Media Content Machine for 365 editable posts, 155 hooks, visual prompts and a
                  28-day launch plan.
                </span>
              </span>
              <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-brand-600">
                Open the Social Media Content Machine <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </Link>

            <Hint>
              Saved in this browser, and to your account when you sign in. Draft with AI is optional and uses the AI
              provider key saved on your dashboard. Check every fact and claim before you publish.
            </Hint>
          </div>
        </ToolPanel>
      )}

      {tab === "brief" && (
        <ToolPanel>
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">Brand brief</h2>
                <p className="mt-1 text-sm leading-6 text-slate-500">
                  These details fill your prompts and templates. Leave a field blank to keep its placeholder.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setTab("intake");
                    setGuidedFocus(null);
                  }}
                >
                  <Pencil className="h-4 w-4" /> Brand intake ({intakeStats.answered}/{intakeStats.total})
                </button>
                <CopyButton value={brandBriefToText(workspace.brief)} label="Copy brand brief" />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[12px] text-slate-500">
                <span>{briefStats.filled} of {briefStats.total} fields filled</span>
                <span>{Math.round((briefStats.filled / briefStats.total) * 100)}%</span>
              </div>
              <ProgressBar value={briefStats.filled} total={briefStats.total} />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {BRAND_BRIEF_FIELDS.map((field) => {
                const common = {
                  id: `brief-${field.key}`,
                  label: field.label,
                  placeholder: field.placeholder,
                  hint: field.hint,
                  maxLength: field.max,
                  value: workspace.brief[field.key],
                };
                if (field.key === "problem" || field.key === "differentiator" || field.key === "disclaimer") {
                  return (
                    <TextArea
                      key={field.key}
                      {...common}
                      rows={2}
                      onChange={(event) => setBriefField(field.key, event.target.value)}
                    />
                  );
                }
                return (
                  <Input
                    key={field.key}
                    {...common}
                    onChange={(event) => setBriefField(field.key, event.target.value)}
                  />
                );
              })}
            </div>

            <Hint>
              Use real facts only. A clear brief gives you better drafts and fewer corrections. The copy button adds
              placeholder tokens for empty fields so you can see what is missing.
            </Hint>
          </div>
        </ToolPanel>
      )}

      {tab === "intake" && (
        <ToolPanel>
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">Brand intake</h2>
                <p className="mt-1 text-sm leading-6 text-slate-500">
                  Answer 20 questions about your business. Use them to fill your brand brief and to keep your story,
                  customer, offer and competition facts in one place.
                </p>
              </div>
              <CopyButton value={brandIntakeToText(workspace.intake)} label="Copy intake answers" />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[12px] text-slate-500">
                <span>{intakeStats.answered} of {intakeStats.total} questions answered</span>
                <span>{Math.round((intakeStats.answered / intakeStats.total) * 100)}%</span>
              </div>
              <ProgressBar value={intakeStats.answered} total={intakeStats.total} />
            </div>

            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <button
                type="button"
                className="btn-primary"
                onClick={applyIntakeToBrief}
                disabled={intakeStats.answered === 0}
              >
                <Sparkles className="h-4 w-4" /> Fill empty brand brief fields
              </button>
              <Hint>
                Fills Product or service (Q8), Ideal customer (Q10), Core customer problem (Q12) and What makes you
                different (Q19) when the brief field is empty. Your existing brief text stays.
              </Hint>
            </div>
            {intakeNotice && <SuccessNote text={intakeNotice} />}

            <div className="space-y-4">
              {intakeGroups.map((group) => (
                <section key={group.name} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
                  <h3 className="text-sm font-semibold text-slate-900">{group.name}</h3>
                  <div className="mt-3 space-y-3">
                    {group.items.map((item) => (
                      <TextArea
                        key={item.id}
                        id={`intake-${item.id}`}
                        label={`Q${item.number}. ${item.question}`}
                        hint={item.hint}
                        placeholder="Write your answer here."
                        rows={2}
                        maxLength={2000}
                        value={workspace.intake[item.id] ?? ""}
                        onChange={(event) => setIntakeAnswer(item.id, event.target.value)}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>

            <Hint>
              Write real facts only. Your answers save with this business workspace and appear in the workbook PDF.
              Use the fill button to move key answers into your brand brief.
            </Hint>
          </div>
        </ToolPanel>
      )}

      {tab === "prompts" && (
        <ToolPanel>
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">AI prompt library</h2>
                <p className="mt-1 text-sm leading-6 text-slate-500">
                  Pick one of {allPrompts.length} prompts. Your brand brief fills the business context. Each prompt
                  keeps its own goal, facts, channel and length. Star prompts you use often and find them in Favorites.
                </p>
              </div>
              <button
                type="button"
                className="btn-secondary !px-4 !py-2 text-[13px]"
                onClick={() => {
                  setShowCustomPrompt((current) => !current);
                  setCustomPromptError("");
                }}
              >
                {showCustomPrompt ? <Square className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {showCustomPrompt ? "Close custom prompt form" : "Add custom prompt"}
              </button>
            </div>

            {showCustomPrompt && (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  addCustomPrompt();
                }}
                className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
              >
                <Input
                  label="Custom prompt name"
                  value={customPromptName}
                  onChange={(event) => {
                    setCustomPromptName(event.target.value);
                    setCustomPromptError("");
                  }}
                  placeholder="For example: Local shop opening announcement"
                  maxLength={120}
                />
                <TextArea
                  label="Prompt instructions"
                  value={customPromptBody}
                  onChange={(event) => {
                    setCustomPromptBody(event.target.value);
                    setCustomPromptError("");
                  }}
                  placeholder="Describe what the AI should write. Your brand context, goal, facts, channel, length and guardrails are added automatically."
                  rows={4}
                  maxLength={4000}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button type="submit" className="btn-primary">
                    <Plus className="h-4 w-4" /> Save custom prompt
                  </button>
                  <button
                    type="button"
                    className="btn-secondary !px-4 !py-2 text-[13px]"
                    onClick={() => {
                      setShowCustomPrompt(false);
                      setCustomPromptName("");
                      setCustomPromptBody("");
                      setCustomPromptError("");
                    }}
                  >
                    Cancel
                  </button>
                </div>
                <ErrorNote message={customPromptError} />
              </form>
            )}

            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <Select
                label="Prompt group"
                value={promptCategory}
                onChange={(event) => choosePromptCategory(event.target.value)}
                options={[
                  { value: "all", label: `All groups (${allPrompts.length})` },
                  ...PROMPT_CATEGORIES.map((category) => ({
                    value: category.id,
                    label: `${category.name} (${category.tasks.length})`,
                  })),
                  ...(workspace.customPrompts.length > 0
                    ? [{ value: "custom", label: `Custom (${workspace.customPrompts.length})` }]
                    : []),
                ]}
              />
              <Input
                label="Search prompts"
                value={promptSearch}
                onChange={(event) => setPromptSearch(event.target.value)}
                placeholder="For example: email, pricing, FAQ"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Segmented
                label="Prompt view"
                value={promptScope}
                onChange={choosePromptScope}
                options={[
                  { value: "all", label: `All (${allPrompts.length})` },
                  { value: "favorites", label: `Favorites (${workspace.favoritePrompts.length})` },
                  { value: "recent", label: `Recent (${workspace.recentPrompts.length})` },
                ]}
              />
              <p className="text-[12px] text-slate-500">
                Showing {filteredPrompts.length} of {promptScopeTotal} prompts
              </p>
            </div>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
              <div className="max-h-64 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/60 p-1.5 lg:max-h-[30rem]">
                {filteredPrompts.length === 0 && (
                  <p className="p-3 text-[13px] text-slate-500">
                    {promptScope === "favorites" && workspace.favoritePrompts.length === 0
                      ? "No favorite prompts yet. Tap the star on a prompt to add it here."
                      : promptScope === "recent" && workspace.recentPrompts.length === 0
                        ? "No recent prompts yet. Open a prompt and it will appear here."
                        : "No prompts match this search or group in this view. Clear the search or pick another group."}
                  </p>
                )}
                {filteredPrompts.map((item) => {
                  const active = item.id === selectedPrompt.id;
                  const isFavorite = workspace.favoritePrompts.includes(item.id);
                  const hasDraft = Boolean(workspace.promptDrafts[item.id]);
                  return (
                    <div
                      key={item.id}
                      className={`flex items-start gap-1 rounded-lg pr-1 transition ${
                        active ? "bg-white shadow-xs ring-1 ring-slate-200" : "hover:bg-white/80"
                      }`}
                    >
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => selectPrompt(item.id)}
                        className="min-w-0 flex-1 rounded-lg px-3 py-2 text-left"
                      >
                        <span className="block text-[10px] font-semibold tracking-wide text-slate-400 uppercase">{item.category}</span>
                        <span className={`mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] font-medium capitalize ${active ? "text-slate-900" : "text-slate-700"}`}>
                          <span>{item.task}</span>
                          {hasDraft && (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                              Draft
                            </span>
                          )}
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label={isFavorite ? `Remove ${item.task} from favorites` : `Add ${item.task} to favorites`}
                        aria-pressed={isFavorite}
                        onClick={() => togglePromptFavoriteFor(item.id)}
                        className={`mt-1.5 shrink-0 rounded-lg p-1.5 transition ${
                          isFavorite
                            ? "text-amber-500 hover:bg-amber-50"
                            : "text-slate-300 hover:bg-slate-100 hover:text-slate-500"
                        }`}
                      >
                        <Star className={`h-4 w-4 ${isFavorite ? "fill-amber-400" : ""}`} />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div
                id="prompt-detail"
                tabIndex={-1}
                className={`space-y-3 rounded-xl border bg-white p-4 outline-none transition ${
                  highlight === "prompt-detail" ? "border-brand-400 ring-4 ring-brand-100" : "border-slate-200"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                        {selectedPrompt.category}
                      </span>
                      {selectedPromptHasDraft && (
                        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                          Draft saved
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 text-base font-semibold capitalize text-slate-900">{selectedPrompt.task}</h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => togglePromptFavoriteFor(selectedPrompt.id)}
                      aria-pressed={selectedPromptIsFavorite}
                      className="btn-secondary !px-3.5 !py-2 text-[13px]"
                    >
                      <Star className={`h-4 w-4 ${selectedPromptIsFavorite ? "fill-amber-400 text-amber-500" : "text-slate-400"}`} />
                      {selectedPromptIsFavorite ? "Remove favorite" : "Add to favorites"}
                    </button>
                    <button
                      type="button"
                      className="btn-secondary !px-3.5 !py-2 text-[13px]"
                      onClick={draftWithAi}
                      disabled={aiBusy}
                    >
                      {aiBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                      {aiBusy ? "Drafting…" : "Draft with AI"}
                    </button>
                    <CopyButton
                      value={promptText}
                      label="Copy prompt"
                      variant="primary"
                      onCopied={() => recordRecentPrompt(selectedPrompt.id)}
                    />
                    {selectedPrompt.custom && (
                      <button
                        type="button"
                        onClick={() => deleteCustomPrompt(selectedPrompt.id)}
                        aria-label={`Delete custom prompt ${selectedPrompt.task}`}
                        className="inline-flex items-center justify-center gap-2 rounded-full border border-rose-200 bg-white px-3.5 py-2 text-[13px] font-semibold text-rose-700 shadow-xs transition hover:bg-rose-50 focus-visible:ring-4 focus-visible:ring-rose-100 focus-visible:outline-none"
                      >
                        <Trash2 className="h-4 w-4" /> Delete custom prompt
                      </button>
                    )}
                  </div>
                </div>

                {aiError && (
                  <div className="space-y-2">
                    <ErrorNote message={aiError} />
                    {aiError.toLowerCase().includes("dashboard") && (
                      <Link
                        href="/dashboard"
                        className="inline-flex text-[12px] font-medium text-brand-700 underline-offset-2 hover:underline"
                      >
                        Open dashboard API keys
                      </Link>
                    )}
                  </div>
                )}

                {aiDraft && aiDraft.promptId === selectedPrompt.id && aiReview && (
                  <div className="space-y-3 rounded-xl border border-brand-200 bg-brand-50/40 p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[12px] font-semibold text-slate-800">AI draft from {aiDraft.label}</p>
                        <p className="text-[11px] leading-5 text-slate-500">
                          Edit the draft, then check and approve it before you use it.
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn-secondary !px-3.5 !py-2 text-[13px]"
                        onClick={openAiDraftInReview}
                      >
                        Open in Draft review
                      </button>
                    </div>
                    <TextArea
                      label="AI draft"
                      value={aiDraft.text}
                      onChange={(event) => updateAiDraftText(event.target.value)}
                      rows={8}
                      maxLength={20000}
                    />
                    <ReviewFindings review={aiReview} />
                    <CheckRow
                      checked={aiApproved}
                      onChange={() => setAiApproved((current) => !current)}
                      label="I checked these findings and approve this draft."
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={saveAiAsset}
                        disabled={!aiApproved || !aiDraft.text.trim()}
                      >
                        <ShieldCheck className="h-4 w-4" /> Save approved asset
                      </button>
                      <button
                        type="button"
                        className="btn-secondary !px-4 !py-2 text-[13px]"
                        onClick={() => {
                          setAiDraft(null);
                          setAiApproved(false);
                          setAiError("");
                        }}
                      >
                        Discard AI draft
                      </button>
                    </div>
                  </div>
                )}

                <TextArea
                  label="Prompt to copy"
                  value={promptText}
                  readOnly
                  rows={12}
                  mono
                />

                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Specific goal"
                    value={selectedPromptDraft.goal}
                    onChange={(event) => setPromptField("goal", event.target.value)}
                    placeholder="For example: get 10 more booking enquiries"
                    maxLength={300}
                  />
                  <Input
                    label="Channel"
                    value={selectedPromptDraft.channel}
                    onChange={(event) => setPromptField("channel", event.target.value)}
                    placeholder="For example: email, LinkedIn, in store"
                    maxLength={120}
                  />
                  <Input
                    label="Length"
                    value={selectedPromptDraft.length}
                    onChange={(event) => setPromptField("length", event.target.value)}
                    placeholder="For example: 150 words, 5 slides"
                    maxLength={80}
                  />
                  <div className="flex items-end">
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={clearPromptDraft}
                      disabled={promptDraftIsEmpty(selectedPromptDraft)}
                    >
                      <RotateCcw className="h-4 w-4" /> Clear prompt inputs
                    </button>
                  </div>
                  <div className="sm:col-span-2">
                    <TextArea
                      label="Verified inputs"
                      value={selectedPromptDraft.facts}
                      onChange={(event) => setPromptField("facts", event.target.value)}
                      placeholder="Paste approved facts, prices, policies or source notes. Do not add secrets or private customer data."
                      rows={3}
                      maxLength={4000}
                    />
                  </div>
                </div>

                <Hint>
                  Each prompt keeps its own goal, facts, channel and length. Draft with AI uses the AI provider key
                  saved on your dashboard and sends the prompt to that provider. Check the draft with Draft review before
                  you use it. Empty brief fields stay as bracketed placeholders.
                </Hint>
              </div>
            </div>
          </div>
        </ToolPanel>
      )}

      {tab === "review" && (
        <ToolPanel>
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-slate-900">Draft review and approved assets</h2>
              <p className="mt-1 text-sm leading-6 text-slate-500">
                Paste an AI draft, check it against your brand brief, then confirm you checked the findings and save it
                as approved. Approved assets stay in this business workspace.
              </p>
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Asset title"
                  value={reviewTitle}
                  onChange={(event) => {
                    setReviewTitle(event.target.value);
                    setAssetNotice("");
                  }}
                  placeholder="For example: Spring welcome email"
                  maxLength={120}
                />
                <Input
                  label="Source prompt or template (optional)"
                  value={reviewSource}
                  onChange={(event) => setReviewSource(event.target.value)}
                  placeholder="For example: Welcome email prompt"
                  maxLength={160}
                />
              </div>
              <TextArea
                label="AI draft to review"
                value={reviewText}
                onChange={(event) => {
                  setReviewText(event.target.value);
                  setReviewConfirmed(false);
                  setAssetNotice("");
                }}
                placeholder="Paste the AI draft here. Check every fact, price, promise and [VERIFY] mark before you approve it."
                rows={10}
                maxLength={20000}
              />
              <ReviewFindings review={review} />
              <CheckRow
                checked={reviewConfirmed}
                onChange={() => setReviewConfirmed((current) => !current)}
                label="I checked these findings and approve this draft."
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={saveReviewedAsset}
                  disabled={!reviewTitle.trim() || !reviewText.trim() || !reviewConfirmed}
                >
                  <ShieldCheck className="h-4 w-4" /> Save approved asset
                </button>
                <button
                  type="button"
                  className="btn-secondary !px-4 !py-2 text-[13px]"
                  onClick={() => {
                    setReviewTitle("");
                    setReviewText("");
                    setReviewSource("");
                    setReviewConfirmed(false);
                    setAssetNotice("");
                  }}
                  disabled={!reviewTitle && !reviewText && !reviewSource}
                >
                  Clear review form
                </button>
              </div>
              {assetNotice && <SuccessNote text={assetNotice} />}
            </div>

            <div>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Approved asset library</h3>
                  <p className="mt-0.5 text-[12px] leading-5 text-slate-500">
                    These drafts passed your review in this workspace. Copy one when it is ready to send or publish.
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                  {workspace.assets.length} saved
                </span>
              </div>
              {workspace.assets.length === 0 ? (
                <p className="mt-3 rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-[13px] text-slate-500">
                  No approved assets yet. Review a draft above, or use Draft with AI on any prompt and save the result
                  here.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {workspace.assets.map((asset) => (
                    <article key={asset.id} className="rounded-xl border border-slate-200 bg-white p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="text-sm font-semibold text-slate-900">{asset.title}</h4>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {asset.source || "No source noted"} · approved {asset.approvedAt.slice(0, 10)}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <CopyButton value={asset.text} label="Copy asset" />
                          <button
                            type="button"
                            className="btn-secondary !px-3.5 !py-2 text-[13px]"
                            onClick={() => {
                              setReviewTitle(asset.title);
                              setReviewText(asset.text);
                              setReviewSource(asset.source);
                              setReviewConfirmed(false);
                              setAssetNotice("");
                            }}
                          >
                            Review again
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete approved asset ${asset.title}`}
                            onClick={() => deleteAsset(asset.id)}
                            className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-[13px] leading-6 text-slate-700">{asset.text}</p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </ToolPanel>
      )}

      {tab === "templates" && (
        <ToolPanel>
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">Business templates</h2>
                <p className="mt-1 text-sm leading-6 text-slate-500">
                  Fill any of {allTemplates.length} editable documents. Audience, offer, verified facts and call to
                  action fill from your Brand brief. Copy or download as Markdown; each template keeps its own draft.
                </p>
              </div>
              <button
                type="button"
                className="btn-secondary !px-4 !py-2 text-[13px]"
                onClick={() => {
                  setShowCustomTemplate((current) => !current);
                  setCustomTemplateError("");
                }}
              >
                {showCustomTemplate ? <Square className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                {showCustomTemplate ? "Close custom template form" : "Add custom template"}
              </button>
            </div>

            {showCustomTemplate && (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  addCustomTemplate();
                }}
                className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
              >
                <Input
                  label="Custom template name"
                  value={customTemplateName}
                  onChange={(event) => {
                    setCustomTemplateName(event.target.value);
                    setCustomTemplateError("");
                  }}
                  placeholder="For example: Wholesale price sheet"
                  maxLength={120}
                />
                <TextArea
                  label="Template instructions"
                  value={customTemplateBody}
                  onChange={(event) => {
                    setCustomTemplateBody(event.target.value);
                    setCustomTemplateError("");
                  }}
                  placeholder="Describe the document. It gets the same sections, brand brief fields and fact-check guardrails as the built-in templates."
                  rows={5}
                  maxLength={6000}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button type="submit" className="btn-primary">
                    <Plus className="h-4 w-4" /> Save custom template
                  </button>
                  <button
                    type="button"
                    className="btn-secondary !px-4 !py-2 text-[13px]"
                    onClick={() => {
                      setShowCustomTemplate(false);
                      setCustomTemplateName("");
                      setCustomTemplateBody("");
                      setCustomTemplateError("");
                    }}
                  >
                    Cancel
                  </button>
                </div>
                <ErrorNote message={customTemplateError} />
              </form>
            )}

            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <Select
                label="Template group"
                value={templateCategory}
                onChange={(event) => chooseTemplateCategory(event.target.value)}
                options={[
                  { value: "all", label: `All groups (${allTemplates.length})` },
                  ...TEMPLATE_CATEGORIES.map((category) => ({
                    value: category.id,
                    label: `${category.name} (${category.names.length})`,
                  })),
                  ...(workspace.customTemplates.length > 0
                    ? [{ value: "custom", label: `Custom (${workspace.customTemplates.length})` }]
                    : []),
                ]}
              />
              <Input
                label="Search templates"
                value={templateSearch}
                onChange={(event) => setTemplateSearch(event.target.value)}
                placeholder="For example: email, plan, checklist"
              />
            </div>

            <p className="text-[12px] text-slate-500">
              Showing {filteredTemplates.length} of {allTemplates.length} templates
            </p>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)]">
              <div className="max-h-64 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/60 p-1.5 lg:max-h-[34rem]">
                {filteredTemplates.length === 0 && (
                  <p className="p-3 text-[13px] text-slate-500">No templates match that search. Clear the search or pick another group.</p>
                )}
                {filteredTemplates.map((item) => {
                  const active = item.id === selectedTemplate.id;
                  const hasDraft = Boolean(workspace.templateDrafts[item.id]);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedTemplateId(item.id)}
                      className={`block w-full rounded-lg px-3 py-2 text-left transition ${
                        active ? "bg-white shadow-xs ring-1 ring-slate-200" : "hover:bg-white/80"
                      }`}
                    >
                      <span className="block text-[10px] font-semibold tracking-wide text-slate-400 uppercase">{item.category}</span>
                      <span className={`mt-0.5 flex items-center justify-between gap-2 text-[13px] font-medium ${active ? "text-slate-900" : "text-slate-700"}`}>
                        <span>{item.name}</span>
                        {hasDraft && <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700">Draft</span>}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div
                id="template-detail"
                tabIndex={-1}
                className={`space-y-3 rounded-xl border bg-white p-4 outline-none transition ${
                  highlight === "template-detail" ? "border-brand-400 ring-4 ring-brand-100" : "border-slate-200"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                        {selectedTemplate.category}
                      </span>
                      {autoFilledTemplateFields > 0 && (
                        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                          {autoFilledTemplateFields} fields from brief
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-slate-900">{selectedTemplate.name}</h3>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <CopyButton value={templateMarkdown} label="Copy template" />
                    <button type="button" className="btn-secondary" onClick={downloadTemplate}>
                      <Download className="h-4 w-4" /> Download .md
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={clearTemplateDraft}
                      disabled={!storedTemplateDraft}
                    >
                      <RotateCcw className="h-4 w-4" /> Clear draft
                    </button>
                    {selectedTemplate.custom && (
                      <button
                        type="button"
                        onClick={() => deleteCustomTemplate(selectedTemplate.id)}
                        aria-label={`Delete custom template ${selectedTemplate.name}`}
                        className="inline-flex items-center justify-center gap-2 rounded-full border border-rose-200 bg-white px-4 py-2 text-[13px] font-semibold text-rose-700 shadow-xs transition hover:bg-rose-50 focus-visible:ring-4 focus-visible:ring-rose-100 focus-visible:outline-none"
                      >
                        <Trash2 className="h-4 w-4" /> Delete custom template
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {TEMPLATE_DRAFT_FIELDS.map((field) => {
                    const common = {
                      label: field.label,
                      value: effectiveTemplateDraft[field.key],
                      placeholder: field.placeholder,
                      onChange: (
                        event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
                      ) => setTemplateField(field.key, event.target.value),
                    };
                    if (field.rows) {
                      return <TextArea key={field.key} {...common} rows={field.rows} />;
                    }
                    return <Input key={field.key} {...common} />;
                  })}
                </div>

                <TextArea label="Template document" value={templateMarkdown} readOnly rows={14} mono />
                <Hint>
                  Audience, offer, verified facts and call to action fill from your Brand brief when empty. Your edits
                  override those values, and Clear draft resets them to the brief. Other empty fields stay as bracketed
                  placeholders.
                </Hint>
              </div>
            </div>
          </div>
        </ToolPanel>
      )}

      {tab === "plan" && (
        <ToolPanel>
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">30-day implementation plan</h2>
                <p className="mt-1 text-sm leading-6 text-slate-500">
                  Tick one step each day. Use a link under a step to open the right brief field, prompt,
                  template, checklist or tracker. Save each result and record the time it took.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <CopyButton value={planToText(workspace.completedDays)} label="Copy plan" />
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={resetPlan}
                  disabled={workspace.completedDays.length === 0}
                >
                  <RotateCcw className="h-4 w-4" /> Reset ticks
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[12px] text-slate-500">
                <span>{planStats.done} of {planStats.total} days done</span>
                <span>{Math.round((planStats.done / planStats.total) * 100)}%</span>
              </div>
              <ProgressBar value={planStats.done} total={planStats.total} />
            </div>

            <div className="grid gap-2 md:grid-cols-2">
              {PLAN_30_DAYS.map((item) => {
                const checked = workspace.completedDays.includes(item.day);
                return (
                  <div
                    key={item.day}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 transition hover:border-slate-300"
                  >
                    <label className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-slate-700">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleDay(item.day)}
                        className="mt-1 h-4 w-4 shrink-0 accent-brand-600"
                      />
                      <span className="flex min-w-0 flex-1 items-start gap-2.5">
                        <span className="mt-0.5 w-12 shrink-0 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                          Day {String(item.day).padStart(2, "0")}
                        </span>
                        <span className={checked ? "text-slate-400 line-through" : "text-slate-700"}>{item.title}</span>
                      </span>
                    </label>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 pl-10">
                      {item.actions.map((action) => (
                        <button
                          key={`${action.kind}-${action.targetId}`}
                          type="button"
                          onClick={() => openGuidedAction(action)}
                          className="inline-flex items-center gap-1 rounded-md text-left text-[11px] font-medium text-brand-700 underline-offset-2 transition hover:text-brand-900 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
                        >
                          <ArrowRight className="h-3 w-3 shrink-0" /> {action.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <Hint>
              Days 1 to 7 set your baseline and first workflow. Days 8 to 20 build customer-facing assets. Days 21 to 30
              test, measure and choose what to keep.
            </Hint>
          </div>
        </ToolPanel>
      )}

      {tab === "tracker" && (
        <ToolPanel>
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-slate-900">Workflow time tracker</h2>
              <p className="mt-1 text-sm leading-6 text-slate-500">
                Compare the old baseline time with AI drafting plus your human review. Net minutes saved is baseline time
                minus total AI-assisted time.
              </p>
            </div>

            <div id="tracker-timer" className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Timer className="h-4 w-4 text-brand-600" /> Workflow timer
                  </h3>
                  <p className="mt-1 text-[12px] leading-5 text-slate-500">
                    Time a baseline, drafting or review session. Stop the timer to add a tracker row.
                  </p>
                </div>
                {workspace.timer && (
                  <span
                    role="timer"
                    className="rounded-full bg-slate-900 px-3 py-1 font-mono text-sm font-semibold text-white tabular-nums"
                  >
                    {formatTimerClock(timerElapsedSeconds(workspace.timer, timerTick))}
                  </span>
                )}
              </div>
              {workspace.timer ? (
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-[13px] text-slate-700">
                    <span className="font-semibold">{workspace.timer.workflow}</span> ·{" "}
                    {TIMER_MODE_LABELS[workspace.timer.mode]}
                  </p>
                  <button type="button" className="btn-primary" onClick={stopTimer}>
                    <Square className="h-4 w-4" /> Stop timer and add row
                  </button>
                  <button type="button" className="btn-secondary !px-4 !py-2 text-[13px]" onClick={cancelTimer}>
                    Cancel timer
                  </button>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
                  <Input
                    id="tracker-timer-workflow"
                    label="Workflow to time"
                    value={timerWorkflow}
                    onChange={(event) => {
                      setTimerWorkflow(event.target.value);
                      setTimerError("");
                    }}
                    placeholder="For example: weekly customer email"
                    maxLength={120}
                  />
                  <Select
                    label="What are you timing?"
                    value={timerMode}
                    onChange={(event) => setTimerMode(event.target.value as TimerMode)}
                    options={(["baseline", "drafting", "review"] as TimerMode[]).map((mode) => ({
                      value: mode,
                      label: TIMER_MODE_LABELS[mode],
                    }))}
                  />
                  <button type="button" className="btn-primary" onClick={startTimer}>
                    <Play className="h-4 w-4" /> Start timer
                  </button>
                </div>
              )}
              <ErrorNote message={timerError} />
              {workspace.timer && (
                <Hint>
                  When you stop, the elapsed time is added to that tracker column. Minutes round to the nearest 0.1
                  and quality starts at 3 / 5.
                </Hint>
              )}
            </div>

            <form
              id="tracker-form"
              onSubmit={submitTracker}
              className={`space-y-3 rounded-xl border bg-slate-50/60 p-4 transition ${
                highlight === "tracker-form" ? "border-brand-400 ring-4 ring-brand-100" : "border-slate-200"
              }`}
            >
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Input
                  label="Date"
                  type="date"
                  value={trackerForm.date}
                  onChange={(event) => setTrackerForm((current) => ({ ...current, date: event.target.value }))}
                />
                <div className="lg:col-span-2">
                  <Input
                    id="tracker-workflow"
                    label="Workflow"
                    value={trackerForm.workflow}
                    onChange={(event) => setTrackerForm((current) => ({ ...current, workflow: event.target.value }))}
                    placeholder="For example: weekly customer email"
                    maxLength={120}
                  />
                </div>
                <Select
                  label="Quality rating (1-5)"
                  value={trackerForm.quality}
                  onChange={(event) => setTrackerForm((current) => ({ ...current, quality: event.target.value }))}
                  options={[
                    { value: "1", label: "1 — Poor" },
                    { value: "2", label: "2 — Weak" },
                    { value: "3", label: "3 — Okay" },
                    { value: "4", label: "4 — Good" },
                    { value: "5", label: "5 — Excellent" },
                  ]}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <Input
                  id="tracker-baseline"
                  label="Baseline minutes"
                  type="number"
                  min={0}
                  max={10000}
                  step="any"
                  inputMode="decimal"
                  value={trackerForm.baseline}
                  onChange={(event) => setTrackerForm((current) => ({ ...current, baseline: event.target.value }))}
                  placeholder="0"
                />
                <Input
                  label="AI drafting minutes"
                  type="number"
                  min={0}
                  max={10000}
                  step="any"
                  inputMode="decimal"
                  value={trackerForm.drafting}
                  onChange={(event) => setTrackerForm((current) => ({ ...current, drafting: event.target.value }))}
                  placeholder="0"
                />
                <Input
                  id="tracker-review"
                  label="Human review minutes"
                  type="number"
                  min={0}
                  max={10000}
                  step="any"
                  inputMode="decimal"
                  value={trackerForm.review}
                  onChange={(event) => setTrackerForm((current) => ({ ...current, review: event.target.value }))}
                  placeholder="0"
                />
              </div>
              <Input
                label="Notes"
                value={trackerForm.notes}
                onChange={(event) => setTrackerForm((current) => ({ ...current, notes: event.target.value }))}
                placeholder="What changed? What needs fixing next time?"
                maxLength={300}
              />
              <div className="flex flex-wrap items-center gap-3">
                <button type="submit" className="btn-primary">
                  <Plus className="h-4 w-4" /> Add workflow row
                </button>
                <Hint>Enter minutes as numbers. Empty minute fields count as 0. Quality is your own rating.</Hint>
              </div>
              <ErrorNote message={trackerError} />
            </form>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
              <Stat label="Rows" value={totals.count} />
              <Stat label="Baseline time" value={formatMinutesLabel(totals.baseline)} />
              <Stat label="AI-assisted time" value={formatMinutesLabel(totals.assisted)} />
              <Stat label="Net time saved" value={formatMinutesLabel(totals.saved)} />
              <Stat label="Average quality" value={totals.averageQuality === null ? "—" : `${totals.averageQuality} / 5`} />
            </div>

            <div className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Workflow insights and keep / stop advice</h3>
                <p className="mt-0.5 text-[12px] leading-5 text-slate-500">
                  Rows grouped by workflow and ranked by net time saved, then quality. Use this to decide which
                  workflows are worth keeping.
                </p>
              </div>
              {insights.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 px-4 py-5 text-center text-[13px] text-slate-500">
                  Add tracker rows to see which workflows are worth keeping.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full min-w-[760px] text-left text-[12px]">
                    <thead className="bg-slate-50 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                      <tr>
                        <th className="px-3 py-2.5">Rank</th>
                        <th className="px-3 py-2.5">Workflow</th>
                        <th className="px-3 py-2.5 text-right">Runs</th>
                        <th className="px-3 py-2.5 text-right">Net saved</th>
                        <th className="px-3 py-2.5 text-right">Avg saved</th>
                        <th className="px-3 py-2.5 text-center">Quality</th>
                        <th className="px-3 py-2.5">Advice</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {insights.map((insight, index) => {
                        const badgeClass =
                          insight.advice === "Keep"
                            ? "bg-emerald-50 text-emerald-700"
                            : insight.advice === "Stop or change"
                              ? "bg-rose-50 text-rose-700"
                              : "bg-amber-50 text-amber-800";
                        return (
                          <tr key={insight.workflow} className="align-top">
                            <td className="px-3 py-2.5 tabular-nums">#{index + 1}</td>
                            <td className="px-3 py-2.5 font-medium text-slate-900">{insight.workflow}</td>
                            <td className="px-3 py-2.5 text-right tabular-nums">{insight.count}</td>
                            <td
                              className={`px-3 py-2.5 text-right font-medium tabular-nums ${
                                insight.saved < 0 ? "text-rose-600" : "text-emerald-700"
                              }`}
                            >
                              {insight.saved > 0 ? "+" : ""}
                              {insight.saved} min
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums">{insight.averageSaved} min</td>
                            <td className="px-3 py-2.5 text-center tabular-nums">{insight.averageQuality} / 5</td>
                            <td className="min-w-[220px] px-3 py-2.5">
                              <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${badgeClass}`}>
                                {insight.advice}
                              </span>
                              <p className="mt-1 text-[11px] leading-5 text-slate-500">{insight.reason}</p>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Logged workflows</h3>
              <div className="flex flex-wrap gap-2">
                <CopyButton value={workspace.tracker.length > 0 ? trackerCsv : ""} label="Copy CSV" />
                <button type="button" className="btn-secondary" onClick={downloadCsv} disabled={workspace.tracker.length === 0}>
                  <Download className="h-4 w-4" /> Download CSV
                </button>
              </div>
            </div>

            {workspace.tracker.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-[13px] text-slate-500">
                No workflows logged yet. Add your first row above. Day 2 of the plan helps you record a baseline.
              </p>
            ) : (
              <>
              <p className="text-[11px] text-slate-400 lg:hidden">Swipe the table sideways to see every column and the remove button.</p>
              <div
                id="tracker-table"
                tabIndex={-1}
                className={`overflow-x-auto rounded-xl border outline-none transition ${
                  highlight === "tracker-table" ? "border-brand-400 ring-4 ring-brand-100" : "border-slate-200"
                }`}
              >
                <table className="w-full min-w-[820px] text-left text-[12px]">
                  <thead className="bg-slate-50 text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    <tr>
                      <th className="px-3 py-2.5">Date</th>
                      <th className="px-3 py-2.5">Workflow</th>
                      <th className="px-3 py-2.5 text-right">Baseline</th>
                      <th className="px-3 py-2.5 text-right">Drafting</th>
                      <th className="px-3 py-2.5 text-right">Review</th>
                      <th className="px-3 py-2.5 text-right">AI-assisted</th>
                      <th className="px-3 py-2.5 text-right">Net saved</th>
                      <th className="px-3 py-2.5 text-center">Quality</th>
                      <th className="px-3 py-2.5">Notes</th>
                      <th className="px-3 py-2.5 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {workspace.tracker.map((entry: TrackerEntry) => {
                      const { assisted, saved } = trackerRowMath(entry);
                      return (
                        <tr key={entry.id} className="align-top">
                          <td className="whitespace-nowrap px-3 py-2.5">{entry.date}</td>
                          <td className="min-w-[140px] px-3 py-2.5 font-medium text-slate-900">{entry.workflow}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{entry.baseline}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{entry.drafting}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{entry.review}</td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{assisted}</td>
                          <td className={`px-3 py-2.5 text-right font-medium tabular-nums ${saved < 0 ? "text-rose-600" : "text-emerald-700"}`}>
                            {saved > 0 ? "+" : ""}{saved}
                          </td>
                          <td className="px-3 py-2.5 text-center">{entry.quality} / 5</td>
                          <td className="max-w-[220px] px-3 py-2.5 whitespace-normal text-slate-500">{entry.notes || "—"}</td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => removeTrackerEntry(entry.id)}
                              aria-label={`Remove ${entry.workflow}`}
                              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              </>
            )}

            <Hint>
              Minutes are shown as entered. The CSV uses the same columns as the workflow tracker: date, workflow,
              baseline minutes, AI drafting minutes, human review minutes, total AI-assisted minutes, net minutes saved,
              quality rating and notes. Keep rows honest, including when a workflow takes longer than before.
            </Hint>
          </div>
        </ToolPanel>
      )}

      {tab === "checklists" && (
        <ToolPanel>
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-slate-900">Approval and launch checklists</h2>
              <p className="mt-1 text-sm leading-6 text-slate-500">
                Tick each check before work goes to customers. Your ticks save in this browser with the rest of your
                workspace.
              </p>
            </div>

            <div className="space-y-4">
              {CHECKLISTS.map((list) => {
                const progress = checklistProgress(list, workspace.checks);
                return (
                  <section
                    key={list.id}
                    id={`checklist-${list.id}`}
                    tabIndex={-1}
                    className={`rounded-xl border bg-slate-50/50 p-4 outline-none transition ${
                      highlight === `checklist-${list.id}` ? "border-brand-400 ring-4 ring-brand-100" : "border-slate-200"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                          <ClipboardCheck className="h-4 w-4 text-brand-600" /> {list.title}
                        </h3>
                        <p className="mt-1 text-[12px] leading-5 text-slate-500">{list.intro}</p>
                      </div>
                      <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                        {progress.done} / {progress.total} done
                      </span>
                    </div>
                    <div className="mt-3">
                      <ProgressBar value={progress.done} total={progress.total} />
                    </div>
                    <div className="mt-3 space-y-1.5">
                      {list.items.map((item, index) => {
                        const key = checklistKey(list.id, index);
                        const checked = workspace.checks[key] === true;
                        return (
                          <CheckRow
                            key={key}
                            checked={checked}
                            onChange={() => toggleCheck(key)}
                            label={<span className={checked ? "text-slate-400 line-through" : "text-slate-700"}>{item}</span>}
                          />
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>

            <Hint>
              These checklists support your judgement; they do not replace legal, tax, medical or safety advice. Keep a
              person responsible for the final approval.
            </Hint>
          </div>
        </ToolPanel>
      )}

      {tab === "workbook" && (
        <ToolPanel>
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-slate-900">Export workbook as PDF</h2>
              <p className="mt-1 text-sm leading-6 text-slate-500">
                Combine the brand brief, brand intake answers, chosen prompts, filled templates, 30-day plan, tracker
                summary and insights, checklist checks and approved assets for this business workspace into one PDF.
              </p>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <Stat label="Business workspace" value={profileLabel(activeProfile)} />
              <Stat label="Brand intake" value={`${intakeStats.answered} / ${intakeStats.total} answered`} />
              <Stat label="Chosen prompts" value={`${chosenPromptCount} included`} />
              <Stat label="Filled templates" value={`${filledTemplateCount} included`} />
              <Stat label="30-day plan" value={`${planStats.done} / ${planStats.total} done`} />
              <Stat label="Tracker rows" value={`${totals.count} rows`} />
              <Stat label="Approved assets" value={`${workspace.assets.length} saved`} />
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
              <CheckRow
                checked={whiteLabel}
                onChange={() => setWhiteLabel((current) => !current)}
                label="White-label PDF: show only this business name and hide TryTools branding. You confirm your kit license allows white-label use."
              />
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" className="btn-primary" onClick={exportWorkbook} disabled={pdfBusy}>
                  {pdfBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
                  {pdfBusy ? "Building PDF…" : "Download workbook PDF"}
                </button>
                <Hint>
                  Includes {chosenPromptCount} chosen {chosenPromptCount === 1 ? "prompt" : "prompts"},{" "}
                  {filledTemplateCount} filled {filledTemplateCount === 1 ? "template" : "templates"}, approved checks and{" "}
                  {workspace.assets.length} approved {workspace.assets.length === 1 ? "asset" : "assets"}.
                </Hint>
              </div>
              {pdfNotice &&
                (pdfNotice.kind === "error" ? (
                  <ErrorNote message={pdfNotice.text} />
                ) : (
                  <SuccessNote text={pdfNotice.text} />
                ))}
            </div>

            <Hint>
              Chosen prompts are your favorites and any prompt with saved inputs. Filled templates are the drafts saved
              in this workspace. Only the current business workspace is exported.
            </Hint>
          </div>
        </ToolPanel>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <Hint>
          The Entrepreneur OS · {accountSynced || accountSyncing ? "saved to your account and this browser" : "saved in this browser"} ·{" "}
          {profileLabel(activeProfile)} · {briefStats.filled}/{briefStats.total} brief fields ·{" "}
          {planStats.done}/{planStats.total} plan days · {totals.count} tracker {totals.count === 1 ? "row" : "rows"} · {checklistDone}/{checklistTotal} checks
        </Hint>
        {!loaded && <Hint>Loading your saved workspace…</Hint>}
      </div>
    </div>
  );
}
