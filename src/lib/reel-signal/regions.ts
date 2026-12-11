export const REGIONS = [
  { code: "US", label: "United States" },
  { code: "GB", label: "United Kingdom" },
  { code: "CA", label: "Canada" },
  { code: "AU", label: "Australia" },
  { code: "IN", label: "India" },
  { code: "DE", label: "Germany" },
  { code: "FR", label: "France" },
  { code: "BR", label: "Brazil" },
  { code: "JP", label: "Japan" },
  { code: "MX", label: "Mexico" },
] as const;

export function regionCode(value?: string): string {
  return REGIONS.some((entry) => entry.code === value) ? value! : "US";
}

export function regionName(code: string): string {
  return REGIONS.find((entry) => entry.code === code)?.label ?? "United States";
}
