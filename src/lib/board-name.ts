/**
 * The short name a public board shows: the first name and the last initial,
 * such as "Alex B.". It never shows a full account name, so playing a daily
 * round does not publish a surname.
 */

export function boardName(value: string): string {
  const words = String(value ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (!words.length) return "Player";

  const first = words[0].slice(0, 20);
  const tidy = first.charAt(0).toUpperCase() + first.slice(1);

  if (words.length === 1) return tidy;

  const last = words[words.length - 1];
  const initial = [...last][0]?.toUpperCase() ?? "";
  return initial ? `${tidy} ${initial}.` : tidy;
}
