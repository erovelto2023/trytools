/** Self-contained date-to-answer mapping. No imports, so it is easy to test. */
export function pickAnswer(answers: string[], dateKey: string): string | null {
  if (answers.length === 0) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;

  const [year, month, day] = dateKey.split("-").map(Number);
  const stamp = Date.UTC(year, month - 1, day);
  const check = new Date(stamp);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  const epoch = Date.UTC(2026, 0, 1);
  const days = Math.floor((stamp - epoch) / 86_400_000);
  const index = ((days % answers.length) + answers.length) % answers.length;
  return answers[index];
}
