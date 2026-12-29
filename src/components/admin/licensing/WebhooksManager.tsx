"use client";

import { useState } from "react";
import { Plus, RefreshCw, Trash2 } from "lucide-react";
import CopyKeyButton from "@/components/licensing/CopyKeyButton";
import type { LicenseWebhookView } from "@/lib/licensing/types";

type ApiData = Record<string, any>;

const TINY_BUTTON =
  "inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
const TINY_DANGER =
  "inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50";

async function readApi(response: Response): Promise<ApiData> {
  const data = await response.json().catch(() => ({}));
  return data && typeof data === "object" ? (data as ApiData) : {};
}

function formatDateTime(value: string | null): string {
  if (!value) return "Never";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Never";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function EventPicker({
  events,
  selected,
  onChange,
  disabled,
}: {
  events: string[];
  selected: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
}) {
  function toggle(event: string) {
    onChange(
      selected.includes(event) ? selected.filter((item) => item !== event) : [...selected, event]
    );
  }
  return (
    <div>
      <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
        Events {selected.length === 0 ? "(all events)" : ""}
      </p>
      <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((event) => (
          <label
            key={event}
            className="flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[12px] text-slate-700"
          >
            <input
              type="checkbox"
              className="h-3.5 w-3.5 accent-slate-900"
              checked={selected.includes(event)}
              disabled={disabled}
              onChange={() => toggle(event)}
            />
            <code className="font-mono text-[11.5px]">{event}</code>
          </label>
        ))}
      </div>
      <p className="mt-1.5 text-[11.5px] text-slate-500">
        Leave all unchecked to send every event to this webhook.
      </p>
    </div>
  );
}

export default function WebhooksManager({
  initial,
  events,
}: {
  initial: LicenseWebhookView[];
  events: string[];
}) {
  const [webhooks, setWebhooks] = useState(initial);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const [url, setUrl] = useState("");
  const [selectedEvents, setSelectedEvents] = useState<string[]>([]);
  const [active, setActive] = useState(true);
  const [createBusy, setCreateBusy] = useState(false);

  const [editingId, setEditingId] = useState("");
  const [editUrl, setEditUrl] = useState("");
  const [editEvents, setEditEvents] = useState<string[]>([]);
  const [editActive, setEditActive] = useState(true);
  const [rowBusy, setRowBusy] = useState("");
  const [deleteId, setDeleteId] = useState("");

  async function createWebhook(formEvent: React.FormEvent) {
    formEvent.preventDefault();
    setNotice("");
    setError("");
    setCreateBusy(true);
    try {
      const response = await fetch("/api/admin/licensing/webhooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, events: selectedEvents, active }),
      });
      const data = await readApi(response);
      if (!response.ok) throw new Error(String(data.error || "Could not create the webhook."));
      const created = data.webhook as LicenseWebhookView;
      setWebhooks((current) => [created, ...current]);
      setUrl("");
      setSelectedEvents([]);
      setActive(true);
      setNotice("Webhook added. Copy its secret now and use it to check request signatures.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create the webhook.");
    } finally {
      setCreateBusy(false);
    }
  }

  function startEdit(hook: LicenseWebhookView) {
    setEditingId(hook.id);
    setEditUrl(hook.url);
    setEditEvents(hook.events);
    setEditActive(hook.active);
    setDeleteId("");
  }

  function mergeWebhook(id: string, patch: Partial<LicenseWebhookView>) {
    setWebhooks((current) =>
      current.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  }

  async function patchWebhook(hook: LicenseWebhookView, patch: Record<string, unknown>, message: string) {
    setNotice("");
    setError("");
    setRowBusy(hook.id);
    try {
      const response = await fetch(`/api/admin/licensing/webhooks/${hook.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await readApi(response);
      if (!response.ok) throw new Error(String(data.error || "Could not update the webhook."));
      mergeWebhook(hook.id, data.webhook as Partial<LicenseWebhookView>);
      setNotice(message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update the webhook.");
    } finally {
      setRowBusy("");
    }
  }

  function saveEdit(hook: LicenseWebhookView) {
    void patchWebhook(
      hook,
      { url: editUrl, events: editEvents, active: editActive },
      "Webhook saved."
    ).then(() => setEditingId(""));
  }

  async function deleteWebhook(hook: LicenseWebhookView) {
    setNotice("");
    setError("");
    setRowBusy(hook.id);
    try {
      const response = await fetch(`/api/admin/licensing/webhooks/${hook.id}`, {
        method: "DELETE",
      });
      const data = await readApi(response);
      if (!response.ok) throw new Error(String(data.error || "Could not delete the webhook."));
      setWebhooks((current) => current.filter((item) => item.id !== hook.id));
      setDeleteId("");
      if (editingId === hook.id) setEditingId("");
      setNotice("Webhook deleted.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete the webhook.");
    } finally {
      setRowBusy("");
    }
  }

  return (
    <div className="space-y-5">
      {notice && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-800">
          {notice}
        </p>
      )}
      {error && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-800">
          {error}
        </p>
      )}

      <section className="card p-5 sm:p-6">
        <h2 className="text-base font-semibold tracking-tight text-slate-900">Add a webhook</h2>
        <p className="mt-1 max-w-3xl text-[12.5px] leading-5 text-slate-500">
          Your endpoint receives a POST with JSON{" "}
          <code className="font-mono text-[11.5px]">{`{ event, sentAt, data }`}</code>. Check the{" "}
          <code className="font-mono text-[11.5px]">X-TryTools-Signature</code> header against the
          secret: it is <code className="font-mono text-[11.5px]">sha256=</code> plus the HMAC-SHA256
          of the raw request body.
        </p>
        <form onSubmit={createWebhook} className="mt-4 space-y-4" noValidate>
          <div className="flex flex-wrap items-end gap-3">
            <label className="block min-w-[260px] flex-1 text-[12px] font-medium text-slate-700">
              Endpoint URL
              <input
                type="url"
                className="field mt-1 w-full"
                value={url}
                maxLength={500}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://example.com/api/licensing/webhook"
                required
              />
            </label>
            <label className="flex items-center gap-2 pb-2 text-[12.5px] text-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4 accent-slate-900"
                checked={active}
                onChange={(event) => setActive(event.target.checked)}
              />
              Active
            </label>
          </div>
          <EventPicker events={events} selected={selectedEvents} onChange={setSelectedEvents} disabled={createBusy} />
          <button type="submit" className="btn-primary !px-4 !py-2 text-[13px]" disabled={createBusy}>
            <Plus className="h-4 w-4" /> {createBusy ? "Adding…" : "Add webhook"}
          </button>
        </form>
      </section>

      <section className="space-y-3">
        {webhooks.length === 0 ? (
          <div className="card p-6 text-center text-sm text-slate-500">
            No webhooks yet. Add one above to send license events to your server.
          </div>
        ) : (
          webhooks.map((hook) => {
            const isEditing = editingId === hook.id;
            const busy = rowBusy === hook.id;
            return (
              <article key={hook.id} className="card p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="font-mono text-[12.5px] font-semibold break-all text-slate-900">
                        {hook.url}
                      </code>
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                          hook.active
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                            : "bg-slate-100 text-slate-600 ring-slate-200"
                        }`}
                      >
                        {hook.active ? "Active" : "Paused"}
                      </span>
                    </div>
                    <p className="mt-1 text-[11.5px] text-slate-500">
                      Last attempt: {formatDateTime(hook.lastAttemptAt)}
                      {hook.lastAttemptAt ? ` · HTTP ${hook.lastStatus || "no response"}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className={TINY_BUTTON}
                      disabled={busy}
                      onClick={() =>
                        void patchWebhook(
                          hook,
                          { active: !hook.active },
                          hook.active ? "Webhook paused." : "Webhook resumed."
                        )
                      }
                    >
                      {hook.active ? "Pause" : "Resume"}
                    </button>
                    <button
                      type="button"
                      className={TINY_BUTTON}
                      disabled={busy}
                      onClick={() => (isEditing ? setEditingId("") : startEdit(hook))}
                    >
                      {isEditing ? "Close edit" : "Edit"}
                    </button>
                    <button
                      type="button"
                      className={TINY_BUTTON}
                      disabled={busy}
                      onClick={() =>
                        void patchWebhook(hook, { rotateSecret: true }, "Secret replaced. Update your endpoint.")
                      }
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Rotate secret
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Signing secret
                  </span>
                  <code className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11.5px] break-all text-slate-800">
                    {hook.secret || "—"}
                  </code>
                  {hook.secret && <CopyKeyButton value={hook.secret} label="Copy" />}
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                    Events
                  </span>
                  {hook.events.length === 0 ? (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                      All events
                    </span>
                  ) : (
                    hook.events.map((event) => (
                      <code
                        key={event}
                        className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10.5px] text-slate-700"
                      >
                        {event}
                      </code>
                    ))
                  )}
                </div>

                {isEditing && (
                  <div className="mt-4 space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                    <label className="block text-[12px] font-medium text-slate-700">
                      Endpoint URL
                      <input
                        type="url"
                        className="field mt-1 w-full"
                        value={editUrl}
                        maxLength={500}
                        onChange={(event) => setEditUrl(event.target.value)}
                      />
                    </label>
                    <EventPicker events={events} selected={editEvents} onChange={setEditEvents} disabled={busy} />
                    <label className="flex items-center gap-2 text-[12.5px] text-slate-700">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-slate-900"
                        checked={editActive}
                        onChange={(event) => setEditActive(event.target.checked)}
                      />
                      Active
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="btn-primary !px-4 !py-2 text-[13px]" disabled={busy} onClick={() => saveEdit(hook)}>
                        {busy ? "Saving…" : "Save webhook"}
                      </button>
                      <button type="button" className={TINY_BUTTON} disabled={busy} onClick={() => setEditingId("")}>
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {deleteId === hook.id ? (
                    <>
                      <span className="text-[11.5px] text-slate-500">Delete this webhook?</span>
                      <button type="button" className={TINY_DANGER} disabled={busy} onClick={() => void deleteWebhook(hook)}>
                        {busy ? "Deleting…" : "Yes, delete"}
                      </button>
                      <button type="button" className={TINY_BUTTON} disabled={busy} onClick={() => setDeleteId("")}>
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button type="button" className={TINY_DANGER} onClick={() => setDeleteId(hook.id)}>
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
