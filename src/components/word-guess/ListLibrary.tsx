"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Archive,
  ArchiveRestore,
  Copy,
  Download,
  Edit3,
  Loader2,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import { BUILTIN_LISTS } from "@/lib/word-guess/sample-lists";
import { downloadTextFile, lengthLabel, listLengths, slugifyFile } from "@/lib/word-guess/parse";
import {
  newListId,
  readLists,
  removeList,
  StorageUnavailableError,
  writeList,
} from "@/lib/word-guess/storage";
import type { WordList } from "@/lib/word-guess/types";

type Tab = "mine" | "builtin" | "archived";

function wordLabel(count: number): string {
  return `${count} ${count === 1 ? "word" : "words"}`;
}

export default function ListLibrary() {
  const router = useRouter();
  const [lists, setLists] = useState<WordList[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("mine");
  const [busyId, setBusyId] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      setLists(await readLists());
    } catch (caught) {
      setError(
        caught instanceof StorageUnavailableError
          ? caught.message
          : "Saved lists could not be read from this browser."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const mine = lists.filter((list) => !list.archived);
  const archived = lists.filter((list) => list.archived);

  function open(list: WordList) {
    router.push(
      list.builtin
        ? `/word-guess/play/custom?sample=${list.id}`
        : `/word-guess/play/custom?list=${list.id}`
    );
  }

  function exportList(list: WordList) {
    downloadTextFile(`${slugifyFile(list.title)}.txt`, `${list.words.join("\n")}\n`);
  }

  async function duplicate(list: WordList) {
    setBusyId(list.id);
    setError("");
    try {
      const copy: WordList = {
        id: newListId(),
        title: `${list.title} (copy)`,
        description: list.description,
        words: [...list.words],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      await writeList(copy);
      await load();
      setTab("mine");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The list could not be copied.");
    } finally {
      setBusyId("");
    }
  }

  async function setArchived(list: WordList, archived: boolean) {
    setBusyId(list.id);
    setError("");
    try {
      await writeList({ ...list, archived, updatedAt: Date.now() });
      await load();
      if (!archived) setTab("mine");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The list could not be updated.");
    } finally {
      setBusyId("");
    }
  }

  async function remove(list: WordList) {
    if (!window.confirm(`Delete “${list.title}”? This cannot be undone.`)) return;
    setBusyId(list.id);
    setError("");
    try {
      await removeList(list.id);
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The list could not be deleted.");
    } finally {
      setBusyId("");
    }
  }

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: "mine", label: "My lists", count: mine.length },
    { id: "builtin", label: "Built-in lists", count: BUILTIN_LISTS.length },
    { id: "archived", label: "Archived", count: archived.length },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10.5px] font-semibold tracking-[0.18em] text-brand-600 uppercase">
            Word list library
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">My word lists</h1>
          <p className="mt-2 max-w-xl text-[13px] leading-6 text-slate-600">
            Your lists are stored in this browser only. No account is needed, and nothing is
            uploaded. Export a copy before you clear browser data.
          </p>
        </div>
        <Link href="/word-guess/lists/new" className="btn-primary">
          <Plus className="h-4 w-4" aria-hidden="true" /> Create or import
        </Link>
      </div>

      <div className="mt-6 flex flex-wrap gap-1 border-b border-slate-200 pb-2" role="tablist" aria-label="Word list types">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition ${
              tab === item.id
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            {item.label} <span className="opacity-70">({item.count})</span>
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] text-rose-800">
          {error}
        </p>
      )}

      {loading ? (
        <p className="mt-8 inline-flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Reading saved lists…
        </p>
      ) : tab === "builtin" ? (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {BUILTIN_LISTS.map((list) => (
            <article key={list.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">{list.title}</h2>
                  <p className="mt-1 text-[12px] leading-5 text-slate-500">{list.description}</p>
                </div>
                <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                  Built in
                </span>
              </div>
              <p className="mt-3 text-[11.5px] text-slate-500">
                {wordLabel(list.words.length)} · {lengthLabel(listLengths(list.words))}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => open(list)} className="btn-primary !px-3 !py-1.5 text-[12px]">
                  <Play className="h-3.5 w-3.5" aria-hidden="true" /> Play
                </button>
                <button type="button" onClick={() => duplicate(list)} disabled={busyId === list.id} className="btn-secondary !px-3 !py-1.5 text-[12px]">
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Copy to my lists
                </button>
                <button type="button" onClick={() => exportList(list)} className="btn-secondary !px-3 !py-1.5 text-[12px]">
                  <Download className="h-3.5 w-3.5" aria-hidden="true" /> Export
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (tab === "mine" ? mine : archived).length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-800">
            {tab === "mine" ? "No saved lists yet." : "No archived lists."}
          </p>
          <p className="mx-auto mt-1.5 max-w-sm text-[12.5px] leading-5 text-slate-500">
            {tab === "mine"
              ? "Paste words or import a .txt or .csv file. You check every word before it is saved."
              : "Lists you archive stay on this device and can come back at any time."}
          </p>
          {tab === "mine" && (
            <Link href="/word-guess/lists/new" className="btn-primary mt-4">
              Create your first list
            </Link>
          )}
        </div>
      ) : (
        <div className="mt-5 grid gap-3">
          {(tab === "mine" ? mine : archived).map((list) => (
            <article key={list.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold text-slate-900">{list.title}</h2>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 ring-1 ring-emerald-200 ring-inset">
                      Private
                    </span>
                  </div>
                  {list.description && (
                    <p className="mt-1 text-[12px] leading-5 text-slate-500">{list.description}</p>
                  )}
                  <p className="mt-2 text-[11.5px] text-slate-500">
                    {wordLabel(list.words.length)} · {lengthLabel(listLengths(list.words))} · Created{" "}
                    {new Date(list.createdAt).toLocaleDateString()} · Updated{" "}
                    {new Date(list.updatedAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => open(list)} className="btn-primary !px-3 !py-1.5 text-[12px]">
                    <Play className="h-3.5 w-3.5" aria-hidden="true" /> Play
                  </button>
                  {!list.archived && (
                    <Link href={`/word-guess/lists/new?id=${list.id}`} className="btn-secondary !px-3 !py-1.5 text-[12px]">
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                    </Link>
                  )}
                  <button type="button" onClick={() => duplicate(list)} disabled={busyId === list.id} className="btn-secondary !px-3 !py-1.5 text-[12px]">
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Duplicate
                  </button>
                  <button type="button" onClick={() => exportList(list)} className="btn-secondary !px-3 !py-1.5 text-[12px]">
                    <Download className="h-3.5 w-3.5" aria-hidden="true" /> Export
                  </button>
                  <button
                    type="button"
                    onClick={() => setArchived(list, !list.archived)}
                    disabled={busyId === list.id}
                    className="btn-secondary !px-3 !py-1.5 text-[12px]"
                  >
                    {list.archived ? (
                      <>
                        <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" /> Restore
                      </>
                    ) : (
                      <>
                        <Archive className="h-3.5 w-3.5" aria-hidden="true" /> Archive
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(list)}
                    disabled={busyId === list.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-3 py-1.5 text-[12px] font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <p className="mt-8 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-[11.5px] leading-5 text-slate-500">
        Browser data can be cleared by you, by the browser, or by anyone who uses this browser
        profile. Export any list you want to keep. Custom words are never sent to a server or an AI
        service.
      </p>
    </div>
  );
}
