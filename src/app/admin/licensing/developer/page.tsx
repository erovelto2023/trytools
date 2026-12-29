import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { Code2, ExternalLink, KeyRound, Webhook } from "lucide-react";
import CopyKeyButton from "@/components/licensing/CopyKeyButton";
import { dbConnect } from "@/lib/mongodb";
import { LicenseApp } from "@/lib/licensing/models";
import { LICENSE_WEBHOOK_EVENTS } from "@/lib/licensing/webhooks";
import { originFromHeaders } from "@/lib/site-url";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Licensing developer guide" };

type AnyDoc = Record<string, any>;

const ENDPOINTS = [
  {
    path: "/activate",
    body: "{ licenseKey, deviceId, deviceName?, version? }",
    text: "Adds the device to the license when it has room. Calling it again for the same device is safe and does not use a second seat.",
  },
  {
    path: "/validate",
    body: "{ licenseKey, deviceId, version? }",
    text: "Checks that the license is active and that this device is active on it. Updates the last seen time.",
  },
  {
    path: "/deactivate",
    body: "{ licenseKey, deviceId }",
    text: "Removes the device from the license so the seat can be used on another machine.",
  },
  {
    path: "/transfer",
    body: "{ licenseKey, deviceId, fromDeviceId, deviceName? }",
    text: "Moves an active seat from fromDeviceId to deviceId without using a new seat.",
  },
  {
    path: "/status",
    body: "{ licenseKey }",
    text: "Returns the license summary, allowed version check result and the active devices.",
  },
];

const ERROR_CODES = [
  { code: "invalid_app_key", status: 401, text: "The X-App-Key header is missing or does not match an app." },
  { code: "invalid_request", status: 400, text: "A field is missing or has the wrong shape." },
  { code: "license_not_found", status: 404, text: "No license key with that value belongs to this app." },
  { code: "license_revoked", status: 403, text: "The license key was revoked." },
  { code: "license_suspended", status: 403, text: "The license key is suspended." },
  { code: "license_expired", status: 403, text: "The expiry date has passed." },
  { code: "version_not_allowed", status: 403, text: "The client version is higher than the license version limit." },
  { code: "seat_limit_reached", status: 409, text: "Every device seat is in use. Remove or transfer a device first." },
  { code: "device_not_activated", status: 403, text: "The device is not active on this license." },
  { code: "rate_limited", status: 429, text: "Too many calls came from one address in a minute." },
];

function buildSampleCode(baseUrl: string) {
  return `const BASE_URL = "${baseUrl}";
const APP_KEY = "YOUR_APP_KEY";

async function licenseCall(action, body) {
  const response = await fetch(BASE_URL + "/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-App-Key": APP_KEY },
    body: JSON.stringify(body),
  });
  return response.json();
}

const result = await licenseCall("activate", {
  licenseKey: "YOUR-LICENSE-KEY",
  deviceId: "a-stable-id-for-this-device",
  deviceName: "Work laptop",
  version: "1.4.0",
});
if (!result.valid) console.error(result.code, result.error);

// result.license.features -> ["pro", "exports"] (plan features + license extra features)
// result.license.versionLimit -> "1.9.0" (empty means every version)
// result.license.trial -> true while the trial is not converted
// result.nextCheckAt -> when to call validate again
// result.offline -> { token, expiresAt, publicKey } for offline checks

// Move a seat to a new computer without using another seat:
// await licenseCall("transfer", { licenseKey, fromDeviceId: oldId, deviceId: newId, deviceName });
`;
}

function buildAiPrompt(baseUrl: string) {
  return `Integrate TryTools licensing into this app.

API base: ${baseUrl}
Header on every call: X-App-Key: <app key>. Send JSON. Every endpoint is POST.

Endpoints:
- /activate { licenseKey, deviceId, deviceName?, version? } -> { valid, productId, app, license, activation, nextCheckAt, offline? }
- /validate { licenseKey, deviceId, version? } -> same shape as activate
- /deactivate { licenseKey, deviceId } -> { ok, deactivated, deviceId, license }
- /transfer { licenseKey, deviceId, fromDeviceId, deviceName? } -> same shape as activate
- /status { licenseKey, version? } -> { valid, productId, app, license, versionAllowed, devices }

license = { app, key, plan, customerName, expiresAt, activationsUsed, activationsLimit, status, features, versionLimit, trial }
Offline grant = { token, expiresAt, publicKey }. Verify the EdDSA token with the 32-byte Ed25519 public key (base64) when the server is offline and the token is not expired.
Errors return { valid: false, code, error }. Codes: invalid_app_key (401), invalid_request (400), license_not_found (404), license_revoked / license_suspended / license_expired / version_not_allowed / device_not_activated (403), seat_limit_reached (409), rate_limited (429).

Rules:
1. On launch, call activate with a stable per-device id and the app version, then cache the result.
2. Call validate when nextCheckAt passes or when the app starts offline.
3. Gate features with license.features.includes("<feature-key>") and check result.versionAllowed / version_not_allowed.
4. Call deactivate on sign out if the user wants to free the seat; use transfer when moving to a new device.
5. Store the app key in a config file only if the app is closed source; never commit real license keys.`;
}

export default async function AdminLicensingDeveloperPage() {
  const origin = originFromHeaders(
    await headers(),
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
  );
  const baseUrl = `${origin}/api/v1/licensing`;
  const sampleCode = buildSampleCode(baseUrl);
  const aiPrompt = buildAiPrompt(baseUrl);
  await dbConnect();
  const appDocs = (await LicenseApp.find()
    .sort({ createdAt: -1 })
    .select("name productId version keyPrefix")
    .limit(100)
    .lean()) as unknown as AnyDoc[];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">Licensing</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Developer guide</h1>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">
            Connect any app to the licensing API. Each app has its own app key and a public product
            id. Full keys stay private; only a hint is shown.
          </p>
        </div>
        <Link href="/tools/license-manager" className="btn-secondary !px-4 !py-2 text-[13px]">
          <ExternalLink className="h-4 w-4" /> App keys and connect code
        </Link>
      </div>

      <section className="card p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Code2 className="h-4 w-4 text-slate-500" /> API basics
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Base address</p>
            <div className="mt-1.5 flex items-center gap-2">
              <code className="min-w-0 flex-1 font-mono text-[12px] break-all text-slate-800">
                {baseUrl}
              </code>
              <CopyKeyButton value={baseUrl} label="Copy" />
            </div>
            <p className="mt-1.5 text-[11.5px] text-slate-500">
              The older path <code className="font-mono">/api/licensing/v1</code> also works.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">Header</p>
            <div className="mt-1.5 flex items-center gap-2">
              <code className="min-w-0 flex-1 font-mono text-[12px] break-all text-slate-800">
                X-App-Key: YOUR_APP_KEY
              </code>
              <CopyKeyButton value="X-App-Key: YOUR_APP_KEY" label="Copy" />
            </div>
            <p className="mt-1.5 text-[11.5px] text-slate-500">
              Get or replace an app key in the license tool. Keys are stored as hashes.
            </p>
          </div>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <KeyRound className="h-4 w-4 text-slate-500" /> Products
        </h2>
        {appDocs.length === 0 ? (
          <p className="mt-3 text-[12.5px] text-slate-500">No apps yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-[12.5px]">
              <thead className="text-[11px] tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="py-2 pr-3 font-semibold">App</th>
                  <th className="py-2 pr-3 font-semibold">Product ID</th>
                  <th className="py-2 pr-3 font-semibold">Version</th>
                  <th className="py-2 font-semibold">Key prefix</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {appDocs.map((app) => (
                  <tr key={String(app._id)}>
                    <td className="py-2 pr-3 font-semibold text-slate-800">{String(app.name ?? "")}</td>
                    <td className="py-2 pr-3 font-mono text-[12px] text-slate-600">
                      {String(app.productId ?? "") || "Assigned on first API call"}
                    </td>
                    <td className="py-2 pr-3 text-slate-600">v{String(app.version ?? "1.0.0")}</td>
                    <td className="py-2 font-mono text-[12px] text-slate-600">
                      {String(app.keyPrefix ?? "")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card p-5">
        <h2 className="text-sm font-semibold text-slate-900">Endpoints</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {ENDPOINTS.map((endpoint) => (
            <div key={endpoint.path} className="rounded-xl border border-slate-200 p-3.5">
              <p className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200 ring-inset">
                  POST
                </span>
                <code className="font-mono text-[12px] font-semibold text-slate-800">
                  /api/v1/licensing{endpoint.path}
                </code>
              </p>
              <p className="mt-1.5 font-mono text-[11px] break-all text-slate-500">{endpoint.body}</p>
              <p className="mt-1.5 text-[11.5px] leading-5 text-slate-500">{endpoint.text}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-[12px] leading-5 text-slate-600">
          <p className="font-semibold text-slate-800">Success response fields</p>
          <p className="mt-1">
            <code className="font-mono">valid</code>,{" "}
            <code className="font-mono">productId</code>,{" "}
            <code className="font-mono">app</code> (id, name, version),{" "}
            <code className="font-mono">license</code> (app, key, plan, customerName, expiresAt,
            activationsUsed, activationsLimit, status, features, versionLimit, trial),{" "}
            <code className="font-mono">activation</code>,{" "}
            <code className="font-mono">nextCheckAt</code> and{" "}
            <code className="font-mono">offline</code> (token, expiresAt, publicKey). Status returns{" "}
            <code className="font-mono">devices</code> and{" "}
            <code className="font-mono">versionAllowed</code> instead of the offline grant.
          </p>
        </div>
        <div className="mt-4">
          <p className="text-[12px] font-semibold text-slate-800">Error codes</p>
          <ul className="mt-2 space-y-1.5">
            {ERROR_CODES.map((item) => (
              <li
                key={item.code}
                className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[12px] leading-5"
              >
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11.5px] text-slate-800">
                  {item.code}
                </code>
                <span className="text-slate-500">HTTP {item.status}</span>
                <span className="text-slate-600">{item.text}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">JavaScript example</h2>
            <p className="mt-1 text-[12px] text-slate-500">
              Works in a browser app, Electron, or Node.js 18 and later.
            </p>
          </div>
          <CopyKeyButton value={sampleCode} label="Copy code" />
        </div>
        <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-4 text-[12px] leading-5 text-slate-100">
          <code>{sampleCode}</code>
        </pre>
      </section>

      <section className="card p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Webhook className="h-4 w-4 text-slate-500" /> Webhooks
        </h2>
        <p className="mt-2 text-[12.5px] leading-5 text-slate-600">
          Add webhook URLs on the Webhooks page. Each request is JSON{" "}
          <code className="font-mono text-[12px]">{"{ event, sentAt, data }"}</code> with headers{" "}
          <code className="font-mono text-[12px]">X-TryTools-Event</code> and{" "}
          <code className="font-mono text-[12px]">X-TryTools-Signature</code> ({" "}
          <code className="font-mono text-[12px]">sha256=HMAC_SHA256(secret, rawBody)</code> ).
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {LICENSE_WEBHOOK_EVENTS.map((event) => (
            <code
              key={event}
              className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700"
            >
              {event}
            </code>
          ))}
        </div>
      </section>

      <section className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">AI assistant guide</h2>
            <p className="mt-1 text-[12px] text-slate-500">
              Paste this into an AI coding tool to add licensing to your app.
            </p>
          </div>
          <CopyKeyButton value={aiPrompt} label="Copy prompt" />
        </div>
        <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-4 text-[11.5px] leading-5 whitespace-pre-wrap text-slate-700">
          {aiPrompt}
        </pre>
      </section>
    </div>
  );
}
