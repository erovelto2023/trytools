import type { Tool } from "./tools";

/** The A–Z group for a tool. Anything that is not a letter goes under “#”. */
export function toolLetter(name: string): string {
  const initial = name.trim().charAt(0).toUpperCase();
  return /^[A-Z]$/.test(initial) ? initial : "#";
}

export function letterCounts(tools: Tool[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const tool of tools) {
    if (tool.status === "retired") continue;
    const letter = toolLetter(tool.name);
    counts[letter] = (counts[letter] ?? 0) + 1;
  }
  return counts;
}
