/**
 * License key and app prefix helpers. Key values are random and use only
 * letters and numbers that are easy to tell apart when typed by hand.
 */

const LICENSE_KEY_GROUPS = 4;
const LICENSE_KEY_GROUP_SIZE = 4;
const LICENSE_KEY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const APP_KEY_PREFIX = "ttl_app_";

export function cleanKeyPrefix(value: unknown, max = 8): string {
  return String(value ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, max);
}

export function isValidKeyPrefix(prefix: string): boolean {
  return /^[A-Z0-9]{2,8}$/.test(prefix);
}

/** Uses the letters and numbers in the app name, or APP when the name is too short. */
export function suggestKeyPrefix(name: unknown): string {
  const prefix = cleanKeyPrefix(name);
  return prefix.length >= 2 ? prefix : "APP";
}

/** Makes the typed key match the stored key, with or without dashes and in any case. */
export function normalizeLicenseKey(value: unknown): string {
  return String(value ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

/** Builds a key such as APP-7K2M-Q9XD-4RTF-H8NP. The caller supplies the random source. */
export function generateLicenseKey(
  prefix: string,
  randomInt: (max: number) => number
): string {
  const clean = cleanKeyPrefix(prefix) || "APP";
  const groups: string[] = [];

  for (let group = 0; group < LICENSE_KEY_GROUPS; group += 1) {
    let part = "";
    for (let index = 0; index < LICENSE_KEY_GROUP_SIZE; index += 1) {
      const pick = randomInt(LICENSE_KEY_ALPHABET.length);
      part += LICENSE_KEY_ALPHABET[pick] ?? "X";
    }
    groups.push(part);
  }

  return `${clean}-${groups.join("-")}`;
}
