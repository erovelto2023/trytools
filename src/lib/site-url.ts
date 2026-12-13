/**
 * The address the visitor used to reach the site. A proxy passes the real host
 * in a header, so an invite link follows the live domain instead of a build
 * setting. Anything that does not look like a host falls back to the setting.
 */

const HOST = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:[0-9]{1,5})?$/i;

export function originFromHeaders(
  requestHeaders: { get(name: string): string | null },
  fallback: string
): string {
  const host = (requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "")
    .split(",")[0]
    .trim();

  const proto = (requestHeaders.get("x-forwarded-proto") ?? "http")
    .split(",")[0]
    .trim()
    .toLowerCase();

  if (!host || !HOST.test(host)) return fallback.replace(/\/$/, "");

  return `${proto === "https" ? "https" : "http"}://${host}`;
}
