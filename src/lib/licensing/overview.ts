import { dbConnect } from "../mongodb.ts";
import { License, LicenseApiLog, LicenseApp, LicenseEvent } from "./models.ts";
import { licenseView } from "./server.ts";

const DAY_MS = 24 * 60 * 60 * 1000;
type AnyDoc = Record<string, any>;

function iso(value: unknown): string {
  if (!value) return "";
  const date = new Date(value as string | Date);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

/** Loads the numbers and lists used by the licensing dashboard and reports. */
export async function loadLicensingOverview() {
  await dbConnect();
  const now = new Date();
  const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const soonLimit = now.getTime() + 30 * DAY_MS;

  const [appDocs, licenseDocs, totalRequests, failedRequests, recentLogs, recentEvents, errorRows] =
    await Promise.all([
      LicenseApp.find().sort({ createdAt: -1 }).limit(200).lean() as Promise<AnyDoc[]>,
      License.find().sort({ createdAt: -1 }).limit(5000).lean() as Promise<AnyDoc[]>,
      LicenseApiLog.countDocuments(),
      LicenseApiLog.countDocuments({ ok: false }),
      LicenseApiLog.find({ ok: false }).sort({ createdAt: -1 }).limit(12).lean() as Promise<AnyDoc[]>,
      LicenseEvent.find().sort({ createdAt: -1 }).limit(20).lean() as Promise<AnyDoc[]>,
      LicenseApiLog.aggregate<{ _id: string; count: number }>([
        { $match: { ok: false, appId: { $ne: "" } } },
        { $group: { _id: "$appId", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 8 },
      ]),
    ]);

  const appById = new Map(appDocs.map((app) => [String(app._id), app]));
  const appName = (id: string) => String(appById.get(id)?.name ?? "Deleted app");

  const views: Array<ReturnType<typeof licenseView> & { appName: string }> = [];
  const flatActivations: Array<{
    licenseId: string;
    appName: string;
    key: string;
    customerName: string;
    customerEmail: string;
    deviceId: string;
    deviceName: string;
    activatedAt: string;
    lastSeenAt: string;
  }> = [];

  let activeLicenses = 0;
  let expiredLicenses = 0;
  let revokedLicenses = 0;
  let suspendedLicenses = 0;
  let lifetimeLicenses = 0;
  let activeTrials = 0;
  let totalTrials = 0;
  let convertedTrials = 0;
  let activeInstallations = 0;
  let todayActivations = 0;
  let expiringSoon = 0;
  let mrrCents = 0;

  for (const doc of licenseDocs) {
    const view = { ...licenseView(doc as never, now), appName: appName(String(doc.appId ?? "")) };
    views.push(view);

    const activations = Array.isArray(doc.activations) ? (doc.activations as AnyDoc[]) : [];
    activeInstallations += activations.length;
    for (const activation of activations) {
      const activatedAt = activation.activatedAt ? new Date(activation.activatedAt) : null;
      if (activatedAt && activatedAt.getTime() >= todayStart.getTime()) todayActivations += 1;
      flatActivations.push({
        licenseId: view.id,
        appName: view.appName,
        key: view.key,
        customerName: view.customerName,
        customerEmail: view.customerEmail,
        deviceId: String(activation.deviceId ?? ""),
        deviceName: String(activation.deviceName ?? ""),
        activatedAt: activatedAt ? activatedAt.toISOString() : "",
        lastSeenAt: iso(activation.lastSeenAt),
      });
    }

    if (view.status === "active") activeLicenses += 1;
    if (view.status === "expired") expiredLicenses += 1;
    if (view.status === "revoked") revokedLicenses += 1;
    if (view.status === "suspended") suspendedLicenses += 1;
    if (view.status === "active" && !view.expiresAt) lifetimeLicenses += 1;
    if (view.status === "active" && view.expiresAt) {
      const expires = new Date(view.expiresAt).getTime();
      if (expires > now.getTime() && expires <= soonLimit) expiringSoon += 1;
    }
    if (view.isTrial) {
      totalTrials += 1;
      if (view.trialConvertedAt) convertedTrials += 1;
      else if (view.status === "active") activeTrials += 1;
    }
    if (view.subscription && view.subscription.status === "active") {
      mrrCents +=
        view.subscription.interval === "year"
          ? view.subscription.priceCents / 12
          : view.subscription.priceCents;
    }
  }

  const errorByApp = new Map(errorRows.map((row) => [String(row._id), Number(row.count) || 0]));
  const apps = appDocs.map((app) => {
    const id = String(app._id);
    const appLicenses = views.filter((view) => view.appId === id);
    return {
      id,
      name: String(app.name ?? "App"),
      productId: String(app.productId ?? ""),
      version: String(app.version ?? "1.0.0"),
      licenseCount: appLicenses.length,
      activationCount: appLicenses.reduce((sum, view) => sum + view.activationsUsed, 0),
      errors: errorByApp.get(id) ?? 0,
    };
  });

  const topApps = [...apps]
    .sort((a, b) => b.licenseCount - a.licenseCount || b.activationCount - a.activationCount)
    .slice(0, 8);
  const errorsByApp = errorRows.map((row) => ({
    appId: String(row._id),
    appName: appName(String(row._id)),
    failures: Number(row.count) || 0,
  }));

  const activationsByDay: { date: string; count: number }[] = [];
  for (let offset = 13; offset >= 0; offset -= 1) {
    const day = new Date(todayStart.getTime() - offset * DAY_MS);
    const date = day.toISOString().slice(0, 10);
    activationsByDay.push({
      date,
      count: flatActivations.filter((item) => item.activatedAt.slice(0, 10) === date).length,
    });
  }

  const recentActivations = [...flatActivations]
    .sort((a, b) => b.activatedAt.localeCompare(a.activatedAt))
    .slice(0, 12);

  const recentFailedChecks = recentLogs.map((log) => ({
    action: String(log.action ?? ""),
    code: String(log.code ?? ""),
    appName: log.appId ? appName(String(log.appId)) : "",
    ip: String(log.ip ?? ""),
    version: String(log.version ?? ""),
    createdAt: iso(log.createdAt),
  }));

  const expiringSoonList = views
    .filter((view) => {
      if (view.status !== "active" || !view.expiresAt) return false;
      const expires = new Date(view.expiresAt).getTime();
      return expires > now.getTime() && expires <= soonLimit;
    })
    .sort((a, b) => String(a.expiresAt).localeCompare(String(b.expiresAt)))
    .slice(0, 20)
    .map((view) => ({
      id: view.id,
      appName: view.appName,
      key: view.key,
      plan: view.plan,
      customerName: view.customerName,
      customerEmail: view.customerEmail,
      expiresAt: view.expiresAt,
    }));

  const recentlyExpired = views
    .filter((view) => view.status === "expired")
    .sort((a, b) => String(b.expiresAt ?? "").localeCompare(String(a.expiresAt ?? "")))
    .slice(0, 10)
    .map((view) => ({
      id: view.id,
      appName: view.appName,
      key: view.key,
      customerName: view.customerName,
      customerEmail: view.customerEmail,
      expiresAt: view.expiresAt,
    }));

  const nearDeviceLimit = views
    .filter((view) => view.status === "active" && view.activationsUsed >= view.maxDevices)
    .slice(0, 10)
    .map((view) => ({
      id: view.id,
      appName: view.appName,
      key: view.key,
      customerName: view.customerName,
      customerEmail: view.customerEmail,
      activationsUsed: view.activationsUsed,
      maxDevices: view.maxDevices,
    }));

  const upcomingRenewals = views
    .filter((view) => view.subscription && view.subscription.status === "active" && view.subscription.renewsAt)
    .sort((a, b) =>
      String(a.subscription?.renewsAt ?? "").localeCompare(String(b.subscription?.renewsAt ?? ""))
    )
    .slice(0, 10)
    .map((view) => ({
      id: view.id,
      appName: view.appName,
      key: view.key,
      plan: view.plan,
      customerName: view.customerName,
      customerEmail: view.customerEmail,
      renewsAt: view.subscription?.renewsAt ?? null,
      priceCents: view.subscription?.priceCents ?? 0,
      interval: view.subscription?.interval ?? "month",
      currency: view.subscription?.currency ?? "USD",
    }));

  const events = recentEvents.map((event) => ({
    type: String(event.type ?? ""),
    actor: String(event.actor ?? ""),
    appName: event.appId ? appName(String(event.appId)) : "",
    message: String(event.message ?? ""),
    createdAt: iso(event.createdAt),
  }));

  const mrr = Math.round(mrrCents);

  return {
    generatedAt: now.toISOString(),
    stats: {
      totalProducts: apps.length,
      activeLicenses,
      totalLicenses: views.length,
      activeTrials,
      expiredLicenses,
      revokedLicenses,
      suspendedLicenses,
      activeInstallations,
      todayActivations,
      verificationRequests: totalRequests,
      failedVerifications: failedRequests,
      expiringSoon,
      lifetimeLicenses,
      mrrCents: mrr,
      arrCents: mrr * 12,
      apiErrorRate: totalRequests ? Math.round((failedRequests / totalRequests) * 1000) / 10 : 0,
      trialConversionRate: totalTrials ? Math.round((convertedTrials / totalTrials) * 100) : 0,
      totalTrials,
      convertedTrials,
    },
    apps,
    topApps,
    activationsByDay,
    recentActivations,
    recentFailedChecks,
    errorsByApp,
    expiringSoonList,
    recentlyExpired,
    nearDeviceLimit,
    upcomingRenewals,
    events,
  };
}

export type LicensingOverview = Awaited<ReturnType<typeof loadLicensingOverview>>;
