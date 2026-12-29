"use client";

import { useState } from "react";
import type { LicenseEmailLogView, LicenseEmailTemplateView } from "@/lib/licensing/types";

type ApiData = Record<string, any>;

const VARIABLES = [
  "appName",
  "productId",
  "customerName",
  "customerEmail",
  "licenseKey",
  "plan",
  "expiresAt",
  "manageUrl",
];

async function readApi(response: Response): Promise<ApiData> {
  const data = await response.json().catch(() => ({}));
  return data && typeof data === "object" ? (data as ApiData) : {};
}

function renderSample(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => vars[key] ?? "");
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function TemplateCard({
  template,
  sampleVars,
  onSaved,
}: {
  template: LicenseEmailTemplateView;
  sampleVars: Record<string, string>;
  onSaved: (template: LicenseEmailTemplateView, message: string) => void;
}) {
  const [subject, setSubject] = useState(template.subject);
  const [body, setBody] = useState(template.body);
  const [enabled, setEnabled] = useState(template.enabled);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/licensing/emails", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: template.key, subject, body, enabled }),
      });
      const data = await readApi(response);
      if (!response.ok) throw new Error(String(data.error || "Could not save the template."));
      onSaved(data.template as LicenseEmailTemplateView, `Saved “${template.name}”.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the template.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-900">{template.name}</h2>
          <p className="mt-0.5 font-mono text-[11.5px] text-slate-500">{template.key}</p>
        </div>
        <label className="flex items-center gap-2 text-[12.5px] font-medium text-slate-700">
          <input
            type="checkbox"
            className="h-4 w-4 accent-slate-900"
            checked={enabled}
            disabled={busy}
            onChange={(event) => setEnabled(event.target.checked)}
          />
          Enabled
        </label>
      </div>

      <div className="mt-4 space-y-3">
        <label className="block text-[12px] font-medium text-slate-700">
          Subject
          <input
            type="text"
            className="field mt-1 w-full"
            value={subject}
            maxLength={200}
            onChange={(event) => setSubject(event.target.value)}
          />
        </label>
        <label className="block text-[12px] font-medium text-slate-700">
          Body (plain text)
          <textarea
            className="field mt-1 min-h-[180px] w-full font-mono text-[12px] leading-5"
            value={body}
            maxLength={5000}
            rows={8}
            onChange={(event) => setBody(event.target.value)}
          />
        </label>
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
          <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Variables
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {VARIABLES.map((name) => (
              <code
                key={name}
                className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-700 ring-1 ring-slate-200 ring-inset"
              >
                {`{{${name}}}`}
              </code>
            ))}
          </div>
        </div>
        {error && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[12.5px] text-rose-700">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn-primary !px-4 !py-2 text-[13px]" disabled={busy} onClick={() => void save()}>
            {busy ? "Saving…" : "Save template"}
          </button>
          {!template.enabled && (
            <span className="text-[11.5px] text-amber-700">
              This template is off. License emails of this type are not sent.
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-slate-200 p-3.5">
        <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
          Preview with sample data
        </p>
        <p className="mt-2 text-[12.5px] font-semibold text-slate-800">
          {renderSample(subject, sampleVars)}
        </p>
        <pre className="mt-1.5 font-sans text-[12px] leading-5 whitespace-pre-wrap text-slate-600">
          {renderSample(body, sampleVars)}
        </pre>
      </div>
    </article>
  );
}

export default function EmailsManager({
  initialTemplates,
  initialLogs,
  sampleVars,
}: {
  initialTemplates: LicenseEmailTemplateView[];
  initialLogs: LicenseEmailLogView[];
  sampleVars: Record<string, string>;
}) {
  const [templates, setTemplates] = useState(initialTemplates);
  const [logs] = useState(initialLogs);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  function handleSaved(updated: LicenseEmailTemplateView, message: string) {
    setTemplates((current) =>
      current.map((item) => (item.key === updated.key ? { ...item, ...updated } : item))
    );
    setNotice(message);
    setError("");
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

      {templates.map((template) => (
        <TemplateCard
          key={template.key}
          template={template}
          sampleVars={sampleVars}
          onSaved={handleSaved}
        />
      ))}

      <section className="card p-5 sm:p-6">
        <h2 className="text-base font-semibold tracking-tight text-slate-900">Recent email log</h2>
        <p className="mt-1 text-[12.5px] leading-5 text-slate-500">
          Every license email attempt is logged here. Queued means the email was stored but not sent
          because email delivery is not configured.
        </p>
        {logs.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            No emails have been sent yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[12px]">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] tracking-wide text-slate-500 uppercase">
                  <th className="py-2 pr-3 font-semibold">Time</th>
                  <th className="py-2 pr-3 font-semibold">Template</th>
                  <th className="py-2 pr-3 font-semibold">To</th>
                  <th className="py-2 pr-3 font-semibold">Subject</th>
                  <th className="py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} className="border-b border-slate-100 align-top last:border-0">
                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-700">
                      {log.templateKey}
                    </td>
                    <td className="py-2.5 pr-3 break-all text-slate-700">{log.to}</td>
                    <td className="py-2.5 pr-3 text-slate-700">
                      {log.subject}
                      {log.error && (
                        <p className="mt-0.5 text-[11px] text-rose-600">{log.error}</p>
                      )}
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-semibold ring-1 ring-inset ${
                          log.status === "sent"
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                            : log.status === "failed"
                              ? "bg-rose-50 text-rose-700 ring-rose-200"
                              : "bg-amber-50 text-amber-700 ring-amber-200"
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
